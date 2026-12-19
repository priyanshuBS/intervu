"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";

/** In a row, without any progress. */
const MAX_AUTOMATIC_RETRIES = 5;
/** Longer waits are daily limits: show the message instead of waiting. */
const LONGEST_WAIT_MS = 90_000;

const responseSchema = z.union([
  z.object({ done: z.boolean(), evaluated: z.number(), total: z.number() }),
  z.object({ error: z.string(), retryAfterMs: z.number().optional() }),
]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestStep(id: string, signal: AbortSignal) {
  try {
    const response = await fetch(`/api/interviews/${id}/report`, {
      method: "POST",
      signal,
    });
    const result = responseSchema.safeParse(await response.json().catch(() => null));
    if (result.success) return result.data;
  } catch {
    return { error: "Could not reach the server. Check your connection and try again." };
  }
  return { error: "The report could not be finished. Please try again." };
}

export function ReportBuilder({
  id,
  evaluated,
  total,
}: {
  id: string;
  evaluated: number;
  total: number;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState(evaluated);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function build() {
      let retries = 0;
      while (!signal.aborted) {
        const result = await requestStep(id, signal);
        if (signal.aborted) return;
        if ("done" in result) {
          retries = 0;
          setProgress(result.evaluated);
          if (result.done) return router.refresh();
          continue;
        }
        const wait = "retryAfterMs" in result ? result.retryAfterMs : undefined;
        if (
          wait === undefined ||
          wait > LONGEST_WAIT_MS ||
          retries >= MAX_AUTOMATIC_RETRIES
        ) {
          return setError(result.error);
        }
        retries++;
        setWaiting(true);
        await sleep(wait + 1000);
        if (!signal.aborted) setWaiting(false);
      }
    }

    // Started from a timer so that React's double mount in development sends one request.
    const timer = setTimeout(() => void build());
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, router, attempt]);

  if (error) {
    return (
      <div className="rounded-3xl bg-tomato p-7 text-ink sm:p-12">
        <h1 className="display text-4xl sm:text-6xl">Your answers are saved</h1>
        <p role="alert" className="mt-5 max-w-2xl text-lg">
          The report is not finished yet. {error}
        </p>
        <Button
          size="xl"
          className="mt-8 bg-ink text-white hover:bg-ink/85"
          onClick={() => {
            setError(null);
            setAttempt(attempt + 1);
          }}
        >
          Continue the report
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-sun p-7 text-ink sm:p-12">
      <LoaderCircleIcon className="size-10 animate-spin" aria-hidden />
      <h1 className="display mt-6 text-4xl sm:text-6xl">
        That’s a wrap. Reading your answers.
      </h1>
      <p role="status" className="mt-5 text-lg">
        {waiting
          ? "The AI service is busy. This continues by itself in a moment."
          : progress < total
            ? `${progress} of ${total} answers reviewed.`
            : "All answers reviewed. Writing the summary."}
      </p>
      <p className="mt-2 max-w-2xl text-lg">
        This can take a minute or two. You can leave and come back: finished parts are
        saved.
      </p>
    </div>
  );
}
