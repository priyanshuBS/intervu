import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "@/server/auth";
import { getEnv } from "@/server/env";
import { isAllowedEmail } from "./allowlist";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

/** The signed-in user, or null. Also re-checks the allowlist on every request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Read headers first: this marks the page as dynamic before any secrets are needed.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session || !isAllowedEmail(session.user.email, getEnv().ALLOWED_EMAILS))
    return null;
  const { id, name, email, image } = session.user;
  return { id, name, email, image: image ?? null };
});

/**
 * Call this in every private page and server action. The layout check alone is not enough,
 * because layouts do not re-run on client-side navigation.
 */
export async function requireUser(): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect("/");
}
