import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { conversationSetupSchema, MAX_REPLIES } from "@/lib/conversation";
import type { Ai, JsonRequest } from "@/server/ai/create-ai";
import { AiError } from "@/server/ai/errors";
import { conversations, user } from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import { checkCorrection, checkSummary, keepOneQuestion } from "./check-reply";
import { recentHistory } from "./prompts";
import { deleteConversation, getConversation } from "./repository";
import {
  continueConversation,
  finishConversation,
  sendReply,
  speakMessage,
  startConversation,
  transcribeReply,
} from "./service";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
  await testDb.db.insert(user).values([
    { id: "a", name: "A", email: "a@example.com" },
    { id: "b", name: "B", email: "b@example.com" },
  ]);
});
afterAll(() => testDb.close());
beforeEach(() => testDb.db.delete(conversations));

const REPLY = "Yesterday I have met my new manager";
const summary = {
  patterns: [
    {
      name: "Past tense",
      rule: "Use the simple past with yesterday.",
      examples: [
        { original: "I have met", corrected: "I met" },
        { original: "I goed", corrected: "I went" },
      ],
    },
    {
      name: "Invented",
      rule: "None.",
      examples: [{ original: "never said", corrected: "said" }],
    },
  ],
  vocabulary: [
    { said: "new manager", better: "new line manager", reason: "More exact." },
    { said: "Um", better: "Well", reason: "Filler." },
    { said: "Yesterday", better: "(omit)", reason: "Not words to say." },
    { said: "very good", better: "excellent", reason: "Never said." },
  ],
  fluency: "Short replies.",
  tips: [1, 2, 3, 4].map((n) => ({ title: `Tip ${n}`, action: "Do it" })),
};

function fakeAi() {
  const generateJson = vi.fn(async (request: JsonRequest<unknown>) =>
    request.schema.parse(
      request.purpose === "conversation_reply"
        ? {
            corrections: [
              {
                original: "I have met",
                corrected: "I met",
                reason: "Yesterday is finished.",
                type: "tense",
              },
            ],
            reply: "Nice! What is your manager like? Are they kind?",
          }
        : summary,
    ),
  );
  const transcribe = vi.fn<Ai["transcribe"]>(async () => ({
    text: `Um, ${REPLY}`,
    seconds: 4,
  }));
  const speak = vi.fn<Ai["speak"]>(async () => new Uint8Array(1));
  return {
    ai: { generateJson, transcribe, speak } as unknown as Ai,
    generateJson,
    transcribe,
    speak,
  };
}

const start = () =>
  startConversation(testDb.db, "a", { topic: "daily", customTopic: "" });
const read = async (id: string) => (await getConversation(testDb.db, "a", id))!;
const last = async (id: string) => ({
  userId: "a",
  id,
  turnId: (await read(id)).turns.at(-1)!.id,
});
const audio = new File(["x"], "a.webm");

describe("conversation", () => {
  it("starts without AI, then answers with one question and a separate correction", async () => {
    const { ai, generateJson } = fakeAi();
    const id = await start();
    expect(generateJson).not.toHaveBeenCalled();
    await sendReply(testDb.db, ai, { ...(await last(id)), reply: REPLY, mode: "text" });

    const { turns } = await read(id);
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(turns).toHaveLength(2);
    expect(turns[0]).toMatchObject({
      reply: REPLY,
      replyMode: "text",
      correction: { original: "I have met", corrected: "I met", type: "tense" },
    });
    expect(turns[1].message).toBe("Nice! What is your manager like?");
  });

  it("keeps the reply when the AI is busy and continues later", async () => {
    const { ai, generateJson } = fakeAi();
    const id = await start();
    generateJson.mockRejectedValueOnce(new AiError("busy", "Busy", 1000));
    const request = { ...(await last(id)), reply: REPLY, mode: "text" as const };
    await expect(sendReply(testDb.db, ai, request)).rejects.toThrow("Busy");
    expect((await read(id)).turns).toMatchObject([{ reply: REPLY }]);

    await continueConversation(testDb.db, ai, "a", id);
    await continueConversation(testDb.db, ai, "a", id);
    expect((await read(id)).turns).toHaveLength(2);
  });

  it("does not change a reply that was already sent", async () => {
    const { ai } = fakeAi();
    const id = await start();
    const request = { ...(await last(id)), reply: REPLY, mode: "text" as const };
    await sendReply(testDb.db, ai, request);
    await sendReply(testDb.db, ai, { ...request, reply: "Something else" });
    expect((await read(id)).turns[0].reply).toBe(REPLY);
    await expect(transcribeReply(testDb.db, ai, { ...request, audio })).rejects.toThrow(
      "already replied",
    );
  });

  it("measures spoken replies and treats others as typed", async () => {
    const { ai } = fakeAi();
    const id = await start();
    const first = await last(id);
    await transcribeReply(testDb.db, ai, { ...first, audio });
    await sendReply(testDb.db, ai, { ...first, reply: REPLY, mode: "voice" });
    await sendReply(testDb.db, ai, { ...(await last(id)), reply: "Ok", mode: "voice" });
    const { turns } = await read(id);
    expect(turns[0]).toMatchObject({
      replyMode: "voice",
      speech: { wordsPerMinute: 120, fillers: [{ word: "um", count: 1 }] },
    });
    expect(turns[1].replyMode).toBe("text");
  });

  it("ends by itself after the last allowed reply", async () => {
    const { ai } = fakeAi();
    const id = await start();
    for (let i = 0; i < MAX_REPLIES; i++) {
      await sendReply(testDb.db, ai, { ...(await last(id)), reply: REPLY, mode: "text" });
    }
    const { conversation, turns } = await read(id);
    expect(conversation.status).toBe("finished");
    expect(turns).toHaveLength(MAX_REPLIES);
    expect(turns.at(-1)?.correction).not.toBeNull();
  });

  it("writes one summary and can repeat it after an error", async () => {
    const { ai, generateJson } = fakeAi();
    const id = await start();
    await expect(finishConversation(testDb.db, ai, "a", id)).rejects.toThrow("at least");
    await sendReply(testDb.db, ai, { ...(await last(id)), reply: REPLY, mode: "text" });
    generateJson.mockRejectedValueOnce(new AiError("busy", "Busy", 1000));
    await expect(finishConversation(testDb.db, ai, "a", id)).rejects.toThrow("Busy");
    expect((await read(id)).conversation.status).toBe("finished");

    await finishConversation(testDb.db, ai, "a", id);
    generateJson.mockClear();
    await finishConversation(testDb.db, ai, "a", id);
    expect(generateJson).not.toHaveBeenCalled();
    const { conversation } = await read(id);
    expect(conversation.status).toBe("summarised");
    expect(conversation.summary?.tips).toHaveLength(3);
  });

  it("never lets one user read, use or delete another user's conversation", async () => {
    const { ai, transcribe, speak, generateJson } = fakeAi();
    const id = await start();
    const request = { ...(await last(id)), userId: "b" };
    expect(await getConversation(testDb.db, "b", id)).toBeNull();
    const attempts = [
      sendReply(testDb.db, ai, { ...request, reply: "Hi", mode: "text" }),
      transcribeReply(testDb.db, ai, { ...request, audio }),
      speakMessage(testDb.db, ai, request),
      continueConversation(testDb.db, ai, "b", id),
      finishConversation(testDb.db, ai, "b", id),
    ];
    for (const attempt of attempts) {
      await expect(attempt).rejects.toThrow("no longer exists");
    }
    for (const call of [transcribe, speak, generateJson]) {
      expect(call).not.toHaveBeenCalled();
    }
    await deleteConversation(testDb.db, "b", id);
    expect((await read(id)).turns[0].reply).toBeNull();
  });
});

describe("checks", () => {
  it("shows only corrections of words that were said, and never punctuation", () => {
    const fix = (original: string, corrected: string, reply = REPLY) =>
      checkCorrection([{ original, corrected, reason: "" }], reply);
    expect(fix("I have met", "I met")).not.toBeNull();
    expect(fix("she have met", "she has met")).toBeNull();
    expect(fix("Yesterday I have", "Yesterday, I have")).toBeNull();
    expect(fix("I have met", " ")).toBeNull();
    expect(
      fix("and I rewrote", "and I rewrote it", "I checked it and I rewrote"),
    ).toBeNull();
    expect(checkCorrection([], REPLY)).toBeNull();
  });

  it("keeps only one question", () => {
    expect(keepOneQuestion(" Good! Why? Who? ")).toBe("Good! Why?");
    expect(keepOneQuestion("I agree.")).toBe("I agree.");
  });

  it("removes summary points that the user never said", () => {
    const result = checkSummary(summary, [`Um, ${REPLY}`]);
    expect(result.patterns).toHaveLength(1);
    expect(result.patterns[0].examples).toEqual([
      { original: "I have met", corrected: "I met" },
    ]);
    expect(result.vocabulary.map(({ said }) => said)).toEqual(["new manager"]);
  });

  it("sends only the latest part of a long conversation", () => {
    const exchanges = Array.from({ length: 10 }, (_, i) => ({
      message: String(i),
      reply: "x".repeat(999),
    }));
    expect(recentHistory(exchanges).map(({ message }) => message)).toEqual([..."56789"]);
    expect(recentHistory(exchanges.slice(0, 2))).toHaveLength(2);
  });

  it("needs a topic when the user chooses their own", () => {
    const parse = (topic: string, customTopic?: string) =>
      conversationSetupSchema.safeParse({ topic, customTopic });
    expect(parse("custom", " ").success).toBe(false);
    expect(parse("custom", "Cricket").data?.customTopic).toBe("Cricket");
    expect(parse("daily", "Cricket").data?.customTopic).toBe("");
    expect(parse("daily").success).toBe(true);
    expect(parse("other").success).toBe(false);
  });
});
