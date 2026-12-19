import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AtsResult } from "@/lib/ats";
import { conversations, interviews, interviewTurns } from "@/server/db/schema";
import { atsChecks, usageEvents, user } from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import type { Email } from "./send-email";
import { sendReport } from "./send-report";

const skills = {
  relevance: 50,
  depth: 51,
  structure: 52,
  clarity: 53,
  grammar: 54,
  communication: 55,
};
const OWNER = { id: "a", email: "a@example.com" };
const OTHER = { id: "b", email: "b@example.com" };
const SITE = "https://intervu.example";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let ids: { interview: string; open: string; conversation: string; ats: string };
const sent: Email[] = [];
const send = async (email: Email) => void sent.push(email);

beforeAll(async () => {
  testDb = await createTestDb();
  const { db } = testDb;
  await db.insert(user).values([
    { ...OWNER, name: "A" },
    { ...OTHER, name: "B" },
  ]);
  const setup = {
    userId: "a",
    profile: {} as never,
    jobDescription: "",
    type: "hr" as const,
    difficulty: "easy" as const,
    questionCount: 5,
    plannedQuestions: [],
  };
  const [interview, open] = await db
    .insert(interviews)
    .values([
      {
        ...setup,
        role: "Developer\r\nBcc: x@example.com",
        status: "reported",
        report: {
          overall: 64,
          skills,
          strengths: [{ point: "Clear", quote: "I did it" }],
          weaknesses: [],
          improvements: [{ title: "Numbers", action: "Add one." }],
        },
      },
      { ...setup, role: "Open" },
    ])
    .returning();
  await db.insert(interviewTurns).values({
    interviewId: interview.id,
    position: 1,
    question: "Why?",
    answer: '<img src=x onerror="alert(1)"> & more',
    feedback: {
      scores: skills,
      good: [],
      missing: [],
      corrections: [
        { original: "I goed", corrected: "I went", reason: "", kind: "grammar" },
      ],
      sampleAnswer: "",
    },
  });
  const [conversation] = await db
    .insert(conversations)
    .values({
      userId: "a",
      topic: "daily",
      customTopic: "",
      status: "summarised",
      summary: { patterns: [], vocabulary: [], fluency: "Smooth.", tips: [] },
    })
    .returning();
  const result: AtsResult = {
    score: 70,
    isGeneral: false,
    categories: [{ key: "keywords", score: 20, max: 35 }],
    checks: [
      {
        id: "x",
        category: "basics",
        title: "Dates differ",
        severity: "low",
        met: 0,
        weight: 1,
        evidence: [],
        fix: "Use one format.",
      },
    ],
    matched: [],
    missing: [{ name: "Docker", required: true }],
    weakLines: [],
    layoutChecked: true,
  };
  const [ats] = await db
    .insert(atsChecks)
    .values({ userId: "a", fileName: "cv.pdf", score: 70, result })
    .returning();
  ids = {
    interview: interview.id,
    open: open.id,
    conversation: conversation.id,
    ats: ats.id,
  };
});
afterAll(() => testDb.close());
beforeEach(async () => {
  sent.length = 0;
  await testDb.db.delete(usageEvents);
});

describe("emailing a report", () => {
  it("escapes what the user wrote and keeps the subject on one line", async () => {
    await sendReport(testDb.db, send, SITE, OWNER, "interview", ids.interview);
    const [email] = sent;
    expect(email.to).toBe(OWNER.email);
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; more",
    );
    expect(email.html).toContain("I goed → I went");
    expect(email.html).not.toContain("Weaknesses");
    expect(email.text).toContain("Score: 64 out of 100");
    expect(email.text).toContain(`${SITE}/interviews/${ids.interview}`);
  });

  it("works for conversations and resume checks", async () => {
    await sendReport(testDb.db, send, SITE, OWNER, "conversation", ids.conversation);
    await sendReport(testDb.db, send, SITE, OWNER, "ats", ids.ats);
    expect(sent[0].text).toContain("Smooth.");
    expect(sent[0].text).not.toContain("Score");
    expect(sent[1].text).toContain("Docker");
    expect(sent[1].text).toContain("Dates differ: Use one format.");
  });

  it("never sends another user's or an unfinished report", async () => {
    const ask = (
      who: typeof OWNER,
      kind: "interview" | "conversation" | "ats",
      id: string,
    ) =>
      expect(sendReport(testDb.db, send, SITE, who, kind, id)).rejects.toThrow(
        "no longer exists",
      );
    await ask(OTHER, "interview", ids.interview);
    await ask(OTHER, "conversation", ids.conversation);
    await ask(OTHER, "ats", ids.ats);
    await ask(OWNER, "interview", ids.open);
    expect(sent).toEqual([]);
  });

  it("allows five a day and does not count failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fail = async () => {
      throw new Error("down");
    };
    await expect(
      sendReport(testDb.db, fail, SITE, OWNER, "ats", ids.ats),
    ).rejects.toThrow("could not be sent");
    for (let count = 0; count < 5; count++)
      await sendReport(testDb.db, send, SITE, OWNER, "ats", ids.ats);
    await expect(
      sendReport(testDb.db, send, SITE, OWNER, "ats", ids.ats),
    ).rejects.toMatchObject({ code: "user_limit" });
    expect(sent).toHaveLength(5);
  });
});
