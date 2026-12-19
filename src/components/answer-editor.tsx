"use client";

import { LoaderCircleIcon, MicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countWords, MAX_ANSWER } from "@/lib/interview";

/** For typing an answer, or for checking what was heard before it is sent. */
export function AnswerEditor({
  answer,
  onChange,
  onSubmit,
  onRecord,
  pending,
  isLast,
  isTranscript,
}: {
  answer: string;
  onChange: (answer: string) => void;
  onSubmit: () => void;
  onRecord: () => void;
  pending: boolean;
  isLast: boolean;
  isTranscript: boolean;
}) {
  const words = countWords(answer);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) onSubmit();
      }}
    >
      <label htmlFor="answer" className={isTranscript ? "mb-3 block text-lg" : "sr-only"}>
        {isTranscript ? (
          <>
            <span className="font-bold">Here is what I heard.</span> Fix any word it got
            wrong, then send it.
          </>
        ) : (
          "Your answer"
        )}
      </label>
      <textarea
        id="answer"
        autoFocus={!isTranscript}
        required
        rows={isTranscript ? 6 : 9}
        maxLength={MAX_ANSWER}
        value={answer}
        disabled={pending}
        onChange={(event) => onChange(event.target.value)}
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
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            size="xl"
            disabled={pending}
            onClick={onRecord}
          >
            <MicIcon aria-hidden />
            {isTranscript ? "Record again" : "Speak instead"}
          </Button>
          <Button type="submit" size="xl" disabled={pending || answer.trim() === ""}>
            {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            {pending ? "One moment…" : isLast ? "Finish the interview" : "Send answer"}
          </Button>
        </div>
      </div>
    </form>
  );
}
