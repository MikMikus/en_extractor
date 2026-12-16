export type TenseFamily = 'past' | 'present' | 'future';

export const TENSE_LABELS = [
  'Past Simple',
  'Past Continuous',
  'Past Perfect',
  'Past Perfect Continuous',
  'Present Simple',
  'Present Continuous',
  'Present Perfect',
  'Present Perfect Continuous',
  'Future Simple',
  'Future Continuous',
  'Future Perfect',
  'Future Perfect Continuous',
] as const;

export type TenseLabel = (typeof TENSE_LABELS)[number];

const TENSE_FAMILY: Record<TenseLabel, TenseFamily> = {
  'Past Simple': 'past',
  'Past Continuous': 'past',
  'Past Perfect': 'past',
  'Past Perfect Continuous': 'past',
  'Present Simple': 'present',
  'Present Continuous': 'present',
  'Present Perfect': 'present',
  'Present Perfect Continuous': 'present',
  'Future Simple': 'future',
  'Future Continuous': 'future',
  'Future Perfect': 'future',
  'Future Perfect Continuous': 'future',
};

const TENSE_LABEL_SET: ReadonlySet<string> = new Set(TENSE_LABELS);

export function isTenseLabel(value: unknown): value is TenseLabel {
  return typeof value === 'string' && TENSE_LABEL_SET.has(value);
}

export function getTenseFamily(label: TenseLabel): TenseFamily {
  return TENSE_FAMILY[label];
}

/**
 * JSON Schema passed to WebLLM's grammar-constrained decoding. Keeping the
 * tense list as an enum makes an unknown label impossible at the sampling
 * level; `text` is still validated against the source after generation.
 */
export const EXTRACTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    fragments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          tense: { type: 'string', enum: [...TENSE_LABELS] },
        },
        required: ['text', 'tense'],
        additionalProperties: false,
      },
    },
  },
  required: ['fragments'],
  additionalProperties: false,
} as const;

export const EXTRACTION_SCHEMA_STRING = JSON.stringify(
  EXTRACTION_JSON_SCHEMA,
);
