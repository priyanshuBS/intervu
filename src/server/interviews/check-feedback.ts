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

const straighten = (text: string) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/** True when `quote` appears word for word in one of the sources. */
export function isQuoted(quote: string, sources: string[]): boolean {
  const wanted = straighten(quote)
    .toLowerCase()
    .replace(/^[."']+|[."']+$/g, "");
  return (
    wanted !== "" &&
    sources.some((source) => straighten(source).toLowerCase().includes(wanted))
  );
}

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

function checkCorrections(
  corrections: Correction[],
  answer: string,
  mode: AnswerMode,
): Correction[] {
  return (
    corrections
      .filter(({ original, corrected }) => {
        return (
          isQuoted(original, [answer]) && straighten(original) !== straighten(corrected)
        );
      })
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

const NUMBER = /\d+(?:[.,]\d+)*/g;
const BLANK = /\[[^\]]+\]/g;
const MIN_BASIS_WORDS = 2;
/** Enough for connecting words such as "the hardest part was", too few for a new claim. */
const MAX_UNKNOWN_WORDS = { fact: 3, blank: 4 };

/** Every piece of text in a resume profile. */
function profileFacts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object")
    return Object.values(value).flatMap(profileFacts);
  return [];
}

/** Names of tools, companies and people: words with a capital that do not start the sentence. */
function namesIn(sentence: string): string[] {
  const words =
    sentence.replace(BLANK, " ").match(/[\p{L}\p{N}][\p{L}\p{N}+#./-]*/gu) ?? [];
  return words
    .map((word) => word.replace(/[./-]+$/, ""))
    .filter((word, index) => {
      const pattern = index === 0 ? /^.+\p{Lu}/u : /\p{Lu}/u;
      return pattern.test(word) && !/^I$/.test(word);
    });
}

/** Counts longer words outside blanks that do not appear in the facts in any form. */
function countUnknownWords(sentence: string, knownText: string): number {
  const words = straighten(sentence.replace(BLANK, " "))
    .toLowerCase()
    .match(/\p{L}{4,}/gu);
  // Comparing word starts accepts other forms, such as "rewrote" for "rewriting".
  return new Set(words?.filter((word) => !knownText.includes(word.slice(0, 4)))).size;
}

/** The sentences of an answer that contain nothing wrong. */
function correctSentences(answer: string, errors: FactError[]): string[] {
  const sentences = answer.match(/[^.!?]+(?:[.!?]+(?!\s)[^.!?]+)*[.!?]*/g) ?? [];
  return sentences.filter((sentence) => !repeatsError(sentence, errors));
}

/**
 * Builds the sample answer from sentences that can be traced to the user's own facts or to
 * the correction of something they got wrong.
 * A sentence stays only if it has a blank to fill in or quotes a real fact, and never if it
 * names something the user did not mention or adds more than a few words of its own.
 */
export function buildSampleAnswer(
  sentences: SampleSentence[],
  turn: { question: string; answer: string },
  profile: ResumeProfile,
  errors: FactError[] = [],
): string {
  const facts = [
    ...correctSentences(turn.answer, errors),
    ...errors.map((error) => error.correct),
    ...profileFacts(profile),
  ];
  const knownText = straighten(facts.join(" ")).toLowerCase();
  const questionText = ` ${straighten(turn.question).toLowerCase()}`;
  const knownNumbers = new Set(knownText.match(NUMBER));

  const kept = sentences.filter(({ basis, sentence }) => {
    const hasBlank = sentence.search(BLANK) !== -1;
    const hasBasis = countWords(basis) >= MIN_BASIS_WORDS && isQuoted(basis, facts);
    const namesAreKnown = namesIn(sentence).every((name) =>
      (knownText + questionText).includes(name.toLowerCase()),
    );
    // A sentence to fill in may repeat the question. It still claims nothing by itself.
    const addsLittle = hasBlank
      ? countUnknownWords(sentence, knownText + questionText) <= MAX_UNKNOWN_WORDS.blank
      : countUnknownWords(sentence, knownText) <= MAX_UNKNOWN_WORDS.fact;
    return (
      sentence.trim() !== "" && (hasBlank || hasBasis) && namesAreKnown && addsLittle
    );
  });
  return kept
    .map(({ sentence }) =>
      sentence
        .trim()
        .replace(NUMBER, (number) => (knownNumbers.has(number) ? number : "[number]")),
    )
    .join(" ");
}

const clampScore = (score: number) => Math.min(10, Math.max(0, Math.round(score)));

export function checkEvaluation(
  evaluation: Evaluation,
  turn: { answer: string; answerMode: AnswerMode },
): Evaluation {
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
