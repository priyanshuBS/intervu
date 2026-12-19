/** Error code shown to people whose email is not in ALLOWED_EMAILS. */
export const NOT_INVITED = "not_invited";

/** `allowed` must already be trimmed and lower-cased, which env parsing guarantees. */
export function isAllowedEmail(email: string | undefined, allowed: readonly string[]) {
  return email !== undefined && allowed.includes(email.trim().toLowerCase());
}
