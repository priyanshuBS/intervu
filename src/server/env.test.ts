import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://user:pass@host/db",
  BETTER_AUTH_SECRET: "s".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
  GROQ_API_KEY: "key",
};

describe("parseEnv", () => {
  it("treats empty values as unset and applies model defaults", () => {
    const env = parseEnv({ ...valid, GROQ_CHAT_MODEL: "", AZURE_SPEECH_KEY: "" });
    expect(env.GROQ_CHAT_MODEL).toBe("openai/gpt-oss-120b");
    expect(env.GROQ_STT_MODEL).toBe("whisper-large-v3-turbo");
    expect(env.AZURE_SPEECH_KEY).toBeUndefined();
  });

  it("lists every missing required variable at once", () => {
    expect(() => parseEnv({})).toThrow(
      new RegExp(
        Object.keys(valid)
          .map((key) => `(?=[\\s\\S]*${key} is missing)`)
          .join(""),
      ),
    );
  });

  it("never includes secret values in the error", () => {
    const attempt = () =>
      parseEnv({
        ...valid,
        BETTER_AUTH_SECRET: "tiny-secret",
        DATABASE_URL: "mysql://pw",
      });
    expect(attempt).toThrow(/BETTER_AUTH_SECRET must be at least 32/);
    expect(attempt).not.toThrow(/tiny-secret|mysql:\/\/pw/);
  });

  it("rejects half-configured optional services", () => {
    expect(() => parseEnv({ ...valid, RESEND_API_KEY: "key" })).toThrow(
      /EMAIL_FROM is missing/,
    );
  });
});

it("keeps .env.example free of values, because it is committed", () => {
  const filled = readFileSync(".env.example", "utf8")
    .split(/\r?\n/)
    .filter((line) => /^\w+=\s*\S/.test(line))
    .map((line) => line.split("=")[0]);
  expect(filled, "Move these values to .env.local").toEqual([]);
});
