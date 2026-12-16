import type { ChatCompletionMessageParam, MLCEngine } from '@mlc-ai/web-llm';
import {
  EXTRACTION_MAX_TOKENS,
  MAX_INPUT_CHARS,
  buildExtractionMessages,
} from './prompt';
import {
  EXTRACTION_SCHEMA_STRING,
  getTenseFamily,
  isTenseLabel,
  type TenseLabel,
} from './taxonomy';
import type { TenseFragment } from './types';

const MAX_ATTEMPTS = 2;

export class ExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtractionError';
  }
}

/**
 * Sends the text to the local WebLLM engine using grammar-constrained JSON
 * output, validates the fragments against the source and retries once when
 * the model returns something that cannot be mapped back to the text.
 */
export async function analyzeText(
  engine: MLCEngine,
  sourceText: string,
): Promise<TenseFragment[]> {
  if (sourceText.trim().length === 0) {
    throw new ExtractionError('Enter some English text to analyse.');
  }

  if (sourceText.length > MAX_INPUT_CHARS) {
    throw new ExtractionError(
      `The text is too long. The limit is ${MAX_INPUT_CHARS.toLocaleString('en-US')} characters.`,
    );
  }

  const baseMessages = buildExtractionMessages(sourceText);
  let messages: ChatCompletionMessageParam[] = baseMessages;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const response = await engine.chat.completions.create({
      messages,
      response_format: {
        type: 'json_object',
        schema: EXTRACTION_SCHEMA_STRING,
      },
      temperature: 0,
      max_tokens: EXTRACTION_MAX_TOKENS,
      extra_body: { enable_thinking: false },
    });

    const choice = response.choices[0];
    const content = choice?.message.content;

    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new ExtractionError('The model returned an empty response.');
    }

    let fragments: TenseFragment[];

    try {
      fragments = parseExtractionResponse(content, sourceText);
    } catch (error) {
      lastError = error;

      if (choice?.finish_reason === 'length') {
        throw new ExtractionError(
          'The model ran out of output tokens before it finished the list. Try a shorter text.',
        );
      }

      if (attempt === MAX_ATTEMPTS) {
        break;
      }

      const reason =
        error instanceof Error ? error.message : 'the output was invalid';

      messages = [
        ...baseMessages,
        { role: 'assistant', content },
        {
          role: 'user',
          content: `That answer could not be used: ${reason} Return the corrected JSON object. Every "text" value must be copied verbatim from the input, the fragments must stay in input order, and they must not overlap or duplicate each other.`,
        },
      ];
      continue;
    }

    if (fragments.length === 0) {
      throw new ExtractionError(
        'No finite verb groups were found in the text. Try a text that contains at least one complete sentence.',
      );
    }

    return fragments;
  }

  throw new ExtractionError(
    lastError instanceof Error
      ? lastError.message
      : 'The model returned an unusable response.',
  );
}

/**
 * Validates a structured-output response and maps every fragment back to an
 * exact [start, end) slice of the source text. Fragments must appear in order.
 * Small models sometimes return the same phrase twice (a short version and a
 * longer revision); such overlapping duplicates of the previous fragment are
 * merged into the longer slice or dropped when nested.
 */
export function parseExtractionResponse(
  content: string,
  sourceText: string,
): TenseFragment[] {
  let parsed: unknown;

  try {
    parsed = JSON.parse(stripCodeFence(stripThinkingBlock(content)));
  } catch {
    throw new ExtractionError('The model response was not valid JSON.');
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.fragments)) {
    throw new ExtractionError(
      'The model response did not contain a "fragments" array.',
    );
  }

  const fragments: TenseFragment[] = [];
  let cursor = 0;

  for (const [index, entry] of parsed.fragments.entries()) {
    if (!isRecord(entry)) {
      throw new ExtractionError(
        `Fragment ${index + 1} in the model response was not an object.`,
      );
    }

    const { text, tense } = entry;

    if (typeof text !== 'string' || text.trim().length === 0) {
      throw new ExtractionError(
        `Fragment ${index + 1} in the model response had no text.`,
      );
    }

    if (!isTenseLabel(tense)) {
      throw new ExtractionError(
        `Fragment ${index + 1} used an unsupported tense label.`,
      );
    }

    const quote = text.trim();
    const range = locateFragment(sourceText, quote, cursor);

    if (range === null) {
      const anywhere = locateFragment(sourceText, quote, 0);
      const last = fragments[fragments.length - 1];

      if (anywhere !== null && last !== undefined) {
        const [prevStart, prevEnd] = last.range;
        const [start, end] = anywhere;
        const overlapsLast = start <= prevEnd && end >= prevStart;

        if (overlapsLast) {
          // A shorter or identical re-statement of the previous fragment.
          if (start >= prevStart && end <= prevEnd) {
            continue;
          }

          // A revision that extends the previous fragment: replace it with
          // the union so the model's final wording wins.
          const mergedRange: [number, number] = [
            Math.min(prevStart, start),
            Math.max(prevEnd, end),
          ];
          const beforeLast = fragments[fragments.length - 2];
          if (
            beforeLast === undefined ||
            mergedRange[0] >= beforeLast.range[1]
          ) {
            fragments[fragments.length - 1] = makeFragment(
              sourceText,
              mergedRange,
              tense,
            );
            cursor = mergedRange[1];
            continue;
          }
        }
      }

      throw new ExtractionError(
        `Fragment ${index + 1} ("${preview(text)}") could not be matched to the input text in order.`,
      );
    }

    fragments.push(makeFragment(sourceText, range, tense));
    cursor = range[1];
  }

  return fragments;
}

function makeFragment(
  sourceText: string,
  range: [number, number],
  tense: TenseLabel,
): TenseFragment {
  return {
    text: sourceText.slice(range[0], range[1]),
    range,
    tense,
    family: getTenseFamily(tense),
  };
}

function locateFragment(
  source: string,
  quote: string,
  from: number,
): [number, number] | null {
  const exactIndex = source.indexOf(quote, from);
  if (exactIndex !== -1) {
    return [exactIndex, exactIndex + quote.length];
  }

  // Structured decoding can normalise spacing or capitalisation. Accept those
  // differences when they still point at a contiguous slice of the input.
  const escaped = quote
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');

  if (escaped.length === 0) {
    return null;
  }

  const match = new RegExp(escaped, 'i').exec(source.slice(from));
  if (!match || match.index === undefined) {
    return null;
  }

  const start = from + match.index;
  return [start, start + match[0].length];
}

/**
 * Qwen3 with `enable_thinking: false` is prefilled by WebLLM with an empty
 * `thinking` block. Depending on the WebLLM build that prefix can end up in
 * the message content, so drop it before parsing the JSON body.
 */
function stripThinkingBlock(content: string): string {
  const match = /^\s*<think>[\s\S]*?<\/think>\s*/i.exec(content);
  return match ? content.slice(match[0].length) : content;
}

function stripCodeFence(content: string): string {
  const trimmed = content.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced?.[1] ?? trimmed;
}

function preview(value: string): string {
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact.length > 70 ? `${compact.slice(0, 67)}…` : compact;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
