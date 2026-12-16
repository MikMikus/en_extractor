import { useState, type FormEvent } from 'react';

const EXAMPLE_TEXT =
  'Yesterday I walked to the station. I have waited there for twenty minutes, and I will call you when the train arrives.';

const TIMELINE_POINTS = [
  { id: 'past', label: 'Past', hint: 'What already happened' },
  { id: 'present', label: 'Present', hint: 'What is true now' },
  { id: 'future', label: 'Future', hint: 'What is still ahead' },
] as const;

export function TenseWorkspace() {
  const [text, setText] = useState('');
  const [showMilestoneNotice, setShowMilestoneNotice] = useState(false);

  const trimmedLength = text.trim().length;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmedLength === 0) {
      return;
    }
    setShowMilestoneNotice(true);
  }

  function handleTextChange(value: string) {
    setText(value);
    setShowMilestoneNotice(false);
  }

  return (
    <section className="workspace" aria-labelledby="workspace-heading">
      <div className="section-heading">
        <p className="eyebrow eyebrow--accent">Workspace</p>
        <h2 id="workspace-heading">Paste an English text</h2>
        <p className="section-intro">
          The finished app will break the text into fragments, name each tense
          and place it on the timeline below. The local engine is not connected
          in this foundation milestone yet.
        </p>
      </div>

      <div className="workspace-grid">
        <form className="editor-card" onSubmit={handleSubmit}>
          <div className="editor-card__header">
            <label htmlFor="source-text">English text</label>
            <button
              type="button"
              className="text-button"
              onClick={() => handleTextChange(EXAMPLE_TEXT)}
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
          />

          <div className="editor-card__footer">
            <span className="character-count" aria-live="polite">
              {text.length} {text.length === 1 ? 'character' : 'characters'}
            </span>
            <div className="editor-card__actions">
              {text.length > 0 && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => handleTextChange('')}
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="button button--primary"
                disabled={trimmedLength === 0}
              >
                Analyze text
              </button>
            </div>
          </div>
        </form>

        <aside className="timeline-card" aria-labelledby="timeline-heading">
          <div className="timeline-card__header">
            <p className="eyebrow">Result preview</p>
            <h3 id="timeline-heading">Tense timeline</h3>
          </div>

          <ol className="timeline" aria-label="Tense timeline from past to future">
            {TIMELINE_POINTS.map((point) => (
              <li key={point.id} className={`timeline__point timeline__point--${point.id}`}>
                <span className="timeline__dot" aria-hidden="true" />
                <span className="timeline__label">{point.label}</span>
                <span className="timeline__hint">{point.hint}</span>
              </li>
            ))}
          </ol>

          <div className="timeline-card__empty">
            <p className="timeline-card__empty-title">
              {showMilestoneNotice
                ? 'Waiting for the extraction engine'
                : 'No fragments to show yet'}
            </p>
            <p>
              {showMilestoneNotice
                ? 'Your text was not sent anywhere and was not analysed. Once the engine is connected, each fragment will be pinned between Past and Future.'
                : 'Analysed fragments will appear along this axis, grouped by tense family.'}
            </p>
          </div>
        </aside>
      </div>

      {showMilestoneNotice && (
        <div className="milestone-notice" role="status" aria-live="polite">
          <div className="milestone-notice__mark" aria-hidden="true">
            i
          </div>
          <div>
            <h3>Analysis is not connected yet</h3>
            <p>
              The local model and WebGPU checks passed, so the foundation is
              ready. This build does not run Qwen or extract tenses yet, and no
              result was generated for your text. The prompt and extraction
              pipeline are the next milestone.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
