"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { getPronunciation } from "@/server/pronunciation";
import { deletePronunciationCheck } from "@/server/pronunciation/service";

export async function deletePronunciationAction(id: string): Promise<void> {
  const user = await requireUser();
  if (z.uuid().safeParse(id).success)
    await deletePronunciationCheck(getDb(), user.id, id);
  revalidatePath("/pronunciation", "layout");
  redirect(getPronunciation() ? "/pronunciation" : "/progress");
}
