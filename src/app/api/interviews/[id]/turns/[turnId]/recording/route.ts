import { z } from "zod";
import { MAX_RECORDING_BYTES } from "@/lib/speech";
import { getAi } from "@/server/ai";
import { detectAudioType } from "@/server/ai/audio-type";
import { AiError } from "@/server/ai/errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { InterviewError, transcribeAnswer } from "@/server/interviews/service";

export const maxDuration = 60;

const TOO_LARGE = "This recording is too large. Keep your answer under 3 minutes.";
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Receives the raw recording. It is held in memory only and never stored. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/interviews/[id]/turns/[turnId]/recording">,
) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Your session has ended. Sign in again.");
  const ids = z.object({ id: z.uuid(), turnId: z.uuid() }).safeParse(await params);
  if (!ids.success) return fail(404, "This interview no longer exists.");

  if (Number(request.headers.get("content-length")) > MAX_RECORDING_BYTES) {
    return fail(413, TOO_LARGE);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_RECORDING_BYTES) return fail(413, TOO_LARGE);
  const type = detectAudioType(bytes);
  if (!type) return fail(415, "This recording could not be read. Try again or type.");

  try {
    const transcript = await transcribeAnswer(getDb(), getAi(), user.id, {
      interviewId: ids.data.id,
      turnId: ids.data.turnId,
      audio: new File([bytes], `answer.${type.extension}`, { type: type.mimeType }),
    });
    return Response.json({ transcript });
  } catch (error) {
    if (error instanceof AiError) return fail(503, error.message);
    if (error instanceof InterviewError) return fail(422, error.message);
    throw error;
  }
}
