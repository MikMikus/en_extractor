import {
  DEFAULT_MODEL_ID,
  getModelDefinition,
  type ModelDefinition,
} from './modelConfig';

const STORAGE_KEY = 'en-extractor:selected-model';

/**
 * Reads the model chosen on a previous visit. Unknown or malformed values
 * fall back to the default model; storage failures (private mode, disabled
 * storage) are non-fatal.
 */
export function readSelectedModelId(): string {
  try {
    return getModelDefinition(window.localStorage.getItem(STORAGE_KEY)).id;
  } catch {
    return DEFAULT_MODEL_ID;
  }
}

export function saveSelectedModelId(model: ModelDefinition): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, model.id);
  } catch {
    // The selection still works for this session without persistent storage.
  }
}
