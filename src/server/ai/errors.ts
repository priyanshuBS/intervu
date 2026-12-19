export type AiErrorCode = "user_limit" | "app_limit" | "busy" | "failed";

/** An AI failure the user can be told about. `message` is safe to display. */
export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    message: string,
    /** Set when trying again after this time is likely to work. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export function waitText(milliseconds: number): string {
  const minutes = Math.max(1, Math.ceil(milliseconds / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}
