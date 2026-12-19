const MESSAGES: Record<string, string> = {
  email_not_verified:
    "Google has not verified that email address. Verify it with Google, or use another account.",
  access_denied: "Google sign-in was cancelled.",
};

/** Maps the `?error=` code from the sign-in redirect to text that is safe to display. */
export function signInErrorMessage(code: string | string[] | undefined): string | null {
  if (!code) return null;
  const key = Array.isArray(code) ? code[0] : code;
  return Object.hasOwn(MESSAGES, key)
    ? MESSAGES[key]
    : "Sign-in did not work. Please try again.";
}

/** Maps an error from requesting or checking an emailed code to display text. */
export function emailCodeErrorMessage(error: { status: number; code?: string }): string {
  if (error.status === 429)
    return "Too many attempts. Wait a few minutes, then try again.";
  switch (error.code) {
    case "INVALID_OTP":
      return "That code is not right. Check it and try again.";
    case "OTP_EXPIRED":
      return "That code has expired. Send a new one.";
    case "TOO_MANY_ATTEMPTS":
      return "Too many wrong codes. Send a new one.";
    case "INVALID_EMAIL":
      return "That email address does not look right.";
    case "email_not_sent":
      return "We could not send the email. Try again soon, or continue with Google.";
    default:
      return "Something went wrong. Please try again.";
  }
}
