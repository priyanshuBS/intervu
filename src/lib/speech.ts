/** Limits for one spoken answer. */
export const MAX_RECORDING_SECONDS = 180;
export const MAX_RECORDING_BYTES = 4 * 1024 * 1024;

export type SpeechStats = {
  /** From the first to the last spoken word. */
  seconds: number;
  wordsPerMinute: number;
  /** Filler words with how often each was said, most frequent first. */
  fillers: { word: string; count: number }[];
};

// Only sounds and phrases that are nearly always fillers. "Like" and "so" count only where
// commas show that they add nothing to the sentence.
const FILLERS: [word: string, pattern: RegExp][] = [
  ["um", /\bu+m+\b/gi],
  ["uh", /\bu+h+\b/gi],
  ["er", /\be+r+m*\b/gi],
  ["hmm", /\bh+m+\b/gi],
  ["ah", /\ba+h+\b/gi],
  [
    "you know",
    /\byou know\b(?!\s+(?:what|how|why|where|when|who|that|the|about|if)\b)/gi,
  ],
  ["I mean", /\bI mean\b/gi],
  ["basically", /\bbasically\b/gi],
  ["actually", /\bactually\b/gi],
  ["literally", /\bliterally\b/gi],
  ["like", /,\s*like\s*,/gi],
  ["so", /,\s*so\s*,/gi],
];

/** Below this length a pace would say more about the pause than about the speaker. */
const MIN_SECONDS_FOR_PACE = 3;

export function measureSpeech(transcript: string, seconds: number): SpeechStats {
  const words = transcript.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)?.length ?? 0;
  const fillers = FILLERS.map(([word, pattern]) => ({
    word,
    count: transcript.match(pattern)?.length ?? 0,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  const isLongEnough = seconds >= MIN_SECONDS_FOR_PACE;
  return {
    seconds: Math.round(seconds),
    wordsPerMinute: isLongEnough ? Math.round((words * 60) / seconds) : 0,
    fillers,
  };
}

/** Combines several answers. The pace is weighted by how long each answer was. */
export function combineSpeech(stats: SpeechStats[]): SpeechStats | null {
  const measured = stats.filter(({ wordsPerMinute }) => wordsPerMinute > 0);
  const seconds = measured.reduce((sum, item) => sum + item.seconds, 0);
  if (seconds === 0) return null;
  const words = measured.reduce(
    (sum, item) => sum + (item.wordsPerMinute * item.seconds) / 60,
    0,
  );
  const counts = new Map<string, number>();
  for (const { word, count } of stats.flatMap((item) => item.fillers)) {
    counts.set(word, (counts.get(word) ?? 0) + count);
  }
  return {
    seconds,
    wordsPerMinute: Math.round((words * 60) / seconds),
    fillers: [...counts]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export function paceAdvice(wordsPerMinute: number): string {
  if (wordsPerMinute < 100) return "Slow. Aim for 110 to 160.";
  if (wordsPerMinute <= 170) return "A comfortable pace to follow.";
  return "Fast. Slow down to 110 to 160, especially for key facts.";
}
