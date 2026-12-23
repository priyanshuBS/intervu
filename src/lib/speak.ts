/** Time to wait for the natural voice before the browser's own voice takes over. */
const NATURAL_VOICE_TIMEOUT_MS = 8_000;
const VOICE_LIST_TIMEOUT_MS = 1_500;

/**
 * Something that speaks with a face, such as the 3D interviewer. It plays the recording itself, so
 * that the lips move with it. Without a recording it moves the lips while the browser speaks.
 * Resolves when it has finished, or false when it could not play the recording.
 */
export type Speaker = {
  say(audio: ArrayBuffer | null, text: string, signal: AbortSignal): Promise<boolean>;
};

/** False before the first click on the page, when browsers block sound. */
export const canSpeak = () => navigator.userActivation?.hasBeenActive ?? true;

/**
 * Plays the natural voice from `audioUrl`, or reads `text` with the browser's voice when that
 * is not available. Calls `onDone` once, at the end. Returns a stop function.
 */
export function speak(
  text: string,
  audioUrl: string,
  onDone: () => void,
  speaker?: Speaker | null,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;

  async function run() {
    const played = await playNaturalVoice(audioUrl, text, signal, speaker);
    if (!played && !signal.aborted) {
      // The face moves its lips for as long as the browser's voice speaks.
      const lips = new AbortController();
      void speaker?.say(null, text, AbortSignal.any([signal, lips.signal]));
      await playBrowserVoice(text, signal);
      lips.abort();
    }
    if (!signal.aborted) onDone();
  }
  void run();
  return () => controller.abort();
}

async function playNaturalVoice(
  url: string,
  text: string,
  signal: AbortSignal,
  speaker?: Speaker | null,
): Promise<boolean> {
  let source: string | undefined;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(NATURAL_VOICE_TIMEOUT_MS)]),
    });
    if (!response.ok) return false;
    const blob = await response.blob();
    if (speaker && (await speaker.say(await blob.arrayBuffer(), text, signal)))
      return true;
    if (signal.aborted) return true;
    source = URL.createObjectURL(blob);
    const audio = new Audio(source);
    const ended = new Promise<boolean>((resolve) => {
      audio.onended = () => resolve(true);
      audio.onerror = () => resolve(false);
      signal.addEventListener("abort", () => {
        audio.pause();
        resolve(true);
      });
    });
    await audio.play();
    return await ended;
  } catch {
    return false;
  } finally {
    if (source) URL.revokeObjectURL(source);
  }
}

/** Browsers load their voices late. Without waiting, the first question gets a robotic one. */
async function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (speechSynthesis.getVoices().length === 0) {
    await new Promise((resolve) => {
      speechSynthesis.addEventListener("voiceschanged", resolve, { once: true });
      setTimeout(resolve, VOICE_LIST_TIMEOUT_MS);
    });
  }
  return speechSynthesis.getVoices();
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  accent?: string,
): SpeechSynthesisVoice | undefined {
  const score = ({ name, lang }: SpeechSynthesisVoice) =>
    (lang.replace("_", "-") === accent ? 16 : 0) +
    (/natural|premium|enhanced/i.test(name) ? 8 : 0) +
    (/google/i.test(name) ? 4 : 0) +
    (/^en[-_]IN/i.test(lang) ? 2 : 0) +
    (/^en[-_](GB|US)/i.test(lang) ? 1 : 0);
  return voices
    .filter(({ lang }) => /^en/i.test(lang))
    .sort((a, b) => score(b) - score(a))[0];
}

/** Says one word in the accent, or in another English voice when the device has none. */
export function sayWord(word: string, accent: string) {
  void playBrowserVoice(word, new AbortController().signal, accent);
}

async function playBrowserVoice(
  text: string,
  signal: AbortSignal,
  accent?: string,
): Promise<void> {
  if (!("speechSynthesis" in window)) return;
  const voice = pickVoice(await loadVoices(), accent);
  if (signal.aborted) return;

  await new Promise<void>((resolve) => {
    // Some browsers never report the end, so there is an upper limit based on slow speech.
    const limit = setTimeout(resolve, 4_000 + text.split(/\s+/).length * 700);
    const finish = () => {
      clearTimeout(limit);
      resolve();
    };
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? accent ?? "en-US";
    utterance.rate = 0.95;
    utterance.onend = finish;
    utterance.onerror = finish;
    signal.addEventListener("abort", () => {
      speechSynthesis.cancel();
      finish();
    });
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  });
}
