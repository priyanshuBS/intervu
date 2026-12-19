import { type ConversationSetup, MAX_REPLIES, topicTitle } from "@/lib/conversation";
import { type AnswerMode, countWords, MAX_ANSWER } from "@/lib/interview";
import { combineSpeech, measureSpeech, type SpeechStats } from "@/lib/speech";
import type { Ai } from "@/server/ai/create-ai";
import type { Db } from "@/server/db/types";
import { UserError } from "@/server/errors";
import { checkCorrection, checkSummary, keepOneQuestion } from "./check-reply";
import {
  type Exchange,
  recentHistory,
  writeOpening,
  writeReply,
  writeSummary,
} from "./prompts";
import {
  addMessage,
  type ConversationTurn,
  createConversation,
  getConversation,
  markFinished,
  saveCorrection,
  saveReply,
  saveReplyTranscript,
  saveSummary,
} from "./repository";

const NOT_FOUND = "This conversation no longer exists.";

type AnsweredTurn = ConversationTurn & { reply: string };
const isAnswered = (turn: ConversationTurn): turn is AnsweredTurn => turn.reply !== null;

async function load(db: Db, userId: string, id: string) {
  const found = await getConversation(db, userId, id);
  if (!found) throw new UserError(NOT_FOUND);
  return found;
}

async function loadTurn(db: Db, request: { userId: string; id: string; turnId: string }) {
  const found = await load(db, request.userId, request.id);
  const turn = found.turns.find((item) => item.id === request.turnId);
  if (!turn) throw new UserError(NOT_FOUND);
  return { ...found, turn };
}

export async function startConversation(
  db: Db,
  userId: string,
  setup: ConversationSetup,
): Promise<string> {
  const id = await createConversation(db, userId, setup);
  await addMessage(db, {
    conversationId: id,
    position: 1,
    message: writeOpening(setup.topic, setup.customTopic),
  });
  return id;
}

/** Only messages of the user's own conversations can be read aloud. */
export async function speakMessage(
  db: Db,
  ai: Ai,
  request: { userId: string; id: string; turnId: string },
) {
  const { turn } = await loadTurn(db, request);
  return ai.speak({ userId: request.userId, text: turn.message });
}

/** Turns a recording into text and saves the text. The reply is sent in a second step. */
export async function transcribeReply(
  db: Db,
  ai: Ai,
  request: { userId: string; id: string; turnId: string; audio: File },
): Promise<string> {
  const { conversation, turn } = await loadTurn(db, request);
  if (conversation.status !== "active" || isAnswered(turn)) {
    throw new UserError("You already replied to this. Refresh the page.");
  }
  const { userId, audio } = request;
  const result = await ai.transcribe({ userId, audio, names: [] });
  if (!result) {
    throw new UserError("No speech was heard. Check your microphone and try again.");
  }
  const transcript = result.text.slice(0, MAX_ANSWER);
  const speech = measureSpeech(transcript, result.seconds);
  await saveReplyTranscript(db, turn.id, transcript, speech);
  return transcript;
}

/** Saves the reply first, so nothing after this point can lose it. */
export async function sendReply(
  db: Db,
  ai: Ai,
  request: {
    userId: string;
    id: string;
    turnId: string;
    reply: string;
    mode: AnswerMode;
  },
) {
  const { conversation, turn } = await loadTurn(db, request);
  if (conversation.status !== "active") return;
  // Only a reply that really was recorded counts as spoken.
  const isSpoken = request.mode === "voice" && turn.transcript !== null;
  await saveReply(db, turn.id, request.reply, isSpoken ? "voice" : "text");
  await continueConversation(db, ai, request.userId, request.id);
}

const toExchange = ({ message, reply }: AnsweredTurn): Exchange => ({ message, reply });

/**
 * Corrects the last reply and answers it. Safe to repeat: it does nothing while a message is
 * still waiting for a reply.
 */
export async function continueConversation(db: Db, ai: Ai, userId: string, id: string) {
  const { conversation, turns } = await load(db, userId, id);
  const last = turns.at(-1);
  if (conversation.status !== "active" || !last || !isAnswered(last)) return;

  const { topic, customTopic } = conversation;
  const answer = await writeReply(ai, {
    userId,
    topic,
    customTopic,
    history: recentHistory(turns.slice(0, -1).filter(isAnswered).map(toExchange)),
    last: { ...toExchange(last), spoken: last.replyMode === "voice" },
  });
  await saveCorrection(db, last.id, checkCorrection(answer.corrections, last.reply));
  if (turns.length >= MAX_REPLIES) return markFinished(db, id);
  await addMessage(db, {
    conversationId: id,
    position: turns.length + 1,
    message: keepOneQuestion(answer.reply),
  });
}

/** Pace and filler words of everything that was really spoken. */
export const spokenStats = (turns: ConversationTurn[]): SpeechStats | null =>
  combineSpeech(
    turns.flatMap(({ replyMode, speech }) =>
      replyMode === "voice" && speech ? [speech] : [],
    ),
  );

/** One request with its answer must stay below Groq's free limit of 8K tokens per minute. */
const MAX_SUMMARY_CHARACTERS = 10_000;

/** Ends the conversation and writes the summary. Can be repeated if the AI was busy. */
export async function finishConversation(db: Db, ai: Ai, userId: string, id: string) {
  const { conversation, turns } = await load(db, userId, id);
  if (conversation.summary) return;
  const answered = turns.filter(isAnswered);
  if (answered.length === 0) {
    throw new UserError("Reply at least once to get a summary.");
  }
  await markFinished(db, id);

  let characters = 0;
  const cut = answered.findLastIndex(({ message, reply }) => {
    characters += message.length + reply.length;
    return characters > MAX_SUMMARY_CHARACTERS;
  });
  const recent = answered.slice(cut + 1);
  const words = answered.reduce((sum, { reply }) => sum + countWords(reply), 0);
  const summary = await writeSummary(ai, {
    userId,
    topic: topicTitle(conversation),
    exchanges: recent.map((turn) => ({
      ...toExchange(turn),
      spoken: turn.replyMode === "voice",
    })),
    measured: {
      averageWordsPerReply: Math.round(words / answered.length),
      speech: spokenStats(answered),
    },
  });
  const replies = answered.map(({ reply }) => reply);
  await saveSummary(db, id, checkSummary(summary, replies));
}
