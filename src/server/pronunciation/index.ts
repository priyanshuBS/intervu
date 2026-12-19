import "server-only";
import { getEnv } from "@/server/env";
import { createAssess } from "./azure";
import type { PronunciationService } from "./service";

/** Null when Azure is not configured. Everything about pronunciation is hidden then. */
export function getPronunciation(): PronunciationService | null {
  const env = getEnv();
  if (!env.AZURE_SPEECH_KEY || !env.AZURE_SPEECH_REGION) return null;
  return {
    assess: createAssess({ key: env.AZURE_SPEECH_KEY, region: env.AZURE_SPEECH_REGION }),
    limits: {
      perUser: env.DAILY_PRONUNCIATION_PER_USER,
      total: env.DAILY_PRONUNCIATION_TOTAL,
    },
  };
}
