import { describe, expect, it } from 'vitest';
import {
  MODEL_BASE_URL,
  MODEL_ID,
  MODEL_RUNTIME_FILE,
} from '../model/modelConfig';
import { buildLocalAppConfig } from './modelEngine';

describe('buildLocalAppConfig', () => {
  it('points WebLLM at the locally served weights and WASM runtime', () => {
    const config = buildLocalAppConfig('http://localhost:5173');
    const record = config.model_list[0];

    expect(config.model_list).toHaveLength(1);
    expect(record?.model_id).toBe(MODEL_ID);
    expect(record?.model).toBe(
      `http://localhost:5173${MODEL_BASE_URL}/resolve/main/`,
    );
    expect(record?.model_lib).toBe(
      `http://localhost:5173${MODEL_BASE_URL}/${MODEL_RUNTIME_FILE}`,
    );
    expect(record?.model_lib.startsWith('http://localhost:5173/')).toBe(true);
  });
});
