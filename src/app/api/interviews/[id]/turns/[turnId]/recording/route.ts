import { getAi } from "@/server/ai";
import { handleRecording } from "@/server/ai/voice-routes";
import { transcribeAnswer } from "@/server/interviews/service";
import { getDb } from "@/server/db";

export const maxDuration = 60;

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/interviews/[id]/turns/[turnId]/recording">,
) =>
  handleRecording(request, params, ({ userId, id, ...turn }) =>
    transcribeAnswer(getDb(), getAi(), userId, { interviewId: id, ...turn }),
  );
