"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { atsSetupSchema } from "@/lib/ats";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { deleteAtsCheck, runAtsCheck, suggestRewrites } from "@/server/ats/service";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { UserError } from "@/server/errors";

export type AtsActionState = { error: string | null };

const idSchema = z.uuid();

function errorMessage(error: unknown): string {
  if (error instanceof AiError || error instanceof UserError) return error.message;
  throw error;
}

export async function runAtsCheckAction(
  input: unknown,
): Promise<{ id: string } | { error: string }> {
  const user = await requireUser();
  const setup = atsSetupSchema.safeParse(input);
  if (!setup.success) return { error: setup.error.issues[0].message };
  try {
    return { id: await runAtsCheck(getDb(), getAi(), user.id, setup.data) };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function suggestRewritesAction(id: string): Promise<AtsActionState> {
  const user = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: "This check no longer exists." };
  try {
    await suggestRewrites(getDb(), getAi(), user.id, id);
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/ats", "layout");
  return { error: null };
}

export async function deleteAtsCheckAction(id: string): Promise<void> {
  const user = await requireUser();
  if (idSchema.safeParse(id).success) await deleteAtsCheck(getDb(), user.id, id);
  revalidatePath("/ats", "layout");
  redirect("/ats");
}
