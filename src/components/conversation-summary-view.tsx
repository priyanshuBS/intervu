import { SpeechSummary } from "@/components/interview-report-view";
import type { ConversationSummary } from "@/lib/conversation";
import type { SpeechStats } from "@/lib/speech";

const arrow = (
  <>
    <span aria-hidden> → </span>
    <span className="sr-only"> should be </span>
  </>
);

export function ConversationSummaryView({
  title,
  summary,
  speech,
}: {
  title: string;
  summary: ConversationSummary;
  /** Null when nothing was spoken. */
  speech: SpeechStats | null;
}) {
  const { patterns, vocabulary, fluency, tips } = summary;
  return (
    <>
      <section className="rounded-3xl bg-blue p-7 text-white sm:p-12">
        <p className="text-xl font-bold break-words">{title}</p>
        <h1 className="display mt-4 text-4xl sm:text-6xl">How you talked</h1>
        <p className="mt-6 max-w-3xl text-lg sm:text-xl">{fluency}</p>
      </section>

      <section className="mt-5 rounded-3xl bg-sun p-7 text-ink sm:p-12">
        <h2 className="display text-3xl sm:text-4xl">Practise these three</h2>
        <ol className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {tips.map(({ title: tip, action }, index) => (
            <li key={index}>
              <h3 className="text-xl font-bold">{tip}</h3>
              <p className="mt-2 text-lg">{action}</p>
            </li>
          ))}
        </ol>
      </section>

      {speech && <SpeechSummary speech={speech} />}

      <div className="mt-12 grid grid-cols-1 gap-12 text-lg lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-6 text-2xl font-bold">Grammar patterns</h2>
          {patterns.length === 0 && (
            <p className="text-muted-foreground">
              No clear grammar mistakes in this conversation.
            </p>
          )}
          <ul className="space-y-8">
            {patterns.map(({ name, rule, examples }, index) => (
              <li key={index}>
                <h3 className="text-xl font-bold">{name}</h3>
                <p className="mt-1">{rule}</p>
                <ul className="mt-3 space-y-2">
                  {examples.map(({ original, corrected }, example) => (
                    <li
                      key={example}
                      className="w-fit max-w-full rounded-2xl rounded-bl-none bg-muted px-4 py-2.5 break-words"
                    >
                      <span className="sr-only">You said: </span>
                      {original}
                      {arrow}
                      <strong>{corrected}</strong>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0">
          <h2 className="mb-6 text-2xl font-bold">Better words</h2>
          {vocabulary.length === 0 && (
            <p className="text-muted-foreground">
              Your words fitted what you wanted to say.
            </p>
          )}
          <ul className="space-y-6">
            {vocabulary.map(({ said, better, reason }, index) => (
              <li key={index} className="break-words">
                <p>
                  <span className="sr-only">You said: </span>
                  {said}
                  {arrow}
                  <strong>{better}</strong>
                </p>
                <p className="mt-1 text-muted-foreground">{reason}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
