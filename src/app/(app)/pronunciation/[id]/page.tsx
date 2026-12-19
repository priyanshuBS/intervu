import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DeleteButton } from "@/components/delete-button";
import { PronunciationRecorder } from "@/components/pronunciation-recorder";
import { PronunciationResult } from "@/components/pronunciation-result";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { getPronunciation } from "@/server/pronunciation";
import { getPronunciationCheck } from "@/server/pronunciation/service";
import { deletePronunciationAction } from "../actions";

export const metadata: Metadata = {
  title: "Pronunciation result",
  robots: { index: false },
};

export default async function PronunciationResultPage({
  params,
}: PageProps<"/pronunciation/[id]">) {
  const user = await requireUser();
  const id = z.uuid().safeParse((await params).id);
  const check = id.success
    ? await getPronunciationCheck(getDb(), user.id, id.data)
    : null;
  if (!check) notFound();
  const isAvailable = getPronunciation() !== null;

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href={isAvailable ? "/pronunciation" : "/progress"}
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-5" aria-hidden />
          {isAvailable ? "Pronunciation" : "Progress"}
        </Link>
        <DeleteButton
          title="Delete this result?"
          description="The text and its scores will be removed for good."
          action={deletePronunciationAction.bind(null, check.id)}
        />
      </div>
      <PronunciationResult scores={check.scores} accent={check.accent} />
      {isAvailable && (
        <section className="mt-12">
          <h2 className="mb-6 text-2xl font-bold">Read it again</h2>
          <p className="mb-5 rounded-3xl rounded-bl-none bg-card p-7 text-2xl leading-relaxed font-semibold break-words">
            {check.text}
          </p>
          <PronunciationRecorder text={check.text} accent={check.accent} />
        </section>
      )}
    </>
  );
}
