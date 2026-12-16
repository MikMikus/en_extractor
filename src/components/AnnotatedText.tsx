import type { ReactNode } from 'react';
import type { TenseFragment } from '../tense/types';

interface AnnotatedTextProps {
  sourceText: string;
  fragments: TenseFragment[];
}

export function AnnotatedText({ sourceText, fragments }: AnnotatedTextProps) {
  const nodes: ReactNode[] = [];
  let cursor = 0;

  fragments.forEach((fragment, index) => {
    const [start, end] = fragment.range;

    if (start > cursor) {
      nodes.push(
        <span key={`plain-${cursor}-${start}`}>
          {sourceText.slice(cursor, start)}
        </span>,
      );
    }

    nodes.push(
      <mark
        key={`fragment-${start}-${end}-${index}`}
        className={`annotated-fragment annotated-fragment--${fragment.family}`}
        title={`${fragment.tense}: ${fragment.text}`}
      >
        {sourceText.slice(start, end)}
        <span className="annotated-fragment__tense">{fragment.tense}</span>
      </mark>,
    );

    cursor = end;
  });

  if (cursor < sourceText.length) {
    nodes.push(
      <span key={`plain-${cursor}-end`}>{sourceText.slice(cursor)}</span>,
    );
  }

  const tenseCount = new Set(fragments.map((fragment) => fragment.tense)).size;

  return (
    <section className="annotated-card" aria-labelledby="annotated-heading">
      <div className="annotated-card__header">
        <div>
          <p className="eyebrow">Source text</p>
          <h3 id="annotated-heading">Annotated input</h3>
        </div>
        <div className="annotated-card__meta">
          <span>
            {fragments.length}{' '}
            {fragments.length === 1 ? 'fragment' : 'fragments'}
          </span>
          <span>
            {tenseCount} {tenseCount === 1 ? 'tense' : 'tenses'}
          </span>
        </div>
      </div>

      <div className="annotated-legend" aria-label="Highlight colours">
        <span className="annotated-legend__item annotated-legend__item--past">
          Past
        </span>
        <span className="annotated-legend__item annotated-legend__item--present">
          Present
        </span>
        <span className="annotated-legend__item annotated-legend__item--future">
          Future
        </span>
      </div>

      <p className="annotated-text">{nodes}</p>
    </section>
  );
}
