"use client";

import { useState, useTransition } from "react";

/** Runs a server action that returns an error message, and keeps the page usable. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<{ error: string | null }>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        setError(result.error);
      } catch {
        setError("Could not reach the server. Your answer is still here, so try again.");
      }
    });
  return { pending, error, run };
}

export function ErrorText({ children }: { children: string | null }) {
  return (
    <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
      {children}
    </p>
  );
}
