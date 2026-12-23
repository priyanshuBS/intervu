import { interviewerFor } from "@/lib/interviewer";
import { type AnswerMode, type InterviewSetup, MAX_ANSWER } from "@/lib/interview";
import type { ResumeProfile } from "@/lib/resume";
import { measureSpeech } from "@/lib/speech";
import type { Ai } from "@/server/ai/create-ai";
import { AiError } from "@/server/ai/errors";
import type { Db } from "@/server/db/types";
import { UserError } from "@/server/errors";
import { getResume } from "@/server/resumes/repository";
import {
  buildSampleAnswer,
  calculateScores,
  checkEvaluation,
  checkEvidence,
  withoutErrors,
} from "./check-feedback";
import {
  evaluateAnswers,
  summariseInterview,
  writeFollowUp,
  writeQuestions,
  writeSampleAnswers,
} from "./prompts";
import {
  addTurn,
  createInterview,
  finishInterview,
  getInterview,
  type Interview,
  listRecentQuestions,
  saveAnswer,
  saveFeedback,
  saveReport,
  saveTranscript,
  type Turn,
} from "./repository";

const NOT_FOUND = "This interview no longer exists.";

// One request must stay below Groq's free limit of 8K tokens per minute.
const EVALUATION_BATCH = 3;
const SAMPLE_BATCH = 5;
const BATCH_CHARACTERS = 5_000;

type AnsweredTurn = Turn & { answer: string };
const isAnswered = (turn: Turn): turn is AnsweredTurn => turn.answer !== null;

async function load(db: Db, userId: string, id: string) {
  const found = await getInterview(db, userId, id);
  if (!found) throw new UserError(NOT_FOUND);
  return found;
}

export async function startInterview(
  db: Db,
  ai: Ai,
  userId: string,
  setup: InterviewSetup,
): Promise<string> {
  const resume = await getResume(db, userId, setup.resumeId);
  if (!resume) throw new UserError("Choose a resume.");
  if (!resume.profile) {
    throw new UserError("Build the profile of this resume first, then come back.");
  }

  const { role, jobDescription, type, difficulty, questionCount } = setup;
  const plannedQuestions = await writeQuestions(ai, {
    userId,
    role,
    jobDescription,
    type,
    difficulty,
    profile: resume.profile,
    count: questionCount,
    recentQuestions: await listRecentQuestions(db, userId),
  });
  const id = await createInterview(db, {
    userId,
    role,
    jobDescription,
    type,
    difficulty,
    questionCount,
    profile: resume.profile,
    plannedQuestions,
  });
  await addTurn(db, {
    interviewId: id,
    position: 1,
    question: plannedQuestions[0],
    isFollowUp: false,
  });
  return id;
}

/** Only questions of the user's own interviews can be read aloud. */
export async function speakQuestion(
  db: Db,
  ai: Ai,
  userId: string,
  request: { interviewId: string; turnId: string },
) {
  const { turns } = await load(db, userId, request.interviewId);
  const turn = turns.find((item) => item.id === request.turnId);
  if (!turn) throw new UserError(NOT_FOUND);
  // The voice matches the face of the interviewer on the screen.
  return ai.speak({
    userId,
    text: turn.question,
    voice: interviewerFor(request.interviewId).voice,
  });
}

const spokenNames = ({ experience, projects, education, skills }: ResumeProfile) => [
  ...experience.map((job) => job.company),
  ...projects.map((project) => project.name),
  ...education.map((item) => item.institution),
  ...skills,
];

/** Turns a recording into text and saves the text. The user still has to send the answer. */
export async function transcribeAnswer(
  db: Db,
  ai: Ai,
  userId: string,
  request: { interviewId: string; turnId: string; audio: File },
): Promise<string> {
  const { interview, turns } = await load(db, userId, request.interviewId);
  const turn = turns.find((item) => item.id === request.turnId);
  if (!turn) throw new UserError(NOT_FOUND);
  if (interview.status !== "active" || isAnswered(turn)) {
    throw new UserError("This question is already answered. Refresh the page.");
  }
  const result = await ai.transcribe({
    userId,
    audio: request.audio,
    names: spokenNames(interview.profile),
  });
  if (!result) {
    throw new UserError("No speech was heard. Check your microphone and try again.");
  }
  const transcript = result.text.slice(0, MAX_ANSWER);
  await saveTranscript(
    db,
    turn.id,
    transcript,
    measureSpeech(transcript, result.seconds),
  );
  return transcript;
}

/** Saves the answer first, so nothing after this point can lose it. */
export async function answerQuestion(
  db: Db,
  ai: Ai,
  userId: string,
  request: { interviewId: string; turnId: string; answer: string; mode: AnswerMode },
) {
  const { interview, turns } = await load(db, userId, request.interviewId);
  const turn = turns.find((item) => item.id === request.turnId);
  if (!turn) throw new UserError(NOT_FOUND);
  if (interview.status !== "active") return;

  // Only an answer that really was recorded counts as spoken.
  const mode = request.mode === "voice" && turn.transcript !== null ? "voice" : "text";
  await saveAnswer(db, turn.id, request.answer, mode);
  await askNextQuestion(db, ai, userId, interview.id);
}

/**
 * Moves to the next question, or finishes after the last one. Safe to repeat: it does nothing
 * while a question is still waiting for an answer.
 */
export async function askNextQuestion(db: Db, ai: Ai, userId: string, id: string) {
  const { interview, turns } = await load(db, userId, id);
  if (interview.status !== "active") return;
  const last = turns.at(-1);
  if (last && !isAnswered(last)) return;
  if (turns.length >= interview.questionCount) return finishInterview(db, id);

  const followUp = last ? await decideFollowUp(ai, interview, turns, last) : null;
  const mainQuestionsAsked = turns.filter((turn) => !turn.isFollowUp).length;
  await addTurn(db, {
    interviewId: id,
    position: turns.length + 1,
    question: followUp ?? interview.plannedQuestions[mainQuestionsAsked],
    isFollowUp: followUp !== null,
  });
}

async function decideFollowUp(
  ai: Ai,
  interview: Interview,
  turns: Turn[],
  last: AnsweredTurn,
): Promise<string | null> {
  // One follow-up per question, and main questions must stay the majority.
  const followUps = turns.filter((turn) => turn.isFollowUp).length;
  if (last.isFollowUp || followUps >= Math.floor(interview.questionCount * 0.4))
    return null;
  try {
    return await writeFollowUp(ai, {
      userId: interview.userId,
      role: interview.role,
      question: last.question,
      answer: last.answer,
    });
  } catch (error) {
    // A limit or an outage must not stop the interview: continue with the planned question.
    if (error instanceof AiError) return null;
    throw error;
  }
}

export async function endInterview(db: Db, userId: string, id: string) {
  const { interview, turns } = await load(db, userId, id);
  if (!turns.some(isAnswered)) {
    throw new UserError("Answer at least one question to get a report.");
  }
  await finishInterview(db, interview.id);
}

export type ReportProgress = { done: boolean; evaluated: number; total: number };

/**
 * Does one part of the report and saves it. Called repeatedly by the page, so that each
 * request stays short and a limit in the middle never loses finished work.
 */
export async function runReportStep(
  db: Db,
  ai: Ai,
  userId: string,
  id: string,
): Promise<ReportProgress> {
  const { interview, turns } = await load(db, userId, id);
  const answered = turns.filter(isAnswered);
  const total = answered.length;
  if (interview.status === "active") throw new UserError("Finish the interview first.");
  if (interview.status === "reported") return { done: true, evaluated: total, total };

  const context = { userId, role: interview.role, profile: interview.profile };
  const pending = answered.filter((turn) => turn.feedback === null);
  if (pending.length > 0) {
    const batch = nextBatch(pending, EVALUATION_BATCH);
    const results = await evaluateAnswers(ai, { ...context, answers: toInput(batch) });
    for (const turn of batch) {
      const evaluation = results.get(turn.position);
      if (!evaluation) continue;
      const checked = checkEvaluation(evaluation, {
        answer: turn.answer,
        answerMode: turn.answerMode ?? "text",
      });
      await saveFeedback(db, turn.id, { ...checked, sampleAnswer: null });
    }
    return { done: false, evaluated: total - pending.length + batch.length, total };
  }

  // A separate request: the model breaks the "never invent" rule when it also has to score.
  const withoutSample = answered.filter((turn) => turn.feedback?.sampleAnswer === null);
  if (withoutSample.length > 0) {
    const batch = nextBatch(withoutSample, SAMPLE_BATCH);
    const answers = toInput(batch).map((input, index) => ({
      ...input,
      factErrors: batch[index].feedback?.factErrors ?? [],
    }));
    const results = await writeSampleAnswers(ai, { ...context, answers });
    for (const turn of batch) {
      const sentences = results.get(turn.position);
      if (!sentences || !turn.feedback) continue;
      const sampleAnswer = buildSampleAnswer(
        sentences,
        turn,
        interview.profile,
        turn.feedback.factErrors,
      );
      await saveFeedback(db, turn.id, { ...turn.feedback, sampleAnswer });
    }
    return { done: false, evaluated: total, total };
  }

  const feedback = answered.flatMap((turn) => turn.feedback ?? []);
  const summary = await summariseInterview(ai, {
    userId,
    role: interview.role,
    answers: feedback.map(({ scores, factErrors, good, missing }) => ({
      scores,
      factErrors,
      good,
      missing,
    })),
  });
  const errors = feedback.flatMap((item) => item.factErrors ?? []);
  const sources = answered.map((turn) => turn.answer);
  await saveReport(db, interview.id, {
    ...calculateScores(feedback),
    strengths: checkEvidence(withoutErrors(summary.strengths, errors), sources, 3),
    weaknesses: checkEvidence(summary.weaknesses, sources, 4),
    improvements: summary.improvements.slice(0, 3),
  });
  return { done: true, evaluated: total, total };
}

const toInput = (turns: AnsweredTurn[]) =>
  turns.map(({ position, question, answer, answerMode }) => ({
    number: position,
    question,
    answer,
    spoken: answerMode === "voice",
  }));

/** Always takes at least one answer, however long it is. */
function nextBatch(pending: AnsweredTurn[], size: number): AnsweredTurn[] {
  const batch: AnsweredTurn[] = [];
  let characters = 0;
  for (const turn of pending.slice(0, size)) {
    characters += turn.answer.length;
    if (batch.length > 0 && characters > BATCH_CHARACTERS) break;
    batch.push(turn);
  }
  return batch;
}
