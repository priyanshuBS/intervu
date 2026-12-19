import { z } from "zod";
import type { JobRequirements, Rewrite } from "@/lib/ats";
import type { Ai } from "@/server/ai/create-ai";
import { keepGrounded } from "@/server/ai/grounding";
import { mentions } from "./match-skills";

const MAX_SKILLS = 30;

/** Removes everything that the job description does not really say. */
export function checkRequirements(
  { title, skills }: JobRequirements,
  jobDescription: string,
): JobRequirements {
  const seen = new Set<string>();
  const kept = skills.flatMap((skill) => {
    const name = skill.name.trim();
    const key = name.toLowerCase();
    if (seen.has(key) || !mentions(jobDescription, name)) return [];
    seen.add(key);
    return [{ ...skill, name }];
  });
  return {
    title: mentions(jobDescription, title) ? title.trim() : "",
    skills: kept.slice(0, MAX_SKILLS).map((skill) => ({
      ...skill,
      // Another skill in the list is never just a different spelling of this one.
      aliases: skill.aliases
        .map((alias) => alias.trim())
        .filter((alias) => alias.length > 1 && !seen.has(alias.toLowerCase()))
        .slice(0, 4),
    })),
  };
}

export async function readRequirements(
  ai: Ai,
  userId: string,
  jobDescription: string,
): Promise<JobRequirements> {
  const requirements = await ai.generateJson({
    userId,
    purpose: "job_requirements",
    schema: z.object({
      title: z.string(),
      skills: z.array(
        z.object({
          name: z.string(),
          aliases: z.array(z.string()),
          required: z.boolean(),
        }),
      ),
    }),
    instructions: `List what a job description asks for, as a recruiter would enter it into a search.
- title: the job title exactly as written, without level, team or place. Use "" if there is none.
- skills: tools, technologies, methods, domain knowledge, certificates and degrees. One item each, 1 to 4 words, in the exact words of the text. Split lists such as "React/Vue" into separate items.
- Leave out soft skills, benefits, company information, years of experience and whole sentences.
- aliases: up to 3 other common ways to write exactly the same thing, such as "Postgres" for "PostgreSQL". Never a related or broader skill. Use [] if there are none.
- required is false only when the text calls it optional, preferred, a plus or nice to have.`,
    input: { jobDescription },
    maxOutputTokens: 2500,
    temperature: 0,
  });
  return checkRequirements(requirements, jobDescription);
}

export async function writeRewrites(
  ai: Ai,
  userId: string,
  lines: string[],
): Promise<Rewrite[]> {
  const { rewrites } = await ai.generateJson({
    userId,
    purpose: "resume_rewrites",
    schema: z.object({
      rewrites: z
        .array(z.object({ number: z.number(), rewrite: z.string() }))
        .refine((list) => list.length >= lines.length),
    }),
    instructions: `Rewrite each resume line so that it is stronger. The person will send this to employers, so anything you invent is a lie.
- One sentence of at most 30 words that starts with a past-tense action verb. No "I".
- Use only the facts in that line. Never add a tool, a task, a person or a result.
- If the line has no number, add one blank in square brackets that says what to measure, such as "used by [number of users]" or "which cut [what] by [percentage]".
- Keep names and numbers exactly as they are.`,
    input: { lines: lines.map((text, index) => ({ number: index + 1, text })) },
    maxOutputTokens: 1800,
    effort: "medium",
    temperature: 0.2,
  });
  return lines.flatMap((original, index) => {
    const found = rewrites.find(({ number }) => number === index + 1);
    if (!found) return [];
    const [rewrite] = keepGrounded(
      [{ basis: original, sentence: found.rewrite }],
      [original],
    );
    return rewrite && rewrite !== original ? [{ original, rewrite }] : [];
  });
}
