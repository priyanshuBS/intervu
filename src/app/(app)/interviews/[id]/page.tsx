import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DeleteButton } from "@/components/delete-button";
import { AnswerReviews, ReportSummary } from "@/components/interview-report-view";
import { ContinueButton, InterviewRoom } from "@/components/interview-room";
import { EmailReport } from "@/components/email-report";
import { LinkButton } from "@/components/link-button";
import { ReportBuilder } from "@/components/report-builder";
import { combineSpeech } from "@/lib/speech";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { getInterview, type Interview, type Turn } from "@/server/interviews/repository";
import { deleteInterviewAction } from "../actions";

export const metadata: Metadata = { title: "Interview", robots: { index: false } };

// Server actions on this page can make an AI call.
export const maxDuration = 60;

export default async function InterviewPage({ params }: PageProps<"/interviews/[id]">) {
  const user = await requireUser();
  const id = z.uuid().safeParse((await params).id);
  const found = id.success ? await getInterview(getDb(), user.id, id.data) : null;
  if (!found) notFound();
  const { interview, turns } = found;

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/interviews"
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-5" aria-hidden />
          All interviews
        </Link>
        <DeleteButton
          title="Delete this interview?"
          description="Your answers and the report will be removed for good."
          action={deleteInterviewAction.bind(null, interview.id)}
        />
      </div>
      <Content interview={interview} turns={turns} userName={user.name} />
    </>
  );
}

/** Only answers that were sent as speech: a discarded recording does not count. */
const spokenStats = ({ answerMode, speech }: Turn) =>
  answerMode === "voice" && speech ? [speech] : [];

function Content({
  interview,
  turns,
  userName,
}: {
  interview: Interview;
  turns: Turn[];
  userName: string;
}) {
  const answered = turns.filter((turn) => turn.answer !== null);

  if (interview.status === "active") {
    return (
      <Room
        interview={interview}
        turns={turns}
        answeredCount={answered.length}
        userName={userName}
      />
    );
  }
  if (!interview.report) {
    const evaluated = answered.filter((turn) => turn.feedback !== null).length;
    return (
      <ReportBuilder id={interview.id} evaluated={evaluated} total={answered.length} />
    );
  }
  return (
    <>
      <ReportSummary
        report={interview.report}
        role={interview.role}
        speech={combineSpeech(answered.flatMap(spokenStats))}
      />
      <AnswerReviews
        answers={answered.flatMap(({ answer, feedback, ...turn }) =>
          answer !== null && feedback ? [{ ...turn, answer, feedback }] : [],
        )}
      />
      <div className="flex flex-wrap items-center gap-3 border-t-2 border-foreground pt-10">
        <LinkButton href="/interviews/new" size="xl">
          Practise again
        </LinkButton>
        <EmailReport kind="interview" id={interview.id} />
      </div>
    </>
  );
}

function Room({
  interview,
  turns,
  answeredCount,
  userName,
}: {
  userName: string;
  interview: Interview;
  turns: Turn[];
  answeredCount: number;
}) {
  const current = turns.at(-1);
  const waiting = current?.answer === null ? current : null;
  const { questionCount } = interview;

  return (
    <div className="mx-auto max-w-5xl">
      <p className="mb-2 font-semibold">
        {interview.role}, question {Math.min(answeredCount + 1, questionCount)} of{" "}
        {questionCount}
      </p>
      <div aria-hidden className="mb-4 flex gap-1.5">
        {Array.from({ length: questionCount }, (_, index) => (
          <span
            key={index}
            className={`h-2 flex-1 rounded-sm ${index < answeredCount ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </div>
      {waiting ? (
        <InterviewRoom
          interviewId={interview.id}
          question={{
            id: waiting.id,
            text: waiting.question,
            transcript: waiting.transcript,
          }}
          isLast={turns.length >= questionCount}
          canEnd={answeredCount > 0}
          userName={userName}
        />
      ) : (
        <div className="rounded-3xl bg-muted p-7 sm:p-10">
          <h1 className="mb-6 text-2xl font-bold">Your last answer is saved.</h1>
          <ContinueButton interviewId={interview.id} />
        </div>
      )}
    </div>
  );
}
