import type { Metadata } from "next";
import { ConversationSetupForm } from "@/components/conversation-setup-form";
import { MAX_REPLIES } from "@/lib/conversation";
import { conversationRow, SessionList } from "@/components/session-list";
import { requireUser } from "@/server/auth/current-user";
import { listConversations } from "@/server/conversations/repository";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Conversations", robots: { index: false } };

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
          <SessionList rows={conversations.map(conversationRow)} />
        </section>
      )}
    </>
  );
}
