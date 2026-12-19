import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pronunciationSetupSchema } from "@/lib/pronunciation";
import { encodeWav, readWavSeconds, WAV_RATE } from "@/lib/wav";
import { AiError } from "@/server/ai/errors";
import { pronunciationChecks, usageEvents, user } from "@/server/db/schema";
import { UserError } from "@/server/errors";
import { createTestDb } from "@/test/db";
import { createAssess, readResult } from "./azure";
import {
  checkPronunciation,
  deletePronunciationCheck,
  getPronunciationCheck,
  listPronunciationChecks,
} from "./service";

const word = (Word: string, AccuracyScore: number, ErrorType = "None") => ({
  Word,
  AccuracyScore,
  ErrorType,
});
const scores = {
  AccuracyScore: 81.4,
  FluencyScore: 90,
  CompletenessScore: 75,
  PronScore: 82.6,
};
const answer = (Words: object[]) => ({
  RecognitionStatus: "Success",
  NBest: [{ Lexical: "x", ...scores, Words }],
});
const spoken = answer([
  word("very", 41, "Mispronunciation"),
  word("um", 90, "Insertion"),
  word("good", 95),
  word("work", 0, "Omission"),
]);
const TEXT = "Very good work!";
const result = {
  overall: 83,
  accuracy: 81,
  fluency: 90,
  completeness: 75,
  words: [
    { word: "Very", accuracy: 41, result: "mispronounced" },
    { word: "um", accuracy: 90, result: "added" },
    { word: "good", accuracy: 95, result: "good" },
    { word: "work!", accuracy: 0, result: "skipped" },
  ],
};
const wav = encodeWav(new Float32Array(WAV_RATE * 2));

describe("reading Azure's answer", () => {
  it("marks unclear, added and skipped words, written as in the text", () => {
    expect(readResult(spoken, TEXT)).toEqual(result);
  });

  it("also reads scores that are nested one level deeper", () => {
    const [{ Words }] = spoken.NBest;
    const body = {
      RecognitionStatus: 0,
      NBest: [
        {
          PronunciationAssessment: scores,
          Words: (Words as ReturnType<typeof word>[]).map(({ Word, ...rest }) => ({
            Word,
            PronunciationAssessment: rest,
          })),
        },
      ],
    };
    expect(readResult(body, TEXT)).toEqual(result);
  });

  it("keeps Azure's words when the text was split differently", () => {
    const body = answer([word("twenty", 90), word("five", 90)]);
    expect(readResult(body, "25").words.map((item) => item.word)).toEqual([
      "twenty",
      "five",
    ]);
  });

  it("gives no score for silence, another text or an unknown answer", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => readResult({ RecognitionStatus: "NoMatch" }, TEXT)).toThrow(UserError);
    const other = answer([word("very", 0, "Omission"), word("hello", 90, "Insertion")]);
    expect(() => readResult(other, TEXT)).toThrow(UserError);
    expect(() => readResult({ RecognitionStatus: "Success" }, TEXT)).toThrow(AiError);
    expect(() => readResult(null, TEXT)).toThrow(AiError);
  });
});

describe("asking Azure", () => {
  const setup = { text: "Café, very good", accent: "en-IN" as const, wav };

  it("sends the text in the documented header and the chosen accent", async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json(spoken));
    await createAssess({ key: "k", region: "centralindia" }, send)(setup);
    const [url, init] = send.mock.calls[0];
    expect(url).toContain("https://centralindia.stt.speech.microsoft.com/");
    expect(url).toContain("language=en-IN");
    const header = (init?.headers as Record<string, string>)["Pronunciation-Assessment"];
    expect(JSON.parse(Buffer.from(header, "base64").toString("utf8"))).toMatchObject({
      ReferenceText: "Café, very good",
      GradingSystem: "HundredMark",
      EnableMiscue: "True",
    });
  });

  it("explains a refused request without details of the key", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const ask = (status: number) =>
      createAssess(
        { key: "secret-key", region: "x" },
        async () => new Response("secret-key", { status }),
      )(setup);
    await expect(ask(401)).rejects.toMatchObject({ code: "failed" });
    await expect(ask(429)).rejects.toMatchObject({ code: "busy" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-key");
  });
});

describe("input", () => {
  it("accepts only the exact audio format", () => {
    expect(readWavSeconds(wav)).toBe(2);
    expect(readWavSeconds(wav.slice(0, -1))).toBeNull();
    expect(readWavSeconds(new Uint8Array(5_000))).toBeNull();
    const faster = wav.slice();
    faster[24] = 1;
    expect(readWavSeconds(faster)).toBeNull();
  });

  it("checks the text and the accent", () => {
    const parse = (text: unknown, accent = "en-GB") =>
      pronunciationSetupSchema.safeParse({ text, accent });
    expect(parse(" Hello \n there ").data?.text).toBe("Hello there");
    expect(parse("a".repeat(201)).success).toBe(false);
    expect(parse("...").success).toBe(false);
    expect(parse(null).success).toBe(false);
    expect(parse("Hello", "en-AU").success).toBe(false);
  });
});

describe("saved results", () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    testDb = await createTestDb();
    await testDb.db.insert(user).values([
      { id: "a", name: "A", email: "a@example.com" },
      { id: "b", name: "B", email: "b@example.com" },
    ]);
  });
  afterAll(() => testDb.close());
  beforeEach(async () => {
    await testDb.db.delete(pronunciationChecks);
    await testDb.db.delete(usageEvents);
  });

  const service = {
    assess: async () => readResult(spoken, TEXT),
    limits: { perUser: 2, total: 3 },
  };
  const setup = { text: TEXT, accent: "en-IN" as const };
  const check = (userId: string, with_ = service) =>
    checkPronunciation(testDb.db, with_, userId, setup, wav);

  it("belong to one user", async () => {
    const id = await check("a");
    expect(await getPronunciationCheck(testDb.db, "a", id)).toMatchObject({
      score: 83,
      scores: result,
    });
    expect(await getPronunciationCheck(testDb.db, "b", id)).toBeNull();
    expect(await listPronunciationChecks(testDb.db, "b")).toEqual([]);
    await deletePronunciationCheck(testDb.db, "b", id);
    expect(await listPronunciationChecks(testDb.db, "a")).toHaveLength(1);
    await deletePronunciationCheck(testDb.db, "a", id);
    expect(await listPronunciationChecks(testDb.db, "a")).toEqual([]);
  });

  it("stop at the daily limit, which failed requests do not use up", async () => {
    const broken = {
      ...service,
      assess: async () => {
        throw new AiError("busy", "busy");
      },
    };
    await expect(check("a", broken)).rejects.toThrow("busy");
    await check("a");
    await check("a");
    await expect(check("a")).rejects.toMatchObject({ code: "user_limit" });
    await check("b");
    await expect(check("b")).rejects.toMatchObject({ code: "app_limit" });
  });
});
