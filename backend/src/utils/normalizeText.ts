/**
 * Normalize a free-text value into a stable lookup key:
 *   - trim leading/trailing whitespace
 *   - collapse repeated internal whitespace to a single space
 *   - lowercase
 *
 * Example: "  New   Islamabad  " → "new islamabad".
 *
 * Used to derive `cityKey`/`areaKey` so filtering and counting are
 * case-insensitive and whitespace-insensitive.
 */
export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}
