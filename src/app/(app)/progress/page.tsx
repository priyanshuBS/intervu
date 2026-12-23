import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { PracticeStreak } from "@/components/practice-streak";
import { ScoreChart, type ScorePoint } from "@/components/score-chart";
import {
  atsRow,
  conversationRow,
  formatDate,
  interviewRow,
  pronunciationRow,
  SessionList,
  type SessionRow,
} from "@/components/session-list";
import { MISTAKE_TYPES, SKILL_KEYS, SKILLS } from "@/lib/interview";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import {
  type InterviewScore,
  listAtsScores,
  listHistory,
  listInterviewScores,
  listPracticeTimes,
  listRecurringMistakes,
  type RecurringMistake,
} from "@/server/progress/service";

export const metadata: Metadata = { title: "Progress", robots: { index: false } };

const PAGE_SIZE = 20;
const MAX_SHOWN = 500;

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const user = await requireUser();
  const db = getDb();
  const wanted = Number((await searchParams).show);
  const shown = Number.isInteger(wanted)
    ? Math.min(MAX_SHOWN, Math.max(PAGE_SIZE, wanted))
    : PAGE_SIZE;
  const [times, scores, ats, mistakes, history] = await Promise.all([
    listPracticeTimes(db, user.id),
    listInterviewScores(db, user.id),
    listAtsScores(db, user.id),
    listRecurringMistakes(db, user.id),
    listHistory(db, user.id, shown),
  ]);

  if (history.sessions.length === 0) {
    return (
      <section className="rounded-3xl bg-periwinkle p-7 text-ink sm:p-12">
        <h1 className="display text-4xl sm:text-6xl">Nothing to show yet</h1>
        <p className="mt-5 mb-8 max-w-2xl text-lg">
          Your scores, repeated mistakes and practice days appear here after your first
          session.
        </p>
        <div className="flex flex-wrap gap-3">
          <LinkButton
            href="/interviews/new"
            size="xl"
            className="bg-ink text-white hover:bg-ink/85"
          >
            Start an interview
          </LinkButton>
          <LinkButton
            href="/conversations"
            size="xl"
            className="bg-white text-ink hover:bg-white/80"
          >
            Have a conversation
          </LinkButton>
        </div>
      </section>
    );
  }

  return (
    <>
      <h1 className="display mb-8 text-5xl sm:text-6xl">Progress</h1>
      <PracticeStreak times={times} />
      <InterviewProgress scores={scores} />
      {ats.length > 1 && (
        <section className="mt-5 rounded-3xl bg-card p-7 sm:p-12">
          <h2 className="text-2xl font-bold">ATS scores</h2>
          <p className="mt-2 mb-12 max-w-prose text-muted-foreground">
            Checks can use different resumes and jobs, so compare only similar ones.
          </p>
          <ScoreChart
            name="ATS scores"
            points={ats.map(atsRow).map(({ title, ...row }, index) => ({
              ...row,
              label: `${title}, ${ats[index].fileName}`,
              value: ats[index].score,
            }))}
          />
          <DataTable
            head={["Check", "Score"]}
            rows={ats.map((check) => ({
              id: check.id,
              name: atsRow(check).title,
              createdAt: check.createdAt,
              values: [check.score],
            }))}
          />
        </section>
      )}
      <Mistakes mistakes={mistakes} />

      <section id="history" className="mt-16">
        <h2 className="display mb-8 text-4xl sm:text-5xl">History</h2>
        <SessionList
          rows={history.sessions.map((session) => {
            switch (session.kind) {
              case "conversation":
                return conversationRow(session);
              case "interview":
                return withKind("Interview", interviewRow(session));
              case "ats":
                return withKind("ATS check", atsRow(session));
              case "pronunciation":
                return withKind("Pronunciation", pronunciationRow(session));
            }
          })}
        />
        {history.hasMore && shown < MAX_SHOWN && (
          <LinkButton
            href={`/progress?show=${shown + PAGE_SIZE}#history`}
            scroll={false}
            size="xl"
            variant="outline"
            className="mt-8"
          >
            Show older ones
          </LinkButton>
        )}
      </section>
    </>
  );
}

const withKind = (kind: string, row: SessionRow): SessionRow => ({
  ...row,
  detail: `${kind}: ${row.detail}`,
});

function InterviewProgress({ scores }: { scores: InterviewScore[] }) {
  if (scores.length < 2) {
    return (
      <section className="mt-5 rounded-3xl bg-card p-7 sm:p-12">
        <h2 className="text-2xl font-bold">Interview scores</h2>
        <p className="mt-3 max-w-prose text-lg">
          {scores.length === 0
            ? "Finish two interviews to see how your scores change."
            : `Your first score is ${scores[0].overall}. Finish one more interview to see how it changes.`}
        </p>
      </section>
    );
  }
  const toPoints = (value: (score: InterviewScore) => number): ScorePoint[] =>
    scores.map((score) => ({
      id: score.id,
      href: `/interviews/${score.id}`,
      label: score.role,
      createdAt: score.createdAt,
      value: value(score),
    }));
  const first = scores[0];
  const last = scores[scores.length - 1];

  return (
    <section className="mt-5 rounded-3xl bg-card p-7 sm:p-12">
      <h2 className="text-2xl font-bold">Interview scores</h2>
      <p className="mt-2 mb-12 max-w-prose text-muted-foreground">
        Out of 100, for your last {scores.length} finished interviews. A tougher interview
        can give a lower score.
      </p>
      <ScoreChart name="Interview scores" points={toPoints(({ overall }) => overall)} />

      <h3 className="mt-14 mb-8 text-xl font-bold">By skill</h3>
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {SKILL_KEYS.map((skill) => (
          <div key={skill}>
            <p className="mb-5 flex items-baseline justify-between gap-3">
              <span className="font-semibold">{SKILLS[skill]}</span>
              <span>
                <strong className="text-2xl">{last.skills[skill]}</strong>{" "}
                <span className="text-muted-foreground">
                  {change(last.skills[skill] - first.skills[skill])}
                </span>
              </span>
            </p>
            <ScoreChart
              small
              name={SKILLS[skill]}
              points={toPoints(({ skills }) => skills[skill])}
            />
          </div>
        ))}
      </div>
      <DataTable
        head={["Interview", "Overall", ...SKILL_KEYS.map((skill) => SKILLS[skill])]}
        rows={scores.map((score) => ({
          id: score.id,
          name: score.role,
          createdAt: score.createdAt,
          values: [score.overall, ...SKILL_KEYS.map((skill) => score.skills[skill])],
        }))}
      />
    </section>
  );
}

const change = (difference: number) =>
  difference === 0
    ? "no change"
    : `${difference > 0 ? "up" : "down"} ${Math.abs(difference)}`;

function DataTable({
  head,
  rows,
}: {
  head: string[];
  rows: { id: string; name: string; createdAt: Date; values: number[] }[];
}) {
  return (
    <details className="mt-10">
      <summary className="w-fit rounded-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-ring">
        Show the numbers as a table
      </summary>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-foreground">
              {[head[0], "Date", ...head.slice(1)].map((title) => (
                <th key={title} scope="col" className="py-2 pr-6 font-bold">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, name, createdAt, values }) => (
              <tr key={id} className="border-b">
                <th scope="row" className="min-w-40 py-2 pr-6 font-normal break-words">
                  {name}
                </th>
                <td className="py-2 pr-6 whitespace-nowrap">{formatDate(createdAt)}</td>
                {values.map((value, index) => (
                  <td key={index} className="py-2 pr-6 tabular-nums">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Mistakes({ mistakes }: { mistakes: RecurringMistake[] }) {
  return (
    <section className="mt-5 rounded-3xl bg-sun p-7 text-ink sm:p-12">
      <h2 className="display text-3xl sm:text-4xl">Mistakes that come back</h2>
      {mistakes.length === 0 ? (
        <p className="mt-4 max-w-prose text-lg">
          No kind of grammar mistake has appeared twice yet. Interviews and{" "}
          <Link href="/conversations" className="font-bold underline underline-offset-4">
            conversations
          </Link>{" "}
          both count.
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-2">
          {mistakes.map(({ type, count, examples }) => (
            <li key={type} className="min-w-0">
              <h3 className="flex items-baseline justify-between gap-4 text-xl font-bold">
                {MISTAKE_TYPES[type]}
                <span>
                  {count}
                  <span className="sr-only"> times</span>
                </span>
              </h3>
              <div
                aria-hidden
                className="mt-2 h-3 rounded-r-sm bg-ink"
                style={{ width: `${(count / mistakes[0].count) * 100}%` }}
              />
              <ul className="mt-4 space-y-1.5 text-lg">
                {examples.map(({ original, corrected }, index) => (
                  <li key={index} className="break-words">
                    <span className="sr-only">You said: </span>
                    {original}
                    <span aria-hidden> → </span>
                    <span className="sr-only"> should be </span>
                    <strong>{corrected}</strong>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
