import {
  type AnswerMode,
  type EvidencePoint,
  type InterviewReport,
  SKILL_KEYS,
  SKILLS,
  type TurnFeedback,
} from "@/lib/interview";
import { paceAdvice, type SpeechStats } from "@/lib/speech";

function Points({ points, empty }: { points: EvidencePoint[]; empty: string }) {
  if (points.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-5">
      {points.map(({ point, quote }, index) => (
        <li key={index}>
          <p className="first-letter:uppercase">{point}</p>
          {quote && (
            <blockquote className="mt-2 w-fit rounded-2xl rounded-bl-none bg-muted px-4 py-2.5 break-words">
              <span className="sr-only">You said: </span>“{quote}”
            </blockquote>
          )}
        </li>
      ))}
    </ul>
  );
}

const fillerText = ({ fillers }: SpeechStats) =>
  fillers.map(({ word, count }) => `“${word}” ${count}×`).join(", ");

export function SpeechSummary({ speech }: { speech: SpeechStats }) {
  const total = speech.fillers.reduce((sum, { count }) => sum + count, 0);
  return (
    <section className="mt-5 grid grid-cols-1 gap-10 rounded-3xl bg-periwinkle p-7 text-ink sm:grid-cols-2 sm:p-12">
      <div>
        <h2 className="text-xl font-bold">Words per minute</h2>
        <p className="display mt-3 text-6xl">{speech.wordsPerMinute}</p>
        <p className="mt-3 text-lg">{paceAdvice(speech.wordsPerMinute)}</p>
      </div>
      <div>
        <h2 className="text-xl font-bold">Filler words</h2>
        <p className="display mt-3 text-6xl">{total}</p>
        <p className="mt-3 text-lg">
          {total > 0 ? fillerText(speech) : "None were heard."}
        </p>
        <p className="mt-2">Counted from the transcript, which can miss some.</p>
      </div>
    </section>
  );
}

export function ReportSummary({
  report,
  role,
  speech,
}: {
  report: InterviewReport;
  role: string;
  /** Null when no answer was spoken. */
  speech: SpeechStats | null;
}) {
  return (
    <>
      <section className="grid grid-cols-1 gap-10 rounded-3xl bg-blue p-7 text-white sm:p-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="text-xl font-bold break-words">{role}</h1>
          <p className="display mt-4 text-[clamp(6rem,16vw,12rem)]">
            {report.overall}
            <span className="sr-only"> out of 100 overall</span>
          </p>
          <p className="mt-4 max-w-md text-lg">
            Out of 100. Relevance and depth count the most. This is strict practice
            feedback, not a prediction of a hiring decision.
          </p>
        </div>
        <dl className="space-y-4 self-center">
          {SKILL_KEYS.map((skill) => (
            <div key={skill} className="grid grid-cols-[1fr_auto] gap-y-1.5">
              <dt className="font-semibold">{SKILLS[skill]}</dt>
              <dd className="font-bold tabular-nums">{report.skills[skill]}</dd>
              <dd aria-hidden className="col-span-2 h-2.5 rounded-r-sm bg-white/25">
                <div
                  className="h-full rounded-r-sm bg-sun"
                  style={{ width: `${report.skills[skill]}%` }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-5 rounded-3xl bg-sun p-7 text-ink sm:p-12">
        <h2 className="display text-3xl sm:text-4xl">Work on these three</h2>
        <ol className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {report.improvements.map(({ title, action }, index) => (
            <li key={index}>
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="mt-2 text-lg">{action}</p>
            </li>
          ))}
        </ol>
      </section>

      {speech && <SpeechSummary speech={speech} />}

      <div className="mt-12 grid grid-cols-1 gap-12 text-lg lg:grid-cols-2">
        <section>
          <h2 className="mb-6 text-2xl font-bold">Strengths</h2>
          <Points points={report.strengths} empty="Nothing stood out this time." />
        </section>
        <section>
          <h2 className="mb-6 text-2xl font-bold">Weaknesses</h2>
          <Points
            points={report.weaknesses}
            empty="No clear pattern across your answers."
          />
        </section>
      </div>
    </>
  );
}

type AnswerReview = {
  id: string;
  position: number;
  question: string;
  isFollowUp: boolean;
  answer: string;
  answerMode: AnswerMode | null;
  transcript: string | null;
  speech: SpeechStats | null;
  feedback: TurnFeedback;
};

function SpokenDetails({
  answer,
  transcript,
  speech,
}: Pick<AnswerReview, "answer" | "transcript" | "speech">) {
  return (
    <>
      {speech && (
        <p className="mt-4">
          {speech.wordsPerMinute > 0
            ? `${speech.wordsPerMinute} words per minute. `
            : "Too short to measure the pace. "}
          {speech.fillers.length > 0
            ? `Filler words: ${fillerText(speech)}.`
            : "No filler words heard."}
        </p>
      )}
      {transcript !== null && transcript.trim() !== answer && (
        <details className="mt-3">
          <summary className="w-fit font-semibold">
            You edited this. See the original transcript
          </summary>
          <p className="mt-2 max-w-prose break-words whitespace-pre-wrap text-muted-foreground">
            {transcript}
          </p>
        </details>
      )}
    </>
  );
}

export function AnswerReviews({ answers }: { answers: AnswerReview[] }) {
  return (
    <section className="mt-16">
      <h2 className="display mb-8 text-4xl sm:text-5xl">Answer by answer</h2>
      {answers.map(
        ({ id, position, question, isFollowUp, answer, feedback, ...spoken }) => (
          <details
            key={id}
            className="border-t-2 border-foreground"
            open={position === 1}
          >
            <summary className="rounded-sm py-6 text-xl font-bold outline-none focus-visible:ring-4 focus-visible:ring-ring">
              {question}
              {isFollowUp && (
                <span className="ml-2 font-normal text-muted-foreground">
                  (follow-up)
                </span>
              )}
            </summary>
            <div className="space-y-10 pb-12">
              <div>
                <h3 className="mb-3 font-bold">Your answer</h3>
                <p className="max-w-prose rounded-3xl rounded-bl-none bg-muted p-6 text-lg break-words whitespace-pre-wrap">
                  {answer}
                </p>
                {spoken.answerMode === "voice" && (
                  <SpokenDetails answer={answer} {...spoken} />
                )}
                <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-muted-foreground">
                  {SKILL_KEYS.map((skill) => (
                    <li key={skill}>
                      {SKILLS[skill]}{" "}
                      <span className="font-bold text-foreground tabular-nums">
                        {feedback.scores[skill]}/10
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              {feedback.factErrors && feedback.factErrors.length > 0 && (
                <div className="rounded-3xl bg-tomato p-6 text-ink sm:p-8">
                  <h3 className="mb-4 text-lg font-bold">What was not correct</h3>
                  <ul className="space-y-5">
                    {feedback.factErrors.map(({ quote, correct }, index) => (
                      <li key={index} className="max-w-prose break-words">
                        <p>You said: “{quote}”</p>
                        <p className="mt-1 text-lg font-semibold">{correct}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-lg font-bold">What was good</h3>
                  <Points points={feedback.good} empty="Nothing to point out here." />
                </div>
                <div>
                  <h3 className="mb-3 text-lg font-bold">What was missing</h3>
                  <Points points={feedback.missing} empty="No important gaps." />
                </div>
              </div>
              {feedback.corrections.length > 0 && (
                <div>
                  <h3 className="mb-3 text-lg font-bold">Grammar and punctuation</h3>
                  <ul className="space-y-5">
                    {feedback.corrections.map((correction, index) => (
                      <li key={index} className="break-words">
                        <p>
                          <span className="sr-only">You wrote: </span>
                          <del className="text-muted-foreground decoration-tomato decoration-2">
                            {correction.original}
                          </del>
                        </p>
                        <p>
                          <span className="sr-only">Better: </span>
                          <ins className="rounded-sm bg-sun box-decoration-clone px-1 font-semibold text-ink no-underline">
                            {correction.corrected}
                          </ins>
                        </p>
                        <p className="mt-1 text-muted-foreground">{correction.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h3 className="mb-3 text-lg font-bold">A stronger version</h3>
                {feedback.sampleAnswer ? (
                  <>
                    {" "}
                    <p className="max-w-prose rounded-3xl rounded-br-none bg-periwinkle p-6 text-lg text-ink">
                      {feedback.sampleAnswer}
                    </p>
                    <p className="mt-3 max-w-prose text-muted-foreground">
                      Fill in anything in [brackets] with your own facts, and drop
                      anything that is not true for you.
                    </p>
                  </>
                ) : (
                  <p className="max-w-prose text-muted-foreground">
                    Your resume and answer did not have enough facts to write one without
                    making things up.
                  </p>
                )}
              </div>
            </div>
          </details>
        ),
      )}
    </section>
  );
}
