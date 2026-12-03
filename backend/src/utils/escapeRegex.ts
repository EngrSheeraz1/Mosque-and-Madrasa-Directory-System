/**
 * Escape all regex metacharacters in user input so it can be embedded in a
 * `RegExp` as a literal. This prevents regex injection and ReDoS: the resulting
 * pattern contains no special operators, so it can only match the literal text.
 *
 * Example: ".*" → "\\.\\*" (matches the literal characters ".*", not "anything").
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
