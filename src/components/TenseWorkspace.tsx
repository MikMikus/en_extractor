import { useEffect, useState, type FormEvent } from 'react';
import {
  isEngineReady,
  loadLocalEngine,
} from '../engine/modelEngine';
import type { ModelDefinition } from '../model/modelConfig';
import { analyzeText } from '../tense/analyze';
import { MAX_INPUT_CHARS } from '../tense/prompt';
import type { TenseFragment } from '../tense/types';
import { AnnotatedText } from './AnnotatedText';
import { TenseTimeline } from './TenseTimeline';

const EXAMPLE_TEXT =
  'Yesterday I walked to the station. I have waited there for twenty minutes, and I will call you when the train arrives.';

type RunState =
  | { status: 'idle' }
  | { status: 'loading-model'; progress: number; text: string }
  | { status: 'analyzing' }
  | { status: 'success'; fragments: TenseFragment[]; sourceText: string }
  | { status: 'error'; stage: 'model' | 'analysis'; message: string };

interface TenseWorkspaceProps {
  model: ModelDefinition;
  text: string;
  onTextChange: (value: string) => void;
  onBusyChange: (busy: boolean) => void;
}

export function TenseWorkspace({
  model,
  text,
  onTextChange,
  onBusyChange,
}: TenseWorkspaceProps) {
  const [run, setRun] = useState<RunState>({ status: 'idle' });

  const trimmedLength = text.trim().length;
  const busy = run.status === 'loading-model' || run.status === 'analyzing';

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (trimmedLength === 0 || busy) {
      return;
    }

    void runAnalysis(text);
  }

  async function runAnalysis(input: string) {
    let stage: 'model' | 'analysis' = 'analysis';

    try {
      let engine;

      if (isEngineReady(model.id)) {
        setRun({ status: 'analyzing' });
        engine = await loadLocalEngine(model);
      } else {
        stage = 'model';
        setRun({
          status: 'loading-model',
          progress: 0,
          text: `Preparing ${model.displayName} for local inference…`,
        });
        engine = await loadLocalEngine(model, (progress) => {
          setRun({
            status: 'loading-model',
            progress: progress.progress,
            text: progress.text,
          });
        });
        stage = 'analysis';
        setRun({ status: 'analyzing' });
      }

      const fragments = await analyzeText(engine, input);
      setRun({ status: 'success', fragments, sourceText: input });
    } catch (error) {
      setRun({
        status: 'error',
        stage,
        message:
          error instanceof Error
            ? error.message
            : 'An unexpected error stopped the analysis.',
      });
    }
  }

  function handleTextChange(value: string) {
    onTextChange(value);
    if (run.status !== 'idle') {
      setRun({ status: 'idle' });
    }
  }

  const actionLabel =
    run.status === 'loading-model'
      ? 'Loading model…'
      : run.status === 'analyzing'
        ? 'Analyzing…'
        : 'Analyze text';

  return (
    <section className="workspace" aria-labelledby="workspace-heading">
      <div className="section-heading">
        <p className="eyebrow eyebrow--accent">Workspace</p>
        <h2 id="workspace-heading">Paste an English text</h2>
        <p className="section-intro">
          {model.displayName} reads the text locally, finds every finite verb
          group and places it on the timeline below. Your first analysis with a
          model loads it into GPU memory; later runs reuse it.
        </p>
      </div>

      <div className="workspace-grid">
        <form
          className="editor-card"
          onSubmit={handleSubmit}
          aria-busy={busy}
        >
          <div className="editor-card__header">
            <label htmlFor="source-text">English text</label>
            <button
              type="button"
              className="text-button"
              onClick={() => handleTextChange(EXAMPLE_TEXT)}
              disabled={busy}
            >
              Use an example
            </button>
          </div>

          <textarea
            id="source-text"
            className="editor-card__textarea"
            value={text}
            onChange={(event) => handleTextChange(event.target.value)}
            placeholder="Type or paste a few English sentences here…"
            spellCheck="true"
            rows={10}
            maxLength={MAX_INPUT_CHARS}
            disabled={busy}
          />

          <div className="editor-card__footer">
            <span className="character-count" aria-live="polite">
              {text.length.toLocaleString('en-US')} /{' '}
              {MAX_INPUT_CHARS.toLocaleString('en-US')} characters
            </span>
            <div className="editor-card__actions">
              {text.length > 0 && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => handleTextChange('')}
                  disabled={busy}
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="button button--primary"
                disabled={trimmedLength === 0 || busy}
              >
                {actionLabel}
              </button>
            </div>
          </div>
        </form>

        <aside className="timeline-card" aria-labelledby="timeline-heading">
          <div className="timeline-card__header">
            <p className="eyebrow">Result</p>
            <h3 id="timeline-heading">Tense timeline</h3>
          </div>

          <TenseTimeline
            fragments={run.status === 'success' ? run.fragments : null}
          />

          {run.status !== 'success' && (
            <div className="timeline-card__empty">
              <p className="timeline-card__empty-title">
                {busy ? 'Analysis in progress' : 'No fragments to show yet'}
              </p>
              <p>
                {busy
                  ? 'Extracted clauses will appear under Past, Present or Future as soon as the model finishes.'
                  : 'Once you analyse a text, each finite verb group will appear under its tense family.'}
              </p>
            </div>
          )}
        </aside>
      </div>

      {(run.status === 'loading-model' ||
        run.status === 'analyzing' ||
        run.status === 'error') && (
        <div
          className={`run-status run-status--${run.status}`}
          role={run.status === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {run.status !== 'error' && (
            <span className="spinner" aria-hidden="true" />
          )}

          <div className="run-status__body">
            {run.status === 'loading-model' && (
              <>
                <h3>Loading {model.displayName} in your browser</h3>
                <p>
                  The first run copies the model into browser cache and GPU
                  memory. This can take a minute; later analyses start almost
                  immediately.
                </p>
                <ProgressBar progress={run.progress} />
                <p className="run-status__detail">{run.text}</p>
              </>
            )}

            {run.status === 'analyzing' && (
              <>
                <h3>Analysing your text</h3>
                <p>
                  {model.displayName} is finding finite verb groups and
                  assigning tenses through a schema-constrained JSON response.
                  This can take a few seconds on the first run.
                </p>
                <ProgressBar />
              </>
            )}

            {run.status === 'error' && (
              <>
                <h3>
                  {run.stage === 'model'
                    ? 'The local model could not be loaded'
                    : 'The text could not be analysed'}
                </h3>
                <p>{run.message}</p>
                <p className="run-status__hint">
                  Check that <code>{model.directory}/</code> is complete, then
                  try again. If the model was running out of GPU memory, close
                  other GPU-heavy tabs or try the other model in the selector
                  above. You can also restart the browser.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {run.status === 'success' && (
        <AnnotatedText sourceText={run.sourceText} fragments={run.fragments} />
      )}
    </section>
  );
}

function ProgressBar({ progress }: { progress?: number }) {
  const determinate = typeof progress === 'number';
  const percent = determinate
    ? Math.round(Math.min(1, Math.max(0, progress)) * 100)
    : null;

  return (
    <div
      className={`progress${determinate ? '' : ' progress--indeterminate'}`}
      role="progressbar"
      aria-label={determinate ? 'Model loading progress' : 'Analysis progress'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent ?? undefined}
    >
      <span
        className="progress__bar"
        style={percent === null ? undefined : { width: `${percent}%` }}
      />
    </div>
  );
}
