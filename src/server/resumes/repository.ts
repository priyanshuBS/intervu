import { and, count, desc, eq } from "drizzle-orm";
import type { ResumeProfile } from "@/lib/resume";
import { hideQueryValues } from "@/server/db/hide-query-values";
import { resumes } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import type { ExtractedResume } from "./extract-text";

// Every function takes the user's id, and every query filters by it.
const owned = (userId: string, id: string) =>
  and(eq(resumes.id, id), eq(resumes.userId, userId));

export function listResumes(db: Db, userId: string) {
  return db
    .select({
      id: resumes.id,
      fileName: resumes.fileName,
      fileType: resumes.fileType,
      profile: resumes.profile,
      createdAt: resumes.createdAt,
    })
    .from(resumes)
    .where(eq(resumes.userId, userId))
    .orderBy(desc(resumes.createdAt));
}

export async function countResumes(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(resumes)
    .where(eq(resumes.userId, userId));
  return row.value;
}

export async function getResume(db: Db, userId: string, id: string) {
  const [resume] = await db.select().from(resumes).where(owned(userId, id));
  return resume ?? null;
}

export async function createResume(
  db: Db,
  userId: string,
  resume: ExtractedResume & { fileName: string },
): Promise<string> {
  const [row] = await hideQueryValues(
    db
      .insert(resumes)
      .values({ ...resume, userId })
      .returning({ id: resumes.id }),
  );
  return row.id;
}

export async function saveProfile(
  db: Db,
  userId: string,
  id: string,
  profile: ResumeProfile,
) {
  await hideQueryValues(db.update(resumes).set({ profile }).where(owned(userId, id)));
}

export async function deleteResume(db: Db, userId: string, id: string) {
  await db.delete(resumes).where(owned(userId, id));
}
