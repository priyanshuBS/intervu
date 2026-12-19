import { describe, expect, it, vi } from "vitest";
import type { ResumeProfile } from "@/lib/resume";
import type { Ai } from "@/server/ai/create-ai";
import { SAMPLE_RESUME_LINES } from "@/test/files";
import { buildProfile, keepOnlyMentioned, NotAResumeError } from "./build-profile";

const text = SAMPLE_RESUME_LINES.join("\n");
const profile: ResumeProfile = {
  headline: "Backend Developer",
  summary: "Builds APIs.",
  skills: ["TypeScript", "Node.js", "C++", "Kubernetes", "TypeScript"],
  experience: [
    {
      title: "Backend Developer",
      company: "Northwind Traders",
      period: "2022",
      highlights: [],
    },
    { title: "Chief Architect", company: "Globex", period: "2020", highlights: [] },
  ],
  projects: [{ name: "ShelfScan", summary: "Stock counter", skills: ["React", "Rust"] }],
  education: [{ qualification: "MBA", institution: "Invented School", period: "" }],
  certifications: ["AWS Solutions Architect"],
};

describe("resume profile", () => {
  it("drops everything that is not in the resume", () => {
    const result = keepOnlyMentioned(profile, text);
    expect(result.skills).toEqual(["TypeScript", "Node.js", "C++"]);
    expect(result.experience.map((job) => job.company)).toEqual(["Northwind Traders"]);
    expect(result.projects[0].skills).toEqual(["React"]);
    expect(result.education).toEqual([]);
    expect(result.certifications).toEqual([]);
  });

  it("rejects documents that are not resumes", async () => {
    const ai = { generateJson: vi.fn(async () => ({ isResume: false, profile })) };
    await expect(buildProfile(ai as unknown as Ai, "user", text)).rejects.toThrow(
      NotAResumeError,
    );
  });
});
