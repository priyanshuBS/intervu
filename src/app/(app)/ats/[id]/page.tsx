import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AtsResultView } from "@/components/ats-result-view";
import { DeleteButton } from "@/components/delete-button";
import { EmailReport } from "@/components/email-report";
import { LinkButton } from "@/components/link-button";
import { getAtsCheck } from "@/server/ats/service";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { deleteAtsCheckAction } from "../actions";

export const metadata: Metadata = { title: "ATS result", robots: { index: false } };

// The server action on this page makes an AI call.
export const maxDuration = 60;

export default async function AtsResultPage({ params }: PageProps<"/ats/[id]">) {
  const user = await requireUser();
  const id = z.uuid().safeParse((await params).id);
  const check = id.success ? await getAtsCheck(getDb(), user.id, id.data) : null;
  if (!check) notFound();

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/ats"
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-5" aria-hidden />
          All checks
        </Link>
        <DeleteButton
          title="Delete this check?"
          description="The score and the suggestions will be removed for good."
          action={deleteAtsCheckAction.bind(null, check.id)}
        />
      </div>
      <AtsResultView
        id={check.id}
        result={check.result}
        rewrites={check.rewrites}
        fileName={check.fileName}
        jobTitle={check.jobTitle}
      />
      <div className="mt-12 flex flex-wrap items-center gap-3">
        <LinkButton href="/ats" size="xl">
          Check again
        </LinkButton>
        <EmailReport kind="ats" id={check.id} />
      </div>
    </>
  );
}
