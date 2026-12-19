import type { Metadata } from "next";
import { InterviewSetupForm } from "@/components/interview-setup-form";
import { LinkButton } from "@/components/link-button";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { listResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "New interview", robots: { index: false } };

// The server action on this page makes an AI call.
export const maxDuration = 60;

export default async function NewInterviewPage() {
  const user = await requireUser();
  const resumes = await listResumes(getDb(), user.id);
  const ready = resumes.flatMap(({ id, fileName, profile }) =>
    profile ? [{ id, fileName, headline: profile.headline }] : [],
  );

  if (ready.length === 0) {
    return (
      <section className="rounded-3xl bg-sun p-7 text-ink sm:p-12">
        <h1 className="display text-4xl sm:text-6xl">
          {resumes.length === 0 ? "First, your resume" : "One step left"}
        </h1>
        <p className="mt-5 mb-8 max-w-2xl text-lg">
          {resumes.length === 0
            ? "The questions come from what you have actually done, so the interviewer needs to read your resume first."
            : "Your resume is saved, but its profile is not built yet. Open it and choose “Build the profile”."}
        </p>
        <LinkButton
          href="/resumes"
          size="xl"
          className="bg-ink text-white hover:bg-ink/85"
        >
          {resumes.length === 0 ? "Upload a resume" : "Open resumes"}
        </LinkButton>
      </section>
    );
  }

  return (
    <>
      <h1 className="display text-5xl sm:text-6xl">New interview</h1>
      <p className="mt-4 mb-10 max-w-prose text-lg text-muted-foreground">
        The interviewer asks out loud and you answer out loud. Find a quiet place and
        allow the microphone when your browser asks.
      </p>
      <InterviewSetupForm resumes={ready} />
    </>
  );
}
