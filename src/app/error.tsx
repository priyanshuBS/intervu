"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-start justify-center px-5 py-16">
      <h1 className="text-2xl font-bold">This page could not load</h1>
      <p className="mt-2 text-muted-foreground">
        The server or database did not respond as expected. Your saved work is not
        affected.
      </p>
      {digest && (
        <p className="mt-2 text-sm text-muted-foreground">Reference: {digest}</p>
      )}
      <Button size="lg" className="mt-6" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
