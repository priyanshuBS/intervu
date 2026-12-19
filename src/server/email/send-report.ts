import { topicTitle } from "@/lib/conversation";
import { AiError } from "@/server/ai/errors";
import { releaseUsage, reserveUsage } from "@/server/ai/usage";
import { getAtsCheck } from "@/server/ats/service";
import { getConversation } from "@/server/conversations/repository";
import type { Db } from "@/server/db/types";
import { UserError } from "@/server/errors";
import { getInterview } from "@/server/interviews/repository";
import {
  atsContent,
  conversationContent,
  interviewContent,
  type ReportContent,
  reportEmail,
} from "./report";
import type { SendEmail } from "./send-email";

/** Resend's free plan sends 100 emails a day. Most are kept for sign-in codes. */
const LIMITS = { perUser: 5, total: 40 };

const PATHS = { interview: "interviews", conversation: "conversations", ats: "ats" };
export type ReportKind = keyof typeof PATHS;
export const REPORT_KINDS = Object.keys(PATHS) as [ReportKind, ...ReportKind[]];

async function readReport(
  db: Db,
  userId: string,
  kind: ReportKind,
  id: string,
): Promise<ReportContent | null> {
  if (kind === "ats") {
    const check = await getAtsCheck(db, userId, id);
    return check && atsContent(check.jobTitle ?? check.fileName, check.result);
  }
  if (kind === "conversation") {
    const conversation = (await getConversation(db, userId, id))?.conversation;
    return conversation?.summary
      ? conversationContent(topicTitle(conversation), conversation.summary)
      : null;
  }
  const found = await getInterview(db, userId, id);
  if (!found?.interview.report) return null;
  return interviewContent(
    found.interview.role,
    found.interview.report,
    found.turns.flatMap(({ question, answer, feedback }) =>
      answer !== null && feedback ? [{ question, answer, feedback }] : [],
    ),
  );
}

/** Sends a finished report to the address of the account, and to nobody else. */
export async function sendReport(
  db: Db,
  send: SendEmail,
  siteUrl: string,
  user: { id: string; email: string },
  kind: ReportKind,
  id: string,
) {
  const content = await readReport(db, user.id, kind, id);
  if (!content) throw new UserError("This report no longer exists.");
  const usage = await reserveUsage(db, LIMITS, {
    userId: user.id,
    kind: "email",
    purpose: `${kind}-report`,
  });
  const url = new URL(`/${PATHS[kind]}/${id}`, siteUrl).href;
  try {
    await send(reportEmail(user.email, content, url));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Email failed");
    await releaseUsage(db, usage);
    throw new AiError("failed", "The email could not be sent. Try again later.");
  }
}
