import { and, desc, eq } from "drizzle-orm";
import type { PronunciationSetup } from "@/lib/pronunciation";
import { AiError } from "@/server/ai/errors";
import { releaseUsage, reserveUsage, type UsageLimits } from "@/server/ai/usage";
import { hideQueryValues } from "@/server/db/hide-query-values";
import { pronunciationChecks } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { UserError } from "@/server/errors";
import type { Assess } from "./azure";

const MAX_CHECKS_PER_USER = 100;

export type PronunciationService = { assess: Assess; limits: UsageLimits };

const owned = (userId: string, id: string) =>
  and(eq(pronunciationChecks.id, id), eq(pronunciationChecks.userId, userId));

/** Scores a recording. Only the text and the scores are saved, never the audio. */
export async function checkPronunciation(
  db: Db,
  { assess, limits }: PronunciationService,
  userId: string,
  { text, accent }: PronunciationSetup,
  wav: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const saved = await db.$count(
    pronunciationChecks,
    eq(pronunciationChecks.userId, userId),
  );
  if (saved >= MAX_CHECKS_PER_USER) {
    throw new UserError(
      `You can keep up to ${MAX_CHECKS_PER_USER} results. Delete some old ones first.`,
    );
  }
  const usage = await reserveUsage(db, limits, {
    userId,
    kind: "pronunciation",
    purpose: "pronunciation",
  });
  let scores;
  try {
    scores = await assess({ text, accent, wav });
  } catch (error) {
    // Azure did not score it, so it does not count for the user.
    if (error instanceof AiError) await releaseUsage(db, usage);
    throw error;
  }
  const [row] = await hideQueryValues(
    db
      .insert(pronunciationChecks)
      .values({ userId, text, accent, score: scores.overall, scores })
      .returning({ id: pronunciationChecks.id }),
  );
  return row.id;
}

export async function getPronunciationCheck(db: Db, userId: string, id: string) {
  const [check] = await db.select().from(pronunciationChecks).where(owned(userId, id));
  return check ?? null;
}

export const listPronunciationChecks = (
  db: Db,
  userId: string,
  limit = MAX_CHECKS_PER_USER,
) =>
  db
    .select({
      id: pronunciationChecks.id,
      text: pronunciationChecks.text,
      accent: pronunciationChecks.accent,
      score: pronunciationChecks.score,
      createdAt: pronunciationChecks.createdAt,
    })
    .from(pronunciationChecks)
    .where(eq(pronunciationChecks.userId, userId))
    .orderBy(desc(pronunciationChecks.createdAt))
    .limit(limit);

export async function deletePronunciationCheck(db: Db, userId: string, id: string) {
  await db.delete(pronunciationChecks).where(owned(userId, id));
}
