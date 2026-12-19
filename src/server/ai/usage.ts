import { and, eq, gt, sql } from "drizzle-orm";
import { usageEvents } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { AiError, waitText } from "./errors";

const DAY_MS = 24 * 60 * 60 * 1000;

export type UsageLimits = { perUser: number; total: number };
/**
 * chat: text. speech: recordings to text. voice: questions read aloud. pronunciation: Azure.
 * email: reports, not sign-in codes. Each kind has its own limit.
 */
export type UsageKind = "chat" | "speech" | "voice" | "pronunciation" | "email";

/**
 * Records a request before it is made, so that parallel requests cannot slip past the limit.
 * Throws an AiError when the user or the whole app has used up the last 24 hours' allowance.
 */
export async function reserveUsage(
  db: Db,
  limits: UsageLimits,
  request: { userId: string; kind: UsageKind; purpose: string },
): Promise<string> {
  const [{ id }] = await db
    .insert(usageEvents)
    .values(request)
    .returning({ id: usageEvents.id });

  const mine = sql`filter (where ${usageEvents.userId} = ${request.userId})`;
  const [used] = await db
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      user: sql<number>`count(*) ${mine}`.mapWith(Number),
      oldest: sql<number>`extract(epoch from min(${usageEvents.createdAt}))`.mapWith(
        Number,
      ),
      oldestOfUser:
        sql<number>`extract(epoch from min(${usageEvents.createdAt}) ${mine})`.mapWith(
          Number,
        ),
    })
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.kind, request.kind),
        gt(usageEvents.createdAt, new Date(Date.now() - DAY_MS)),
      ),
    );

  const overUser = used.user > limits.perUser;
  if (!overUser && used.total <= limits.total) return id;

  await releaseUsage(db, id);
  const oldest = overUser ? used.oldestOfUser : used.oldest;
  const wait = waitText(oldest * 1000 + DAY_MS - Date.now());
  throw overUser
    ? new AiError(
        "user_limit",
        `You have reached your limit for today. Try again in ${wait}.`,
      )
    : new AiError(
        "app_limit",
        `Intervu has reached its shared limit for today. Try again in ${wait}.`,
      );
}

/** Gives a reservation back when the AI service never processed the request. */
export async function releaseUsage(db: Db, id: string) {
  await db.delete(usageEvents).where(eq(usageEvents.id, id));
}

export async function recordTokens(
  db: Db,
  id: string,
  tokens: { inputTokens?: number; outputTokens?: number },
) {
  await db.update(usageEvents).set(tokens).where(eq(usageEvents.id, id));
}
