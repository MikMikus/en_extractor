import { prebuiltAppConfig } from '@mlc-ai/web-llm';
import { describe, expect, it } from 'vitest';
import {
  MODEL_RUNTIME_FILE,
  MODEL_RUNTIME_SOURCE_URL,
  MODEL_ID,
} from './modelConfig';

describe('model runtime configuration', () => {
  it('stays in sync with the installed WebLLM prebuilt record', () => {
    const record = prebuiltAppConfig.model_list.find(
      (candidate) => candidate.model_id === MODEL_ID,
    );

    expect(record).toBeDefined();
    expect(record?.model_lib).toBe(MODEL_RUNTIME_SOURCE_URL);
    expect(record?.model_lib.endsWith(`/${MODEL_RUNTIME_FILE}`)).toBe(true);
  });
});
