"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useState, useTransition } from "react";
import {
  answerQuestionAction,
  continueInterviewAction,
  endInterviewAction,
  type InterviewActionResult,
} from "@/app/(app)/interviews/actions";
import { Button } from "@/components/ui/button";
import { countWords, MAX_ANSWER } from "@/lib/interview";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<InterviewActionResult>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        setError(result.error);
      } catch {
        setError("Could not reach the server. Your text is still here, so try again.");
      }
    });
  return { pending, error, run };
}

/** Render with the turn id as `key`, so each question starts with an empty answer. */
export function AnswerForm({
  interviewId,
  turnId,
  isLast,
  canEnd,
}: {
  interviewId: string;
  turnId: string;
  isLast: boolean;
  canEnd: boolean;
}) {
  const { pending, error, run } = useAction();
  const [answer, setAnswer] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const words = countWords(answer);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) run(() => answerQuestionAction(interviewId, turnId, answer));
      }}
    >
      <label htmlFor="answer" className="sr-only">
        Your answer
      </label>
      <textarea
        id="answer"
        autoFocus
        required
        rows={9}
        maxLength={MAX_ANSWER}
        value={answer}
        disabled={pending}
        onChange={(event) => setAnswer(event.target.value)}
        placeholder="Answer as you would say it in the room."
        aria-describedby="answer-count"
        className="block w-full rounded-3xl rounded-br-none border-2 border-input bg-card p-6 text-lg leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p id="answer-count" className="text-muted-foreground tabular-nums">
          {words} {words === 1 ? "word" : "words"}
          {answer.length > MAX_ANSWER * 0.9 &&
            `, ${MAX_ANSWER - answer.length} characters left`}
        </p>
        <Button type="submit" size="xl" disabled={pending || answer.trim() === ""}>
          {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {pending ? "One moment…" : isLast ? "Finish the interview" : "Send answer"}
        </Button>
      </div>
      <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
        {error}
      </p>

      {canEnd && (
        <div className="mt-12 border-t-2 pt-5">
          {confirmEnd ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-2">
                End now? Your report will cover only the questions you answered.
              </p>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => setConfirmEnd(false)}
              >
                Keep going
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="lg"
                disabled={pending}
                onClick={() => run(() => endInterviewAction(interviewId))}
              >
                End and get the report
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="link"
              className="px-0 text-base"
              disabled={pending}
              onClick={() => setConfirmEnd(true)}
            >
              End the interview early
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

export function ContinueButton({ interviewId }: { interviewId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button
        size="xl"
        disabled={pending}
        onClick={() => run(() => continueInterviewAction(interviewId))}
      >
        {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {pending ? "One moment…" : "Next question"}
      </Button>
      <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}
