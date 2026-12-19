import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { type ChatTurn, ConversationChat } from "@/components/conversation-chat";
import { ConversationRoom, SummaryButton } from "@/components/conversation-room";
import { ConversationSummaryView } from "@/components/conversation-summary-view";
import { DeleteButton } from "@/components/delete-button";
import { EmailReport } from "@/components/email-report";
import { LinkButton } from "@/components/link-button";
import { topicTitle } from "@/lib/conversation";
import { requireUser } from "@/server/auth/current-user";
import {
  type Conversation,
  type ConversationTurn,
  getConversation,
} from "@/server/conversations/repository";
import { spokenStats } from "@/server/conversations/service";
import { getDb } from "@/server/db";
import { deleteConversationAction } from "../actions";

export const metadata: Metadata = { title: "Conversation", robots: { index: false } };

// Server actions on this page make AI calls.
export const maxDuration = 60;

export default async function ConversationPage({
  params,
}: PageProps<"/conversations/[id]">) {
  const user = await requireUser();
  const id = z.uuid().safeParse((await params).id);
  const found = id.success ? await getConversation(getDb(), user.id, id.data) : null;
  if (!found) notFound();

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/conversations"
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-5" aria-hidden />
          All conversations
        </Link>
        <DeleteButton
          title="Delete this conversation?"
          description="Your replies, the corrections and the summary will be removed for good."
          action={deleteConversationAction.bind(null, found.conversation.id)}
        />
      </div>
      <Content {...found} />
    </>
  );
}

function Content({
  conversation,
  turns,
}: {
  conversation: Conversation;
  turns: ConversationTurn[];
}) {
  const title = topicTitle(conversation);
  const chat = turns.map(({ id, message, reply, correction }): ChatTurn => ({
    id,
    message,
    reply,
    correction,
  }));

  if (conversation.status === "active") {
    return (
      <ConversationRoom
        id={conversation.id}
        title={title}
        turns={chat}
        transcript={turns.at(-1)?.transcript ?? null}
      />
    );
  }
  return (
    <>
      {conversation.summary ? (
        <ConversationSummaryView
          title={title}
          summary={conversation.summary}
          speech={spokenStats(turns)}
        />
      ) : (
        <section className="rounded-3xl bg-sun p-7 text-ink sm:p-12">
          <h1 className="display text-4xl sm:text-6xl">One step left</h1>
          <p className="mt-5 mb-8 max-w-2xl text-lg">
            Your conversation is saved, but the summary is not written yet. If the AI is
            busy, wait a minute and try again.
          </p>
          <SummaryButton id={conversation.id} />
        </section>
      )}
      <section className="mt-16">
        <h2 className="display mb-8 text-4xl sm:text-5xl">The whole chat</h2>
        <div className="max-w-3xl">
          <ConversationChat
            turns={chat.filter(({ reply }) => reply !== null)}
            showCorrections
          />
        </div>
      </section>
      <div className="mt-12 flex flex-wrap items-center gap-3 border-t-2 border-foreground pt-10">
        <LinkButton href="/conversations" size="xl">
          Talk again
        </LinkButton>
        {conversation.summary && <EmailReport kind="conversation" id={conversation.id} />}
      </div>
    </>
  );
}
