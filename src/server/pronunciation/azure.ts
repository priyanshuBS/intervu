import { z } from "zod";
import type {
  PronunciationScores,
  PronunciationSetup,
  SpokenWord,
} from "@/lib/pronunciation";
import { AiError } from "@/server/ai/errors";
import { UserError } from "@/server/errors";

const TIMEOUT_MS = 30_000;
/** Azure's own limit for calling a word mispronounced. */
const MISPRONOUNCED_BELOW = 60;

const nested = z.looseObject({
  PronunciationAssessment: z.looseObject({}).optional(),
});

/** Microsoft documents the scores both next to the text and one level deeper. */
const flatten = (value: unknown) => {
  const item = nested.safeParse(value).data;
  return item ? { ...item, ...item.PronunciationAssessment } : value;
};

const score = z
  .number()
  .min(0)
  .max(100)
  .transform((value) => Math.round(value));

const wordSchema = z.object({
  Word: z.string(),
  AccuracyScore: score.optional(),
  ErrorType: z.string().optional(),
});
const bestSchema = z.object({
  AccuracyScore: score,
  FluencyScore: score,
  CompletenessScore: score,
  PronScore: score,
  Words: z.array(z.preprocess(flatten, wordSchema)).min(1),
});
const resultSchema = z.object({
  NBest: z.array(z.preprocess(flatten, bestSchema)).min(1),
});
const statusSchema = z.object({ RecognitionStatus: z.union([z.string(), z.number()]) });

export type Assess = (
  request: PronunciationSetup & { wav: Uint8Array<ArrayBuffer> },
) => Promise<PronunciationScores>;

function toSpokenWord({
  Word: word,
  AccuracyScore: accuracy = 0,
  ErrorType: error,
}: z.infer<typeof wordSchema>): SpokenWord {
  if (error === "Omission") return { word, accuracy: 0, result: "skipped" };
  if (error === "Insertion") return { word, accuracy, result: "added" };
  const isWrong = error === "Mispronunciation" || accuracy < MISPRONOUNCED_BELOW;
  return { word, accuracy, result: isWrong ? "mispronounced" : "good" };
}

/** Turns Azure's answer into scores. `text` gives the words back their capitals and commas. */
export function readResult(body: unknown, text: string): PronunciationScores {
  const status = statusSchema.safeParse(body).data?.RecognitionStatus;
  if (status === "NoMatch" || status === "InitialSilenceTimeout") {
    throw new UserError("No speech was heard. Check your microphone and try again.");
  }
  if (status === "BabbleTimeout") {
    throw new UserError("There was too much noise. Find a quieter place and try again.");
  }
  const result = resultSchema.safeParse(body);
  if (!result.success) {
    // Names of fields only: the answer contains what the user said.
    const fields = result.error.issues.map(({ path }) => path.join(".")).join(", ");
    console.error(`Azure Speech sent an unexpected answer (${status}): ${fields}`);
    throw new AiError("failed", "The recording could not be scored. Try again.");
  }

  const [best] = result.data.NBest;
  const words = best.Words.map(toSpokenWord);
  const expected = words.filter((word) => word.result !== "added");
  if (expected.every((word) => word.result === "skipped")) {
    throw new UserError(
      "That did not match the text. Read the text on the screen aloud.",
    );
  }
  const written = text.split(" ");
  if (written.length === expected.length) {
    expected.forEach((word, index) => (word.word = written[index]));
  }
  return {
    overall: best.PronScore,
    accuracy: best.AccuracyScore,
    fluency: best.FluencyScore,
    completeness: best.CompletenessScore,
    words,
  };
}

const BUSY = "The pronunciation service is busy. Wait a minute and try again.";

export function createAssess(
  { key, region }: { key: string; region: string },
  send: typeof fetch = fetch,
): Assess {
  return async ({ text, accent, wav }) => {
    const settings = {
      ReferenceText: text,
      GradingSystem: "HundredMark",
      Granularity: "Word",
      Dimension: "Comprehensive",
      EnableMiscue: "True",
    };
    const response = await send(
      `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${accent}&format=detailed`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
          "Ocp-Apim-Subscription-Key": key,
          "Pronunciation-Assessment": Buffer.from(JSON.stringify(settings)).toString(
            "base64",
          ),
        },
        body: wav,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    ).catch(() => {
      throw new AiError("busy", BUSY);
    });
    if (!response.ok) {
      console.error(`Azure Speech refused a request: ${response.status}`);
      throw response.status === 429 || response.status >= 500
        ? new AiError("busy", BUSY)
        : new AiError("failed", "Pronunciation practice is not available right now.");
    }
    return readResult(await response.json().catch(() => null), text);
  };
}
