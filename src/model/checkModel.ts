import {
  MODEL_METADATA_FILES,
  MODEL_TOKENIZER_FILES,
  type ModelDefinition,
} from './modelConfig';
import { parseModelManifest, type ModelManifest } from './modelFiles';

export type ModelStatus =
  | { state: 'checking' }
  | { state: 'ready'; fileCount: number; totalBytes: number }
  | { state: 'missing'; missing: string[] }
  | { state: 'incomplete'; missing: string[] }
  | { state: 'error'; message: string };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const MISSING_STATUSES = new Set([404, 410]);

/**
 * Checks whether the selected local model can be served at its `/models` URL.
 *
 * The check is deliberately cheap: metadata files are downloaded, but weight
 * shards, tokenizer files and the chosen model's WASM runtime are only probed
 * with HEAD requests. A missing config means the model is not installed;
 * missing shards next to a present config mean the installation is incomplete.
 */
export async function checkLocalModel(
  model: ModelDefinition,
  fetchFn: FetchLike = fetch,
): Promise<ModelStatus> {
  try {
    const baseUrl = model.baseUrl;
    const [config, ndarrayCache] = await Promise.all([
      fetchText(fetchFn, joinUrl(baseUrl, MODEL_METADATA_FILES[0])),
      fetchText(fetchFn, joinUrl(baseUrl, MODEL_METADATA_FILES[1])),
    ]);

    if (config === null && ndarrayCache === null) {
      return {
        state: 'missing',
        missing: [...MODEL_METADATA_FILES],
      };
    }

    const missing: string[] = [];

    if (config === null) {
      missing.push(MODEL_METADATA_FILES[0]);
    }

    let manifest: ModelManifest | null = null;

    if (ndarrayCache === null) {
      missing.push(MODEL_METADATA_FILES[1]);
    } else {
      let parsed: unknown;
      try {
        parsed = JSON.parse(stripBom(ndarrayCache));
      } catch {
        throw new Error('ndarray-cache.json is not valid JSON.');
      }
      manifest = parseModelManifest(parsed);
    }

    const runtimeAndTokenizerChecks: Array<{
      path: string;
      bytes?: number;
    }> = [
      ...MODEL_TOKENIZER_FILES.map((path) => ({ path })),
      { path: model.runtimeFile, bytes: model.runtimeBytes },
    ];

    const checks: Array<() => Promise<string | null>> =
      runtimeAndTokenizerChecks.map((file) => async () =>
        (await probeFile(fetchFn, joinUrl(baseUrl, file.path), file.bytes)) ===
        'ok'
          ? null
          : file.path,
      );

    if (manifest !== null) {
      for (const shard of manifest.shards) {
        checks.push(
          async () =>
            (await probeFile(
              fetchFn,
              joinUrl(baseUrl, shard.path),
              shard.bytes,
            )) === 'ok'
              ? null
              : shard.path,
        );
      }
    }

    const results = await mapWithConcurrency(checks, 8);
    const missingFiles = [
      ...missing,
      ...results.filter((file): file is string => file !== null),
    ];

    if (missingFiles.length > 0 || manifest === null) {
      return {
        state: 'incomplete',
        missing: unique(missingFiles),
      };
    }

    return {
      state: 'ready',
      fileCount:
        MODEL_METADATA_FILES.length +
        runtimeAndTokenizerChecks.length +
        manifest.shards.length,
      totalBytes: manifest.totalBytes,
    };
  } catch (error) {
    return {
      state: 'error',
      message:
        error instanceof Error
          ? error.message
          : 'The local model could not be checked.',
    };
  }
}

async function fetchText(
  fetchFn: FetchLike,
  url: string,
): Promise<string | null> {
  const response = await fetchFn(url, { cache: 'no-store' });

  if (MISSING_STATUSES.has(response.status)) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Request for ${url} failed with HTTP ${response.status}.`);
  }

  return response.text();
}

type ProbeResult = 'ok' | 'missing' | 'mismatch';

async function probeFile(
  fetchFn: FetchLike,
  url: string,
  expectedBytes?: number,
): Promise<ProbeResult> {
  const response = await fetchFn(url, {
    method: 'HEAD',
    cache: 'no-store',
  });

  if (MISSING_STATUSES.has(response.status)) {
    return 'missing';
  }

  if (!response.ok) {
    throw new Error(`Request for ${url} failed with HTTP ${response.status}.`);
  }

  if (expectedBytes !== undefined) {
    const contentLength = response.headers.get('content-length');
    if (contentLength !== null) {
      const actualBytes = Number(contentLength);
      if (
        Number.isFinite(actualBytes) &&
        actualBytes > 0 &&
        actualBytes !== expectedBytes
      ) {
        return 'mismatch';
      }
    }
  }

  return 'ok';
}

function joinUrl(baseUrl: string, file: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${file}`;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

async function mapWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  limit: number,
): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < tasks.length) {
      const current = nextIndex;
      nextIndex += 1;
      const task = tasks[current];
      if (task !== undefined) {
        results[current] = await task();
      }
    }
  }

  const workerCount = Math.min(limit, tasks.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}
