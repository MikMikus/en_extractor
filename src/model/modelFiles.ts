export interface ModelShard {
  /** File name inside the model directory, for example `params_shard_0.bin`. */
  path: string;
  /** Expected size in bytes, taken from `ndarray-cache.json`. */
  bytes: number;
}

export interface ModelManifest {
  shards: ModelShard[];
  totalBytes: number;
}

/**
 * Reads the weight file list from an MLC `ndarray-cache.json` document.
 *
 * Only the fields needed for the presence check are read. Malformed manifests
 * throw an error so that the UI can report a broken installation instead of
 * silently treating it as complete.
 */
export function parseModelManifest(value: unknown): ModelManifest {
  if (!isRecord(value) || !Array.isArray(value.records)) {
    throw new Error('ndarray-cache.json does not contain a "records" array.');
  }

  const shards = new Map<string, number>();

  for (const [index, entry] of value.records.entries()) {
    if (!isRecord(entry)) {
      throw new Error(`ndarray-cache.json record ${index} is not an object.`);
    }

    const { dataPath, nbytes } = entry;

    if (typeof dataPath !== 'string' || dataPath.length === 0) {
      throw new Error(
        `ndarray-cache.json record ${index} is missing a valid "dataPath".`,
      );
    }

    if (
      typeof nbytes !== 'number' ||
      !Number.isFinite(nbytes) ||
      nbytes < 0
    ) {
      throw new Error(
        `ndarray-cache.json record ${index} is missing a valid "nbytes".`,
      );
    }

    if (dataPath.includes('..') || dataPath.startsWith('/')) {
      throw new Error(
        `ndarray-cache.json record ${index} contains an unsafe path.`,
      );
    }

    const existing = shards.get(dataPath);
    if (existing !== undefined && existing !== nbytes) {
      throw new Error(
        `ndarray-cache.json lists conflicting sizes for "${dataPath}".`,
      );
    }

    shards.set(dataPath, nbytes);
  }

  if (shards.size === 0) {
    throw new Error('ndarray-cache.json does not list any weight files.');
  }

  const shardList = [...shards].map(([path, bytes]) => ({ path, bytes }));

  return {
    shards: shardList,
    totalBytes: shardList.reduce((sum, shard) => sum + shard.bytes, 0),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
