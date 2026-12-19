"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startInterviewAction } from "@/app/(app)/interviews/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DIFFICULTIES,
  INTERVIEW_TYPES,
  MAX_JOB_DESCRIPTION,
  QUESTION_COUNTS,
} from "@/lib/interview";

type Choice = { value: string; label: string; hint?: string };

function Choices({
  legend,
  name,
  choices,
  defaultValue,
}: {
  legend: string;
  name: string;
  choices: Choice[];
  defaultValue: string;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-bold">{legend}</legend>
      <div className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="cursor-pointer rounded-2xl border-2 border-input bg-card p-4 transition-colors hover:border-foreground has-checked:border-ink has-checked:bg-sun has-checked:text-ink has-focus-visible:ring-4 has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              defaultChecked={choice.value === defaultValue}
              className="sr-only"
            />
            <span className="block text-lg font-bold">{choice.label}</span>
            {choice.hint && <span className="mt-1 block text-sm">{choice.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const toChoices = (record: Record<string, { label: string; hint: string }>): Choice[] =>
  Object.entries(record).map(([value, { label, hint }]) => ({ value, label, hint }));

const fieldStyle =
  "rounded-xl border-2 border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-base";

export function InterviewSetupForm({
  resumes,
}: {
  resumes: { id: string; fileName: string; headline: string }[];
}) {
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
      <div className="grid gap-6 md:grid-cols-2">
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
        <div>
          <Label htmlFor="resumeId" className="mb-3 text-lg font-bold">
            Resume
          </Label>
          <select id="resumeId" name="resumeId" className={`${fieldStyle} h-13 w-full`}>
            {resumes.map((resume) => (
              <option
                key={resume.id}
                value={resume.id}
                className="bg-card text-foreground"
              >
                {resume.headline
                  ? `${resume.fileName} (${resume.headline})`
                  : resume.fileName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="jobDescription" className="mb-1 text-lg font-bold">
          Job description{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <p id="job-hint" className="mb-3 text-muted-foreground">
          Paste it to get questions about this exact job.
        </p>
        <textarea
          id="jobDescription"
          name="jobDescription"
          rows={5}
          maxLength={MAX_JOB_DESCRIPTION}
          aria-describedby="job-hint"
          className={`${fieldStyle} block w-full py-3`}
        />
      </div>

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
