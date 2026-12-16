import type { TenseFamily, TenseLabel } from './taxonomy';

/**
 * One extracted fragment of the input text, pinned on the tense timeline.
 * `range` points into the original input as [start, end) so the UI can
 * highlight the exact source slice.
 */
export interface TenseFragment {
  /** Exact slice of the original input. */
  text: string;
  /** Start and end offsets in the original input, as [start, end). */
  range: [start: number, end: number];
  /** Canonical tense name, for example "Present Perfect". */
  tense: TenseLabel;
  /** Broad family used to place the fragment on the timeline. */
  family: TenseFamily;
}
