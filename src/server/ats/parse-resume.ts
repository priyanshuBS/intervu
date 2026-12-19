const HEADINGS = {
  experience:
    /^(work |professional |relevant )?(experience|employment|work history|employment history|career history|internships?)( history)?$/,
  projects: /^(personal |academic |key |selected )?projects?$/,
  education:
    /^(education|academic background|academics|qualifications|educational qualifications?|education and training)$/,
  skills:
    /^(technical |core |key |professional )?(skills|competencies|technologies|expertise|tech stack)( (and|&) (tools|technologies|interests))?$/,
  other:
    /^((professional |career )?summary|profile|objective|career objective|about( me)?|certifications?|certificates|awards?|achievements?|languages|interests|hobbies|references|publications|volunteering|volunteer experience|activities|extracurricular activities|courses|training|contact)$/,
} as const;

export type SectionName = keyof typeof HEADINGS | "top";

const BULLET = /^\s*[•●▪■◦‣∙·*–—-]\s+/;
const SHORTEST_ACHIEVEMENT = 30;

/** A heading is a short line with only a known section name, such as "WORK EXPERIENCE:". */
function headingOf(line: string): keyof typeof HEADINGS | null {
  if (line.length > 45) return null;
  const name = line
    .toLowerCase()
    .replace(/[^\p{L}& ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const match = Object.entries(HEADINGS).find(([, pattern]) => pattern.test(name));
  return match ? (match[0] as keyof typeof HEADINGS) : null;
}

export type ParsedResume = {
  text: string;
  sections: Partial<Record<SectionName, string[]>>;
  /** Statements about work and projects, with wrapped lines joined. */
  achievements: string[];
};

/** Joins lines that a PDF wrapped, so each result is one whole bullet or sentence. */
function joinWrappedLines(lines: string[]): string[] {
  const hasBullets = lines.filter((line) => BULLET.test(line)).length >= 2;
  const items: { text: string; isBullet: boolean }[] = [];
  for (const line of lines) {
    const isBullet = BULLET.test(line);
    const text = line.replace(BULLET, "").trim();
    const last = items.at(-1);
    const continues =
      /^[\p{Ll}\d(,]/u.test(text) ||
      /(,|\b(and|or|with|to|of|for|the|by|in))$/i.test(last?.text ?? "");
    if (!isBullet && last && continues && (last.isBullet || !hasBullets)) {
      last.text += ` ${text}`;
    } else {
      items.push({ text, isBullet });
    }
  }
  return items
    .filter(({ text, isBullet }) => (isBullet || !hasBullets) && isStatement(text))
    .map(({ text }) => text);
}

/** Leaves out job titles, dates and lists of tools. */
function isStatement(text: string): boolean {
  const words = text.split(/\s+/);
  const isTitleLine = /\b(19|20)\d{2}\b\s*([-–—]|to\b|$)/.test(text) && words.length < 14;
  const isList = (text.match(/[,|]/g)?.length ?? 0) >= words.length / 2.5;
  return (
    text.length >= SHORTEST_ACHIEVEMENT && words.length >= 5 && !isTitleLine && !isList
  );
}

export function parseResume(text: string): ParsedResume {
  const sections: ParsedResume["sections"] = { top: [] };
  let current: SectionName = "top";
  for (const line of text.split("\n").map((item) => item.trim())) {
    if (line === "") continue;
    const heading = headingOf(line);
    if (heading) {
      current = heading;
      sections[current] ??= [];
    } else {
      (sections[current] ??= []).push(line);
    }
  }
  return {
    text,
    sections,
    achievements: [sections.experience, sections.projects].flatMap((lines) =>
      joinWrappedLines(lines ?? []),
    ),
  };
}
