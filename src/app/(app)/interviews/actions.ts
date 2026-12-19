"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type AnswerMode, answerSchema, interviewSetupSchema } from "@/lib/interview";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { UserError } from "@/server/errors";
import { deleteInterview } from "@/server/interviews/repository";
import {
  answerQuestion,
  askNextQuestion,
  endInterview,
  startInterview,
} from "@/server/interviews/service";

type InterviewActionResult = { error: string | null };

const idSchema = z.uuid();
const GONE = "This interview no longer exists.";

function errorMessage(error: unknown): string {
  if (error instanceof AiError || error instanceof UserError) return error.message;
  throw error;
}

export async function startInterviewAction(
  input: unknown,
): Promise<{ id: string } | { error: string }> {
  const user = await requireUser();
  const setup = interviewSetupSchema.safeParse(input);
  if (!setup.success) return { error: setup.error.issues[0].message };
  try {
    return { id: await startInterview(getDb(), getAi(), user.id, setup.data) };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function answerQuestionAction(
  interviewId: string,
  turnId: string,
  answer: string,
  mode: AnswerMode,
): Promise<InterviewActionResult> {
  const user = await requireUser();
  const ids = z.object({ interviewId: idSchema, turnId: idSchema });
  const parsedIds = ids.safeParse({ interviewId, turnId });
  if (!parsedIds.success) return { error: GONE };
  const parsedAnswer = answerSchema.safeParse(answer);
  if (!parsedAnswer.success) return { error: parsedAnswer.error.issues[0].message };
  try {
    await answerQuestion(getDb(), getAi(), user.id, {
      ...parsedIds.data,
      answer: parsedAnswer.data,
      mode: mode === "voice" ? "voice" : "text",
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/interviews", "layout");
  return { error: null };
}

/** For an interview that stopped after an answer was saved but before the next question. */
export async function continueInterviewAction(
  id: string,
): Promise<InterviewActionResult> {
  const user = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: GONE };
  try {
    await askNextQuestion(getDb(), getAi(), user.id, id);
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/interviews", "layout");
  return { error: null };
}

export async function endInterviewAction(id: string): Promise<InterviewActionResult> {
  const user = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: GONE };
  try {
    await endInterview(getDb(), user.id, id);
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/interviews", "layout");
  return { error: null };
}

export async function deleteInterviewAction(id: string): Promise<void> {
  const user = await requireUser();
  if (idSchema.safeParse(id).success) await deleteInterview(getDb(), user.id, id);
  revalidatePath("/interviews", "layout");
  redirect("/interviews");
}
