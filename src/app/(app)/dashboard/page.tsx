import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { countResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await requireUser();
  const resumeCount = await countResumes(getDb(), user.id);
  // People who sign in by email have no name.
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <section className="rounded-3xl bg-blue p-7 text-white sm:p-12">
        <h1 className="display text-[clamp(2.75rem,8vw,6.5rem)] break-words">
          {firstName ? `Hello, ${firstName}.` : "Hello."}
        </h1>
        <p className="mt-6 text-lg break-all">Signed in as {user.email}</p>
      </section>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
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
        <section className="rounded-3xl bg-pink p-7 text-ink sm:p-12">
          <h2 className="display text-3xl">No practice yet</h2>
          <p className="mt-4 max-w-prose text-lg">
            Mock interviews are being built next. Your reports and progress will appear
            here.
          </p>
        </section>
      </div>
    </>
  );
}
