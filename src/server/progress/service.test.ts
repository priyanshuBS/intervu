import { eq } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Correction, InterviewReport, MistakeType } from "@/lib/interview";
import { calculateStreak, dayIn } from "@/lib/streak";
import { deleteAccount } from "@/server/auth/delete-account";
import * as schema from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import {
  countSessions,
  findRecurring,
  listAtsScores,
  listHistory,
  listInterviewScores,
  listPracticeTimes,
  listRecurringMistakes,
} from "./service";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());

const at = (time: string) => new Date(`2026-12-${time}:00Z`);
const mistake = (original: string, type?: MistakeType): Correction => ({
  original,
  corrected: "fixed",
  reason: "",
  kind: "grammar",
  type,
});
const skills = {
  relevance: 50,
  depth: 50,
  structure: 50,
  clarity: 50,
  grammar: 50,
  communication: 50,
};
const report = (overall: number): InterviewReport => ({
  overall,
  skills,
  strengths: [],
  weaknesses: [],
  improvements: [],
});

/** Gives a user one of everything. */
async function fill(id: string) {
  const { db } = testDb;
  await db.insert(schema.user).values({ id, name: id, email: `${id}@example.com` });
  await db.insert(schema.session).values({
    id: `s-${id}`,
    token: `t-${id}`,
    userId: id,
    expiresAt: at("30T00:00"),
  });
  await db
    .insert(schema.account)
    .values({ id: `a-${id}`, accountId: id, providerId: "google", userId: id });
  await db.insert(schema.verification).values({
    id: `v-${id}`,
    identifier: `sign-in-otp-${id}@example.com`,
    value: "x",
    expiresAt: at("30T00:00"),
  });
  await db.insert(schema.usageEvents).values({ userId: id, kind: "chat", purpose: "x" });
  const [resume] = await db
    .insert(schema.resumes)
    .values({ userId: id, fileName: "cv.pdf", fileType: "pdf", text: "text" })
    .returning();

  const interview = {
    userId: id,
    profile: {} as never,
    jobDescription: "",
    type: "hr" as const,
    difficulty: "easy" as const,
    questionCount: 5,
    plannedQuestions: [],
  };
  const [first] = await db
    .insert(schema.interviews)
    .values([
      {
        ...interview,
        role: "First",
        status: "reported",
        report: report(40),
        createdAt: at("01T10:00"),
      },
      {
        ...interview,
        role: "Second",
        status: "reported",
        report: report(60),
        createdAt: at("02T10:00"),
      },
      { ...interview, role: "Open", createdAt: at("03T10:00") },
    ])
    .returning();
  await db.insert(schema.interviewTurns).values([
    {
      interviewId: first.id,
      position: 1,
      question: "Q",
      answer: "A",
      answeredAt: at("01T10:05"),
      feedback: {
        scores: skills,
        good: [],
        missing: [],
        corrections: [mistake("old", "tense")],
        sampleAnswer: "",
      },
    },
    { interviewId: first.id, position: 2, question: "Not answered" },
  ]);
  const [conversation] = await db
    .insert(schema.conversations)
    .values({ userId: id, topic: "daily", customTopic: "", createdAt: at("04T10:00") })
    .returning();
  await db.insert(schema.conversationTurns).values({
    conversationId: conversation.id,
    position: 1,
    message: "Hi",
    reply: "Hello",
    answeredAt: at("04T10:20"),
    correction: mistake("new", "tense"),
  });
  await db.insert(schema.jobRequirements).values({
    hash: id,
    requirements: { title: "", skills: [] },
  });
  await db.insert(schema.atsChecks).values({
    userId: id,
    resumeId: resume.id,
    fileName: "cv.pdf",
    score: 70,
    result: {} as never,
    createdAt: at("05T10:00"),
  });
  await db.insert(schema.pronunciationChecks).values({
    userId: id,
    text: "Hello",
    accent: "en-IN",
    score: 80,
    scores: {} as never,
    createdAt: at("06T10:00"),
  });
}

beforeEach(async () => {
  for (const table of [
    schema.user,
    schema.verification,
    schema.usageEvents,
    schema.jobRequirements,
  ])
    await testDb.db.delete(table);
  await fill("a");
  await fill("b");
});

describe("progress", () => {
  it("shows only the user's own finished results, oldest first", async () => {
    const scores = await listInterviewScores(testDb.db, "a");
    expect(scores.map(({ role, overall }) => [role, overall])).toEqual([
      ["First", 40],
      ["Second", 60],
    ]);
    expect(await listAtsScores(testDb.db, "a")).toHaveLength(1);
    expect(await listInterviewScores(testDb.db, "nobody")).toEqual([]);
  });

  it("counts practice only when something was answered", async () => {
    const times = await listPracticeTimes(testDb.db, "a");
    expect(times.sort()).toEqual([
      at("01T10:00").getTime(),
      at("04T10:15").getTime(),
      at("06T10:00").getTime(),
    ]);
  });

  it("finds the same mistake across interviews and conversations, newest first", async () => {
    expect(await listRecurringMistakes(testDb.db, "a")).toEqual([
      {
        type: "tense",
        count: 2,
        examples: [
          { original: "new", corrected: "fixed" },
          { original: "old", corrected: "fixed" },
        ],
      },
    ]);
  });

  it("does not call a single, untyped or punctuation mistake recurring", () => {
    const punctuation = { ...mistake("x", "article"), kind: "punctuation" as const };
    expect(
      findRecurring([
        mistake("x", "plural"),
        mistake("x"),
        mistake("y"),
        mistake("x", "other"),
        mistake("y", "other"),
        punctuation,
        punctuation,
      ]),
    ).toEqual([]);
  });

  it("merges the history and says when there is more", async () => {
    const some = await listHistory(testDb.db, "a", 4);
    expect(some.sessions.map(({ kind }) => kind)).toEqual([
      "pronunciation",
      "ats",
      "conversation",
      "interview",
    ]);
    expect(some.hasMore).toBe(true);
    const all = await listHistory(testDb.db, "a", 6);
    expect(all.sessions).toHaveLength(6);
    expect(all.hasMore).toBe(false);
  });
});

describe("deleting an account", () => {
  it("removes everything of this user and nothing of others", async () => {
    const { db } = testDb;
    expect(await countSessions(db, "a")).toEqual({
      interviews: 3,
      conversations: 1,
      atsChecks: 1,
      pronunciation: 1,
    });
    await deleteAccount(db, { id: "a", email: "a@example.com" });

    // Every table with a user id, so that a new table cannot be forgotten here.
    const tables = (Object.values(schema) as unknown[]).filter(
      (value): value is PgTable & { userId: never } =>
        typeof value === "object" && value !== null && "userId" in value,
    );
    expect(tables.length).toBeGreaterThanOrEqual(8);
    for (const table of tables) {
      const count = (id: string) => db.$count(table, eq(table.userId, id));
      expect([getTableConfig(table).name, await count("a")]).toEqual([
        getTableConfig(table).name,
        0,
      ]);
      expect(await count("b")).toBeGreaterThan(0);
    }
    expect(await db.$count(schema.interviewTurns)).toBe(2);
    expect(await db.$count(schema.conversationTurns)).toBe(1);
    expect(await db.$count(schema.verification)).toBe(1);
    expect(await db.$count(schema.user)).toBe(1);
    // Kept without an owner.
    expect(await db.$count(schema.usageEvents)).toBe(2);
  });
});

describe("streak", () => {
  const days = (...list: string[]) => list.map((day) => at(`${day}T12:00`).getTime());
  const streak = (times: number[], today = "2026-12-20") =>
    calculateStreak(times, "UTC", today);

  it("counts days in a row and keeps the streak until today is over", () => {
    expect(streak(days("18", "19", "20"))).toMatchObject({
      current: 3,
      practisedToday: true,
    });
    expect(streak(days("18", "19"))).toMatchObject({ current: 2, practisedToday: false });
    expect(streak(days("17", "18"))).toMatchObject({ current: 0, best: 2 });
    expect(streak([])).toMatchObject({ current: 0, best: 0 });
  });

  it("remembers the best streak and counts a day once", () => {
    const times = days("01", "02", "03", "04", "20", "20");
    expect(streak(times)).toMatchObject({ current: 1, best: 4 });
  });

  it("shows the last 14 days, also across months", () => {
    const { days: shown } = streak(days("01"), "2026-12-03");
    expect(shown).toHaveLength(14);
    expect(shown[0].day).toBe("2026-11-20");
    expect(shown.filter(({ practised }) => practised)).toEqual([
      { day: "2026-12-01", practised: true },
    ]);
  });

  it("uses the user's own calendar day", () => {
    const lateEvening = at("19T19:00").getTime();
    expect(dayIn("Asia/Kolkata", lateEvening)).toBe("2026-12-20");
    expect(dayIn("America/New_York", lateEvening)).toBe("2026-12-19");
  });
});
