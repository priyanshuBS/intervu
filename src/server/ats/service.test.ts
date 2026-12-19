import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Ai, JsonRequest } from "@/server/ai/create-ai";
import { atsChecks, jobRequirements, resumes, user } from "@/server/db/schema";
import { createResume, deleteResume } from "@/server/resumes/repository";
import { createTestDb } from "@/test/db";
import { SAMPLE_RESUME_LINES } from "@/test/files";
import {
  deleteAtsCheck,
  getAtsCheck,
  listAtsChecks,
  runAtsCheck,
  suggestRewrites,
} from "./service";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let resumeId: string;

beforeAll(async () => {
  testDb = await createTestDb();
  await testDb.db.insert(user).values([
    { id: "a", name: "A", email: "a@example.com" },
    { id: "b", name: "B", email: "b@example.com" },
  ]);
});
afterAll(() => testDb.close());

const WEAK_LINE = "Worked on the stock page for the shop owners";
const JOB = "Backend Developer. You know Node.js and Kubernetes.";

beforeEach(async () => {
  await testDb.db.delete(atsChecks);
  await testDb.db.delete(jobRequirements);
  await testDb.db.delete(resumes);
  resumeId = await createResume(testDb.db, "a", {
    fileName: "cv.pdf",
    fileType: "pdf",
    pageCount: 1,
    text: SAMPLE_RESUME_LINES.join("\n").replace("PROJECTS", `- ${WEAK_LINE}\nPROJECTS`),
    layout: { columns: false, tables: null, textBoxes: null, contactInHeader: null },
  });
});

function fakeAi(rewrite = "Built the stock page used by [number of shop owners].") {
  const generateJson = vi.fn(async (request: JsonRequest<unknown>) =>
    request.schema.parse(
      request.purpose === "job_requirements"
        ? {
            title: "Backend Developer",
            skills: ["Node.js", "Kubernetes", "Invented"].map((name) => ({
              name,
              aliases: [],
              required: true,
            })),
          }
        : {
            rewrites: (request.input as { lines: unknown[] }).lines.map((_, index) => ({
              number: index + 1,
              rewrite,
            })),
          },
    ),
  );
  return { ai: { generateJson } as unknown as Ai, generateJson };
}

const run = (ai: Ai, jobDescription: string, userId = "a") =>
  runAtsCheck(testDb.db, ai, userId, { resumeId, jobDescription });

it("reads a job description once and gives the same score every time", async () => {
  const { ai, generateJson } = fakeAi();
  const first = await getAtsCheck(testDb.db, "a", await run(ai, JOB));
  const second = await getAtsCheck(
    testDb.db,
    "a",
    await run(ai, `  ${JOB.replace(" You", "\n\nYou")} `),
  );
  expect(generateJson).toHaveBeenCalledTimes(1);
  expect(second?.result).toEqual(first?.result);
  expect(first?.jobTitle).toBe("Backend Developer");
  expect(first?.result.missing).toEqual([{ name: "Kubernetes", required: true }]);
});

it("does not use AI for a general check", async () => {
  const { ai, generateJson } = fakeAi();
  const check = await getAtsCheck(testDb.db, "a", await run(ai, ""));
  expect(check?.result.isGeneral).toBe(true);
  expect(generateJson).not.toHaveBeenCalled();
});

it("does not save a check when the job description names no skills", async () => {
  await expect(run(fakeAi().ai, "We are a nice company.")).rejects.toThrow("No skills");
  expect(await listAtsChecks(testDb.db, "a")).toEqual([]);
});

it("saves suggestions and does not ask twice", async () => {
  const { ai, generateJson } = fakeAi();
  const id = await run(ai, "");
  const rewrites = await suggestRewrites(testDb.db, ai, "a", id);
  expect(rewrites).toContainEqual({
    original: WEAK_LINE,
    rewrite: "Built the stock page used by [number of shop owners].",
  });
  expect(await suggestRewrites(testDb.db, ai, "a", id)).toEqual(rewrites);
  expect(generateJson).toHaveBeenCalledTimes(1);
});

it("rejects suggestions that name something new", async () => {
  const { ai } = fakeAi("Built the stock page with Angular and Firebase.");
  const id = await run(ai, "");
  await expect(suggestRewrites(testDb.db, ai, "a", id)).rejects.toThrow("inventing");
  expect((await getAtsCheck(testDb.db, "a", id))?.rewrites).toBeNull();
});

it("never lets one user use, see or delete another user's data", async () => {
  const { ai } = fakeAi();
  await expect(run(ai, "", "b")).rejects.toThrow("Choose a resume.");
  const id = await run(ai, "");
  expect(await getAtsCheck(testDb.db, "b", id)).toBeNull();
  expect(await listAtsChecks(testDb.db, "b")).toEqual([]);
  await expect(suggestRewrites(testDb.db, ai, "b", id)).rejects.toThrow("no longer");
  await deleteAtsCheck(testDb.db, "b", id);
  expect(await getAtsCheck(testDb.db, "a", id)).not.toBeNull();
});

it("keeps the result after the resume is deleted", async () => {
  const id = await run(fakeAi().ai, "");
  await deleteResume(testDb.db, "a", resumeId);
  expect(await getAtsCheck(testDb.db, "a", id)).toMatchObject({
    resumeId: null,
    fileName: "cv.pdf",
  });
});
