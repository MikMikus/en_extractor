export type TenseFamily = 'past' | 'present' | 'future';

/**
 * One extracted fragment of the input text, ready to be pinned on the tense
 * timeline. The extraction engine that produces these values is the next
 * milestone; the contract lives here so the UI and engine can evolve
 * independently.
 */
export interface TenseFragment {
  /** Exact slice of the original input. */
  text: string;
  /** Start and end offsets in the original input, as [start, end). */
  range: [start: number, end: number];
  /** Human-readable tense name, for example "Present Perfect". */
  tense: string;
  /** Broad family used to place the fragment on the timeline. */
  family: TenseFamily;
}
