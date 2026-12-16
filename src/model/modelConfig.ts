/**
 * Single source of truth for the locally served model.
 *
 * The weights are not part of this repository. `npm run model:download`
 * places them under `models/Qwen3-4B-q4f16_1-MLC/`.
 */
export const MODEL_ID = 'Qwen3-4B-q4f16_1-MLC';
export const MODEL_DISPLAY_NAME = 'Qwen3 4B';
export const MODEL_REPOSITORY = 'mlc-ai/Qwen3-4B-q4f16_1-MLC';
export const MODEL_HUGGING_FACE_URL = `https://huggingface.co/${MODEL_REPOSITORY}`;

/** Folder relative to the project root, shown to the user in setup messages. */
export const MODEL_DIRECTORY = `models/${MODEL_ID}`;

/** URL where Vite exposes the model folder during dev and preview. */
export const MODEL_BASE_URL = `/models/${MODEL_ID}`;

/** Metadata files fetched and parsed during the readiness check. */
export const MODEL_METADATA_FILES = [
  'mlc-chat-config.json',
  'ndarray-cache.json',
] as const;

/** Tokenizer assets required by WebLLM in addition to the weight shards. */
export const MODEL_TOKENIZER_FILES = [
  'tokenizer.json',
  'tokenizer_config.json',
  'vocab.json',
  'merges.txt',
] as const;
