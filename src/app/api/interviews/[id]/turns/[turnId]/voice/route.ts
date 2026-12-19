import { z } from "zod";
import { getAi } from "@/server/ai";
import { AiError } from "@/server/ai/errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { InterviewError, speakQuestion } from "@/server/interviews/service";

export const maxDuration = 30;

const fail = (status: number) => new Response(null, { status });

/** The question as spoken audio. On any error the page uses the browser's voice instead. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/interviews/[id]/turns/[turnId]/voice">,
) {
  const user = await getCurrentUser();
  if (!user) return fail(401);
  const ids = z.object({ id: z.uuid(), turnId: z.uuid() }).safeParse(await params);
  if (!ids.success) return fail(404);

  try {
    const audio = await speakQuestion(getDb(), getAi(), user.id, {
      interviewId: ids.data.id,
      turnId: ids.data.turnId,
    });
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/wav",
        // Hearing a question again must not use up the daily limit.
        "Cache-Control": "private, max-age=86400, immutable",
      },
    });
  } catch (error) {
    if (error instanceof AiError) return fail(503);
    if (error instanceof InterviewError) return fail(404);
    throw error;
  }
}
