import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { AnswerMode, InterviewReport, TurnFeedback } from "@/lib/interview";
import type { SpeechStats } from "@/lib/speech";
import { hideQueryValues } from "@/server/db/hide-query-values";
import { interviews, interviewTurns } from "@/server/db/schema";
import type { Db } from "@/server/db/types";

export type Interview = typeof interviews.$inferSelect;
export type Turn = typeof interviewTurns.$inferSelect;

/** The only way to load an interview: turns are reachable only through their owner. */
export async function getInterview(
  db: Db,
  userId: string,
  id: string,
): Promise<{ interview: Interview; turns: Turn[] } | null> {
  const [interview] = await db
    .select()
    .from(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, userId)));
  if (!interview) return null;
  const turns = await db
    .select()
    .from(interviewTurns)
    .where(eq(interviewTurns.interviewId, interview.id))
    .orderBy(asc(interviewTurns.position));
  return { interview, turns };
}

export function listInterviews(db: Db, userId: string, limit = 100) {
  return db
    .select({
      id: interviews.id,
      role: interviews.role,
      type: interviews.type,
      difficulty: interviews.difficulty,
      questionCount: interviews.questionCount,
      status: interviews.status,
      overallScore: interviews.overallScore,
      createdAt: interviews.createdAt,
    })
    .from(interviews)
    .where(eq(interviews.userId, userId))
    .orderBy(desc(interviews.createdAt))
    .limit(limit);
}

export async function listRecentQuestions(db: Db, userId: string): Promise<string[]> {
  const rows = await db
    .select({ question: interviewTurns.question })
    .from(interviewTurns)
    .innerJoin(interviews, eq(interviews.id, interviewTurns.interviewId))
    .where(and(eq(interviews.userId, userId), eq(interviewTurns.isFollowUp, false)))
    .orderBy(desc(interviewTurns.createdAt))
    .limit(15);
  return rows.map((row) => row.question);
}

export async function createInterview(
  db: Db,
  values: typeof interviews.$inferInsert,
): Promise<string> {
  const [row] = await hideQueryValues(
    db.insert(interviews).values(values).returning({ id: interviews.id }),
  );
  return row.id;
}

/** Does nothing if this position was already asked, for example by a double click. */
export async function addTurn(
  db: Db,
  turn: { interviewId: string; position: number; question: string; isFollowUp: boolean },
) {
  await hideQueryValues(db.insert(interviewTurns).values(turn).onConflictDoNothing());
}

/** An answer is final: a second submit for the same question is ignored. */
export async function saveAnswer(
  db: Db,
  turnId: string,
  answer: string,
  answerMode: AnswerMode,
) {
  await hideQueryValues(
    db
      .update(interviewTurns)
      .set({ answer, answerMode, answeredAt: new Date() })
      .where(and(eq(interviewTurns.id, turnId), isNull(interviewTurns.answer))),
  );
}

/** Replaces an earlier recording, but only until the answer has been sent. */
export async function saveTranscript(
  db: Db,
  turnId: string,
  transcript: string,
  speech: SpeechStats,
) {
  await hideQueryValues(
    db
      .update(interviewTurns)
      .set({ transcript, speech })
      .where(and(eq(interviewTurns.id, turnId), isNull(interviewTurns.answer))),
  );
}

export async function saveFeedback(db: Db, turnId: string, feedback: TurnFeedback) {
  await hideQueryValues(
    db.update(interviewTurns).set({ feedback }).where(eq(interviewTurns.id, turnId)),
  );
}

export async function finishInterview(db: Db, id: string) {
  await db
    .update(interviews)
    .set({ status: "finished" })
    .where(and(eq(interviews.id, id), eq(interviews.status, "active")));
}

export async function saveReport(db: Db, id: string, report: InterviewReport) {
  await hideQueryValues(
    db
      .update(interviews)
      .set({ report, overallScore: report.overall, status: "reported" })
      .where(eq(interviews.id, id)),
  );
}

export async function deleteInterview(db: Db, userId: string, id: string) {
  await db
    .delete(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, userId)));
}
