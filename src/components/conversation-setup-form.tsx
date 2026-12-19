"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startConversationAction } from "@/app/(app)/conversations/actions";
import { Choices, fieldStyle, toChoices } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorText } from "@/components/use-action";
import { TOPICS } from "@/lib/conversation";

export function ConversationSetupForm() {
  const router = useRouter();
  const [topic, setTopic] = useState("daily");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(form: HTMLFormElement) {
    setPending(true);
    setError(null);
    try {
      const data = Object.fromEntries(new FormData(form));
      const result = await startConversationAction(data);
      if ("id" in result) {
        // Stay in the pending state while the conversation loads.
        router.push(`/conversations/${result.id}`);
        return;
      }
      setError(result.error);
    } catch {
      setError(
        "The conversation could not be started. Check your connection and try again.",
      );
    }
    setPending(false);
  }

  return (
    <form
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) void start(event.currentTarget);
      }}
    >
      <Choices
        legend="What do you want to talk about?"
        name="topic"
        choices={toChoices(TOPICS)}
        defaultValue="daily"
        onChange={setTopic}
        columns="sm:grid-cols-2 lg:grid-cols-5"
      />
      {topic === "custom" && (
        <div>
          <Label htmlFor="customTopic" className="mb-3 text-lg font-bold">
            Your topic
          </Label>
          <Input
            id="customTopic"
            name="customTopic"
            autoFocus
            required
            minLength={2}
            maxLength={120}
            placeholder="Asking my manager for leave"
            className={`${fieldStyle} h-13`}
          />
        </div>
      )}
      <div>
        <Button type="submit" size="xl" disabled={pending} className="w-full sm:w-auto">
          {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          Start talking
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
