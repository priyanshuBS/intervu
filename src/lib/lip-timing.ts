// The voice model returns sound only, without the time of each word, so the times are estimated:
// long words take longer, and there is a pause after commas and full stops. That is close enough
// for the lips to look in sync.

export type WordTiming = { words: string[]; wtimes: number[]; wdurations: number[] };

const PAUSE_AFTER_COMMA = 3;
const PAUSE_AFTER_SENTENCE = 6;
/** About how long the browser's own voice takes for one word, at the rate it is set to. */
export const BROWSER_VOICE_MS_PER_WORD = 400;

/** The part of a recording with speech in it, in milliseconds, without the quiet at both ends. */
export function findSpeech(
  samples: Float32Array,
  sampleRate: number,
): { start: number; end: number } {
  const window = Math.max(1, Math.round(sampleRate / 100));
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const threshold = Math.max(0.01, peak * 0.05);
  const isLoud = (from: number) => {
    let sum = 0;
    const to = Math.min(samples.length, from + window);
    for (let index = from; index < to; index++) sum += samples[index] * samples[index];
    return Math.sqrt(sum / Math.max(1, to - from)) > threshold;
  };
  let first = 0;
  while (first < samples.length && !isLoud(first)) first += window;
  let last = samples.length - window;
  while (last > first && !isLoud(last)) last -= window;
  const toMs = (index: number) => (index / sampleRate) * 1000;
  if (first >= samples.length) return { start: 0, end: toMs(samples.length) };
  return { start: toMs(first), end: toMs(Math.min(samples.length, last + window)) };
}

/** Spreads the words of `text` over the time from `start` to `end`. */
export function timeWords(text: string, start: number, end: number): WordTiming {
  const words = text.split(/\s+/).filter(Boolean);
  const length = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, "").length + 2;
  const pause = (word: string) =>
    /[.!?…]["”’)]*$/u.test(word)
      ? PAUSE_AFTER_SENTENCE
      : /[,;:–—]$/u.test(word)
        ? PAUSE_AFTER_COMMA
        : 0;
  const total = words.reduce(
    (sum, word, index) =>
      sum + length(word) + (index < words.length - 1 ? pause(word) : 0),
    0,
  );
  const unit = total > 0 ? Math.max(0, end - start) / total : 0;
  const timing: WordTiming = { words, wtimes: [], wdurations: [] };
  let time = start;
  for (const word of words) {
    timing.wtimes.push(time);
    timing.wdurations.push(length(word) * unit);
    time += (length(word) + pause(word)) * unit;
  }
  return timing;
}
