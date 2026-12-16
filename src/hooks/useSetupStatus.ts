import { useCallback, useEffect, useState } from 'react';
import { checkLocalModel, type ModelStatus } from '../model/checkModel';
import { checkWebGpu, type WebGpuStatus } from '../model/checkWebGpu';
import { MODEL_BASE_URL } from '../model/modelConfig';

export interface SetupStatus {
  model: ModelStatus;
  webGpu: WebGpuStatus;
  recheck: () => void;
}

/**
 * Runs the local prerequisite checks on mount and whenever `recheck` is
 * called. Each check can resolve independently so one slow probe never hides
 * the result of the other.
 */
export function useSetupStatus(): SetupStatus {
  const [model, setModel] = useState<ModelStatus>({ state: 'checking' });
  const [webGpu, setWebGpu] = useState<WebGpuStatus>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    checkLocalModel(MODEL_BASE_URL).then((result) => {
      if (!cancelled) {
        setModel(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    let cancelled = false;

    checkWebGpu().then((result) => {
      if (!cancelled) {
        setWebGpu(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const recheck = useCallback(() => {
    setModel({ state: 'checking' });
    setWebGpu({ state: 'checking' });
    setAttempt((current) => current + 1);
  }, []);

  return { model, webGpu, recheck };
}
