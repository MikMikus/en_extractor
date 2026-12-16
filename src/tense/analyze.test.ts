import type { MLCEngine } from '@mlc-ai/web-llm';
import { describe, expect, it } from 'vitest';
import {
  ExtractionError,
  analyzeText,
  parseExtractionResponse,
} from './analyze';
import { TENSE_LABELS } from './taxonomy';

const SOURCE =
  'Yesterday I walked to the station. I have waited there for twenty minutes, and I will call you when the train arrives.';

describe('parseExtractionResponse', () => {
  it('maps ordered fragments to source ranges and derives their families', () => {
    const fragments = parseExtractionResponse(
      JSON.stringify({
        fragments: [
          { text: 'I walked to the station', tense: 'Past Simple' },
          { text: 'I have waited there', tense: 'Present Perfect' },
          { text: 'I will call you', tense: 'Future Simple' },
          { text: 'the train arrives', tense: 'Present Simple' },
        ],
      }),
      SOURCE,
    );

    expect(fragments.map((fragment) => fragment.family)).toEqual([
      'past',
      'present',
      'future',
      'present',
    ]);
    expect(fragments.map((fragment) => fragment.text)).toEqual([
      'I walked to the station',
      'I have waited there',
      'I will call you',
      'the train arrives',
    ]);

    for (const fragment of fragments) {
      const [start, end] = fragment.range;
      expect(SOURCE.slice(start, end)).toBe(fragment.text);
    }
  });

  it('tolerates whitespace and capitalisation differences from the model', () => {
    const fragments = parseExtractionResponse(
      JSON.stringify({
        fragments: [
          { text: 'i have   waited there', tense: 'Present Perfect' },
          { text: 'i will call you', tense: 'Future Simple' },
        ],
      }),
      SOURCE,
    );

    expect(fragments[0]?.text).toBe('I have waited there');
    expect(fragments[1]?.text).toBe('I will call you');
  });

  it('accepts a fenced JSON response', () => {
    const fragments = parseExtractionResponse(
      '```json\n{"fragments":[{"text":"I walked","tense":"Past Simple"}]}\n```',
      SOURCE,
    );

    expect(fragments).toHaveLength(1);
    expect(fragments[0]?.text).toBe('I walked');
  });

  it('drops the empty Qwen thinking block WebLLM prepends', () => {
    const fragments = parseExtractionResponse(
      '\u003cthink\u003e\n\n\u003c/think\u003e\n\n{"fragments":[{"text":"I walked","tense":"Past Simple"}]}',
      SOURCE,
    );

    expect(fragments).toHaveLength(1);
    expect(fragments[0]?.text).toBe('I walked');
  });

  it('allows an empty fragments array for text without finite verbs', () => {
    expect(
      parseExtractionResponse('{"fragments":[]}', 'Hello world.'),
    ).toEqual([]);
  });

  it('rejects a fragment that is not in the source', () => {
    expect(() =>
      parseExtractionResponse(
        JSON.stringify({
          fragments: [{ text: 'I went home', tense: 'Past Simple' }],
        }),
        SOURCE,
      ),
    ).toThrow(/could not be matched/);
  });

  it('merges a longer revision of the previous fragment', () => {
    const fragments = parseExtractionResponse(
      JSON.stringify({
        fragments: [
          { text: 'I have waited', tense: 'Present Perfect' },
          { text: 'I have waited there', tense: 'Present Perfect' },
          { text: 'I will call you', tense: 'Future Simple' },
        ],
      }),
      SOURCE,
    );

    expect(fragments.map((fragment) => fragment.text)).toEqual([
      'I have waited there',
      'I will call you',
    ]);
    expect(fragments[0]?.family).toBe('present');
  });

  it('drops a shorter nested duplicate of the previous fragment', () => {
    const fragments = parseExtractionResponse(
      JSON.stringify({
        fragments: [
          { text: 'I have waited there', tense: 'Present Perfect' },
          { text: 'I have waited', tense: 'Present Perfect' },
          { text: 'I will call you', tense: 'Future Simple' },
        ],
      }),
      SOURCE,
    );

    expect(fragments.map((fragment) => fragment.text)).toEqual([
      'I have waited there',
      'I will call you',
    ]);
  });

  it('rejects fragments that are out of order or overlap', () => {
    expect(() =>
      parseExtractionResponse(
        JSON.stringify({
          fragments: [
            { text: 'I will call you', tense: 'Future Simple' },
            { text: 'I walked', tense: 'Past Simple' },
          ],
        }),
        SOURCE,
      ),
    ).toThrow(/could not be matched/);
  });

  it('rejects an unsupported tense label', () => {
    expect(() =>
      parseExtractionResponse(
        JSON.stringify({
          fragments: [{ text: 'I walked', tense: 'Preterite' }],
        }),
        SOURCE,
      ),
    ).toThrow(/unsupported tense/);
  });

  it('rejects malformed JSON and wrong shapes', () => {
    expect(() => parseExtractionResponse('not json', SOURCE)).toThrow(
      /not valid JSON/,
    );
    expect(() => parseExtractionResponse('{"items":[]}', SOURCE)).toThrow(
      /"fragments" array/,
    );
  });
});

interface FakeChoice {
  content: string;
  finishReason?: 'stop' | 'length';
}

function createFakeEngine(choices: FakeChoice[]) {
  const requests: Array<Record<string, unknown>> = [];
  const pending = [...choices];

  const engine = {
    chat: {
      completions: {
        create: async (request: Record<string, unknown>) => {
          requests.push(request);
          const choice = pending.shift();
          if (!choice) {
            throw new Error('No fake response left.');
          }
          return {
            choices: [
              {
                message: { role: 'assistant', content: choice.content },
                finish_reason: choice.finishReason ?? 'stop',
              },
            ],
          };
        },
      },
    },
  } as unknown as MLCEngine;

  return { engine, requests };
}

describe('analyzeText', () => {
  it('requests schema-constrained JSON and disables Qwen thinking mode', async () => {
    const { engine, requests } = createFakeEngine([
      {
        content: JSON.stringify({
          fragments: [
            { text: 'I walked', tense: 'Past Simple' },
            { text: 'I have waited there', tense: 'Present Perfect' },
          ],
        }),
      },
    ]);

    const fragments = await analyzeText(engine, SOURCE);
    const request = requests[0];

    expect(fragments).toHaveLength(2);
    expect(request?.response_format).toMatchObject({ type: 'json_object' });
    expect(request?.extra_body).toEqual({ enable_thinking: false });
    expect(request?.temperature).toBe(0);

    const schema = JSON.parse(
      (request?.response_format as { schema: string }).schema,
    ) as {
      properties: {
        fragments: {
          items: { properties: { tense: { enum: string[] } } };
        };
      };
    };
    expect(schema.properties.fragments.items.properties.tense.enum).toEqual(
      TENSE_LABELS,
    );
  });

  it('retries once with corrective feedback when a fragment cannot be mapped', async () => {
    const { engine, requests } = createFakeEngine([
      {
        content: JSON.stringify({
          fragments: [{ text: 'I walked home', tense: 'Past Simple' }],
        }),
      },
      {
        content: JSON.stringify({
          fragments: [{ text: 'I walked', tense: 'Past Simple' }],
        }),
      },
    ]);

    const fragments = await analyzeText(engine, SOURCE);

    expect(fragments[0]?.text).toBe('I walked');
    expect(requests).toHaveLength(2);
    expect(
      (requests[1]?.messages as Array<{ role: string }>).map(
        (message) => message.role,
      ),
    ).toEqual(['system', 'user', 'assistant', 'user']);
  });

  it('reports empty fragments as a helpful error without retrying', async () => {
    const { engine, requests } = createFakeEngine([
      { content: '{"fragments":[]}' },
    ]);

    await expect(analyzeText(engine, 'Hello world.')).rejects.toThrow(
      ExtractionError,
    );
    expect(requests).toHaveLength(1);
  });

  it('stops with a clear message when the output was truncated', async () => {
    const { engine, requests } = createFakeEngine([
      { content: '{"fragments":[', finishReason: 'length' },
    ]);

    await expect(analyzeText(engine, SOURCE)).rejects.toThrow(/ran out/);
    expect(requests).toHaveLength(1);
  });

  it('rejects empty and oversized input before calling the model', async () => {
    const { engine, requests } = createFakeEngine([]);

    await expect(analyzeText(engine, '   ')).rejects.toThrow(/Enter some/);
    await expect(analyzeText(engine, 'a'.repeat(4001))).rejects.toThrow(
      /too long/,
    );
    expect(requests).toHaveLength(0);
  });
});
