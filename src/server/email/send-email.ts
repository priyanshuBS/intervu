import "server-only";
import type { Env } from "@/server/env";

export type Email = { to: string; subject: string; html: string; text: string };
export type SendEmail = (email: Email) => Promise<void>;

/** Returns null when email is not configured, so callers can hide email features. */
export function createEmailSender(
  env: Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM">,
): SendEmail | null {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = env;
  if (!apiKey || !from) return null;

  return async (email) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, ...email }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return;
    // Log only the error type: Resend's message can contain the recipient's address.
    const body = (await response.json().catch(() => null)) as { name?: string } | null;
    throw new Error(`Resend rejected an email: ${response.status} ${body?.name ?? ""}`);
  };
}
