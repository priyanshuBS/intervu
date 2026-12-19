import { z } from "zod";
import { MAX_RECORDING_BYTES } from "@/lib/speech";
import { getCurrentUser } from "@/server/auth/current-user";
import { UserError } from "@/server/errors";
import { detectAudioType } from "./audio-type";
import { AiError } from "./errors";

// Interviews and conversations have the same two routes for each turn: one receives a
// recording and one returns the spoken message.

const idsSchema = z.object({ id: z.uuid(), turnId: z.uuid() });
type TurnRequest = { userId: string; id: string; turnId: string };

const TOO_LARGE = "This recording is too large. Keep it under 3 minutes.";
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Receives a raw recording. It is held in memory only and never stored. */
export async function handleRecording(
  request: Request,
  params: Promise<unknown>,
  transcribe: (turn: TurnRequest & { audio: File }) => Promise<string>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Your session has ended. Sign in again.");
  const ids = idsSchema.safeParse(await params);
  if (!ids.success) return fail(404, "This page no longer exists.");

  if (Number(request.headers.get("content-length")) > MAX_RECORDING_BYTES) {
    return fail(413, TOO_LARGE);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_RECORDING_BYTES) return fail(413, TOO_LARGE);
  const type = detectAudioType(bytes);
  if (!type) return fail(415, "This recording could not be read. Try again or type.");

  try {
    const transcript = await transcribe({
      userId: user.id,
      ...ids.data,
      audio: new File([bytes], `answer.${type.extension}`, { type: type.mimeType }),
    });
    return Response.json({ transcript });
  } catch (error) {
    if (error instanceof AiError) return fail(503, error.message);
    if (error instanceof UserError) return fail(422, error.message);
    throw error;
  }
}

/** Returns a message as spoken audio. On any error the page uses the browser's voice. */
export async function handleVoice(
  params: Promise<unknown>,
  speak: (turn: TurnRequest) => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const ids = idsSchema.safeParse(await params);
  if (!ids.success) return new Response(null, { status: 404 });

  try {
    return new Response(await speak({ userId: user.id, ...ids.data }), {
      headers: {
        "Content-Type": "audio/wav",
        // Hearing a message again must not use up the daily limit.
        "Cache-Control": "private, max-age=86400, immutable",
      },
    });
  } catch (error) {
    if (error instanceof AiError) return new Response(null, { status: 503 });
    if (error instanceof UserError) return new Response(null, { status: 404 });
    throw error;
  }
}
