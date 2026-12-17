import { useState } from 'react';
import { BlockingNotices } from './components/BlockingNotices';
import { SetupPanel } from './components/SetupPanel';
import { TenseWorkspace } from './components/TenseWorkspace';
import { unloadLocalEngine } from './engine/modelEngine';
import { useSetupStatus } from './hooks/useSetupStatus';
import {
  getModelDefinition,
  type ModelDefinition,
} from './model/modelConfig';
import {
  readSelectedModelId,
  saveSelectedModelId,
} from './model/modelSelection';

type OverallState = 'checking' | 'blocked' | 'ready';

function getOverallState(
  model: ReturnType<typeof useSetupStatus>['model'],
  webGpu: ReturnType<typeof useSetupStatus>['webGpu'],
): OverallState {
  if (model.state === 'checking' || webGpu.state === 'checking') {
    return 'checking';
  }
  if (model.state === 'ready' && webGpu.state === 'available') {
    return 'ready';
  }
  return 'blocked';
}

const OVERALL_COPY: Record<OverallState, string> = {
  checking: 'Checking local setup',
  blocked: 'Setup needed',
  ready: 'Ready to analyze',
};

export default function App() {
  const [selectedModelId, setSelectedModelId] = useState(readSelectedModelId);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [text, setText] = useState('');
  const selectedModel = getModelDefinition(selectedModelId);

  const { model, webGpu, recheck } = useSetupStatus(selectedModel);
  const overall = getOverallState(model, webGpu);
  const workspaceReady = overall === 'ready';

  function handleModelChange(model: ModelDefinition) {
    if (model.id === selectedModel.id) {
      return;
    }

    setSelectedModelId(model.id);
    saveSelectedModelId(model);
    // Switching models frees the previous model's GPU memory. The readiness
    // check for the new model starts immediately through `useSetupStatus`.
    void unloadLocalEngine();
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="English Tense Extractor home">
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" role="presentation">
              <path d="M6 16h20" />
              <circle cx="7" cy="16" r="2.6" />
              <circle cx="16" cy="16" r="2.6" />
              <circle cx="25" cy="16" r="2.6" />
            </svg>
          </span>
          <span className="brand__text">
            <strong>English Tense Extractor</strong>
            <span>Local grammar analysis</span>
          </span>
        </a>

        <div className="header-meta">
          <span className={`header-status header-status--${overall}`}>
            <span className="status-pill__dot" aria-hidden="true" />
            {OVERALL_COPY[overall]}
          </span>
          <span className="privacy-note">Stays on this device</span>
        </div>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-heading">
          <div className="hero__copy">
            <p className="eyebrow">A tense-aware reading companion</p>
            <h1 id="hero-heading">
              See where every sentence sits <em>{'in\u00a0time.'}</em>
            </h1>
            <p className="hero__lead">
              Paste an English text and the app splits it into fragments,
              names each grammatical tense and pins it to a timeline from past
              through present to future. The model runs locally in your
              browser.
            </p>
            <ul className="hero__facts" aria-label="Key facts">
              <li>{selectedModel.displayName} in your browser</li>
              <li>WebGPU powered</li>
              <li>No account, no upload</li>
            </ul>
          </div>

          <figure
            className="hero-preview"
            aria-label="Illustration of how analyzed fragments will appear on a timeline"
          >
            <div className="hero-preview__top">
              <span>How the result will read</span>
              <span className="hero-preview__tag">Illustration</span>
            </div>
            <blockquote>
              “Yesterday I walked to the station. I have waited there for twenty
              minutes, and I will call you when the train arrives.”
            </blockquote>
            <div className="hero-preview__rail">
              <div className="hero-fragment hero-fragment--past">
                <span className="hero-fragment__family">Past</span>
                <strong>I walked</strong>
                <span className="hero-fragment__tense">Past Simple</span>
              </div>
              <div className="hero-fragment hero-fragment--present">
                <span className="hero-fragment__family">Present</span>
                <strong>I have waited</strong>
                <span className="hero-fragment__tense">Present Perfect</span>
              </div>
              <div className="hero-fragment hero-fragment--future">
                <span className="hero-fragment__family">Future</span>
                <strong>I will call</strong>
                <span className="hero-fragment__tense">Future Simple</span>
              </div>
            </div>
            <figcaption>
              Illustrative output for the example text, produced by the
              selected local model in the workspace below.
            </figcaption>
          </figure>
        </section>

        <div id="setup">
          <SetupPanel
            model={model}
            webGpu={webGpu}
            selectedModel={selectedModel}
            onModelChange={handleModelChange}
            selectionDisabled={workspaceBusy}
          />
        </div>

        {overall === 'checking' && (
          <p className="checking-note" role="status">
            <span className="spinner" aria-hidden="true" />
            Checking the local model files and WebGPU availability…
          </p>
        )}

        <BlockingNotices
          model={model}
          webGpu={webGpu}
          selectedModel={selectedModel}
          onRetry={recheck}
        />

        {workspaceReady && (
          <TenseWorkspace
            model={selectedModel}
            text={text}
            onTextChange={setText}
            onBusyChange={setWorkspaceBusy}
          />
        )}
      </main>

      <footer className="site-footer">
        <p>
          <strong>English Tense Extractor</strong> · Local-first ·{' '}
          {selectedModel.displayName}
        </p>
        <p>
          Model files are read from <code>models/</code>. Your text never leaves
          this browser.
        </p>
      </footer>
    </div>
  );
}
