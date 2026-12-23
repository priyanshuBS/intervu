"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startInterviewAction } from "@/app/(app)/interviews/actions";
import {
  Choices,
  fieldStyle,
  toChoices,
  JobDescriptionField,
  ResumeField,
  type ResumeOption,
} from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DIFFICULTIES, INTERVIEW_TYPES, QUESTION_COUNTS } from "@/lib/interview";

export function InterviewSetupForm({ resumes }: { resumes: ResumeOption[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(form: HTMLFormElement) {
    setPending(true);
    setError(null);
    try {
      const result = await startInterviewAction(Object.fromEntries(new FormData(form)));
      if ("id" in result) {
        // Stay in the pending state while the interview loads.
        router.push(`/interviews/${result.id}`);
        return;
      }
      setError(result.error);
    } catch {
      setError(
        "The interview could not be started. Check your connection and try again.",
      );
    }
    setPending(false);
  }

  return (
    <form
      className="space-y-9"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) void start(event.currentTarget);
      }}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <Label htmlFor="role" className="mb-3 text-lg font-bold">
            Role you want
          </Label>
          <Input
            id="role"
            name="role"
            required
            minLength={2}
            maxLength={100}
            placeholder="Frontend developer"
            className={`${fieldStyle} h-13`}
          />
        </div>
        <ResumeField resumes={resumes} />
      </div>

      <JobDescriptionField
        note="optional"
        hint="Paste it to get questions about this exact job."
        rows={5}
      />

      <Choices
        legend="Type of interview"
        name="type"
        choices={toChoices(INTERVIEW_TYPES)}
        defaultValue="mixed"
      />
      <Choices
        legend="How tough?"
        name="difficulty"
        choices={toChoices(DIFFICULTIES)}
        defaultValue="medium"
      />
      <Choices
        legend="How long?"
        name="questionCount"
        choices={QUESTION_COUNTS.map((count) => ({
          value: String(count),
          label: `${count} questions`,
        }))}
        defaultValue="5"
      />

      <div>
        <Button type="submit" size="xl" disabled={pending} className="w-full sm:w-auto">
          {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {pending ? "Reading your resume and writing questions…" : "Start the interview"}
        </Button>
        <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
          {error}
        </p>
      </div>
    </form>
  );
}
