import { EmailReportButton } from "@/components/email-report-button";
import { requireUser } from "@/server/auth/current-user";
import { createEmailSender } from "@/server/email/send-email";
import type { ReportKind } from "@/server/email/send-report";
import { getEnv } from "@/server/env";

/** Shows nothing when email is not configured. */
export async function EmailReport({ kind, id }: { kind: ReportKind; id: string }) {
  const { email } = await requireUser();
  if (!createEmailSender(getEnv())) return null;
  return <EmailReportButton kind={kind} id={id} email={email} />;
}
