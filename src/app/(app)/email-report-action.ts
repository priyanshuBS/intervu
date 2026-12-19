"use server";

import { z } from "zod";
import { AiError } from "@/server/ai/errors";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { createEmailSender } from "@/server/email/send-email";
import { REPORT_KINDS, type ReportKind, sendReport } from "@/server/email/send-report";
import { getEnv } from "@/server/env";
import { UserError } from "@/server/errors";

const inputSchema = z.object({ kind: z.enum(REPORT_KINDS), id: z.uuid() });

export async function emailReportAction(
  kind: ReportKind,
  id: string,
): Promise<{ error: string | null }> {
  const user = await requireUser();
  const input = inputSchema.safeParse({ kind, id });
  if (!input.success) return { error: "This report no longer exists." };
  const env = getEnv();
  const send = createEmailSender(env);
  if (!send) return { error: "Email is not available." };
  try {
    await sendReport(
      getDb(),
      send,
      env.BETTER_AUTH_URL,
      user,
      input.data.kind,
      input.data.id,
    );
    return { error: null };
  } catch (error) {
    if (error instanceof AiError || error instanceof UserError)
      return { error: error.message };
    throw error;
  }
}
