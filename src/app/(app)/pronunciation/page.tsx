import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PronunciationForm } from "@/components/pronunciation-form";
import { pronunciationRow, SessionList } from "@/components/session-list";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { getPronunciation } from "@/server/pronunciation";
import { listPronunciationChecks } from "@/server/pronunciation/service";

export const metadata: Metadata = { title: "Pronunciation", robots: { index: false } };

export default async function PronunciationPage() {
  const user = await requireUser();
  if (!getPronunciation()) notFound();
  const checks = await listPronunciationChecks(getDb(), user.id);

  return (
    <>
      <h1 className="display text-4xl sm:text-6xl">Pronunciation</h1>
      <p className="mt-4 mb-10 max-w-prose text-lg text-muted-foreground">
        Read a short text aloud and see which words were not clear. Microsoft Azure scores
        the sound of your recording, and the recording is not stored.
      </p>
      <PronunciationForm defaultAccent={checks[0]?.accent ?? "en-IN"} />
      {checks.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold">Your results</h2>
          <SessionList rows={checks.map(pronunciationRow)} />
        </section>
      )}
    </>
  );
}
