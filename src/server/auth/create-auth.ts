import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/server/db/schema";
import type { SendEmail } from "@/server/email/send-email";
import { SIGN_IN_CODE_MINUTES, signInCodeEmail } from "@/server/email/sign-in-code";
import type { Env } from "@/server/env";

type AuthEnv = Pick<
  Env,
  "BETTER_AUTH_SECRET" | "BETTER_AUTH_URL" | "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET"
>;

/** Takes its dependencies as arguments so tests can run it against an in-memory database. */
export function createAuth(
  db: PgDatabase<PgQueryResultHKT, typeof schema>,
  env: AuthEnv,
  sendEmail: SendEmail | null,
) {
  // The email plugin ignores delivery errors, so failures are noted here and reported by
  // the `after` hook. Otherwise people would wait for an email that never arrives.
  const failedDeliveries = new WeakSet<Request>();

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
    plugins: sendEmail
      ? [
          emailOTP({
            otpLength: 6,
            expiresIn: SIGN_IN_CODE_MINUTES * 60,
            allowedAttempts: 5,
            storeOTP: "hashed",
            async sendVerificationOTP({ email, otp, type }, ctx) {
              // The plugin also supports password resets, which this app does not have.
              if (type !== "sign-in") return;
              try {
                await sendEmail(signInCodeEmail(email, otp));
              } catch (error) {
                console.error(error instanceof Error ? error.message : "Email failed");
                if (ctx?.request) failedDeliveries.add(ctx.request);
              }
            },
          }),
        ]
      : [],
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.request && failedDeliveries.has(ctx.request)) {
          throw new APIError("BAD_GATEWAY", {
            code: "email_not_sent",
            message: "The sign-in email could not be sent.",
          });
        }
      }),
    },
    rateLimit: {
      storage: "database",
      customRules: {
        // Every request sends a real email, so this is much stricter than the default.
        "/email-otp/send-verification-otp": { window: 10 * 60, max: 5 },
        "/sign-in/email-otp": { window: 10 * 60, max: 15 },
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
            if (!user.emailVerified) {
              throw new APIError("FORBIDDEN", {
                code: "email_not_verified",
                message: "This email address is not verified.",
              });
            }
            return { data: user };
          },
        },
      },
    },
    onAPIError: { errorURL: "/sign-in" },
    telemetry: { enabled: false },
  });
}
