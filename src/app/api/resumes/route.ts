import { MAX_RESUME_BYTES, MAX_RESUMES_PER_USER } from "@/lib/resume";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { buildProfile, NotAResumeError } from "@/server/resumes/build-profile";
import { extractResume, ResumeFileError } from "@/server/resumes/extract-text";
import { countResumes, createResume, saveProfile } from "@/server/resumes/repository";

// Reading the file and one AI call, including a retry.
export const maxDuration = 60;

const TOO_LARGE = "This file is larger than 4 MB. Upload a smaller one.";
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Your session has ended. Sign in again.");

  // Reject large uploads before reading them. The form adds a little to the file size.
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_RESUME_BYTES + 10_000) return fail(413, TOO_LARGE);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0)
    return fail(400, "Choose a file to upload.");
  if (file.size > MAX_RESUME_BYTES) return fail(413, TOO_LARGE);

  const db = getDb();
  if ((await countResumes(db, user.id)) >= MAX_RESUMES_PER_USER) {
    return fail(
      409,
      `You can keep up to ${MAX_RESUMES_PER_USER} resumes. Delete one you no longer need first.`,
    );
  }

  let resume;
  try {
    resume = await extractResume(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof ResumeFileError) return fail(422, error.message);
    throw error;
  }

  let profile = null;
  try {
    profile = await buildProfile(getAi(), user.id, resume.text);
  } catch (error) {
    if (error instanceof NotAResumeError) return fail(422, error.message);
    // The text is still worth keeping: the profile can be built later from the resume page.
    if (!(error instanceof AiError)) throw error;
  }

  const fileName =
    file.name
      .replace(/[\p{Cc}/\\]/gu, "")
      .trim()
      .slice(0, 120) || "Resume";
  const id = await createResume(db, user.id, { ...resume, fileName });
  if (profile) await saveProfile(db, user.id, id, profile);
  return Response.json({ id }, { status: 201 });
}
