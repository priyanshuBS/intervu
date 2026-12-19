import { z } from "zod";
import { type ResumeProfile, resumeProfileSchema } from "@/lib/resume";
import type { Ai } from "@/server/ai/create-ai";

const responseSchema = z.object({ isResume: z.boolean(), profile: resumeProfileSchema });

const INSTRUCTIONS = `You turn the text of a resume into a short structured profile for an interviewer.
- Use only facts written in the resume. Never guess, add or improve anything.
- headline: current or target role, at most 8 words.
- summary: at most 2 plain sentences.
- skills: at most 30 concrete skills, tools or languages, spelled as in the resume.
- experience: at most 6 jobs, newest first, each with at most 4 highlights of up to 20 words. Keep every number.
- projects: at most 5. education: at most 3. certifications: at most 6.
- Leave out names, emails, phone numbers, addresses and links.
- Use "" or [] when the resume does not say.
- isResume: false only if the text is clearly not a resume or CV.`;

export class NotAResumeError extends Error {
  constructor() {
    super("This document does not look like a resume. Upload your resume or CV.");
  }
}

const normalise = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, "");

/** Drops anything the model named that does not appear in the resume text. */
export function keepOnlyMentioned(profile: ResumeProfile, text: string): ResumeProfile {
  const source = normalise(text);
  const mentioned = (value: string) => {
    const key = normalise(value);
    return key !== "" && source.includes(key);
  };
  return {
    ...profile,
    skills: [...new Set(profile.skills.filter(mentioned))],
    experience: profile.experience.filter(
      (job) => mentioned(job.company) || mentioned(job.title),
    ),
    projects: profile.projects
      .filter((project) => mentioned(project.name))
      .map((project) => ({ ...project, skills: project.skills.filter(mentioned) })),
    education: profile.education.filter(
      (item) => mentioned(item.institution) || mentioned(item.qualification),
    ),
    certifications: profile.certifications.filter(mentioned),
  };
}

export async function buildProfile(
  ai: Ai,
  userId: string,
  text: string,
): Promise<ResumeProfile> {
  const { isResume, profile } = await ai.generateJson({
    userId,
    purpose: "resume_profile",
    schema: responseSchema,
    instructions: INSTRUCTIONS,
    input: { resume: text },
    maxOutputTokens: 3000,
  });
  if (!isResume) throw new NotAResumeError();
  return keepOnlyMentioned(profile, text);
}
