import { describe, expect, it } from 'vitest';
import { MODEL_DEFINITIONS } from '../model/modelConfig';
import { buildLocalAppConfig } from './modelEngine';

describe('buildLocalAppConfig', () => {
  for (const model of MODEL_DEFINITIONS) {
    it(`points WebLLM at the locally served ${model.id} weights and WASM runtime`, () => {
      const config = buildLocalAppConfig(model, 'http://localhost:5173');
      const record = config.model_list[0];

      expect(config.model_list).toHaveLength(1);
      expect(record?.model_id).toBe(model.id);
      expect(record?.model).toBe(
        `http://localhost:5173${model.baseUrl}/resolve/main/`,
      );
      expect(record?.model_lib).toBe(
        `http://localhost:5173${model.baseUrl}/${model.runtimeFile}`,
      );
      expect(record?.model_lib.startsWith('http://localhost:5173/')).toBe(true);
    });
  }
});
