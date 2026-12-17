import { useCallback, useEffect, useState } from 'react';
import { checkLocalModel, type ModelStatus } from '../model/checkModel';
import { checkWebGpu, type WebGpuStatus } from '../model/checkWebGpu';
import type { ModelDefinition } from '../model/modelConfig';

export interface SetupStatus {
  model: ModelStatus;
  webGpu: WebGpuStatus;
  recheck: () => void;
}

interface ModelCheckResult {
  modelId: string;
  status: ModelStatus;
}

/**
 * Runs the local prerequisite checks on mount, whenever `recheck` is called
 * and immediately whenever the selected model changes. Each check resolves
 * independently so one slow probe never hides the result of the other.
 */
export function useSetupStatus(modelDefinition: ModelDefinition): SetupStatus {
  const [modelResult, setModelResult] = useState<ModelCheckResult | null>(null);
  const [webGpu, setWebGpu] = useState<WebGpuStatus>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);

  // While a newly selected model has not finished its check, report
  // "checking" immediately instead of briefly showing the previous model's
  // status.
  const model: ModelStatus =
    modelResult?.modelId === modelDefinition.id
      ? modelResult.status
      : { state: 'checking' };

  useEffect(() => {
    let cancelled = false;

    checkLocalModel(modelDefinition).then((result) => {
      if (!cancelled) {
        setModelResult({ modelId: modelDefinition.id, status: result });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [modelDefinition, attempt]);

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
    setModelResult(null);
    setWebGpu({ state: 'checking' });
    setAttempt((current) => current + 1);
  }, []);

  return { model, webGpu, recheck };
}
