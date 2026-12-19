import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/server/db/schema";
import type { Env } from "@/server/env";
import { isAllowedEmail, NOT_INVITED } from "./allowlist";

type AuthEnv = Pick<
  Env,
  | "ALLOWED_EMAILS"
  | "BETTER_AUTH_SECRET"
  | "BETTER_AUTH_URL"
  | "GOOGLE_CLIENT_ID"
  | "GOOGLE_CLIENT_SECRET"
>;

/** Takes its dependencies as arguments so tests can run it against an in-memory database. */
export function createAuth(
  db: PgDatabase<PgQueryResultHKT, typeof schema>,
  env: AuthEnv,
) {
  const rejectUninvited = (email: string | undefined) => {
    if (!isAllowedEmail(email, env.ALLOWED_EMAILS)) {
      throw new APIError("FORBIDDEN", {
        code: NOT_INVITED,
        message: "This email is not on the invite list.",
      });
    }
  };

  return betterAuth({
    appName: "Intervu",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        prompt: "select_account",
        disableIdTokenSignIn: true,
      },
    },
    // We only need Google to prove identity, so its tokens are never stored.
    databaseHooks: {
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
        update: {
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
      },
      user: {
        create: {
          before: async (user) => {
            rejectUninvited(user.emailVerified ? user.email : undefined);
            return { data: user };
          },
        },
      },
      session: {
        create: {
          // Runs on every sign-in, so removing an email also locks out existing accounts.
          before: async (session) => {
            const [owner] = await db
              .select({ email: schema.user.email })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId));
            rejectUninvited(owner?.email);
            return { data: session };
          },
        },
      },
    },
    onAPIError: { errorURL: "/" },
    telemetry: { enabled: false },
  });
}
