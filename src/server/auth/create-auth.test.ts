import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { account, session, user } from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import { createAuth } from "./create-auth";

const BASE = "http://localhost:3000";
const env = {
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
  BETTER_AUTH_URL: BASE,
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
  ALLOWED_EMAILS: ["friend@example.com"],
};

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());
beforeEach(() => testDb.db.delete(user));
afterEach(() => vi.unstubAllGlobals());

const base64url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

const cookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

/** Runs the real OAuth redirect flow. Only Google's token endpoint is faked. */
async function signInAs(
  email: string,
  options: { verified?: boolean; allowed?: string[] } = {},
) {
  const auth = createAuth(testDb.db, {
    ...env,
    ALLOWED_EMAILS: options.allowed ?? env.ALLOWED_EMAILS,
  });
  const start = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/dashboard",
        errorCallbackURL: "/",
      }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const state = new URL(url).searchParams.get("state");

  const idToken = [
    base64url({ alg: "none" }),
    base64url({
      iss: "https://accounts.google.com",
      aud: env.GOOGLE_CLIENT_ID,
      sub: `google-${email}`,
      email,
      email_verified: options.verified ?? true,
      name: "Test Friend",
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
    "",
  ].join(".");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        access_token: "google-access-token",
        id_token: idToken,
        token_type: "Bearer",
        expires_in: 3600,
      }),
    ),
  );

  const callback = await auth.handler(
    new Request(`${BASE}/api/auth/callback/google?code=abc&state=${state}`, {
      headers: { cookie: cookieHeader(start) },
    }),
  );
  return {
    auth,
    status: callback.status,
    location: new URL(callback.headers.get("location") ?? "", BASE),
    cookie: cookieHeader(callback),
  };
}

describe("Google sign-in", () => {
  it("creates an account and a working session for an invited email", async () => {
    const result = await signInAs("Friend@Example.com");
    expect(result.location.pathname).toBe("/dashboard");
    const current = await result.auth.api.getSession({
      headers: new Headers({ cookie: result.cookie }),
    });
    expect(current?.user.email).toBe("friend@example.com");
  });

  it("does not store Google tokens, on first or repeat sign-in", async () => {
    await signInAs("friend@example.com");
    await signInAs("friend@example.com");
    const accounts = await testDb.db.select().from(account);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      accessToken: null,
      refreshToken: null,
      idToken: null,
    });
  });

  it.each([
    ["an email that is not invited", "stranger@example.com", true],
    ["an invited but unverified email", "friend@example.com", false],
  ])("redirects %s without creating anything", async (_, email, verified) => {
    const result = await signInAs(email, { verified });
    expect(result.status).toBe(302);
    expect(result.location.pathname).toBe("/");
    expect(result.location.searchParams.get("error")).toBe("not_invited");
    expect(await testDb.db.select().from(user)).toHaveLength(0);
  });

  it("blocks an existing user whose email was removed from the allowlist", async () => {
    await signInAs("friend@example.com");
    await testDb.db.delete(session);
    const result = await signInAs("friend@example.com", {
      allowed: ["other@example.com"],
    });
    expect(result.location.searchParams.get("error")).toBe("not_invited");
    expect(await testDb.db.select().from(session)).toHaveLength(0);
  });

  it("offers no email and password sign-up", async () => {
    const auth = createAuth(testDb.db, env);
    const response = await auth.handler(
      new Request(`${BASE}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE },
        body: JSON.stringify({
          email: "friend@example.com",
          password: "long-password",
          name: "Friend",
        }),
      }),
    );
    expect(response.ok).toBe(false);
    expect(await testDb.db.select().from(user)).toHaveLength(0);
  });
});
