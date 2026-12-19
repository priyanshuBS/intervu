"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { runAtsCheckAction } from "@/app/(app)/ats/actions";
import {
  JobDescriptionField,
  ResumeField,
  type ResumeOption,
} from "@/components/form-fields";
import { Button } from "@/components/ui/button";

export function AtsCheckForm({ resumes }: { resumes: ResumeOption[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check(form: HTMLFormElement) {
    setPending(true);
    setError(null);
    try {
      const result = await runAtsCheckAction(Object.fromEntries(new FormData(form)));
      if ("id" in result) {
        // Stay in the pending state while the result loads.
        router.push(`/ats/${result.id}`);
        return;
      }
      setError(result.error);
    } catch {
      setError("The check could not be run. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) void check(event.currentTarget);
      }}
    >
      <ResumeField resumes={resumes} />
      <JobDescriptionField
        note="recommended"
        hint="Paste it to see which skills are missing. Leave it empty for a general resume check."
        rows={8}
      />
      <div>
        <Button type="submit" size="xl" disabled={pending} className="w-full sm:w-auto">
          {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {pending ? "Checking your resume…" : "Check my resume"}
        </Button>
        <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
          {error}
        </p>
      </div>
    </form>
  );
}
