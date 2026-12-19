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
import { account, rateLimit, user, verification } from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import type { Email } from "@/server/email/send-email";
import { createAuth } from "./create-auth";

const BASE = "http://localhost:3000";
const env = {
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
  BETTER_AUTH_URL: BASE,
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
};

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());
beforeEach(async () => {
  await testDb.db.delete(user);
  await testDb.db.delete(verification);
  await testDb.db.delete(rateLimit);
});
afterEach(() => vi.unstubAllGlobals());

const base64url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

const cookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

/** Runs the real OAuth redirect flow. Only Google's token endpoint is faked. */
async function signInAs(email: string, verified = true) {
  const auth = createAuth(testDb.db, env, null);
  const start = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/dashboard",
        errorCallbackURL: "/sign-in",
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
      email_verified: verified,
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
  it("creates an account and a working session for a new user", async () => {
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

  it("rejects an unverified email without creating anything", async () => {
    const result = await signInAs("friend@example.com", false);
    expect(result.status).toBe(302);
    expect(result.location.pathname).toBe("/sign-in");
    expect(result.location.searchParams.get("error")).toBe("email_not_verified");
    expect(await testDb.db.select().from(user)).toHaveLength(0);
  });

  it("offers no email and password sign-up", async () => {
    const auth = createAuth(testDb.db, env, null);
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

describe("email code sign-in", () => {
  function setup(sendEmail?: (email: Email) => Promise<void>) {
    const sent: Email[] = [];
    const auth = createAuth(
      testDb.db,
      env,
      sendEmail ??
        (async (email) => {
          sent.push(email);
        }),
    );
    const post = (path: string, body: object) =>
      auth.handler(
        new Request(`${BASE}/api/auth${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: BASE },
          body: JSON.stringify(body),
        }),
      );
    return {
      auth,
      sent,
      requestCode: (email: string) =>
        post("/email-otp/send-verification-otp", { email, type: "sign-in" }),
      submitCode: (email: string, otp: string) =>
        post("/sign-in/email-otp", { email, otp }),
      lastCode: () => /\d{6}/.exec(sent.at(-1)?.subject ?? "")?.[0] ?? "",
    };
  }

  it("creates an account with a code that works only once", async () => {
    const flow = setup();
    expect((await flow.requestCode("new@example.com")).status).toBe(200);
    expect(flow.sent[0].to).toBe("new@example.com");
    const code = flow.lastCode();

    const response = await flow.submitCode("new@example.com", code);
    expect(response.status).toBe(200);
    const current = await flow.auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader(response) }),
    });
    expect(current?.user).toMatchObject({
      email: "new@example.com",
      emailVerified: true,
    });

    expect((await flow.submitCode("new@example.com", code)).ok).toBe(false);
  });

  it("stores the code hashed", async () => {
    const flow = setup();
    await flow.requestCode("new@example.com");
    const [row] = await testDb.db.select().from(verification);
    expect(row.value).not.toContain(flow.lastCode());
  });

  it("rejects wrong codes and locks the code after five attempts", async () => {
    const flow = setup();
    await flow.requestCode("new@example.com");
    const code = flow.lastCode();
    const wrong = code === "000000" ? "111111" : "000000";
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await flow.submitCode("new@example.com", wrong)).ok).toBe(false);
    }
    expect((await flow.submitCode("new@example.com", code)).ok).toBe(false);
    expect(await testDb.db.select().from(user)).toHaveLength(0);
  });

  it("reports an error when the email cannot be sent", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const flow = setup(async () => {
      throw new Error("Resend rejected an email: 403");
    });
    const response = await flow.requestCode("new@example.com");
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ code: "email_not_sent" });
    log.mockRestore();
  });

  it("uses one account for Google and email with the same address", async () => {
    await signInAs("friend@example.com");
    const flow = setup();
    await flow.requestCode("friend@example.com");
    expect((await flow.submitCode("friend@example.com", flow.lastCode())).status).toBe(
      200,
    );
    expect(await testDb.db.select().from(user)).toHaveLength(1);
  });

  it("links Google to an account that was created by email", async () => {
    const flow = setup();
    await flow.requestCode("friend@example.com");
    await flow.submitCode("friend@example.com", flow.lastCode());
    const result = await signInAs("friend@example.com");
    expect(result.location.pathname).toBe("/dashboard");
    expect(await testDb.db.select().from(user)).toHaveLength(1);
  });
});
