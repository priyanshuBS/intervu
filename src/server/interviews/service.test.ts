import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { interviews, resumes, user } from "@/server/db/schema";
import type { Ai, JsonRequest } from "@/server/ai/create-ai";
import { AiError } from "@/server/ai/errors";
import { createTestDb } from "@/test/db";
import { getInterview } from "./repository";
import {
  answerQuestion,
  askNextQuestion,
  endInterview,
  runReportStep,
  startInterview,
  transcribeAnswer,
} from "./service";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let resumeId: string;
const profile = {
  headline: "Developer",
  summary: "",
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
};

beforeAll(async () => {
  testDb = await createTestDb();
  await testDb.db.insert(user).values([
    { id: "a", name: "A", email: "a@example.com" },
    { id: "b", name: "B", email: "b@example.com" },
  ]);
  const [resume] = await testDb.db
    .insert(resumes)
    .values({ userId: "a", fileName: "cv.pdf", fileType: "pdf", text: "text", profile })
    .returning();
  resumeId = resume.id;
});
afterAll(() => testDb.close());
beforeEach(() => testDb.db.delete(interviews));

const VAGUE = "We did some stuff and it went well";
const GOOD =
  "I rewrote the slowest query and added an index, so the page loads in 2 seconds now";
const skills = {
  relevance: 6,
  depth: 6,
  structure: 6,
  clarity: 6,
  grammar: 6,
  communication: 6,
};

/** Answers each kind of request the way the real model would. */
function fakeAi(fail: { purpose?: string } = {}) {
  const generateJson = vi.fn(async (request: JsonRequest<unknown>) => {
    if (request.purpose === fail.purpose) throw new AiError("busy", "Busy", 1000);
    const input = request.input as {
      answer?: string;
      answers?: { number: number }[];
    };
    switch (request.purpose) {
      case "interview_questions":
        return { questions: Array.from({ length: 5 }, (_, i) => `Main ${i + 1}`) };
      case "interview_follow_up":
        return { isVague: input.answer === VAGUE, followUp: "What exactly?" };
      case "interview_evaluation":
        return {
          evaluations: input.answers?.map(({ number }) => ({
            number,
            scores: skills,
            factErrors: [],
            good: [{ point: "Specific", quote: "added an index" }],
            missing: [],
            corrections: [],
          })),
        };
      case "interview_sample_answers":
        return {
          samples: input.answers?.map(({ number }) => ({
            number,
            sentences: [{ basis: "added an index", sentence: "I added an index." }],
          })),
        };
      default:
        return {
          strengths: [{ point: "Invented", quote: "I am a genius" }],
          weaknesses: [],
          improvements: [1, 2, 3, 4].map((n) => ({ title: `Tip ${n}`, action: "Do it" })),
        };
    }
  });
  const transcribe = vi.fn<Ai["transcribe"]>(async () => ({
    text: "Um, I fixed the query",
    seconds: 5,
  }));
  return { ai: { generateJson, transcribe } as unknown as Ai, generateJson, transcribe };
}

const start = (ai: Ai) =>
  startInterview(testDb.db, ai, "a", {
    resumeId,
    role: "Developer",
    jobDescription: "",
    type: "mixed",
    difficulty: "medium",
    questionCount: 5,
  });
const read = async (id: string) => (await getInterview(testDb.db, "a", id))!;
async function answer(ai: Ai, id: string, text: string) {
  const { turns } = await read(id);
  await answerQuestion(testDb.db, ai, "a", {
    interviewId: id,
    turnId: turns.at(-1)!.id,
    answer: text,
    mode: "text",
  });
}

describe("interview", () => {
  it("asks follow-ups after vague answers but keeps to the question limit", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    for (let i = 0; i < 5; i++) await answer(ai, id, VAGUE);
    const { interview, turns } = await read(id);
    expect(turns.map((turn) => turn.question)).toEqual([
      "Main 1",
      "What exactly?",
      "Main 2",
      "What exactly?",
      "Main 3",
    ]);
    expect(interview.status).toBe("finished");
  });

  it("continues with planned questions when the follow-up call fails", async () => {
    const { ai } = fakeAi({ purpose: "interview_follow_up" });
    const id = await start(ai);
    await answer(ai, id, VAGUE);
    const { turns } = await read(id);
    expect(turns.map((turn) => [turn.question, turn.answer])).toEqual([
      ["Main 1", VAGUE],
      ["Main 2", null],
    ]);
  });

  it("ignores a second submit of the same question", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    const { turns } = await read(id);
    const request = { interviewId: id, turnId: turns[0].id, mode: "text" as const };
    await answerQuestion(testDb.db, ai, "a", { ...request, answer: GOOD });
    await answerQuestion(testDb.db, ai, "a", { ...request, answer: "changed" });
    await askNextQuestion(testDb.db, ai, "a", id);
    const after = await read(id);
    expect(after.turns).toHaveLength(2);
    expect(after.turns[0].answer).toBe(GOOD);
  });

  it("hides interviews and resumes from other users", async () => {
    const { ai, generateJson } = fakeAi();
    const id = await start(ai);
    const { turns } = await read(id);
    expect(await getInterview(testDb.db, "b", id)).toBeNull();
    await expect(
      answerQuestion(testDb.db, ai, "b", {
        interviewId: id,
        turnId: turns[0].id,
        answer: "x",
        mode: "text",
      }),
    ).rejects.toThrow("no longer exists");
    await expect(endInterview(testDb.db, "b", id)).rejects.toThrow("no longer exists");
    await expect(runReportStep(testDb.db, ai, "b", id)).rejects.toThrow(
      "no longer exists",
    );

    generateJson.mockClear();
    await expect(
      startInterview(testDb.db, ai, "b", {
        resumeId,
        role: "Developer",
        jobDescription: "",
        type: "hr",
        difficulty: "easy",
        questionCount: 5,
      }),
    ).rejects.toThrow("Choose a resume");
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("needs one answer before it can end", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    await expect(endInterview(testDb.db, "a", id)).rejects.toThrow("at least one");
    await answer(ai, id, GOOD);
    await endInterview(testDb.db, "a", id);
    expect((await read(id)).interview.status).toBe("finished");
  });
});

describe("voice answers", () => {
  const audio = new File(["audio"], "answer.webm");

  it("keeps the original transcript when the user edits the answer", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    const request = { interviewId: id, turnId: (await read(id)).turns[0].id };
    expect(await transcribeAnswer(testDb.db, ai, "a", { ...request, audio })).toBe(
      "Um, I fixed the query",
    );
    expect((await read(id)).turns[0].answer).toBeNull();

    await answerQuestion(testDb.db, ai, "a", { ...request, answer: GOOD, mode: "voice" });
    expect((await read(id)).turns[0]).toMatchObject({
      answer: GOOD,
      answerMode: "voice",
      transcript: "Um, I fixed the query",
      speech: { wordsPerMinute: 60, fillers: [{ word: "um", count: 1 }] },
    });
    await expect(
      transcribeAnswer(testDb.db, ai, "a", { ...request, audio }),
    ).rejects.toThrow("already answered");
  });

  it("treats an answer without a recording as typed", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    const request = { interviewId: id, turnId: (await read(id)).turns[0].id };
    await answerQuestion(testDb.db, ai, "a", { ...request, answer: GOOD, mode: "voice" });
    expect((await read(id)).turns[0].answerMode).toBe("text");
  });

  it("rejects silence and recordings from other users", async () => {
    const { ai, transcribe } = fakeAi();
    const id = await start(ai);
    const request = { interviewId: id, turnId: (await read(id)).turns[0].id, audio };
    await expect(transcribeAnswer(testDb.db, ai, "b", request)).rejects.toThrow(
      "no longer exists",
    );
    expect(transcribe).not.toHaveBeenCalled();
    transcribe.mockResolvedValueOnce(null);
    await expect(transcribeAnswer(testDb.db, ai, "a", request)).rejects.toThrow(
      "No speech",
    );
    expect((await read(id)).turns[0].transcript).toBeNull();
  });
});

describe("report", () => {
  it("is built in steps and continues after a limit", async () => {
    const { ai, generateJson } = fakeAi();
    const id = await start(ai);
    for (let i = 0; i < 5; i++) await answer(ai, id, GOOD);
    const step = (model = ai) => runReportStep(testDb.db, model, "a", id);

    expect(await step()).toEqual({ done: false, evaluated: 3, total: 5 });
    await expect(
      step(fakeAi({ purpose: "interview_evaluation" }).ai),
    ).rejects.toMatchObject({
      retryAfterMs: 1000,
    });
    expect(await step()).toEqual({ done: false, evaluated: 5, total: 5 });
    expect(await step()).toEqual({ done: false, evaluated: 5, total: 5 });
    expect(await step()).toEqual({ done: true, evaluated: 5, total: 5 });

    const { interview, turns } = await read(id);
    expect(interview).toMatchObject({ status: "reported", overallScore: 61 });
    expect(interview.report?.strengths).toEqual([{ point: "Invented", quote: "" }]);
    expect(interview.report?.improvements).toHaveLength(3);
    expect(turns[0].feedback?.sampleAnswer).toBe("I added an index.");
    expect(turns[0].feedback?.good[0].quote).toBe("added an index");

    generateJson.mockClear();
    expect((await step()).done).toBe(true);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("covers only the answered questions when the interview ended early", async () => {
    const { ai } = fakeAi();
    const id = await start(ai);
    await answer(ai, id, GOOD);
    await expect(runReportStep(testDb.db, ai, "a", id)).rejects.toThrow("Finish");
    await endInterview(testDb.db, "a", id);
    expect(await runReportStep(testDb.db, ai, "a", id)).toMatchObject({ total: 1 });
  });
});
