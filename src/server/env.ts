import { z } from "zod";

const optional = z.string().min(1).optional();

const emailList = z
  .string({ error: "is missing" })
  .transform((value) =>
    value
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.email({ error: "must be a comma-separated list of valid emails" }))
      .min(1, "must contain at least one email"),
  );

const required = z.string({ error: "is missing" });

const envSchema = z
  .object({
    DATABASE_URL: required.regex(/^postgres(ql)?:\/\//, "must start with postgresql://"),
    BETTER_AUTH_SECRET: required.min(32, "must be at least 32 characters"),
    BETTER_AUTH_URL: required.pipe(
      z.url({
        protocol: /^https?$/,
        error: "must be a full URL such as http://localhost:3000",
      }),
    ),
    GOOGLE_CLIENT_ID: required,
    GOOGLE_CLIENT_SECRET: required,
    GROQ_API_KEY: required,
    ALLOWED_EMAILS: emailList,
    GROQ_CHAT_MODEL: z.string().default("openai/gpt-oss-120b"),
    GROQ_STT_MODEL: z.string().default("whisper-large-v3-turbo"),
    AZURE_SPEECH_KEY: optional,
    AZURE_SPEECH_REGION: optional,
    RESEND_API_KEY: optional,
    EMAIL_FROM: optional,
  })
  .superRefine((env, ctx) => {
    const pairs = [
      ["AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION"],
      ["RESEND_API_KEY", "EMAIL_FROM"],
    ] as const;
    for (const [a, b] of pairs) {
      if (Boolean(env[a]) === Boolean(env[b])) continue;
      const missing = env[a] ? b : a;
      const present = env[a] ? a : b;
      ctx.addIssue({
        code: "custom",
        path: [missing],
        message: `is missing, but ${present} is set. Set both or neither`,
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parses environment variables. Error messages name variables but never include values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // An empty value in .env.local means "not set".
  const cleaned = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, value?.trim() || undefined]),
  );
  const result = envSchema.safeParse(cleaned);
  if (result.success) return result.data;

  const problems = new Set(
    result.error.issues.map((issue) => `  - ${String(issue.path[0])} ${issue.message}`),
  );
  throw new Error(
    `Invalid environment variables:\n${[...problems].join("\n")}\n` +
      "Fix them in .env.local (see .env.example), then restart the server.",
  );
}

let cached: Env | undefined;

/** Lazy so that `next build` works without secrets. Checked at startup in instrumentation.ts. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
