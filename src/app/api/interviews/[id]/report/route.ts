import { z } from "zod";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { UserError } from "@/server/errors";
import { runReportStep } from "@/server/interviews/service";

export const maxDuration = 60;

const fail = (status: number, error: string, retryAfterMs?: number) =>
  Response.json({ error, retryAfterMs }, { status });

/** Builds one part of the report. The page calls it until `done` is true. */
export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/interviews/[id]/report">,
) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Your session has ended. Sign in again.");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail(404, "This interview no longer exists.");

  try {
    return Response.json(await runReportStep(getDb(), getAi(), user.id, id.data));
  } catch (error) {
    if (error instanceof AiError) return fail(503, error.message, error.retryAfterMs);
    if (error instanceof UserError) return fail(409, error.message);
    throw error;
  }
}
