import { createHash } from "node:crypto";
import { and, count, desc, eq, sql } from "drizzle-orm";
import type { JobRequirements, Rewrite } from "@/lib/ats";
import type { Ai } from "@/server/ai/create-ai";
import { hideQueryValues } from "@/server/db/hide-query-values";
import { atsChecks, jobRequirements } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { getResume } from "@/server/resumes/repository";
import { readRequirements, writeRewrites } from "./prompts";
import { scoreResume } from "./score";

/** A problem the user can fix. `message` is safe to display. */
export class AtsError extends Error {}

const MAX_CHECKS_PER_USER = 100;

const owned = (userId: string, id: string) =>
  and(eq(atsChecks.id, id), eq(atsChecks.userId, userId));

/** Reads a job description with AI the first time and from the database after that. */
async function getRequirements(
  db: Db,
  ai: Ai,
  userId: string,
  jobDescription: string,
): Promise<JobRequirements> {
  const normalised = jobDescription.replace(/\s+/g, " ").trim();
  const hash = createHash("sha256").update(normalised).digest("hex");
  const find = async () => {
    const [row] = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.hash, hash));
    return row?.requirements;
  };
  const known = await find();
  if (known) return known;

  const requirements = await readRequirements(ai, userId, normalised);
  if (requirements.skills.length === 0) {
    throw new AtsError(
      "No skills were found in this job description. Paste the part that lists the requirements, or leave it empty for a general check.",
    );
  }
  await hideQueryValues(
    db.insert(jobRequirements).values({ hash, requirements }).onConflictDoNothing(),
  );
  // If two checks ran at the same time, both use the version that was saved first.
  return (await find()) ?? requirements;
}

export async function runAtsCheck(
  db: Db,
  ai: Ai,
  userId: string,
  { resumeId, jobDescription }: { resumeId: string; jobDescription: string },
): Promise<string> {
  const resume = await getResume(db, userId, resumeId);
  if (!resume) throw new AtsError("Choose a resume.");
  const [{ value: checks }] = await db
    .select({ value: count() })
    .from(atsChecks)
    .where(eq(atsChecks.userId, userId));
  if (checks >= MAX_CHECKS_PER_USER) {
    throw new AtsError(
      `You can keep up to ${MAX_CHECKS_PER_USER} checks. Delete some old ones first.`,
    );
  }

  const job = jobDescription
    ? await getRequirements(db, ai, userId, jobDescription)
    : null;
  const result = scoreResume({
    text: resume.text,
    pageCount: resume.pageCount,
    layout: resume.layout,
    job,
  });
  const [row] = await hideQueryValues(
    db
      .insert(atsChecks)
      .values({
        userId,
        resumeId: resume.id,
        fileName: resume.fileName,
        jobTitle: job?.title || null,
        score: result.score,
        result,
      })
      .returning({ id: atsChecks.id }),
  );
  return row.id;
}

/** Saved after the first time, so asking again costs nothing. */
export async function suggestRewrites(
  db: Db,
  ai: Ai,
  userId: string,
  id: string,
): Promise<Rewrite[]> {
  const check = await getAtsCheck(db, userId, id);
  if (!check) throw new AtsError("This check no longer exists.");
  if (check.rewrites) return check.rewrites;
  const { weakLines } = check.result;
  if (weakLines.length === 0) return [];
  const rewrites = await writeRewrites(ai, userId, weakLines);
  if (rewrites.length === 0) {
    throw new AtsError(
      "No line could be improved without inventing facts. Try again, or follow the fixes above.",
    );
  }
  await hideQueryValues(db.update(atsChecks).set({ rewrites }).where(owned(userId, id)));
  return rewrites;
}

export async function getAtsCheck(db: Db, userId: string, id: string) {
  const [check] = await db.select().from(atsChecks).where(owned(userId, id));
  return check ?? null;
}

export function listAtsChecks(db: Db, userId: string, limit = MAX_CHECKS_PER_USER) {
  return db
    .select({
      id: atsChecks.id,
      fileName: atsChecks.fileName,
      jobTitle: atsChecks.jobTitle,
      score: atsChecks.score,
      isGeneral: sql<boolean>`(${atsChecks.result}->>'isGeneral')::boolean`,
      createdAt: atsChecks.createdAt,
    })
    .from(atsChecks)
    .where(eq(atsChecks.userId, userId))
    .orderBy(desc(atsChecks.createdAt))
    .limit(limit);
}

export async function deleteAtsCheck(db: Db, userId: string, id: string) {
  await db.delete(atsChecks).where(owned(userId, id));
}
