/** Reads text aloud with the voice built into the browser. */

function pickVoice(): SpeechSynthesisVoice | undefined {
  const score = ({ name, lang }: SpeechSynthesisVoice) =>
    (/natural|online/i.test(name) ? 4 : 0) +
    (/google/i.test(name) ? 3 : 0) +
    (/^en[-_]IN/i.test(lang) ? 2 : 0) +
    (/^en[-_](GB|US)/i.test(lang) ? 1 : 0);
  return speechSynthesis
    .getVoices()
    .filter(({ lang }) => /^en/i.test(lang))
    .sort((a, b) => score(b) - score(a))[0];
}

/** False before the first click on the page, when browsers block sound. */
export const canSpeak = () =>
  "speechSynthesis" in window && (navigator.userActivation?.hasBeenActive ?? true);

/** Calls `onDone` once, when the text was read or could not be. Returns a stop function. */
export function speak(text: string, onDone: () => void): () => void {
  if (!("speechSynthesis" in window)) {
    onDone();
    return () => {};
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(limit);
    onDone();
  };
  // Some browsers never report the end, so there is an upper limit based on slow speech.
  const limit = setTimeout(finish, 4_000 + text.split(/\s+/).length * 700);

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? "en-US";
  utterance.onend = finish;
  utterance.onerror = finish;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);

  return () => {
    if (finished) return;
    finished = true;
    clearTimeout(limit);
    speechSynthesis.cancel();
  };
}
