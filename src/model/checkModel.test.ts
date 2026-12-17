import { describe, expect, it } from 'vitest';
import { checkLocalModel } from './checkModel';
import {
  getModelDefinition,
  MODEL_TOKENIZER_FILES,
  type ModelDefinition,
} from './modelConfig';

const BASE_URL = '/models/test-model';
const DEFAULT_MODEL = getModelDefinition('Qwen3-4B-q4f16_1-MLC');
const SMALL_MODEL = getModelDefinition('Qwen3-1.7B-q4f16_1-MLC');
const TEST_MODEL: ModelDefinition = { ...DEFAULT_MODEL, baseUrl: BASE_URL };
const MODEL_RUNTIME_FILE = DEFAULT_MODEL.runtimeFile;

interface FakeModel {
  config?: string | null;
  ndarrayCache?: string | null;
  staticFiles?: string[];
  shards?: Record<string, number>;
  headStatus?: Record<string, number>;
  omitContentLength?: boolean;
}

const DEFAULT_STATIC_FILES = [...MODEL_TOKENIZER_FILES, MODEL_RUNTIME_FILE];

function createFetch(model: FakeModel) {
  const staticFiles = new Set(model.staticFiles ?? DEFAULT_STATIC_FILES);
  const shards = model.shards ?? { 'params_shard_0.bin': 100 };

  return async (input: string, init?: RequestInit): Promise<Response> => {
    const path = input.replace(`${BASE_URL}/`, '');
    const method = init?.method ?? 'GET';

    if (path === 'mlc-chat-config.json' && method === 'GET') {
      return model.config === null || model.config === undefined
        ? new Response('missing', { status: 404 })
        : new Response(model.config, { status: 200 });
    }

    if (path === 'ndarray-cache.json' && method === 'GET') {
      const body =
        model.ndarrayCache === undefined
          ? JSON.stringify({
              records: Object.entries(shards).map(([dataPath, nbytes]) => ({
                dataPath,
                nbytes,
              })),
            })
          : model.ndarrayCache;

      return body === null
        ? new Response('missing', { status: 404 })
        : new Response(body, { status: 200 });
    }

    if (method === 'HEAD') {
      if (model.headStatus?.[path] !== undefined) {
        return new Response(null, { status: model.headStatus[path] });
      }

      if (Object.hasOwn(shards, path)) {
        const headers: Record<string, string> = {};
        if (!model.omitContentLength) {
          headers['content-length'] = String(shards[path]);
        }
        return new Response(null, { status: 200, headers });
      }

      if (staticFiles.has(path)) {
        return new Response(null, { status: 200 });
      }

      return new Response(null, { status: 404 });
    }

    return new Response('not found', { status: 404 });
  };
}

describe('checkLocalModel', () => {
  it('reports a missing model when neither metadata file exists', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({ config: null, ndarrayCache: null }),
    );

    expect(status).toEqual({
      state: 'missing',
      missing: ['mlc-chat-config.json', 'ndarray-cache.json'],
    });
  });

  it('reports a ready model when metadata, tokenizers and shards exist', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({
        config: '{}',
        shards: { 'params_shard_0.bin': 100, 'params_shard_1.bin': 250 },
      }),
    );

    expect(status).toEqual({
      state: 'ready',
      fileCount: 9,
      totalBytes: 350,
    });
  });

  it('reports incomplete when the config exists but shards are missing', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({
        config: '{}',
        shards: { 'params_shard_0.bin': 100, 'params_shard_1.bin': 250 },
        headStatus: { 'params_shard_1.bin': 404 },
      }),
    );

    expect(status).toEqual({
      state: 'incomplete',
      missing: ['params_shard_1.bin'],
    });
  });

  it('reports incomplete when a shard has the wrong size', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({
        config: '{}',
        shards: { 'params_shard_0.bin': 100 },
        omitContentLength: false,
        ndarrayCache: JSON.stringify({
          records: [{ dataPath: 'params_shard_0.bin', nbytes: 999 }],
        }),
      }),
    );

    expect(status).toEqual({
      state: 'incomplete',
      missing: ['params_shard_0.bin'],
    });
  });

  it('accepts shards when the server omits content-length', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({ config: '{}', omitContentLength: true }),
    );

    expect(status.state).toBe('ready');
  });

  it('reports missing tokenizer files as incomplete', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({
        config: '{}',
        staticFiles: ['tokenizer.json', MODEL_RUNTIME_FILE],
      }),
    );

    expect(status).toEqual({
      state: 'incomplete',
      missing: ['tokenizer_config.json', 'vocab.json', 'merges.txt'],
    });
  });

  it('reports a missing WebGPU runtime file as incomplete', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({
        config: '{}',
        staticFiles: [...MODEL_TOKENIZER_FILES],
      }),
    );

    expect(status).toEqual({
      state: 'incomplete',
      missing: [MODEL_RUNTIME_FILE],
    });
  });

  it('checks the runtime file belonging to the selected 1.7B model', async () => {
    const smallTestModel: ModelDefinition = {
      ...SMALL_MODEL,
      baseUrl: BASE_URL,
    };
    const withSmallRuntime = await checkLocalModel(
      smallTestModel,
      createFetch({
        config: '{}',
        staticFiles: [...MODEL_TOKENIZER_FILES, SMALL_MODEL.runtimeFile],
      }),
    );

    expect(withSmallRuntime.state).toBe('ready');

    const withLargeRuntimeOnly = await checkLocalModel(
      smallTestModel,
      createFetch({
        config: '{}',
        staticFiles: [...MODEL_TOKENIZER_FILES, DEFAULT_MODEL.runtimeFile],
      }),
    );

    expect(withLargeRuntimeOnly).toEqual({
      state: 'incomplete',
      missing: [SMALL_MODEL.runtimeFile],
    });
  });

  it('reports a missing ndarray cache as incomplete when the config exists', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({ config: '{}', ndarrayCache: null }),
    );

    expect(status).toEqual({
      state: 'incomplete',
      missing: ['ndarray-cache.json'],
    });
  });

  it('returns an error for malformed JSON', async () => {
    const status = await checkLocalModel(
      TEST_MODEL,
      createFetch({ config: '{}', ndarrayCache: '{not json' }),
    );

    expect(status).toEqual({
      state: 'error',
      message: 'ndarray-cache.json is not valid JSON.',
    });
  });

  it('returns an error when the server responds with a non-404 failure', async () => {
    const status = await checkLocalModel(TEST_MODEL, async () =>
      new Response('boom', { status: 500 }),
    );

    expect(status.state).toBe('error');
    if (status.state === 'error') {
      expect(status.message).toContain('HTTP 500');
    }
  });
});
