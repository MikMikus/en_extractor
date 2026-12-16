import { describe, expect, it } from 'vitest';
import { parseModelManifest } from './modelFiles';

describe('parseModelManifest', () => {
  it('collects unique shard paths and total size', () => {
    const manifest = parseModelManifest({
      records: [
        { dataPath: 'params_shard_0.bin', nbytes: 100 },
        { dataPath: 'params_shard_1.bin', nbytes: 250 },
        { dataPath: 'params_shard_1.bin', nbytes: 250 },
      ],
    });

    expect(manifest).toEqual({
      shards: [
        { path: 'params_shard_0.bin', bytes: 100 },
        { path: 'params_shard_1.bin', bytes: 250 },
      ],
      totalBytes: 350,
    });
  });

  it('rejects a document without a records array', () => {
    expect(() => parseModelManifest({})).toThrow(/records/);
    expect(() => parseModelManifest(null)).toThrow(/records/);
  });

  it('rejects records without a valid path or size', () => {
    expect(() =>
      parseModelManifest({ records: [{ nbytes: 10 }] }),
    ).toThrow(/dataPath/);
    expect(() =>
      parseModelManifest({ records: [{ dataPath: 'shard.bin' }] }),
    ).toThrow(/nbytes/);
    expect(() =>
      parseModelManifest({
        records: [{ dataPath: 'shard.bin', nbytes: Number.NaN }],
      }),
    ).toThrow(/nbytes/);
  });

  it('rejects unsafe paths and conflicting sizes', () => {
    expect(() =>
      parseModelManifest({
        records: [{ dataPath: '../outside.bin', nbytes: 1 }],
      }),
    ).toThrow(/unsafe path/);
    expect(() =>
      parseModelManifest({
        records: [
          { dataPath: 'shard.bin', nbytes: 1 },
          { dataPath: 'shard.bin', nbytes: 2 },
        ],
      }),
    ).toThrow(/conflicting sizes/);
  });

  it('rejects an empty shard list', () => {
    expect(() => parseModelManifest({ records: [] })).toThrow(
      /does not list any weight files/,
    );
  });
});
