"use client";

import { LoaderCircleIcon, MailIcon } from "lucide-react";
import { useState } from "react";
import { emailReportAction } from "@/app/(app)/email-report-action";
import { Button } from "@/components/ui/button";
import type { ReportKind } from "@/server/email/send-report";

export function EmailReportButton({
  kind,
  id,
  email,
}: {
  kind: ReportKind;
  id: string;
  email: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    const result = await emailReportAction(kind, id).catch(() => ({
      error: "Could not reach the server. Try again.",
    }));
    setError(result.error);
    setState(result.error ? "idle" : "sent");
  }

  return (
    <div className="min-w-0">
      {state !== "sent" && (
        <Button
          size="xl"
          variant="outline"
          disabled={state === "sending"}
          onClick={() => void send()}
        >
          {state === "sending" ? (
            <LoaderCircleIcon className="animate-spin" aria-hidden />
          ) : (
            <MailIcon aria-hidden />
          )}
          {state === "sending" ? "Sending…" : "Email me this report"}
        </Button>
      )}
      <p role="status" className="font-semibold break-words empty:hidden">
        {state === "sent" &&
          `Sent to ${email}. Check your spam folder if you cannot see it.`}
      </p>
      <p role="alert" className="mt-3 font-semibold text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}
