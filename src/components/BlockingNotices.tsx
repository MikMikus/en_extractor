import type { ModelStatus } from '../model/checkModel';
import type { WebGpuStatus } from '../model/checkWebGpu';
import type { ModelDefinition } from '../model/modelConfig';

interface BlockingNoticesProps {
  model: ModelStatus;
  webGpu: WebGpuStatus;
  selectedModel: ModelDefinition;
  onRetry: () => void;
}

const VISIBLE_FILES = 6;

export function BlockingNotices({
  model,
  webGpu,
  selectedModel,
  onRetry,
}: BlockingNoticesProps) {
  const modelBlocked =
    model.state === 'missing' ||
    model.state === 'incomplete' ||
    model.state === 'error';
  const webGpuBlocked = webGpu.state === 'unavailable';

  if (!modelBlocked && !webGpuBlocked) {
    return null;
  }

  return (
    <section className="blockers" aria-labelledby="blockers-heading">
      <div className="section-heading">
        <p className="eyebrow eyebrow--accent">Setup needed</p>
        <h2 id="blockers-heading">The workspace is locked until these are resolved</h2>
      </div>

      <div className="blocker-list">
        {model.state === 'missing' && (
          <article className="blocker-card" role="alert">
            <div className="blocker-card__marker" aria-hidden="true">
              !
            </div>
            <div className="blocker-card__content">
              <h3>{selectedModel.displayName} is not downloaded</h3>
              <p>
                {selectedModel.displayName} is not included in the repository.
                The interface needs its files in this folder, relative to the
                project root:
              </p>
              <p className="path-chip">
                <code>{selectedModel.directory}/</code>
              </p>
              <ol className="setup-steps">
                <li>
                  Open a terminal in the project root and run{' '}
                  <code>{selectedModel.downloadCommand}</code>. The script
                  downloads the official <code>{selectedModel.id}</code> files
                  ({selectedModel.downloadSizeLabel}) into the folder above.
                </li>
                <li>
                  Prefer doing it manually? Download{' '}
                  <a
                    href={selectedModel.huggingFaceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selectedModel.id}
                  </a>{' '}
                  from Hugging Face and place its contents in the same folder.
                  Exact commands are in <code>README.md</code>.
                </li>
                <li>
                  Come back here and choose <strong>Check again</strong>.
                </li>
              </ol>
              <div className="blocker-card__actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={onRetry}
                >
                  Check again
                </button>
                <span className="blocker-card__hint">
                  Already downloaded? Make sure the files sit directly inside{' '}
                  <code>{selectedModel.directory}/</code>, not in a nested
                  folder.
                </span>
              </div>
            </div>
          </article>
        )}

        {model.state === 'incomplete' && (
          <article className="blocker-card" role="alert">
            <div className="blocker-card__marker" aria-hidden="true">
              !
            </div>
            <div className="blocker-card__content">
              <h3>The {selectedModel.displayName} installation is incomplete</h3>
              <p>
                Some files in <code>{selectedModel.directory}/</code> are
                missing or have an unexpected size. This usually means a
                download was interrupted or a file was placed in the wrong
                folder.
              </p>
              <MissingFiles files={model.missing} />
              <ol className="setup-steps">
                <li>
                  Run <code>{selectedModel.downloadCommand}</code> again. It
                  skips files that already have the correct size and fetches
                  the rest.
                </li>
                <li>
                  Then choose <strong>Check again</strong>.
                </li>
              </ol>
              <div className="blocker-card__actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={onRetry}
                >
                  Check again
                </button>
              </div>
            </div>
          </article>
        )}

        {model.state === 'error' && (
          <article className="blocker-card" role="alert">
            <div className="blocker-card__marker" aria-hidden="true">
              !
            </div>
            <div className="blocker-card__content">
              <h3>Could not verify the local model</h3>
              <p>
                The readiness check failed before it could finish. Check that
                the development or preview server is still running, then try
                again.
              </p>
              <p className="path-chip path-chip--error">
                <code>{model.message}</code>
              </p>
              <div className="blocker-card__actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={onRetry}
                >
                  Check again
                </button>
              </div>
            </div>
          </article>
        )}

        {webGpu.state === 'unavailable' && (
          <article className="blocker-card" role="alert">
            <div className="blocker-card__marker" aria-hidden="true">
              !
            </div>
            <div className="blocker-card__content">
              <h3>This browser cannot run WebGPU</h3>
              <p>{webGpuMessage(webGpu.reason)}</p>
              <ul className="plain-list">
                <li>
                  Open the app in a current version of Chrome or Edge on
                  desktop.
                </li>
                <li>
                  Enable hardware acceleration in the browser settings and
                  restart the browser.
                </li>
                <li>
                  Update the graphics drivers if the browser supports WebGPU but
                  finds no adapter.
                </li>
              </ul>
              <div className="blocker-card__actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={onRetry}
                >
                  Check again
                </button>
              </div>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}

function MissingFiles({ files }: { files: string[] }) {
  const visible = files.slice(0, VISIBLE_FILES);
  const remaining = files.length - visible.length;

  return (
    <div className="missing-files">
      <p>Missing or invalid files:</p>
      <ul>
        {visible.map((file) => (
          <li key={file}>
            <code>{file}</code>
          </li>
        ))}
        {remaining > 0 && (
          <li className="missing-files__more">
            and {remaining} more {remaining === 1 ? 'file' : 'files'}
          </li>
        )}
      </ul>
    </div>
  );
}

function webGpuMessage(reason: 'unsupported' | 'no-adapter' | 'error'): string {
  switch (reason) {
    case 'unsupported':
      return 'This browser does not expose the WebGPU API, which WebLLM needs to run the model locally.';
    case 'no-adapter':
      return 'The browser supports WebGPU, but no compatible graphics adapter is available on this device.';
    case 'error':
      return 'The browser reported an error while initialising WebGPU.';
  }
}
