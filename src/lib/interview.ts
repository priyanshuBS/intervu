import { z } from "zod";

export const INTERVIEW_TYPES = {
  hr: { label: "HR", hint: "Motivation, fit, salary and plans" },
  technical: { label: "Technical", hint: "Skills and decisions from your resume" },
  behavioral: { label: "Behavioral", hint: "Real situations and how you acted" },
  mixed: { label: "Mixed", hint: "A bit of everything" },
} as const;

export const DIFFICULTIES = {
  easy: { label: "Friendly", hint: "Common questions" },
  medium: { label: "Realistic", hint: "What most companies ask" },
  hard: { label: "Tough", hint: "Probing and specific" },
} as const;

export const QUESTION_COUNTS = [5, 10] as const;

export const MAX_JOB_DESCRIPTION = 6_000;
export const MAX_ANSWER = 4_000;

export type InterviewType = keyof typeof INTERVIEW_TYPES;
export type Difficulty = keyof typeof DIFFICULTIES;
export type InterviewStatus = "active" | "finished" | "reported";
export type AnswerMode = "text" | "voice";

export const keys = <K extends string>(record: Record<K, unknown>) =>
  Object.keys(record) as [K, ...K[]];

export const interviewSetupSchema = z.object({
  resumeId: z.uuid({ error: "Choose a resume." }),
  role: z
    .string()
    .trim()
    .min(2, "Enter the role you are preparing for.")
    .max(100, "Keep the role under 100 characters."),
  jobDescription: z
    .string()
    .trim()
    .max(
      MAX_JOB_DESCRIPTION,
      "The job description is too long. Paste the main part only.",
    ),
  type: z.enum(keys(INTERVIEW_TYPES), { error: "Choose an interview type." }),
  difficulty: z.enum(keys(DIFFICULTIES), { error: "Choose a difficulty." }),
  questionCount: z.coerce
    .number()
    .refine((value) => (QUESTION_COUNTS as readonly number[]).includes(value), {
      error: "Choose 5 or 10 questions.",
    }),
});

export type InterviewSetup = z.infer<typeof interviewSetupSchema>;

export const answerSchema = z
  .string()
  .trim()
  .min(1, "Write an answer first.")
  .max(MAX_ANSWER, `Keep your answer under ${MAX_ANSWER} characters.`);

export const SKILLS = {
  relevance: "Relevance",
  depth: "Depth",
  structure: "Structure",
  clarity: "Clarity",
  grammar: "Grammar",
  communication: "Communication",
} as const;

export type Skill = keyof typeof SKILLS;
export const SKILL_KEYS = keys(SKILLS);

/** `quote` is the user's own words, or empty when the point is about something left out. */
export type EvidencePoint = { point: string; quote: string };

export const MISTAKE_TYPES = {
  tense: "Verb tense",
  verb_form: "Verb form",
  agreement: "Subject and verb agreement",
  article: "A, an, the",
  preposition: "Prepositions",
  plural: "Singular and plural",
  word_order: "Word order",
  wrong_word: "Wrong word",
  other: "Other",
} as const;

export type MistakeType = keyof typeof MISTAKE_TYPES;

export type Correction = {
  original: string;
  corrected: string;
  reason: string;
  kind: "grammar" | "punctuation";
  /** Missing in corrections from before this was recorded. */
  type?: MistakeType;
};

/** Something the user said that is not true, with the correct fact. */
export type FactError = { quote: string; correct: string };

export type TurnFeedback = {
  /** 0 to 10 for each skill. */
  scores: Record<Skill, number>;
  good: EvidencePoint[];
  missing: EvidencePoint[];
  /** Missing in reports from before this was checked. */
  factErrors?: FactError[];
  corrections: Correction[];
  /** Null until it is written. Empty when there were too few facts to avoid inventing. */
  sampleAnswer: string | null;
};

export type InterviewReport = {
  /** All scores are out of 100. */
  overall: number;
  skills: Record<Skill, number>;
  strengths: EvidencePoint[];
  weaknesses: EvidencePoint[];
  improvements: { title: string; action: string }[];
};

export const countWords = (text: string) => text.match(/\S+/g)?.length ?? 0;
