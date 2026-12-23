import { HearWordButton } from "@/components/hear-word-button";
import {
  type Accent,
  ACCENTS,
  type PronunciationScores,
  type SpokenWord,
} from "@/lib/pronunciation";

const MARKS = {
  mispronounced: {
    label: "Not clear",
    style: "rounded-sm bg-tomato px-1 font-bold text-ink",
  },
  skipped: {
    label: "Skipped",
    style: "text-muted-foreground line-through decoration-2",
  },
  added: {
    label: "Added by you",
    style: "rounded-sm border-2 border-dashed border-current px-1 text-muted-foreground",
  },
};

const withoutPunctuation = (word: string) =>
  word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Each word once, with its worst score, worst first. */
function unclearWords(words: SpokenWord[]): SpokenWord[] {
  const worst = new Map<string, SpokenWord>();
  for (const item of words) {
    if (item.result !== "mispronounced") continue;
    const word = withoutPunctuation(item.word);
    const key = word.toLowerCase();
    const known = worst.get(key);
    if (!known || item.accuracy < known.accuracy) worst.set(key, { ...item, word });
  }
  return [...worst.values()].sort((a, b) => a.accuracy - b.accuracy);
}

export function PronunciationResult({
  scores,
  accent,
}: {
  scores: PronunciationScores;
  accent: Accent;
}) {
  const { overall, words } = scores;
  const unclear = unclearWords(words);
  const legend = Object.entries(MARKS).filter(([mark]) =>
    words.some(({ result }) => result === mark),
  );
  const meters = [
    { label: "Accuracy", hint: "How clear the sounds were", value: scores.accuracy },
    { label: "Fluency", hint: "Natural pauses between words", value: scores.fluency },
    {
      label: "Completeness",
      hint: "How much of the text you read",
      value: scores.completeness,
    },
  ];

  return (
    <>
      <section className="grid grid-cols-1 gap-10 rounded-3xl bg-blue p-7 text-white sm:p-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="text-xl font-bold">Pronunciation, {ACCENTS[accent].label}</h1>
          <p className="display mt-4 text-[clamp(6rem,16vw,12rem)]">
            {overall}
            <span className="sr-only"> out of 100</span>
          </p>
          <p className="mt-4 max-w-md text-lg">
            Out of 100. Background noise and a weak microphone can lower it.
          </p>
        </div>
        <dl className="space-y-6 self-center">
          {meters.map(({ label, hint, value }) => (
            <div key={label} className="grid grid-cols-[1fr_auto] gap-y-1.5">
              <dt>
                <span className="font-semibold">{label}</span>
                <span className="block text-sm">{hint}</span>
              </dt>
              <dd className="font-bold tabular-nums">{value}</dd>
              <dd aria-hidden className="col-span-2 h-2.5 rounded-r-sm bg-white/25">
                <div
                  className="h-full rounded-r-sm bg-sun"
                  style={{ width: `${value}%` }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-5 rounded-3xl bg-card p-7 sm:p-12">
        <h2 className="mb-5 text-2xl font-bold">What was heard</h2>
        <p className="text-2xl leading-loose break-words">
          {words.map(({ word, result }, index) => (
            <span key={index}>
              {result === "good" ? (
                word
              ) : (
                <span className={MARKS[result].style}>
                  {word}
                  <span className="sr-only"> ({MARKS[result].label})</span>
                </span>
              )}{" "}
            </span>
          ))}
        </p>
        {legend.length > 0 && (
          <ul aria-hidden className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {legend.map(([mark, { label, style }]) => (
              <li key={mark}>
                <span className={style}>{label}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-3xl bg-periwinkle p-7 text-ink sm:p-12">
        <h2 className="display text-3xl sm:text-4xl">Words to practise</h2>
        {unclear.length === 0 ? (
          <p className="mt-4 text-lg">Every word you read was clear.</p>
        ) : (
          <>
            <p className="mt-4 max-w-prose text-lg">
              Listen, repeat the word slowly, then read the whole text again.
            </p>
            <ul className="mt-8 grid grid-cols-1 gap-x-12 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              {unclear.map(({ word, accuracy }) => (
                <li key={word} className="flex items-center gap-4">
                  <HearWordButton word={word} accent={accent} />
                  <span className="min-w-0 text-xl font-bold break-words">{word}</span>
                  <span className="ml-auto shrink-0 tabular-nums">{accuracy} of 100</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
