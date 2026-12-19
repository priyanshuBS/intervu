import { z } from "zod";

export const MAX_RESUME_BYTES = 4 * 1024 * 1024;
export const MAX_RESUMES_PER_USER = 10;

export type ResumeFileType = "pdf" | "docx";

/**
 * The compact version of a resume that later prompts reuse. It has no contact details.
 * Every field is required because Groq's strict mode needs that; unknown values are empty.
 */
export const resumeProfileSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      period: z.string(),
      highlights: z.array(z.string()),
    }),
  ),
  projects: z.array(
    z.object({ name: z.string(), summary: z.string(), skills: z.array(z.string()) }),
  ),
  education: z.array(
    z.object({ qualification: z.string(), institution: z.string(), period: z.string() }),
  ),
  certifications: z.array(z.string()),
});

export type ResumeProfile = z.infer<typeof resumeProfileSchema>;
