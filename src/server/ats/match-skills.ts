import type { Requirement } from "@/lib/ats";

/** Other ways to write the same thing. Applied both ways, whatever the job description uses. */
const SAME_SKILL = [
  ["javascript", "js"],
  ["typescript", "ts"],
  ["node.js", "nodejs", "node"],
  ["react", "react.js", "reactjs"],
  ["next.js", "nextjs"],
  ["vue", "vue.js", "vuejs"],
  ["angular", "angularjs", "angular.js"],
  ["express", "express.js", "expressjs"],
  ["postgresql", "postgres"],
  ["mongodb", "mongo"],
  ["kubernetes", "k8s"],
  ["amazon web services", "aws"],
  ["google cloud platform", "google cloud", "gcp"],
  ["microsoft azure", "azure"],
  ["ci/cd", "continuous integration", "ci cd"],
  ["rest api", "rest apis", "restful api", "restful apis", "rest"],
  ["machine learning", "ml"],
  ["artificial intelligence", "ai"],
  ["natural language processing", "nlp"],
  ["golang", "go"],
  ["c#", "c sharp"],
  ["microsoft excel", "ms excel", "excel"],
  ["object-oriented programming", "object oriented programming", "oop"],
  ["user experience", "ux"],
  ["user interface", "ui"],
];

/** Skills that are also normal words, so they count only when written with these capitals. */
const NORMAL_WORDS: Record<string, string> = {
  go: "Go",
  rest: "REST",
  excel: "Excel",
  express: "Express",
};

const normalise = (text: string) =>
  text.replace(/[‐-―]/g, "-").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();

/**
 * Finds a term as a whole word. "Java" does not match "JavaScript" and "C" does not match "C++".
 * One or two letters and normal words need the right capitals, or "Go" would match "go".
 */
export function mentions(text: string, term: string): boolean {
  const wanted = NORMAL_WORDS[normalise(term).toLowerCase()] ?? normalise(term);
  if (wanted === "") return false;
  const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[ -]");
  const isExact =
    wanted.toLowerCase() in NORMAL_WORDS ||
    (wanted.length <= 2 && /^\p{L}+$/u.test(wanted));
  const plural = /[a-z]{3}$/i.test(wanted) ? "(?:s|es)?" : "";
  return new RegExp(
    `(?<![\\p{L}\\p{N}_])${escaped}${plural}(?![\\p{L}\\p{N}_+#]|[.-]?(?:js\\b))`,
    isExact ? "u" : "iu",
  ).test(normalise(text));
}

/** Every accepted way to write a requirement. */
function spellings({ name, aliases }: Requirement): string[] {
  const given = [name, ...aliases];
  const known = SAME_SKILL.filter((group) =>
    given.some((term) => group.includes(normalise(term).toLowerCase())),
  ).flat();
  // Short forms are compared with capitals, as they are written in a resume.
  const readable = known.map((term) => (term.length > 2 ? term : term.toUpperCase()));
  return [...given, ...readable];
}

export const hasSkill = (text: string, requirement: Requirement) =>
  spellings(requirement).some((term) => mentions(text, term));
