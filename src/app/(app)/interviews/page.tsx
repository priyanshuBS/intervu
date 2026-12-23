import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { interviewRow, SessionList } from "@/components/session-list";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { listInterviews } from "@/server/interviews/repository";

export const metadata: Metadata = { title: "Interviews", robots: { index: false } };

export default async function InterviewsPage() {
  const user = await requireUser();
  const interviews = await listInterviews(getDb(), user.id);

  if (interviews.length === 0) {
    return (
      <section className="rounded-3xl bg-periwinkle p-7 text-ink sm:p-12">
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
      <div className="mt-10">
        <SessionList rows={interviews.map(interviewRow)} />
      </div>
    </>
  );
}
