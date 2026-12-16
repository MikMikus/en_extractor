export type WebGpuStatus =
  | { state: 'checking' }
  | { state: 'available' }
  | { state: 'unavailable'; reason: 'unsupported' | 'no-adapter' | 'error' };

/**
 * WebLLM needs WebGPU and a usable GPU adapter. Requesting the adapter is
 * enough for the readiness check; the device itself is only created when the
 * inference engine is initialised in a later milestone.
 */
export async function checkWebGpu(): Promise<WebGpuStatus> {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return { state: 'unavailable', reason: 'unsupported' };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { state: 'unavailable', reason: 'no-adapter' };
    }
    return { state: 'available' };
  } catch {
    return { state: 'unavailable', reason: 'error' };
  }
}
