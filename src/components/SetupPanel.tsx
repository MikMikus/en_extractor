import type { ModelStatus } from '../model/checkModel';
import type { WebGpuStatus } from '../model/checkWebGpu';
import { formatBytes } from '../utils/formatBytes';

interface SetupPanelProps {
  model: ModelStatus;
  webGpu: WebGpuStatus;
}

type Tone = 'checking' | 'ready' | 'warning' | 'error';

interface StatusCopy {
  tone: Tone;
  label: string;
  headline: string;
  detail: string;
}

function modelCopy(model: ModelStatus): StatusCopy {
  switch (model.state) {
    case 'checking':
      return {
        tone: 'checking',
        label: 'Checking',
        headline: 'Looking for local model files',
        detail: 'Probing the model directory and weight shards.',
      };
    case 'ready':
      return {
        tone: 'ready',
        label: 'Ready',
        headline: 'Qwen3 4B is installed locally',
        detail: `${model.fileCount} files verified · ${formatBytes(model.totalBytes)} of weights`,
      };
    case 'missing':
      return {
        tone: 'warning',
        label: 'Not installed',
        headline: 'No local model found',
        detail:
          'The model is not shipped with the project. Download it into the models folder.',
      };
    case 'incomplete':
      return {
        tone: 'warning',
        label: 'Incomplete',
        headline: 'The local model is incomplete',
        detail: `${model.missing.length} ${model.missing.length === 1 ? 'file is' : 'files are'} missing or have the wrong size.`,
      };
    case 'error':
      return {
        tone: 'error',
        label: 'Check failed',
        headline: 'Could not verify the local model',
        detail: model.message,
      };
  }
}

function webGpuCopy(webGpu: WebGpuStatus): StatusCopy {
  switch (webGpu.state) {
    case 'checking':
      return {
        tone: 'checking',
        label: 'Checking',
        headline: 'Looking for WebGPU',
        detail: 'Asking the browser for a compatible graphics adapter.',
      };
    case 'available':
      return {
        tone: 'ready',
        label: 'Available',
        headline: 'WebGPU is ready',
        detail: 'A compatible graphics adapter was found in this browser.',
      };
    case 'unavailable':
      return {
        tone: 'warning',
        label: 'Unavailable',
        headline: 'WebGPU is not available',
        detail:
          webGpu.reason === 'unsupported'
            ? 'This browser does not expose the WebGPU API.'
            : webGpu.reason === 'no-adapter'
              ? 'The browser supports WebGPU, but no compatible graphics adapter was found.'
              : 'The browser could not initialise WebGPU.',
      };
  }
}

export function SetupPanel({ model, webGpu }: SetupPanelProps) {
  const modelStatus = modelCopy(model);
  const webGpuStatus = webGpuCopy(webGpu);

  return (
    <section className="setup-panel" aria-labelledby="setup-heading">
      <div className="section-heading">
        <p className="eyebrow">Local setup</p>
        <h2 id="setup-heading">Two things must be ready before analysis</h2>
        <p className="section-intro">
          Nothing is uploaded. The model files are served from this project,
          and the browser does the computing on your own graphics card.
        </p>
      </div>

      <div className="status-grid">
        <StatusCard
          index="01"
          title="Local model"
          subtitle="Qwen3 4B · 4-bit weights"
          status={modelStatus}
        />
        <StatusCard
          index="02"
          title="Browser capability"
          subtitle="WebGPU graphics access"
          status={webGpuStatus}
        />
      </div>
    </section>
  );
}

interface StatusCardProps {
  index: string;
  title: string;
  subtitle: string;
  status: StatusCopy;
}

function StatusCard({ index, title, subtitle, status }: StatusCardProps) {
  return (
    <article className={`status-card status-card--${status.tone}`}>
      <div className="status-card__top">
        <span className="status-card__index">{index}</span>
        <span className={`status-pill status-pill--${status.tone}`}>
          <span className="status-pill__dot" aria-hidden="true" />
          {status.label}
        </span>
      </div>
      <div className="status-card__body">
        <p className="status-card__title">{title}</p>
        <p className="status-card__subtitle">{subtitle}</p>
        <h3>{status.headline}</h3>
        <p>{status.detail}</p>
      </div>
    </article>
  );
}
