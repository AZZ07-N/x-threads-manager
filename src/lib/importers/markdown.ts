export type ParsedThread = {
  title: string | undefined;
  tweets: string[];
};

const HEADING = /^#\s+(.+?)\s*$/;
const SEPARATOR = /^-{3,}\s*$/;

/**
 * Parse markdown into one or more draft threads.
 *
 * - A top-level `# heading` line starts a new thread and becomes its title.
 * - Within a thread, a line containing only `---` separates tweets.
 * - Blank tweets are dropped; threads with no tweets are omitted.
 */
export function parseMarkdownThreads(input: string): ParsedThread[] {
  const lines = input.split(/\r?\n/);

  const threads: ParsedThread[] = [];
  let current: ParsedThread | null = null;
  let buffer: string[] = [];

  const flushTweet = () => {
    if (!current) return;
    const text = buffer.join("\n").trim();
    if (text.length > 0) current.tweets.push(text);
    buffer = [];
  };

  const flushThread = () => {
    flushTweet();
    if (current && current.tweets.length > 0) threads.push(current);
    current = null;
  };

  for (const line of lines) {
    const heading = line.match(HEADING);
    if (heading) {
      flushThread();
      current = { title: heading[1], tweets: [] };
      continue;
    }
    if (!current) current = { title: undefined, tweets: [] };
    if (SEPARATOR.test(line)) {
      flushTweet();
      continue;
    }
    buffer.push(line);
  }
  flushThread();

  return threads;
}
