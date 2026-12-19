import { getAi } from "@/server/ai";
import { handleVoice } from "@/server/ai/voice-routes";
import { speakQuestion } from "@/server/interviews/service";
import { getDb } from "@/server/db";

export const maxDuration = 30;

export const GET = (
  _request: Request,
  { params }: RouteContext<"/api/interviews/[id]/turns/[turnId]/voice">,
) =>
  handleVoice(params, ({ userId, id, turnId }) =>
    speakQuestion(getDb(), getAi(), userId, { interviewId: id, turnId }),
  );
