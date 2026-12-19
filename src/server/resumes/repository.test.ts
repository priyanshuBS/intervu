import { afterAll, beforeAll, expect, it } from "vitest";
import { usageEvents, user } from "@/server/db/schema";
import { createTestDb } from "@/test/db";
import { eq } from "drizzle-orm";
import {
  countResumes,
  createResume,
  deleteResume,
  getResume,
  listResumes,
  saveProfile,
} from "./repository";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
  await testDb.db.insert(user).values([
    { id: "a", name: "A", email: "a@example.com" },
    { id: "b", name: "B", email: "b@example.com" },
  ]);
});
afterAll(() => testDb.close());

const profile = {
  headline: "Developer",
  summary: "",
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
};
const file = {
  fileName: "cv.pdf",
  fileType: "pdf" as const,
  pageCount: 1,
  text: "private",
  layout: { columns: false, tables: null, textBoxes: null, contactInHeader: null },
};

it("never lets one user see, change or delete another user's resume", async () => {
  const { db } = testDb;
  const id = await createResume(db, "a", file);

  expect(await getResume(db, "b", id)).toBeNull();
  expect(await listResumes(db, "b")).toEqual([]);
  await saveProfile(db, "b", id, profile);
  await deleteResume(db, "b", id);
  expect(await getResume(db, "a", id)).toMatchObject({ text: "private", profile: null });

  await saveProfile(db, "a", id, profile);
  expect((await getResume(db, "a", id))?.profile).toEqual(profile);
  await deleteResume(db, "a", id);
  expect(await countResumes(db, "a")).toBe(0);
});

it("deletes resumes with the account but keeps anonymous usage counts", async () => {
  const { db } = testDb;
  const id = await createResume(db, "a", file);
  await db.insert(usageEvents).values({ userId: "a", kind: "chat", purpose: "test" });
  await db.delete(user).where(eq(user.id, "a"));
  expect(await getResume(db, "a", id)).toBeNull();
  expect(await db.select().from(usageEvents)).toMatchObject([{ userId: null }]);
});

it("keeps resume text out of database errors", async () => {
  const failure = createResume(testDb.db, "missing-user", file);
  await expect(failure).rejects.toThrow(/Database query failed/);
  await expect(failure).rejects.not.toThrow(/private/);
});
