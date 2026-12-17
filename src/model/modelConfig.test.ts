import { prebuiltAppConfig } from '@mlc-ai/web-llm';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MODEL_ID,
  getModelDefinition,
  MODEL_DEFINITIONS,
} from './modelConfig';

describe('model runtime configuration', () => {
  it('offers the 4B and 1.7B models with 4B as the default', () => {
    expect(MODEL_DEFINITIONS.map((model) => model.id)).toEqual([
      'Qwen3-4B-q4f16_1-MLC',
      'Qwen3-1.7B-q4f16_1-MLC',
    ]);
    expect(DEFAULT_MODEL_ID).toBe('Qwen3-4B-q4f16_1-MLC');
  });

  for (const model of MODEL_DEFINITIONS) {
    it(`keeps ${model.id} in sync with the installed WebLLM prebuilt record`, () => {
      const record = prebuiltAppConfig.model_list.find(
        (candidate) => candidate.model_id === model.id,
      );

      expect(record).toBeDefined();
      expect(record?.model_lib).toBe(model.runtimeSourceUrl);
      expect(record?.model_lib.endsWith(`/${model.runtimeFile}`)).toBe(true);
      expect(record?.vram_required_MB).toBe(model.vramRequiredMB);

      const fromConfig = getModelDefinition(model.id);
      expect(fromConfig.repository).toBe(`mlc-ai/${model.id}`);
      expect(fromConfig.directory).toBe(`models/${model.id}`);
      expect(fromConfig.baseUrl).toBe(`/models/${model.id}`);
    });
  }

  it('falls back to the default when a stored id is unknown', () => {
    expect(getModelDefinition('unknown-model').id).toBe(DEFAULT_MODEL_ID);
    expect(getModelDefinition(null).id).toBe(DEFAULT_MODEL_ID);
  });
});
