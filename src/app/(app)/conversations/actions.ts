"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { conversationSetupSchema } from "@/lib/conversation";
import { type AnswerMode, answerSchema } from "@/lib/interview";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { requireUser } from "@/server/auth/current-user";
import { deleteConversation } from "@/server/conversations/repository";
import {
  continueConversation,
  finishConversation,
  sendReply,
  startConversation,
} from "@/server/conversations/service";
import { getDb } from "@/server/db";
import { UserError } from "@/server/errors";

type Result = { error: string | null };

const idSchema = z.uuid();
const GONE = "This conversation no longer exists.";

/** Refreshes the page in every case: a reply is saved even if the AI could not answer it. */
async function run(work: () => Promise<void>): Promise<Result> {
  let error = null;
  try {
    await work();
  } catch (failure) {
    if (!(failure instanceof AiError || failure instanceof UserError)) throw failure;
    error = failure.message;
  }
  revalidatePath("/conversations", "layout");
  return { error };
}

export async function startConversationAction(
  input: unknown,
): Promise<{ id: string } | { error: string }> {
  const user = await requireUser();
  const setup = conversationSetupSchema.safeParse(input);
  if (!setup.success) return { error: setup.error.issues[0].message };
  return { id: await startConversation(getDb(), user.id, setup.data) };
}

export async function sendReplyAction(
  id: string,
  turnId: string,
  reply: string,
  mode: AnswerMode,
): Promise<Result> {
  const user = await requireUser();
  const ids = z.object({ id: idSchema, turnId: idSchema }).safeParse({ id, turnId });
  if (!ids.success) return { error: GONE };
  const text = answerSchema.safeParse(reply);
  if (!text.success) return { error: text.error.issues[0].message };
  return run(() =>
    sendReply(getDb(), getAi(), {
      userId: user.id,
      ...ids.data,
      reply: text.data,
      mode: mode === "voice" ? "voice" : "text",
    }),
  );
}

/** For a conversation that stopped after a reply was saved but before it was answered. */
export async function continueConversationAction(id: string): Promise<Result> {
  const user = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: GONE };
  return run(() => continueConversation(getDb(), getAi(), user.id, id));
}

export async function finishConversationAction(id: string): Promise<Result> {
  const user = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: GONE };
  return run(() => finishConversation(getDb(), getAi(), user.id, id));
}

export async function deleteConversationAction(id: string): Promise<void> {
  const user = await requireUser();
  if (idSchema.safeParse(id).success) await deleteConversation(getDb(), user.id, id);
  revalidatePath("/conversations", "layout");
  redirect("/conversations");
}
