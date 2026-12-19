import {
  ATS_CATEGORIES,
  ATS_CATEGORY_KEYS,
  type AtsCategory,
  type AtsCheck,
  type AtsResult,
  type JobRequirements,
  type ResumeLayout,
} from "@/lib/ats";
import { hasSkill, mentions } from "./match-skills";
import { parseResume, type ParsedResume } from "./parse-resume";

// No AI, no clock and no randomness in this file: the same input always gives the same score.

export type AtsInput = {
  text: string;
  pageCount: number | null;
  layout: ResumeLayout | null;
  /** Null for a general check without a job description. */
  job: JobRequirements | null;
};

type Check = Omit<AtsCheck, "category">;
const MAX_EVIDENCE = 3;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const PHONE = /(?:\+?\d[ ().-]*){10,14}/;
/** "2018 - 2022" or "01.2020 - 03.2021", which would look like a phone number. */
const DATE_RANGE =
  /\b(?:\d{1,2}[./-])?(?:19|20)\d{2} ?[-–—] ?(?:\d{1,2}[./-])?(?:19|20)\d{2}\b/g;
const LINK = /\b(linkedin\.com|github\.com|gitlab\.com|behance\.net|https?:\/\/|www\.)/i;
/** Amounts, percentages, times and counts. Years and version numbers do not count. */
const YEAR = /\b(19|20)\d{2}\b/g;
const MEASURE =
  /[$€£₹]\s?\d|\d\s?%|(?<![A-Za-z\d.])\d+(?:[.,]\d+)*\s?(?:k|m|x|\+|lakh|crore|million|billion)?(?![\d.])\b/i;

const ACTION_VERBS = new Set(
  `accelerated achieved adapted added administered advised analysed analyzed architected assembled
  assessed audited authored automated boosted built captured championed closed coached coded
  collaborated completed conceived conducted configured consolidated converted coordinated created
  cut debugged decreased defined delivered deployed designed detected developed devised diagnosed
  directed documented doubled drafted drove earned edited eliminated enabled engineered enhanced
  established evaluated exceeded executed expanded extended facilitated fixed forecast formulated
  founded generated grew guided handled headed hired identified implemented improved increased
  initiated innovated inspected installed instituted integrated introduced investigated launched led
  lowered maintained managed mapped mentored merged migrated modelled modeled modernised modernized
  monitored negotiated operated optimised optimized orchestrated organised organized oversaw
  partnered performed piloted pioneered planned prepared presented prioritised prioritized processed
  produced programmed promoted proposed prototyped published raised rebuilt recruited redesigned
  reduced refactored released removed reorganised reorganized replaced reported researched resolved
  restructured revamped reviewed rewrote saved scaled scheduled secured served set shipped simplified
  sold solved sped spearheaded standardised standardized started streamlined strengthened supervised
  supported surveyed taught tested tracked trained transformed translated tripled troubleshot
  unified updated upgraded used validated won wrote`.split(/\s+/),
);
const WEAK_PHRASES =
  /\b(responsible for|duties included|worked on|helped (to|with)|assisted (in|with)|involved in|participated in|tasked with)\b/i;

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const DATE_STYLES = {
  "Jan 2024": new RegExp(`\\b${MONTH}\\.?,?\\s+(?:19|20)\\d{2}\\b`, "gi"),
  "01/2024": /\b(?:0?[1-9]|1[0-2])\s?[/.-]\s?(?:19|20)\d{2}\b/g,
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);
const shorten = (text: string) => (text.length > 140 ? `${text.slice(0, 137)}…` : text);

function checkParsing({ text }: ParsedResume, layout: ResumeLayout | null): Check[] {
  const strange = text.match(/[\uFFFD\uE000-\uF8FF]/g)?.length ?? 0;
  const spaced = text.match(/(?:\b\p{L} ){4,}\p{L}\b/gu) ?? [];
  const checks: Check[] = [
    {
      id: "characters",
      title: "Every character can be read",
      severity: "medium",
      met: clamp(1 - ratio(strange, text.length) * 100 - spaced.length * 0.25),
      weight: 5,
      evidence: [
        ...(strange > 0 ? [`${strange} characters could not be read`] : []),
        ...spaced.map(shorten),
      ],
      fix: "Use a common font such as Arial or Calibri, replace icons with words, and do not put spaces between the letters of a heading.",
    },
  ];
  if (!layout) return checks;

  checks.push({
    id: "columns",
    title: "The text is in one column",
    severity: "high",
    met: layout.columns ? 0.2 : 1,
    weight: 7,
    evidence: layout.columns
      ? ["Text was found side by side in two or more columns"]
      : [],
    fix: "Use a single-column layout. Some systems read straight across the page and mix the columns together.",
  });
  if (layout.tables !== null && layout.textBoxes !== null) {
    const found = layout.tables + layout.textBoxes;
    checks.push({
      id: "tables",
      title: "No tables or text boxes",
      severity: layout.textBoxes > 0 ? "high" : "medium",
      met: layout.textBoxes > 0 ? 0 : layout.tables > 0 ? 0.4 : 1,
      weight: 5,
      evidence:
        found > 0 ? [`Tables: ${layout.tables}. Text boxes: ${layout.textBoxes}.`] : [],
      fix: "Move the content into normal paragraphs. Text inside text boxes is often skipped completely.",
    });
  }
  if (layout.contactInHeader !== null) {
    checks.push({
      id: "header",
      title: "Contact details are in the page itself",
      severity: "high",
      met: layout.contactInHeader ? 0 : 1,
      weight: 3,
      evidence: layout.contactInHeader
        ? ["Your email or phone number is in the Word header or footer"]
        : [],
      fix: "Move your contact details from the header or footer into the first lines of the page.",
    });
  }
  return checks;
}

function checkSections({ text, sections }: ParsedResume): Check[] {
  const present = (
    id: string,
    title: string,
    found: boolean,
    weight: number,
    severity: AtsCheck["severity"],
    fix: string,
  ): Check => ({ id, title, severity, met: found ? 1 : 0, weight, evidence: [], fix });

  return [
    present(
      "email",
      "Email address",
      EMAIL.test(text),
      4,
      "high",
      "Add a professional email address at the top.",
    ),
    present(
      "phone",
      "Phone number",
      PHONE.test(text.replace(DATE_RANGE, "")),
      3,
      "high",
      "Add your phone number with the country code at the top.",
    ),
    present(
      "link",
      "LinkedIn, GitHub or portfolio link",
      LINK.test(text),
      2,
      "low",
      "Add a link that shows your work, written out in full.",
    ),
    present(
      "experience",
      "Experience or projects section",
      Boolean(sections.experience ?? sections.projects),
      2,
      "high",
      "Use a standard heading such as “Experience” or “Projects” on its own line.",
    ),
    present(
      "education",
      "Education section",
      Boolean(sections.education),
      2,
      "medium",
      "Use the standard heading “Education” on its own line.",
    ),
    present(
      "skills",
      "Skills section",
      Boolean(sections.skills),
      2,
      "medium",
      "Add a section with the heading “Skills” and list your tools by name.",
    ),
  ];
}

function checkKeywords(text: string, job: JobRequirements) {
  const results = job.skills.map((skill) => ({ ...skill, found: hasSkill(text, skill) }));
  const missing = results.filter(({ found }) => !found);

  const group = (required: boolean): Check[] => {
    const wanted = results.filter((skill) => skill.required === required);
    if (wanted.length === 0) return [];
    const found = wanted.filter((skill) => skill.found).length;
    return [
      {
        id: required ? "required-skills" : "preferred-skills",
        title: required ? "Required skills" : "Nice-to-have skills",
        severity: required ? "high" : "low",
        met: found / wanted.length,
        weight: required ? 26 : 5,
        evidence: [`${found} of ${wanted.length} found in your resume`],
        fix: "Add the missing skills that you really have, in the words of the job description, and show where you used them.",
      },
    ];
  };
  const checks = [...group(true), ...group(false)];
  if (job.title) {
    checks.push({
      id: "job-title",
      title: "The job title appears",
      severity: "low",
      met: mentions(text, job.title) ? 1 : 0,
      weight: 4,
      evidence: [`The job asks for: ${job.title}`],
      fix: "If it is accurate, use the same title in your summary, for example “Aiming for a role as…”.",
    });
  }
  return {
    checks,
    matched: results.filter(({ found }) => found).map(({ name }) => name),
    missing: missing.map(({ name, required }) => ({ name, required })),
  };
}

const isMeasured = (line: string) => MEASURE.test(line.replace(YEAR, ""));
const startsStrong = (line: string) => {
  const first = line.toLowerCase().match(/^(?:successfully |also )?(\p{L}+)/u)?.[1] ?? "";
  return ACTION_VERBS.has(first);
};

function checkImpact({ achievements }: ParsedResume): {
  checks: Check[];
  weakLines: string[];
} {
  const unmeasured = achievements.filter((line) => !isMeasured(line));
  const weakStart = achievements.filter((line) => !startsStrong(line));
  const weakPhrase = achievements.filter((line) => WEAK_PHRASES.test(line));
  const total = achievements.length;
  const none =
    total === 0 ? ["No full sentences about your work or projects were found"] : [];
  const measured = total - unmeasured.length;

  const checks: Check[] = [
    {
      id: "measured",
      title: "Results with numbers",
      severity: "high",
      // Not every line needs a number: half of them is a full score.
      met: clamp(ratio(measured, total) / 0.5),
      weight: 10,
      evidence: total
        ? [`${measured} of ${total} lines have a number`, ...unmeasured.map(shorten)]
        : none,
      fix: "Say how much, how many or how fast in at least half of your lines. Use only numbers you can explain.",
    },
    {
      id: "verbs",
      title: "Lines start with an action verb",
      severity: "medium",
      met: clamp(ratio(total - weakStart.length, total) / 0.8),
      weight: 7,
      evidence: weakStart.length ? weakStart.map(shorten) : none,
      fix: "Start with what you did: built, reduced, led, designed.",
    },
    {
      id: "phrases",
      title: "No weak phrases",
      severity: "medium",
      met: total === 0 ? 0 : clamp(1 - weakPhrase.length / 3),
      weight: 3,
      evidence: weakPhrase.length ? weakPhrase.map(shorten) : none,
      fix: "Replace phrases such as “responsible for” and “worked on” with the result of your work.",
    },
  ];
  const problems = (line: string) =>
    Number(weakPhrase.includes(line)) +
    Number(weakStart.includes(line)) +
    Number(unmeasured.includes(line));
  const weakLines = achievements
    .filter((line) => problems(line) > 0)
    .sort((a, b) => problems(b) - problems(a));
  return { checks, weakLines: [...new Set(weakLines)].slice(0, 5) };
}

function checkBasics(resume: ParsedResume, pageCount: number | null): Check[] {
  const { text, sections } = resume;
  const words = text.match(/\S+/g)?.length ?? 0;
  const isTooLong = words > 1000 || (pageCount ?? 1) > 2;
  const history = [sections.experience, sections.education, sections.projects]
    .flatMap((lines) => lines ?? [])
    .join("\n");
  const styles = Object.entries(DATE_STYLES).flatMap(([style, pattern]) => {
    const found = history.match(pattern);
    return found ? [{ style, example: found[0], count: found.length }] : [];
  });
  const firstPerson = resume.achievements.filter((line) => /\b(I|my|me)\b/.test(line));

  return [
    {
      id: "length",
      title: "A good length",
      severity: isTooLong ? "medium" : "low",
      met: isTooLong
        ? words > 1500 || (pageCount ?? 1) > 3
          ? 0
          : 0.5
        : clamp(words / 250),
      weight: 4,
      evidence: [
        `${words} words${pageCount === null ? "" : `, ${pageCount} ${pageCount === 1 ? "page" : "pages"}`}`,
      ],
      fix: isTooLong
        ? "Keep it to one page, or two with many years of experience. Cut the oldest and least relevant parts."
        : "Add more about what you did and what came of it. Aim for 250 to 800 words.",
    },
    {
      id: "dates",
      title: "Dates for jobs and education",
      severity: "high",
      met: new RegExp(YEAR.source).test(history) ? 1 : 0,
      weight: 2,
      evidence: [],
      fix: "Add a start and end date to every job and course, for example “Jan 2022 - Present”.",
    },
    {
      id: "date-style",
      title: "Dates written the same way",
      severity: "low",
      met: styles.length > 1 ? 0 : 1,
      weight: 2,
      evidence: styles.length > 1 ? styles.map(({ example }) => example) : [],
      fix: "Use one style everywhere, for example “Jan 2022”.",
    },
    {
      id: "first-person",
      title: "No “I” or “my”",
      severity: "low",
      met: clamp(1 - firstPerson.length / 3),
      weight: 2,
      evidence: firstPerson.map(shorten),
      fix: "Leave out “I”: write “Built a payment page” instead of “I built a payment page”.",
    },
  ];
}

export function scoreResume({ text, pageCount, layout, job }: AtsInput): AtsResult {
  const resume = parseResume(text);
  const impact = checkImpact(resume);
  const keywords = job && job.skills.length > 0 ? checkKeywords(text, job) : null;

  const byCategory: Record<AtsCategory, Check[]> = {
    parsing: checkParsing(resume, layout),
    sections: checkSections(resume),
    keywords: keywords?.checks ?? [],
    impact: impact.checks,
    basics: checkBasics(resume, pageCount),
  };
  const used = ATS_CATEGORY_KEYS.filter((key) => byCategory[key].length > 0);
  const exact = used.map((key) => {
    const checks = byCategory[key];
    const available = checks.reduce((sum, { weight }) => sum + weight, 0);
    const earned = checks.reduce((sum, { weight, met }) => sum + weight * met, 0);
    return {
      key,
      max: ATS_CATEGORIES[key].weight,
      score: (earned / available) * ATS_CATEGORIES[key].weight,
    };
  });
  const sum = (field: "score" | "max") =>
    exact.reduce((total, item) => total + item[field], 0);

  return {
    score: Math.round((sum("score") / sum("max")) * 100),
    isGeneral: keywords === null,
    categories: exact.map((item) => ({ ...item, score: Math.round(item.score) })),
    checks: used.flatMap((category) =>
      byCategory[category].map((check) => ({
        ...check,
        category,
        evidence: [...new Set(check.evidence)].slice(0, MAX_EVIDENCE),
      })),
    ),
    matched: keywords?.matched ?? [],
    missing: keywords?.missing ?? [],
    weakLines: impact.weakLines,
    layoutChecked: layout !== null,
  };
}
