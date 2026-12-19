import type { ConversationSummary } from "@/lib/conversation";
import { type Correction, countWords } from "@/lib/interview";
import { measureSpeech } from "@/lib/speech";
import { isQuoted, straighten } from "@/server/ai/grounding";
import { checkCorrections } from "@/server/interviews/check-feedback";
import type { CoachReply } from "./prompts";

// The model is never trusted as it is: everything shown as the user's mistake must be in the
// user's own words.

const MAX_PATTERNS = 4;
const MAX_EXAMPLES = 3;
const MAX_VOCABULARY = 5;

/** Treats every reply as spoken, so that punctuation is never corrected in a chat. */
const realMistakes = (corrections: Correction[], reply: string) =>
  checkCorrections(corrections, reply, "voice").filter(
    ({ corrected }) => corrected.trim() !== "",
  );

/** A recording can stop in the middle of a sentence. Finishing it is not a correction. */
const completesSentence = (
  { original, corrected }: { original: string; corrected: string },
  reply: string,
) =>
  straighten(reply).toLowerCase().endsWith(straighten(original).toLowerCase()) &&
  straighten(corrected).toLowerCase().startsWith(straighten(original).toLowerCase());

export function checkCorrection(
  corrections: CoachReply["corrections"],
  reply: string,
): Correction | null {
  const asCorrections = corrections
    .filter((item) => !completesSentence(item, reply))
    .map((item) => ({ ...item, kind: "grammar" as const }));
  return realMistakes(asCorrections, reply)[0] ?? null;
}

/** The model sometimes adds a second question, which makes it hard to know what to answer. */
export function keepOneQuestion(text: string): string {
  const trimmed = text.trim();
  const end = trimmed.indexOf("?");
  return end === -1 ? trimmed : trimmed.slice(0, end + 1);
}

/** Filler words have their own section, with a count. */
const isFiller = (text: string) =>
  countWords(text) <= 2 && measureSpeech(text, 0).fillers.length > 0;

export function checkSummary(
  summary: ConversationSummary,
  replies: string[],
): ConversationSummary {
  const isMistake = ({ original, corrected }: { original: string; corrected: string }) =>
    replies.some(
      (reply) =>
        realMistakes([{ original, corrected, reason: "", kind: "grammar" }], reply)
          .length > 0,
    );
  return {
    patterns: summary.patterns
      .map((pattern) => ({
        ...pattern,
        examples: pattern.examples.filter(isMistake).slice(0, MAX_EXAMPLES),
      }))
      .filter(({ examples }) => examples.length > 0)
      .slice(0, MAX_PATTERNS),
    vocabulary: summary.vocabulary
      .filter(
        ({ said, better }) =>
          isQuoted(said, replies) &&
          /^[^([]/.test(better.trim()) &&
          !isFiller(said) &&
          straighten(said).toLowerCase() !== straighten(better).toLowerCase(),
      )
      .slice(0, MAX_VOCABULARY),
    fluency: summary.fluency.trim(),
    tips: summary.tips.slice(0, 3),
  };
}
