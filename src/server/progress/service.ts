import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { Correction, MistakeType, Skill } from "@/lib/interview";
import { listAtsChecks } from "@/server/ats/service";
import { listConversations } from "@/server/conversations/repository";
import {
  atsChecks,
  conversations,
  conversationTurns,
  interviews,
  interviewTurns,
  pronunciationChecks,
} from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { listInterviews } from "@/server/interviews/repository";
import { listPronunciationChecks } from "@/server/pronunciation/service";

// Every query filters by the user's id.

/** More points would be too close together to read on a phone. */
const MAX_POINTS = 20;
const MAX_CORRECTIONS = 300;
const EXAMPLES_PER_MISTAKE = 2;

export type InterviewScore = {
  id: string;
  role: string;
  createdAt: Date;
  overall: number;
  skills: Record<Skill, number>;
};

/** The latest finished interviews, oldest first. */
export async function listInterviewScores(
  db: Db,
  userId: string,
): Promise<InterviewScore[]> {
  const rows = await db
    .select({
      id: interviews.id,
      role: interviews.role,
      createdAt: interviews.createdAt,
      report: interviews.report,
    })
    .from(interviews)
    .where(and(eq(interviews.userId, userId), eq(interviews.status, "reported")))
    .orderBy(desc(interviews.createdAt))
    .limit(MAX_POINTS);
  return rows
    .flatMap(({ report, ...row }) =>
      report ? [{ ...row, overall: report.overall, skills: report.skills }] : [],
    )
    .reverse();
}

/** The latest ATS checks, oldest first. */
export const listAtsScores = async (db: Db, userId: string) =>
  (await listAtsChecks(db, userId, MAX_POINTS)).reverse();

const PERIOD_SECONDS = 15 * 60;

/**
 * When the user answered something, rounded down to 15 minutes. That is exact enough for days
 * in every time zone, and keeps the list short.
 */
export async function listPracticeTimes(db: Db, userId: string): Promise<number[]> {
  const period = (
    column:
      | typeof interviewTurns.answeredAt
      | typeof conversationTurns.answeredAt
      | typeof pronunciationChecks.createdAt,
  ) =>
    sql<number>`floor(extract(epoch from ${column}) / ${sql.raw(String(PERIOD_SECONDS))})::int`;
  const [interviewRows, conversationRows, pronunciationRows] = await Promise.all([
    db
      .selectDistinct({ period: period(interviewTurns.answeredAt) })
      .from(interviewTurns)
      .innerJoin(interviews, eq(interviews.id, interviewTurns.interviewId))
      .where(and(eq(interviews.userId, userId), isNotNull(interviewTurns.answeredAt))),
    db
      .selectDistinct({ period: period(conversationTurns.answeredAt) })
      .from(conversationTurns)
      .innerJoin(conversations, eq(conversations.id, conversationTurns.conversationId))
      .where(
        and(eq(conversations.userId, userId), isNotNull(conversationTurns.answeredAt)),
      ),
    db
      .selectDistinct({ period: period(pronunciationChecks.createdAt) })
      .from(pronunciationChecks)
      .where(eq(pronunciationChecks.userId, userId)),
  ]);
  const periods = new Set(
    [...interviewRows, ...conversationRows, ...pronunciationRows].map(
      (row) => row.period,
    ),
  );
  return [...periods].map((value) => value * PERIOD_SECONDS * 1000);
}

export type RecurringMistake = {
  type: MistakeType;
  count: number;
  examples: Pick<Correction, "original" | "corrected">[];
};

/** Groups corrections by kind of mistake. Takes the newest first, and keeps only repeats. */
export function findRecurring(corrections: Correction[]): RecurringMistake[] {
  const groups = new Map<MistakeType, Correction[]>();
  for (const correction of corrections) {
    // Corrections from before types were recorded cannot be grouped.
    if (correction.kind !== "grammar" || !correction.type || correction.type === "other")
      continue;
    groups.set(correction.type, [...(groups.get(correction.type) ?? []), correction]);
  }
  return [...groups]
    .filter(([, items]) => items.length >= 2)
    .map(([type, items]) => ({
      type,
      count: items.length,
      examples: items
        .slice(0, EXAMPLES_PER_MISTAKE)
        .map(({ original, corrected }) => ({ original, corrected })),
    }))
    .sort((a, b) => b.count - a.count);
}

export async function listRecurringMistakes(
  db: Db,
  userId: string,
): Promise<RecurringMistake[]> {
  const [fromInterviews, fromConversations] = await Promise.all([
    db
      .select({
        at: interviewTurns.createdAt,
        corrections: sql<Correction[] | null>`${interviewTurns.feedback}->'corrections'`,
      })
      .from(interviewTurns)
      .innerJoin(interviews, eq(interviews.id, interviewTurns.interviewId))
      .where(and(eq(interviews.userId, userId), isNotNull(interviewTurns.feedback)))
      .orderBy(desc(interviewTurns.createdAt))
      .limit(MAX_CORRECTIONS),
    db
      .select({
        at: conversationTurns.createdAt,
        correction: conversationTurns.correction,
      })
      .from(conversationTurns)
      .innerJoin(conversations, eq(conversations.id, conversationTurns.conversationId))
      .where(
        and(eq(conversations.userId, userId), isNotNull(conversationTurns.correction)),
      )
      .orderBy(desc(conversationTurns.createdAt))
      .limit(MAX_CORRECTIONS),
  ]);
  const newestFirst = [
    ...fromInterviews.map(({ at, corrections }) => ({ at, items: corrections ?? [] })),
    ...fromConversations.map(({ at, correction }) => ({
      at,
      items: correction ? [correction] : [],
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return findRecurring(newestFirst.flatMap(({ items }) => items));
}

/** Interviews, conversations, ATS and pronunciation checks together, newest first. */
export async function listHistory(db: Db, userId: string, limit: number) {
  // One more than needed, to know whether there are older ones.
  const [interviewRows, conversationRows, atsRows, pronunciationRows] = await Promise.all(
    [
      listInterviews(db, userId, limit + 1),
      listConversations(db, userId, limit + 1),
      listAtsChecks(db, userId, limit + 1),
      listPronunciationChecks(db, userId, limit + 1),
    ],
  );
  const all = [
    ...interviewRows.map((row) => ({ kind: "interview" as const, ...row })),
    ...conversationRows.map((row) => ({ kind: "conversation" as const, ...row })),
    ...atsRows.map((row) => ({ kind: "ats" as const, ...row })),
    ...pronunciationRows.map((row) => ({ kind: "pronunciation" as const, ...row })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return { sessions: all.slice(0, limit), hasMore: all.length > limit };
}

/** How much an account holds, shown before it is deleted. */
export async function countSessions(db: Db, userId: string) {
  const [row] = await db
    .select({
      interviews: db.$count(interviews, eq(interviews.userId, userId)),
      conversations: db.$count(conversations, eq(conversations.userId, userId)),
      atsChecks: db.$count(atsChecks, eq(atsChecks.userId, userId)),
      pronunciation: db.$count(
        pronunciationChecks,
        eq(pronunciationChecks.userId, userId),
      ),
    })
    .from(sql`(select 1) as one`);
  return row;
}
