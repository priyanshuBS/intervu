/**
 * The 3D interviewers. Both were made for Intervu from CC0 MakeHuman assets (see
 * docs/PROGRESS.md), so they may be served to anyone. Each has a voice that matches.
 */
/** A blurred office behind the interviewer, rendered for Intervu. */
export const OFFICE_BACKGROUND = "/interviewers/office-v1.webp";

export const INTERVIEWERS = [
  { name: "Daniel", model: "/interviewers/daniel-v2.glb", body: "M", voice: "daniel" },
  { name: "Hannah", model: "/interviewers/hannah-v2.glb", body: "F", voice: "hannah" },
] as const;

export type Interviewer = (typeof INTERVIEWERS)[number];

/** The same interviewer for the whole interview, on every device and after a refresh. */
export function interviewerFor(interviewId: string): Interviewer {
  const hex = interviewId.replace(/[^0-9a-f]/gi, "").slice(0, 8) || "0";
  return INTERVIEWERS[Number.parseInt(hex, 16) % INTERVIEWERS.length];
}
