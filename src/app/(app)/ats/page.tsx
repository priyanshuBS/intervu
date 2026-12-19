import type { Metadata } from "next";
import { AtsCheckForm } from "@/components/ats-check-form";
import { LinkButton } from "@/components/link-button";
import { listAtsChecks } from "@/server/ats/service";
import { atsRow, SessionList } from "@/components/session-list";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { listResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "ATS check", robots: { index: false } };

// The server action on this page can make an AI call.
export const maxDuration = 60;

export default async function AtsPage() {
  const user = await requireUser();
  const [resumes, checks] = await Promise.all([
    listResumes(getDb(), user.id),
    listAtsChecks(getDb(), user.id),
  ]);

  return (
    <>
      {resumes.length === 0 ? (
        <section className="rounded-3xl bg-sun p-7 text-ink sm:p-12">
          <h1 className="display text-4xl sm:text-6xl">First, your resume</h1>
          <p className="mt-5 mb-8 max-w-2xl text-lg">
            Upload it once. Then you can check it against as many jobs as you like.
          </p>
          <LinkButton
            href="/resumes"
            size="xl"
            className="bg-ink text-white hover:bg-ink/85"
          >
            Upload a resume
          </LinkButton>
        </section>
      ) : (
        <>
          <h1 className="display text-5xl sm:text-6xl">ATS check</h1>
          <p className="mt-4 mb-10 max-w-prose text-lg text-muted-foreground">
            Companies use an applicant tracking system (ATS) to read and search resumes.
            See what it could miss in yours, and how to fix it.
          </p>
          <AtsCheckForm
            resumes={resumes.map(({ id, fileName, profile }) => ({
              id,
              fileName,
              headline: profile?.headline ?? "",
            }))}
          />
        </>
      )}

      {checks.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold">Your checks</h2>
          <SessionList rows={checks.map(atsRow)} />
        </section>
      )}
    </>
  );
}
