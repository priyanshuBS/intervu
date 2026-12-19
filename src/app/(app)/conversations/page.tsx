import type { Metadata } from "next";
import Link from "next/link";
import { ConversationSetupForm } from "@/components/conversation-setup-form";
import { MAX_REPLIES, topicTitle } from "@/lib/conversation";
import { requireUser } from "@/server/auth/current-user";
import { listConversations } from "@/server/conversations/repository";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Conversations", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

const STATUS = {
  active: "Continue",
  finished: "Get the summary",
  summarised: "See the summary",
};

export default async function ConversationsPage() {
  const user = await requireUser();
  const conversations = await listConversations(getDb(), user.id);

  return (
    <>
      <h1 className="display text-4xl sm:text-6xl">Conversation</h1>
      <p className="mt-4 mb-10 max-w-prose text-lg text-muted-foreground">
        Talk out loud or type, for up to {MAX_REPLIES} replies. Small corrections stay
        next to the chat, and you get a summary at the end.
      </p>
      <ConversationSetupForm />

      {conversations.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold">Your conversations</h2>
          <ul className="border-t-2 border-foreground">
            {conversations.map((conversation) => (
              <li key={conversation.id} className="border-b-2 border-foreground">
                <Link
                  href={`/conversations/${conversation.id}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 rounded-sm py-6 outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring sm:px-4"
                >
                  <span className="min-w-0 text-xl font-bold break-words">
                    {topicTitle(conversation)}
                  </span>
                  <span className="row-span-2 text-right font-bold">
                    {STATUS[conversation.status]}
                  </span>
                  <time
                    dateTime={conversation.createdAt.toISOString()}
                    className="text-muted-foreground"
                  >
                    {dateFormat.format(conversation.createdAt)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
