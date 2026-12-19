import { getAi } from "@/server/ai";
import { handleVoice } from "@/server/ai/voice-routes";
import { speakMessage } from "@/server/conversations/service";
import { getDb } from "@/server/db";

export const maxDuration = 30;

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/conversations/[id]/turns/[turnId]/voice">,
) => handleVoice(params, (turn) => speakMessage(getDb(), getAi(), turn));
