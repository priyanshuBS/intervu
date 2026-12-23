import type { Metadata } from "next";
import Link from "next/link";
import { ResumeUpload } from "@/components/resume-upload";
import { MAX_RESUMES_PER_USER } from "@/lib/resume";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { listResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "Resumes", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export default async function ResumesPage() {
  const user = await requireUser();
  const resumes = await listResumes(getDb(), user.id);

  return (
    <>
      <h1 className="display text-5xl sm:text-6xl">Resumes</h1>
      <p className="mt-4 max-w-prose text-lg text-muted-foreground">
        Interview questions come from what is written here. Keep a version for each kind
        of job you want.
      </p>

      <div className="mt-8">
        {resumes.length < MAX_RESUMES_PER_USER ? (
          <ResumeUpload />
        ) : (
          <p className="rounded-3xl bg-sun p-8 text-lg font-semibold text-ink">
            You have {MAX_RESUMES_PER_USER} resumes, which is the most you can keep.
            Delete one to upload another.
          </p>
        )}
      </div>

      {resumes.length > 0 && (
        <ul className="mt-10 border-t-2 border-foreground">
          {resumes.map((resume) => (
            <li key={resume.id} className="border-b-2 border-foreground">
              <Link
                href={`/resumes/${resume.id}`}
                className="grid grid-cols-1 gap-1 rounded-sm py-6 outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring sm:px-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-baseline md:gap-8"
              >
                <span className="min-w-0 text-xl font-bold break-words">
                  {resume.fileName}
                </span>
                <span className="text-muted-foreground">
                  {resume.profile
                    ? resume.profile.headline || "Profile ready"
                    : "Profile not built yet"}
                </span>
                <time
                  dateTime={resume.createdAt.toISOString()}
                  className="text-muted-foreground tabular-nums"
                >
                  {dateFormat.format(resume.createdAt)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
