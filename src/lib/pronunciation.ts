import { z } from "zod";
import { keys } from "@/lib/interview";

export const ACCENTS = {
  "en-IN": { label: "Indian English", hint: "Compared with speakers from India" },
  "en-US": { label: "American English", hint: "Compared with speakers from the US" },
  "en-GB": { label: "British English", hint: "Compared with speakers from the UK" },
} as const;

export type Accent = keyof typeof ACCENTS;

export const PASSAGES = {
  introduction: {
    label: "Introduce yourself",
    text: "Thank you for inviting me. I enjoy solving difficult problems, and I learn best when I work closely with other people on a project that matters.",
  },
  achievement: {
    label: "Describe a result",
    text: "We were losing customers every month, so I studied their feedback, changed the way we answered questions, and measured the improvement each week.",
  },
  vw: {
    label: "The sounds v and w",
    text: "We invited seven visitors to review the new version on Wednesday, and everyone was very willing to give us valuable advice.",
  },
  th: {
    label: "The sound th",
    text: "I thought through both of these methods, and then I gave them three things that they could do with the other team this month.",
  },
} as const;

export const MAX_TEXT = 200;
/** Azure scores at most 30 seconds. Also keeps a full day within its free monthly hours. */
export const MAX_READING_SECONDS = 28;

export const pronunciationSetupSchema = z.object({
  accent: z.enum(keys(ACCENTS), { error: "Choose an accent." }),
  text: z
    .string()
    .transform((text) => text.replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .max(MAX_TEXT, `Keep the text under ${MAX_TEXT} characters.`)
        .regex(/[a-z]{2}/i, "Write the English text you want to read."),
    ),
});

export type PronunciationSetup = z.infer<typeof pronunciationSetupSchema>;

export type SpokenWord = {
  word: string;
  /** 0 to 100. */
  accuracy: number;
  result: "good" | "mispronounced" | "skipped" | "added";
};

export type PronunciationScores = {
  /** All scores are out of 100 and come from Azure. */
  overall: number;
  accuracy: number;
  fluency: number;
  completeness: number;
  words: SpokenWord[];
};
