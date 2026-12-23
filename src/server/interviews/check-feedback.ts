import {
  type AnswerMode,
  type Correction,
  countWords,
  type EvidencePoint,
  type FactError,
  type InterviewReport,
  type Skill,
  SKILL_KEYS,
  type TurnFeedback,
} from "@/lib/interview";
import type { ResumeProfile } from "@/lib/resume";
import { isQuoted, keepGrounded, straighten } from "@/server/ai/grounding";
import type { Evaluation, SampleSentence } from "./prompts";

// The model's feedback is never trusted as it is. These functions keep only what can be
// checked against the user's own words, and all final scores are calculated here.

const SHORT_ANSWER_WORDS = 10;
const SHORT_ANSWER_MAX_SCORE = 3;
const MIN_GRAMMAR_WITHOUT_MISTAKES = 7;

/** How much each skill counts towards the overall score. Adds up to 1. */
const WEIGHTS: Record<Skill, number> = {
  relevance: 0.25,
  depth: 0.25,
  structure: 0.15,
  clarity: 0.15,
  communication: 0.1,
  grammar: 0.1,
};

const MIN_OVERLAP_WORDS = 3;

/** True when a quote contains a wrong statement or is a real part of one. */
function repeatsError(quote: string, errors: FactError[]): boolean {
  return errors.some(
    (error) =>
      isQuoted(error.quote, [quote]) ||
      (countWords(quote) >= MIN_OVERLAP_WORDS && isQuoted(quote, [error.quote])),
  );
}

/** Removes praise for statements that are wrong. */
export const withoutErrors = (points: EvidencePoint[], errors: FactError[]) =>
  points.filter(({ quote }) => !repeatsError(quote, errors));

/** Keeps the point but removes a quote the user never said. */
export function checkEvidence(
  points: EvidencePoint[],
  sources: string[],
  limit: number,
): EvidencePoint[] {
  const used = new Set<string>();
  return points
    .filter(({ point }) => point.trim() !== "")
    .slice(0, limit)
    .map(({ point, quote: rawQuote }) => {
      const quote = rawQuote.trim().replace(/^["“”]+|["“”]+$/g, "");
      const repeated = used.has(quote);
      used.add(quote);
      return { point, quote: !repeated && isQuoted(quote, sources) ? quote : "" };
    });
}

const lettersOnly = (text: string) =>
  straighten(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

const PAST_CONTINUOUS = /\b(?:was|were)\s+(?:\p{L}+\s+)?\p{L}+ing\b/iu;

/**
 * "The report was taking nine seconds" is correct, but the model kept changing it to "took".
 * Changing the past continuous is nearly always style, so it is never shown as a mistake.
 */
export const dropsPastContinuous = (original: string, corrected: string) =>
  PAST_CONTINUOUS.test(original) && !PAST_CONTINUOUS.test(corrected);

/** Lower case, without the full stop that Whisper adds where a recording ended. */
const withoutEnd = (text: string) =>
  straighten(text)
    .toLowerCase()
    .replace(/[\s.,!?…]+$/u, "");

/** A recording can stop in the middle of a sentence. Finishing it is not a correction. */
export const completesSentence = (
  { original, corrected }: { original: string; corrected: string },
  answer: string,
) =>
  withoutEnd(answer).endsWith(withoutEnd(original)) &&
  withoutEnd(corrected).startsWith(withoutEnd(original));

export function checkCorrections(
  corrections: Omit<Correction, "kind">[],
  answer: string,
  mode: AnswerMode,
): Correction[] {
  return (
    corrections
      .filter(
        ({ original, corrected }) =>
          isQuoted(original, [answer]) &&
          straighten(original) !== straighten(corrected) &&
          // An instruction such as "(complete the sentence)" is not a correction.
          !/[([]|\.\.\.|…/.test(corrected) &&
          !(mode === "voice" && completesSentence({ original, corrected }, answer)) &&
          !dropsPastContinuous(original, corrected),
      )
      // The model sometimes lists a sentence and then a part of it again.
      .filter(
        ({ original }, index, all) =>
          !all.slice(0, index).some((earlier) => isQuoted(original, [earlier.original])),
      )
      // Decided here and not by the model: same letters means only punctuation changed.
      .map((correction): Correction => {
        const samePhrase =
          lettersOnly(correction.original) === lettersOnly(correction.corrected);
        return { ...correction, kind: samePhrase ? "punctuation" : "grammar" };
      })
      // Whisper adds punctuation itself, so it says nothing about a spoken answer.
      .filter(({ kind }) => mode === "text" || kind === "grammar")
      .slice(0, 5)
  );
}

/** Every piece of text in a resume profile. */
function profileFacts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object")
    return Object.values(value).flatMap(profileFacts);
  return [];
}

/** The sentences of an answer that contain nothing wrong. */
function correctSentences(answer: string, errors: FactError[]): string[] {
  const sentences = answer.match(/[^.!?]+(?:[.!?]+(?!\s)[^.!?]+)*[.!?]*/g) ?? [];
  return sentences.filter((sentence) => !repeatsError(sentence, errors));
}

/**
 * Builds the sample answer from sentences that can be traced to the user's own facts or to
 * the correction of something they got wrong.
 */
export const buildSampleAnswer = (
  sentences: SampleSentence[],
  turn: { question: string; answer: string },
  profile: ResumeProfile,
  errors: FactError[] = [],
) =>
  keepGrounded(
    sentences,
    [
      ...correctSentences(turn.answer, errors),
      ...errors.map((error) => error.correct),
      ...profileFacts(profile),
    ],
    turn.question,
  ).join(" ");

const clampScore = (score: number) => Math.min(10, Math.max(0, Math.round(score)));

export function checkEvaluation(
  evaluation: Evaluation,
  turn: { answer: string; answerMode: AnswerMode },
): Omit<TurnFeedback, "sampleAnswer"> & { factErrors: FactError[] } {
  const isShort = countWords(turn.answer) < SHORT_ANSWER_WORDS;
  const scores = Object.fromEntries(
    SKILL_KEYS.map((skill) => {
      const score = clampScore(evaluation.scores[skill]);
      const capped = isShort && skill !== "grammar";
      return [skill, capped ? Math.min(score, SHORT_ANSWER_MAX_SCORE) : score];
    }),
  ) as Record<Skill, number>;

  const corrections = checkCorrections(
    evaluation.corrections,
    turn.answer,
    turn.answerMode,
  );
  // A low grammar score needs at least one mistake to show for it.
  const hasMistake = corrections.some(({ kind }) => kind === "grammar");
  if (!hasMistake && scores.relevance > 0) {
    scores.grammar = Math.max(scores.grammar, MIN_GRAMMAR_WITHOUT_MISTAKES);
  }

  const factErrors = evaluation.factErrors
    .filter(({ quote, correct }) => isQuoted(quote, [turn.answer]) && correct.trim())
    .slice(0, 5);

  return {
    scores,
    factErrors,
    good: checkEvidence(withoutErrors(evaluation.good, factErrors), [turn.answer], 3),
    missing: checkEvidence(evaluation.missing, [turn.answer], 4),
    corrections,
  };
}

/** Averages each skill over all answers, then combines the skills. Results are out of 100. */
export function calculateScores(
  feedback: Pick<TurnFeedback, "scores">[],
): Pick<InterviewReport, "overall" | "skills"> {
  const average = (skill: Skill) =>
    (feedback.reduce((sum, item) => sum + item.scores[skill], 0) / feedback.length) * 10;
  const skills = Object.fromEntries(
    SKILL_KEYS.map((skill) => [skill, Math.round(average(skill))]),
  ) as Record<Skill, number>;
  const overall = SKILL_KEYS.reduce(
    (sum, skill) => sum + average(skill) * WEIGHTS[skill],
    0,
  );
  return { overall: Math.round(overall), skills };
}
