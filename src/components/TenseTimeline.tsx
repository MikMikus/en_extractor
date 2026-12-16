import type { TenseFamily } from '../tense/taxonomy';
import type { TenseFragment } from '../tense/types';

const COLUMNS: Array<{
  id: TenseFamily;
  label: string;
  hint: string;
}> = [
  { id: 'past', label: 'Past', hint: 'What already happened' },
  { id: 'present', label: 'Present', hint: 'What is true now' },
  { id: 'future', label: 'Future', hint: 'What is still ahead' },
];

interface TenseTimelineProps {
  fragments: TenseFragment[] | null;
}

export function TenseTimeline({ fragments }: TenseTimelineProps) {
  return (
    <div className="tense-timeline">
      <div className="tense-timeline__axis" aria-hidden="true" />
      <div className="tense-timeline__grid">
        {COLUMNS.map((column) => {
          const matches =
            fragments?.filter((fragment) => fragment.family === column.id) ??
            [];

          return (
            <section
              key={column.id}
              className={`timeline-column timeline-column--${column.id}`}
              aria-label={`${column.label} tenses`}
            >
              <span className="timeline-column__dot" aria-hidden="true" />
              <h4 className="timeline-column__label">{column.label}</h4>
              <p className="timeline-column__hint">{column.hint}</p>

              <div className="timeline-column__items">
                {matches.map((fragment) => (
                  <article
                    key={`${fragment.range[0]}-${fragment.range[1]}-${fragment.tense}`}
                    className="fragment-card"
                  >
                    <p className="fragment-card__tense">{fragment.tense}</p>
                    <blockquote>{fragment.text}</blockquote>
                  </article>
                ))}

                {fragments !== null && matches.length === 0 && (
                  <p className="timeline-column__none">None found</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
