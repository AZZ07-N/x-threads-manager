/**
 * Build the attribution tweet appended to a translated draft, crediting the
 * source thread. Pure. The handle is shown with a leading "@" (added only if
 * not already present); the URL is preserved verbatim.
 */
export function buildAttributionLine(handle: string, tweetUrl: string): string {
  const at = handle.startsWith("@") ? handle : `@${handle}`;
  return `مترجم عن ${at} — ${tweetUrl}`;
}
