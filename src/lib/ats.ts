import { z } from "zod";
import { MAX_JOB_DESCRIPTION } from "@/lib/interview";

/** What each part of the resume is worth. Adds up to 100. */
export const ATS_CATEGORIES = {
  parsing: { label: "Parsing and formatting", weight: 20 },
  sections: { label: "Contact details and sections", weight: 15 },
  keywords: { label: "Keywords and skills", weight: 35 },
  impact: { label: "Achievements and action verbs", weight: 20 },
  basics: { label: "Length, dates and consistency", weight: 10 },
} as const;

export type AtsCategory = keyof typeof ATS_CATEGORIES;
export const ATS_CATEGORY_KEYS = Object.keys(ATS_CATEGORIES) as AtsCategory[];

export type Severity = "high" | "medium" | "low";

export type AtsCheck = {
  id: string;
  category: AtsCategory;
  title: string;
  severity: Severity;
  /** How much of the check was met, from 0 to 1. */
  met: number;
  /** Importance within its category. */
  weight: number;
  evidence: string[];
  fix: string;
};

export type Requirement = { name: string; aliases: string[]; required: boolean };
export type JobRequirements = { title: string; skills: Requirement[] };

export type AtsResult = {
  score: number;
  /** True without a job description. The other categories are then scaled up to 100. */
  isGeneral: boolean;
  categories: { key: AtsCategory; score: number; max: number }[];
  checks: AtsCheck[];
  matched: string[];
  missing: { name: string; required: boolean }[];
  /** Achievement lines that could be stronger, for the rewrite suggestions. */
  weakLines: string[];
  /** False for resumes that were uploaded before the layout was recorded. */
  layoutChecked: boolean;
};

export type Rewrite = { original: string; rewrite: string };

/** What the file looked like. The file itself is not kept. */
export type ResumeLayout = {
  /** Two or more columns of text. */
  columns: boolean;
  /** The next three are known for Word files only, and null for PDFs. */
  tables: number | null;
  textBoxes: number | null;
  contactInHeader: boolean | null;
};

export const atsSetupSchema = z.object({
  resumeId: z.uuid({ error: "Choose a resume." }),
  jobDescription: z
    .string()
    .trim()
    .max(
      MAX_JOB_DESCRIPTION,
      "The job description is too long. Paste the main part only.",
    ),
});
