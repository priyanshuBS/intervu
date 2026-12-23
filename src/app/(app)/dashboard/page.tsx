import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { listAtsChecks } from "@/server/ats/service";
import { StreakLine } from "@/components/practice-streak";
import { topicTitle } from "@/lib/conversation";
import { requireUser } from "@/server/auth/current-user";
import { listConversations } from "@/server/conversations/repository";
import { getDb } from "@/server/db";
import { listInterviews } from "@/server/interviews/repository";
import { listPracticeTimes } from "@/server/progress/service";
import { getPronunciation } from "@/server/pronunciation";
import { countResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await requireUser();
  const [resumeCount, [latest], [latestCheck], [latestTalk], times] = await Promise.all([
    countResumes(getDb(), user.id),
    listInterviews(getDb(), user.id, 1),
    listAtsChecks(getDb(), user.id, 1),
    listConversations(getDb(), user.id, 1),
    listPracticeTimes(getDb(), user.id),
  ]);
  // People who sign in by email have no name.
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <section className="rounded-3xl bg-blue p-7 text-white sm:p-12">
        <h1 className="display text-[clamp(1.75rem,8.5vw,6.5rem)] break-words">
          {firstName ? `Hello, ${firstName}.` : "Hello."}
        </h1>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <StreakLine times={times} />
          <LinkButton
            href="/progress"
            size="xl"
            className="bg-white text-ink hover:bg-sun"
          >
            See your progress
          </LinkButton>
        </div>
      </section>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl bg-sun p-7 text-ink sm:p-12">
          <h2 className="display text-3xl">
            {resumeCount === 0
              ? "Start with your resume"
              : `${resumeCount} ${resumeCount === 1 ? "resume" : "resumes"} ready`}
          </h2>
          <p className="mt-4 mb-8 max-w-prose text-lg">
            {resumeCount === 0
              ? "Your interviewer reads it before asking you anything."
              : "Check what your interviewer will know about you, or add a version for another job."}
          </p>
          <LinkButton
            href="/resumes"
            size="xl"
            className="bg-ink text-white hover:bg-ink/85"
          >
            {resumeCount === 0 ? "Upload a resume" : "Open resumes"}
          </LinkButton>
        </section>
        <section className="rounded-3xl bg-periwinkle p-7 text-ink sm:p-12">
          <h2 className="display text-3xl">
            {!latest
              ? "Practise an interview"
              : latest.status === "reported"
                ? `Last score: ${latest.overallScore}`
                : "Pick up where you left off"}
          </h2>
          <p className="mt-4 mb-8 max-w-prose text-lg break-words">
            {latest
              ? latest.role
              : "Five or ten questions about your own work, then an honest report."}
          </p>
          <div className="flex flex-wrap gap-3">
            {latest && (
              <LinkButton
                href={`/interviews/${latest.id}`}
                size="xl"
                className="bg-ink text-white hover:bg-ink/85"
              >
                {latest.status === "reported" ? "See the report" : "Continue"}
              </LinkButton>
            )}
            {(!latest || latest.status === "reported") && (
              <LinkButton
                href="/interviews/new"
                size="xl"
                className="bg-white text-ink hover:bg-white/80"
              >
                New interview
              </LinkButton>
            )}
          </div>
        </section>
        <section className="rounded-3xl bg-tomato p-7 text-ink sm:p-12">
          <h2 className="display text-3xl">
            {latestCheck ? `ATS score: ${latestCheck.score}` : "Check your resume"}
          </h2>
          <p className="mt-4 mb-8 max-w-prose text-lg break-words">
            {latestCheck
              ? `${latestCheck.fileName}, ${latestCheck.isGeneral ? "general check" : (latestCheck.jobTitle ?? "matched with a job")}`
              : "See which skills a job asks for that your resume does not show, and what software could misread."}
          </p>
          <div className="flex flex-wrap gap-3">
            {latestCheck && (
              <LinkButton
                href={`/ats/${latestCheck.id}`}
                size="xl"
                className="bg-ink text-white hover:bg-ink/85"
              >
                See the result
              </LinkButton>
            )}
            <LinkButton
              href="/ats"
              size="xl"
              className={
                latestCheck
                  ? "bg-white text-ink hover:bg-white/80"
                  : "bg-ink text-white hover:bg-ink/85"
              }
            >
              {latestCheck ? "New check" : "Check a resume"}
            </LinkButton>
          </div>
        </section>
        <section className="rounded-3xl bg-ink p-7 text-white sm:p-12 dark:bg-accent">
          <h2 className="display text-3xl">
            {latestTalk?.status === "active" ? "Keep talking" : "Have a conversation"}
          </h2>
          <p className="mt-4 mb-8 max-w-prose text-lg break-words">
            {latestTalk
              ? `Last topic: ${topicTitle(latestTalk)}`
              : "Talk about daily life, work or your own topic, with small corrections on the side."}
          </p>
          <div className="flex flex-wrap gap-3">
            {latestTalk && (
              <LinkButton
                href={`/conversations/${latestTalk.id}`}
                size="xl"
                className="bg-sun text-ink hover:bg-white"
              >
                {latestTalk.status === "active" ? "Continue" : "See the last one"}
              </LinkButton>
            )}
            <LinkButton
              href="/conversations"
              size="xl"
              className={
                latestTalk
                  ? "bg-white text-ink hover:bg-white/80"
                  : "bg-sun text-ink hover:bg-white"
              }
            >
              {latestTalk ? "New conversation" : "Start talking"}
            </LinkButton>
          </div>
        </section>
        {getPronunciation() && (
          <section className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-3xl bg-card p-7 sm:p-12 lg:col-span-2">
            <div>
              <h2 className="display text-3xl">Say it clearly</h2>
              <p className="mt-4 max-w-prose text-lg">
                Read a short text aloud and see which words were not clear.
              </p>
            </div>
            <LinkButton href="/pronunciation" size="xl">
              Check my pronunciation
            </LinkButton>
          </section>
        )}
      </div>
    </>
  );
}
