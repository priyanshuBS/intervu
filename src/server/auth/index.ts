import "server-only";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { createAuth } from "./create-auth";

let cached: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  cached ??= createAuth(getDb(), getEnv());
  return cached;
}
