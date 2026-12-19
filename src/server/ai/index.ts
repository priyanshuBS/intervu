import "server-only";
import Groq from "groq-sdk";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { type Ai, createAi } from "./create-ai";

let cached: Ai | undefined;

/** The only way to reach Groq. Do not create another client elsewhere. */
export function getAi(): Ai {
  if (!cached) {
    const env = getEnv();
    cached = createAi({
      client: new Groq({ apiKey: env.GROQ_API_KEY }),
      db: getDb(),
      chatModel: env.GROQ_CHAT_MODEL,
      speechModel: env.GROQ_STT_MODEL,
      voiceModel: env.GROQ_TTS_MODEL,
      voice: env.GROQ_TTS_VOICE,
      limits: {
        perUser: env.DAILY_AI_REQUESTS_PER_USER,
        total: env.DAILY_AI_REQUESTS_TOTAL,
      },
    });
  }
  return cached;
}
