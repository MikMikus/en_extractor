/**
 * Single source of truth for the locally served models.
 *
 * The weights are not part of this repository. `npm run model:download`
 * places the default model under `models/<model id>/`, and
 * `npm run model:download:1.7b` fetches the smaller alternative.
 */
export interface ModelDefinition {
  id: string;
  displayName: string;
  repository: string;
  huggingFaceUrl: string;
  /** Folder relative to the project root, shown to the user in setup messages. */
  directory: string;
  /** URL where Vite exposes the model folder during dev and preview. */
  baseUrl: string;
  /** WebGPU runtime (WASM) matched to the installed WebLLM prebuilt record. */
  runtimeFile: string;
  runtimeBytes: number;
  runtimeSourceUrl: string;
  /** Approximate GPU memory reported by WebLLM for the prebuilt record. */
  vramRequiredMB: number;
  /** Human-readable download size used in setup instructions. */
  downloadSizeLabel: string;
  /** Command the user can run to install this model. */
  downloadCommand: string;
  /** Short trade-off description shown next to the selector. */
  summary: string;
}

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

function defineModel(
  model: Omit<ModelDefinition, 'huggingFaceUrl' | 'directory' | 'baseUrl'>,
): ModelDefinition {
  return {
    ...model,
    huggingFaceUrl: `https://huggingface.co/${model.repository}`,
    directory: `models/${model.id}`,
    baseUrl: `/models/${model.id}`,
  };
}

/** The first entry is also the default shown after a fresh install. */
export const MODEL_DEFINITIONS: readonly ModelDefinition[] = [
  defineModel({
    id: 'Qwen3-4B-q4f16_1-MLC',
    displayName: 'Qwen3 4B',
    repository: 'mlc-ai/Qwen3-4B-q4f16_1-MLC',
    runtimeFile: 'Qwen3-4B-q4f16_1_cs1k-webgpu.wasm',
    runtimeBytes: 6_874_869,
    runtimeSourceUrl:
      'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen3-4B-q4f16_1_cs1k-webgpu.wasm',
    vramRequiredMB: 3431.59,
    downloadSizeLabel: 'about 2.3 GB',
    downloadCommand: 'npm run model:download',
    summary: 'Best quality · about 3.4 GB of GPU memory',
  }),
  defineModel({
    id: 'Qwen3-1.7B-q4f16_1-MLC',
    displayName: 'Qwen3 1.7B',
    repository: 'mlc-ai/Qwen3-1.7B-q4f16_1-MLC',
    runtimeFile: 'Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm',
    runtimeBytes: 6_589_747,
    runtimeSourceUrl:
      'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm',
    vramRequiredMB: 2036.66,
    downloadSizeLabel: 'about 1.0 GB',
    downloadCommand: 'npm run model:download:1.7b',
    summary: 'Lighter · about 2.0 GB of GPU memory',
  }),
];

const DEFAULT_MODEL = MODEL_DEFINITIONS[0] as ModelDefinition;

export const DEFAULT_MODEL_ID = DEFAULT_MODEL.id;

/**
 * Resolves a model id to its definition. Unknown or missing ids fall back to
 * the default model so that a stale `localStorage` value cannot break the app.
 */
export function getModelDefinition(id: string | null | undefined): ModelDefinition {
  return MODEL_DEFINITIONS.find((model) => model.id === id) ?? DEFAULT_MODEL;
}
