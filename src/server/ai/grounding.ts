import { countWords } from "@/lib/interview";

// Keeps AI-written text honest: nothing may claim a fact that the user did not give.

export const straighten = (text: string) =>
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

const NUMBER = /\d+(?:[.,]\d+)*/g;
const BLANK = /\[[^\]]+\]/g;
const MIN_BASIS_WORDS = 2;
/** Enough for connecting words such as "the hardest part was", too few for a new claim. */
const MAX_UNKNOWN_WORDS = { fact: 3, blank: 4 };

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

/**
 * Keeps the sentences that have a blank to fill in or quote a real fact as their basis. Removes
 * any that name something unknown or add more than a few words of their own. Numbers that the
 * user never gave become a blank.
 */
export function keepGrounded(
  sentences: { basis: string; sentence: string }[],
  facts: string[],
  context = "",
): string[] {
  const knownText = straighten(facts.join(" ")).toLowerCase();
  const contextText = ` ${straighten(context).toLowerCase()}`;
  const knownNumbers = new Set(knownText.match(NUMBER));

  return sentences
    .filter(({ basis, sentence }) => {
      const hasBlank = sentence.search(BLANK) !== -1;
      const hasBasis = countWords(basis) >= MIN_BASIS_WORDS && isQuoted(basis, facts);
      const namesAreKnown = namesIn(sentence).every((name) =>
        (knownText + contextText).includes(name.toLowerCase()),
      );
      // A sentence to fill in may repeat the question. It still claims nothing by itself.
      const addsLittle = hasBlank
        ? countUnknownWords(sentence, knownText + contextText) <= MAX_UNKNOWN_WORDS.blank
        : countUnknownWords(sentence, knownText) <= MAX_UNKNOWN_WORDS.fact;
      return (
        sentence.trim() !== "" && (hasBlank || hasBasis) && namesAreKnown && addsLittle
      );
    })
    .map(({ sentence }) =>
      sentence
        .trim()
        .replace(NUMBER, (number) => (knownNumbers.has(number) ? number : "[number]")),
    );
}
