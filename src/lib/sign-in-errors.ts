const MESSAGES: Record<string, string> = {
  not_invited:
    "That Google account is not on the invite list. Ask the owner to add your email, or try another account.",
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
