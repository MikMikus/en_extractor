import {
  CreateMLCEngine,
  prebuiltAppConfig,
  type AppConfig,
  type MLCEngine,
  type ModelRecord,
} from '@mlc-ai/web-llm';
import {
  MODEL_BASE_URL,
  MODEL_ID,
  MODEL_RUNTIME_FILE,
} from '../model/modelConfig';

let enginePromise: Promise<MLCEngine> | null = null;
let engineReady = false;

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
export function buildLocalAppConfig(origin: string): AppConfig {
  const officialRecord = prebuiltAppConfig.model_list.find(
    (record) => record.model_id === MODEL_ID,
  );

  const localRecord: ModelRecord = {
    ...(officialRecord ?? {}),
    // WebLLM expects a Hugging Face style `/resolve/main/` model URL. The Vite
    // plugin maps that prefix to the flat folder downloaded into `models/`.
    model: new URL(`${MODEL_BASE_URL}/resolve/main/`, origin).href,
    model_id: MODEL_ID,
    model_lib: new URL(`${MODEL_BASE_URL}/${MODEL_RUNTIME_FILE}`, origin)
      .href,
  };

  return {
    model_list: [localRecord],
  };
}

export function isEngineReady(): boolean {
  return engineReady;
}

/**
 * Lazily creates the single WebLLM engine used by the page. The first call
 * loads weights into the browser cache and GPU memory; later calls reuse the
 * same engine instance.
 */
export function loadLocalEngine(
  onProgress?: (progress: EngineProgress) => void,
): Promise<MLCEngine> {
  if (enginePromise === null) {
    enginePromise = CreateMLCEngine(MODEL_ID, {
      appConfig: buildLocalAppConfig(window.location.origin),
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
        engineReady = false;
        throw error;
      });
  }

  return enginePromise;
}
