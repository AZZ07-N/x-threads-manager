// Matches a tweet marker at the start of a line:
//   "1." / "2)"  → numbered list
//   "1/5" / "2/n" → thread "n-of-total" convention
const MARKER = /^\s*\d+\s*(?:[.)]|\/\s*\w+)\s+/;

/**
 * Parse a block of text that uses numbered markers (`1.`, `1)`, `1/5`, `1/n`)
 * into individual tweets. Lines after a marker, up to the next marker, are
 * treated as continuation lines of the same tweet. Returns an empty array when
 * no markers are present.
 */
export function parseNumberedTweets(input: string): string[] {
  const lines = input.split(/\r?\n/);
  const tweets: string[] = [];
  let buffer: string[] | null = null;

  const flush = () => {
    if (buffer === null) return;
    const text = buffer.join("\n").trim();
    if (text.length > 0) tweets.push(text);
    buffer = null;
  };

  for (const line of lines) {
    const marker = line.match(MARKER);
    if (marker) {
      flush();
      buffer = [line.slice(marker[0].length)];
    } else if (buffer !== null) {
      buffer.push(line);
    }
  }
  flush();

  return tweets;
}
