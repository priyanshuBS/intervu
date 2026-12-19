import { getAi } from "@/server/ai";
import { handleRecording } from "@/server/ai/voice-routes";
import { transcribeReply } from "@/server/conversations/service";
import { getDb } from "@/server/db";

export const maxDuration = 60;

export const POST = (
  request: Request,
  { params }: RouteContext<"/api/conversations/[id]/turns/[turnId]/recording">,
) => handleRecording(request, params, (turn) => transcribeReply(getDb(), getAi(), turn));
