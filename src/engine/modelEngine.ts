import {
  CreateMLCEngine,
  prebuiltAppConfig,
  type AppConfig,
  type MLCEngine,
  type ModelRecord,
} from '@mlc-ai/web-llm';
import type { ModelDefinition } from '../model/modelConfig';

let enginePromise: Promise<MLCEngine> | null = null;
let engineModelId: string | null = null;
let engineReady = false;
let unloadQueue: Promise<void> = Promise.resolve();

export interface EngineProgress {
  /** Fraction between 0 and 1 reported by WebLLM. */
  progress: number;
  /** Human-readable stage reported by WebLLM. */
  text: string;
}

/**
 * Builds a WebLLM app config that reads both the weights and the WASM runtime
 * from this app's own `/models` folder instead of Hugging Face / GitHub.
 */
export function buildLocalAppConfig(
  model: ModelDefinition,
  origin: string,
): AppConfig {
  const officialRecord = prebuiltAppConfig.model_list.find(
    (record) => record.model_id === model.id,
  );

  const localRecord: ModelRecord = {
    ...(officialRecord ?? {}),
    // WebLLM expects a Hugging Face style `/resolve/main/` model URL. The Vite
    // plugin maps that prefix to the flat folder downloaded into `models/`.
    model: new URL(`${model.baseUrl}/resolve/main/`, origin).href,
    model_id: model.id,
    model_lib: new URL(`${model.baseUrl}/${model.runtimeFile}`, origin).href,
  };

  return {
    model_list: [localRecord],
  };
}

export function isEngineReady(modelId: string): boolean {
  return engineReady && engineModelId === modelId;
}

/**
 * Releases the current engine and its GPU memory. Used when the user switches
 * to another model, so the two models are never kept resident together.
 * Unloads are queued so a new load can wait for the previous model to leave
 * the GPU before allocating memory.
 */
export function unloadLocalEngine(): Promise<void> {
  const pending = enginePromise;
  enginePromise = null;
  engineModelId = null;
  engineReady = false;

  unloadQueue = unloadQueue.then(async () => {
    if (pending === null) {
      return;
    }

    try {
      const engine = await pending;
      await engine.unload();
    } catch {
      // A failed load has nothing to unload.
    }
  });

  return unloadQueue;
}

/**
 * Lazily creates the single WebLLM engine used by the page. The first call
 * loads weights into the browser cache and GPU memory; later calls for the
 * same model reuse the engine. Asking for a different model unloads the
 * previous one first.
 */
export async function loadLocalEngine(
  model: ModelDefinition,
  onProgress?: (progress: EngineProgress) => void,
): Promise<MLCEngine> {
  if (engineModelId !== null && engineModelId !== model.id) {
    void unloadLocalEngine();
  }

  // An earlier model switch may still be releasing GPU memory.
  await unloadQueue;

  if (enginePromise === null) {
    engineModelId = model.id;
    engineReady = false;
    enginePromise = CreateMLCEngine(model.id, {
      appConfig: buildLocalAppConfig(model, window.location.origin),
      initProgressCallback: (report) => {
        onProgress?.({ progress: report.progress, text: report.text });
      },
    })
      .then((engine) => {
        engineReady = true;
        return engine;
      })
      .catch((error: unknown) => {
        enginePromise = null;
        engineModelId = null;
        engineReady = false;
        throw error;
      });
  }

  return enginePromise;
}
