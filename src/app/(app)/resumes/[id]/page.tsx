import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BuildProfileButton } from "@/components/build-profile-button";
import { DeleteButton } from "@/components/delete-button";
import { ResumeProfileView } from "@/components/resume-profile-view";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { getResume } from "@/server/resumes/repository";
import { deleteResumeAction } from "../actions";

export const metadata: Metadata = { title: "Resume", robots: { index: false } };

// Server actions on this page can make an AI call.
export const maxDuration = 60;

export default async function ResumePage({ params }: PageProps<"/resumes/[id]">) {
  const user = await requireUser();
  const id = z.uuid().safeParse((await params).id);
  const resume = id.success ? await getResume(getDb(), user.id, id.data) : null;
  if (!resume) notFound();
  const { profile } = resume;

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/resumes"
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-5" aria-hidden />
          All resumes
        </Link>
        <DeleteButton
          title="Delete this resume?"
          description={`${resume.fileName} and its profile will be removed for good. Past interviews and ATS checks stay until you delete them.`}
          action={deleteResumeAction.bind(null, resume.id)}
        />
      </div>

      {profile ? (
        <section className="mt-6 rounded-3xl bg-blue p-7 text-white sm:p-12">
          <p className="break-words">{resume.fileName}</p>
          <h1 className="display mt-4 text-4xl break-words sm:text-6xl">
            {profile.headline || "Your profile"}
          </h1>
          <p className="mt-6 max-w-3xl text-lg">{profile.summary}</p>
        </section>
      ) : (
        <section className="mt-6 rounded-3xl bg-tomato p-7 text-ink sm:p-12">
          <p className="break-words">{resume.fileName}</p>
          <h1 className="display mt-4 text-4xl sm:text-5xl">Saved, but not read yet</h1>
          <p className="mt-5 mb-8 max-w-2xl text-lg">
            Your resume text is safe. The profile could not be built during the upload,
            usually because a usage limit was reached. You do not need to upload it again.
          </p>
          <BuildProfileButton id={resume.id} />
        </section>
      )}

      {profile && (
        <div className="mt-10">
          <p className="mb-8 max-w-prose text-lg text-muted-foreground">
            This is what your interviewer will know about you. If something important is
            missing, make it clearer in your resume and upload it again.
          </p>
          <ResumeProfileView profile={profile} />
        </div>
      )}

      <details className="group mt-6 rounded-2xl bg-muted">
        <summary className="rounded-2xl px-6 py-5 text-lg font-bold outline-none focus-visible:ring-4 focus-visible:ring-ring">
          Text we read from the file
          {resume.pageCount !== null &&
            ` (${resume.pageCount} ${resume.pageCount === 1 ? "page" : "pages"})`}
        </summary>
        <p className="px-6 pb-6 break-words whitespace-pre-wrap">{resume.text}</p>
      </details>
    </>
  );
}
