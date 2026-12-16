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

/**
 * WebGPU runtime (WASM) matched to @mlc-ai/web-llm 0.2.89's prebuilt record for
 * this model. `modelConfig.test.ts` asserts that this file name and source URL
 * still match the installed WebLLM package.
 */
export const MODEL_RUNTIME_FILE = 'Qwen3-4B-q4f16_1_cs1k-webgpu.wasm';
export const MODEL_RUNTIME_BYTES = 6_874_869;
export const MODEL_RUNTIME_SOURCE_URL =
  'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen3-4B-q4f16_1_cs1k-webgpu.wasm';
