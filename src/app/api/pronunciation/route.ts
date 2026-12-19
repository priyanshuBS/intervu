import { MAX_READING_SECONDS, pronunciationSetupSchema } from "@/lib/pronunciation";
import { readWavSeconds, WAV_RATE } from "@/lib/wav";
import { AiError } from "@/server/ai/errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { UserError } from "@/server/errors";
import { getPronunciation } from "@/server/pronunciation";
import { checkPronunciation } from "@/server/pronunciation/service";

export const maxDuration = 60;

/** Azure's limit. The recorder stops a little earlier. */
const MAX_SECONDS = 30;
const MAX_BYTES = MAX_SECONDS * WAV_RATE * 2 + 10_000;
const TOO_LONG = `This recording is too long. Keep it under ${MAX_READING_SECONDS} seconds.`;

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Receives a recording with the text that was read. The audio is never stored. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Your session has ended. Sign in again.");
  const pronunciation = getPronunciation();
  if (!pronunciation) return fail(404, "Pronunciation practice is not available.");
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    return fail(413, TOO_LONG);

  const form = await request.formData().catch(() => null);
  const setup = pronunciationSetupSchema.safeParse({
    text: form?.get("text"),
    accent: form?.get("accent"),
  });
  if (!setup.success) return fail(400, setup.error.issues[0].message);
  const audio = form?.get("audio");
  if (!(audio instanceof File)) return fail(400, "The recording is missing.");
  if (audio.size > MAX_BYTES) return fail(413, TOO_LONG);
  const wav = new Uint8Array(await audio.arrayBuffer());
  const seconds = readWavSeconds(wav);
  if (seconds === null) return fail(415, "This recording could not be read. Try again.");
  if (seconds > MAX_SECONDS) return fail(413, TOO_LONG);

  try {
    const id = await checkPronunciation(getDb(), pronunciation, user.id, setup.data, wav);
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof AiError) return fail(503, error.message);
    if (error instanceof UserError) return fail(422, error.message);
    throw error;
  }
}
