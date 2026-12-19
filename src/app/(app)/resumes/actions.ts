"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { buildProfile, NotAResumeError } from "@/server/resumes/build-profile";
import { deleteResume, getResume, saveProfile } from "@/server/resumes/repository";

const idSchema = z.uuid();

export type ActionState = { error: string | null };

export async function buildProfileAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(id);
  const resume = parsed.success ? await getResume(getDb(), user.id, parsed.data) : null;
  if (!resume) return { error: "This resume no longer exists." };

  if (!resume.profile) {
    try {
      const profile = await buildProfile(getAi(), user.id, resume.text);
      await saveProfile(getDb(), user.id, resume.id, profile);
    } catch (error) {
      if (error instanceof AiError || error instanceof NotAResumeError) {
        return { error: error.message };
      }
      throw error;
    }
  }
  revalidatePath("/resumes", "layout");
  return { error: null };
}

export async function deleteResumeAction(id: string): Promise<void> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(id);
  if (parsed.success) await deleteResume(getDb(), user.id, parsed.data);
  revalidatePath("/resumes", "layout");
  redirect("/resumes");
}
