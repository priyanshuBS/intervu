// Decides when someone has finished answering: they spoke, and then stayed quiet for a while.
// The level is the loudness of the microphone (root mean square, 0 to 1), read about ten times
// a second. The quiet level of the room is learned as it goes, so a noisy fan does not count
// as speech.

/** How long a pause must last before the answer counts as finished. */
export const PAUSE_TO_FINISH_MS = 3000;
/** How much speech there must be first, so that a cough does not end the answer. */
const MIN_SPEECH_MS = 800;
const MIN_THRESHOLD = 0.012;

export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/** Returns a function to call with each reading. It returns true once the answer has finished. */
export function createSilenceDetector({
  pauseMs = PAUSE_TO_FINISH_MS,
  minSpeechMs = MIN_SPEECH_MS,
} = {}) {
  let floor: number | null = null;
  let speech = 0;
  let quietSince: number | null = null;
  let last: number | null = null;

  return (level: number, now: number): boolean => {
    const elapsed = last === null ? 0 : now - last;
    last = now;
    floor ??= level;
    if (level > Math.max(MIN_THRESHOLD, floor * 3)) {
      speech += elapsed;
      quietSince = null;
      return false;
    }
    // The room's quiet level follows drops at once and rises only slowly, and only between words.
    floor = level < floor ? level : floor + (level - floor) * 0.05;
    if (speech < minSpeechMs) return false;
    quietSince ??= now;
    return now - quietSince >= pauseMs;
  };
}
