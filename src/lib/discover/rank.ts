/** A trending topic as returned by the trends source. */
export type TrendResult = {
  name: string;
  query: string;
  tweetVolume: number | null;
};

/**
 * Select the highest-volume trends, most popular first. A null volume is
 * treated as 0. The sort is stable, so trends with equal volume keep their
 * original relative order. Returns at most `limit` trends. Pure.
 */
export function selectTopTrends(
  trends: TrendResult[],
  limit = 10,
): TrendResult[] {
  const vol = (t: TrendResult) => t.tweetVolume ?? 0;
  return trends
    .map((t, i) => ({ t, i }))
    .sort((a, b) => vol(b.t) - vol(a.t) || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.t);
}
