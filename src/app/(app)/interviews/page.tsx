import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { DIFFICULTIES, INTERVIEW_TYPES } from "@/lib/interview";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { listInterviews } from "@/server/interviews/repository";

export const metadata: Metadata = { title: "Interviews", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export default async function InterviewsPage() {
  const user = await requireUser();
  const interviews = await listInterviews(getDb(), user.id);

  if (interviews.length === 0) {
    return (
      <section className="rounded-3xl bg-pink p-7 text-ink sm:p-12">
        <h1 className="display text-4xl sm:text-6xl">No interviews yet</h1>
        <p className="mt-5 mb-8 max-w-2xl text-lg">
          Five questions take about ten minutes. You get an honest report at the end.
        </p>
        <LinkButton
          href="/interviews/new"
          size="xl"
          className="bg-ink text-white hover:bg-ink/85"
        >
          Start your first interview
        </LinkButton>
      </section>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h1 className="display text-5xl sm:text-6xl">Interviews</h1>
        <LinkButton href="/interviews/new" size="xl">
          New interview
        </LinkButton>
      </div>
      <ul className="mt-10 border-t-2 border-foreground">
        {interviews.map((interview) => (
          <li key={interview.id} className="border-b-2 border-foreground">
            <Link
              href={`/interviews/${interview.id}`}
              className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 rounded-sm py-6 outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring sm:px-4"
            >
              <span className="min-w-0 text-xl font-bold break-words">
                {interview.role}
              </span>
              <span className="row-span-2 text-right font-bold">
                {interview.status === "reported" ? (
                  <span className="display text-4xl tabular-nums">
                    {interview.overallScore}
                    <span className="sr-only"> out of 100</span>
                  </span>
                ) : interview.status === "finished" ? (
                  "Finish report"
                ) : (
                  "Continue"
                )}
              </span>
              <span className="text-muted-foreground">
                {INTERVIEW_TYPES[interview.type].label},{" "}
                {DIFFICULTIES[interview.difficulty].label.toLowerCase()},{" "}
                {interview.questionCount} questions,{" "}
                <time dateTime={interview.createdAt.toISOString()}>
                  {dateFormat.format(interview.createdAt)}
                </time>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
