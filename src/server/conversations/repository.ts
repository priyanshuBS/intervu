import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { ConversationSetup, ConversationSummary } from "@/lib/conversation";
import type { AnswerMode, Correction } from "@/lib/interview";
import type { SpeechStats } from "@/lib/speech";
import { hideQueryValues } from "@/server/db/hide-query-values";
import { conversations, conversationTurns } from "@/server/db/schema";
import type { Db } from "@/server/db/types";

export type Conversation = typeof conversations.$inferSelect;
export type ConversationTurn = typeof conversationTurns.$inferSelect;

/** The only way to load a conversation: turns are reachable only through their owner. */
export async function getConversation(
  db: Db,
  userId: string,
  id: string,
): Promise<{ conversation: Conversation; turns: ConversationTurn[] } | null> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  if (!conversation) return null;
  const turns = await db
    .select()
    .from(conversationTurns)
    .where(eq(conversationTurns.conversationId, conversation.id))
    .orderBy(asc(conversationTurns.position));
  return { conversation, turns };
}

export function listConversations(db: Db, userId: string, limit = 100) {
  return db
    .select({
      id: conversations.id,
      topic: conversations.topic,
      customTopic: conversations.customTopic,
      status: conversations.status,
      createdAt: conversations.createdAt,
    })
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.createdAt))
    .limit(limit);
}

export async function createConversation(
  db: Db,
  userId: string,
  setup: ConversationSetup,
): Promise<string> {
  const [row] = await hideQueryValues(
    db
      .insert(conversations)
      .values({ ...setup, userId })
      .returning({ id: conversations.id }),
  );
  return row.id;
}

/** Does nothing if this position is already there, for example after a double click. */
export async function addMessage(
  db: Db,
  turn: { conversationId: string; position: number; message: string },
) {
  await hideQueryValues(db.insert(conversationTurns).values(turn).onConflictDoNothing());
}

/** Changes a turn only until a reply was sent. */
const unanswered = (turnId: string) =>
  and(eq(conversationTurns.id, turnId), isNull(conversationTurns.reply));

export async function saveReply(
  db: Db,
  turnId: string,
  reply: string,
  replyMode: AnswerMode,
) {
  await hideQueryValues(
    db
      .update(conversationTurns)
      .set({ reply, replyMode, answeredAt: new Date() })
      .where(unanswered(turnId)),
  );
}

export async function saveReplyTranscript(
  db: Db,
  turnId: string,
  transcript: string,
  speech: SpeechStats,
) {
  await hideQueryValues(
    db.update(conversationTurns).set({ transcript, speech }).where(unanswered(turnId)),
  );
}

export async function saveCorrection(
  db: Db,
  turnId: string,
  correction: Correction | null,
) {
  await hideQueryValues(
    db
      .update(conversationTurns)
      .set({ correction })
      .where(eq(conversationTurns.id, turnId)),
  );
}

export async function markFinished(db: Db, id: string) {
  await db
    .update(conversations)
    .set({ status: "finished" })
    .where(and(eq(conversations.id, id), eq(conversations.status, "active")));
}

export async function saveSummary(db: Db, id: string, summary: ConversationSummary) {
  await hideQueryValues(
    db
      .update(conversations)
      .set({ summary, status: "summarised" })
      .where(eq(conversations.id, id)),
  );
}

export async function deleteConversation(db: Db, userId: string, id: string) {
  await db
    .delete(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
}
