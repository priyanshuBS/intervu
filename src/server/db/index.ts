import "server-only";
import { drizzle } from "drizzle-orm/neon-http";
import { getEnv } from "@/server/env";
import * as schema from "./schema";

function createDb() {
  return drizzle(getEnv().DATABASE_URL, { schema });
}

let cached: ReturnType<typeof createDb> | undefined;

export function getDb() {
  cached ??= createDb();
  return cached;
}
