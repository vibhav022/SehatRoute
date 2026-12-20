export type RedactionType = 'email' | 'phone' | 'id_12_digit' | 'pan';

export interface ScrubResult {
  scrubbedText: string;
  redactedCount: number;
  redactionTypes: RedactionType[];
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?:\+91[\s-]?)?(?:\b[6-9]\d{9}\b|\b\d{3}[\s-]\d{3}[\s-]\d{4}\b)/g;
const TWELVE_DIGIT_ID_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;

/**
 * Strips phone numbers, email addresses, 12-digit ID numbers, and PAN-like strings
 * before sending any user prompt or document extract to external AI models.
 */
export function scrubPii(input: string): ScrubResult {
  let redactedCount = 0;
  const typesSet = new Set<RedactionType>();

  const replaceWithTracking = (
    text: string,
    pattern: RegExp,
    token: string,
    type: RedactionType
  ): string =>
    text.replace(pattern, () => {
      redactedCount += 1;
      typesSet.add(type);
      return token;
    });

  let scrubbedText = replaceWithTracking(input, EMAIL_REGEX, '[REDACTED_EMAIL]', 'email');
  scrubbedText = replaceWithTracking(
    scrubbedText,
    TWELVE_DIGIT_ID_REGEX,
    '[REDACTED_ID]',
    'id_12_digit'
  );
  scrubbedText = replaceWithTracking(scrubbedText, PAN_REGEX, '[REDACTED_PAN]', 'pan');
  scrubbedText = replaceWithTracking(scrubbedText, PHONE_REGEX, '[REDACTED_PHONE]', 'phone');

  return {
    scrubbedText,
    redactedCount,
    redactionTypes: Array.from(typesSet),
  };
}

const PATIENT_HEADER_REGEX = /^((?:patient\s*name|name|mr\.\/mrs\.|uhid|mrn|ip\s*no|reg\.?\s*no)\s*[:\-]\s*)(.+)$/gim;

/**
 * Privacy-preserving text preprocessor for document text before AI calls.
 * Strips personal identifiers and patient header lines while preserving
 * medical measurements (mg/dL, g/dL, mmHg), units, reference ranges, and service names.
 */
export function preprocessDocumentTextForAi(rawText: string): ScrubResult {
  const withHeaderRedacted = rawText.replace(
    PATIENT_HEADER_REGEX,
    (_m, prefix: string) => `${prefix}[REDACTED_PATIENT_ID]`
  );
  return scrubPii(withHeaderRedacted);
}
