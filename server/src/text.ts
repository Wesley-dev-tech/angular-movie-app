/**
 * No en or em dashes in anything the app shows (house style). OMDb and DeepL use them:
 *   "2008–2013" → "2008-2013", "2022–" (still running) → "2022-",
 *   "a farmer — and pilot — is" → "a farmer, and pilot, is".
 */
export function noDashes(text: string): string;
export function noDashes(text: string | null): string | null;
export function noDashes(text: string | null): string | null {
  if (!text) return text;
  return text
    .replace(/(\d)\s*[–—]\s*(?=\d)/g, '$1-')
    .replace(/(\d)\s*[–—]\s*$/, '$1-')
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/,\s*([,.;:!?)])/g, '$1')
    .replace(/^,\s*/, '');
}
