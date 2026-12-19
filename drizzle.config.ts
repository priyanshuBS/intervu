import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  // Only `migrate` connects to the database; `generate` works without a URL.
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
