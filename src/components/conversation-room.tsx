"use client";

import { KeyboardIcon, LoaderCircleIcon, MicIcon, Volume2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  continueConversationAction,
  finishConversationAction,
  sendReplyAction,
} from "@/app/(app)/conversations/actions";
import {
  type ChatTurn,
  ConversationChat,
  UserBubble,
} from "@/components/conversation-chat";
import { Button } from "@/components/ui/button";
import { ErrorText, useAction } from "@/components/use-action";
import { ReadAloudToggle } from "@/components/read-aloud-toggle";
import { useStoredChoice } from "@/components/use-stored-choice";
import { useVoiceTurn } from "@/components/use-voice-turn";
import { VoicePanel } from "@/components/voice-panel";
import { MAX_REPLIES } from "@/lib/conversation";
import { type AnswerMode, MAX_ANSWER } from "@/lib/interview";

export function ConversationRoom({
  id,
  title,
  turns,
  transcript,
}: {
  id: string;
  title: string;
  turns: ChatTurn[];
  /** Set when the last reply was recorded but not sent yet, for example before a refresh. */
  transcript: string | null;
}) {
  const [mode, setMode] = useState<AnswerMode>("voice");
  // After the first recording, the microphone opens by itself.
  const [handsFree, setHandsFree] = useState(false);
  const [showCorrections, setShowCorrections] = useStoredChoice("show-corrections");
  const [readAloud, setReadAloud] = useStoredChoice("read-aloud");
  const last = turns[turns.length - 1];
  const canFinish = turns.some(({ reply }) => reply !== null);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (turns.length > 1) end.current?.scrollIntoView({ block: "end" });
  }, [turns.length]);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-2 border-foreground pb-5">
        <h1 className="min-w-0 text-2xl font-bold break-words">{title}</h1>
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={showCorrections}
            onChange={(event) => setShowCorrections(event.target.checked)}
            className="size-5 cursor-pointer accent-primary"
          />
          Show corrections
        </label>
      </div>

      <ConversationChat turns={turns} showCorrections={showCorrections} />

      {last.reply === null ? (
        <Reply
          key={last.id}
          conversationId={id}
          turn={last}
          transcript={transcript}
          isLast={turns.length >= MAX_REPLIES}
          canFinish={canFinish}
          mode={mode}
          onModeChange={setMode}
          readAloud={readAloud}
          onReadAloudChange={setReadAloud}
          handsFree={handsFree}
          onRecorded={() => setHandsFree(true)}
        />
      ) : (
        <Interrupted id={id} />
      )}
      <div ref={end} />
    </div>
  );
}

function Reply({
  conversationId,
  turn,
  transcript,
  isLast,
  canFinish,
  mode,
  onModeChange,
  readAloud,
  onReadAloudChange,
  handsFree,
  onRecorded,
}: {
  conversationId: string;
  turn: ChatTurn;
  transcript: string | null;
  isLast: boolean;
  canFinish: boolean;
  mode: AnswerMode;
  onModeChange: (mode: AnswerMode) => void;
  readAloud: boolean;
  onReadAloudChange: (readAloud: boolean) => void;
  handsFree: boolean;
  onRecorded: () => void;
}) {
  const [draft, setDraft] = useState(transcript ?? "");
  const sending = useAction();
  const finishing = useAction();

  const send = (text: string, sentMode: AnswerMode) =>
    sending.run(() => sendReplyAction(conversationId, turn.id, text, sentMode));

  const voice = useVoiceTurn({
    text: turn.message,
    url: `/api/conversations/${conversationId}/turns/${turn.id}`,
    hasAnswer: draft !== "",
    readAloud,
    handsFree: handsFree && mode === "voice",
    onRecorded,
    // Sent at once, so that talking feels like a conversation and not like a form.
    onTranscript: (text) => {
      setDraft(text);
      send(text, "voice");
    },
  });
  const busy = sending.pending || finishing.pending || voice.phase === "transcribing";

  if (sending.pending) {
    return (
      <div className="mt-4 space-y-4 text-lg">
        <UserBubble>{draft}</UserBubble>
        <p role="status" className="flex items-center gap-3 text-muted-foreground">
          <LoaderCircleIcon className="size-5 animate-spin" aria-hidden />
          Thinking…
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {isLast && <p className="mb-4 font-semibold">This is your last reply.</p>}
      {mode === "text" || voice.phase === "heard" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            voice.stopSpeaking();
            if (!busy) send(draft, mode);
          }}
        >
          <label htmlFor="reply" className="sr-only">
            Your reply
          </label>
          <textarea
            id="reply"
            autoFocus
            required
            rows={3}
            maxLength={MAX_ANSWER}
            value={draft}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Not while choosing a word with an input method, as for Hindi or Japanese.
              if (
                event.key !== "Enter" ||
                event.shiftKey ||
                event.nativeEvent.isComposing
              )
                return;
              event.preventDefault();
              if (draft.trim() !== "") event.currentTarget.form?.requestSubmit();
            }}
            placeholder="Write your reply"
            className="block w-full rounded-3xl rounded-br-none border-2 border-input bg-card p-5 text-lg outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
          />
          <div className="mt-3 flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="xl"
              disabled={busy}
              onClick={() => {
                onModeChange("voice");
                void voice.listen();
              }}
            >
              <MicIcon aria-hidden />
              Speak instead
            </Button>
            <Button type="submit" size="xl" disabled={busy || draft.trim() === ""}>
              Send
            </Button>
          </div>
        </form>
      ) : (
        <VoicePanel
          voice={voice}
          handsFree={handsFree}
          askingTitle="Listen"
          hint="Talk as you would to a friend. Short replies are fine."
          doneLabel="Send"
          className="min-h-64"
        />
      )}
      <ErrorText>{voice.problem ?? sending.error ?? finishing.error}</ErrorText>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button
          variant="link"
          className="px-0 text-base"
          disabled={busy || voice.phase === "asking" || voice.phase === "recording"}
          onClick={() => (voice.phase === "ready" ? voice.ask() : voice.play())}
        >
          <Volume2Icon aria-hidden />
          Hear it again
        </Button>
        <ReadAloudToggle
          checked={readAloud}
          onChange={(on) => {
            onReadAloudChange(on);
            voice.changeReadAloud(on);
          }}
        />
        {mode === "voice" && (
          <Button
            variant="link"
            className="px-0 text-base"
            disabled={busy}
            onClick={() => {
              voice.reset();
              onModeChange("text");
            }}
          >
            <KeyboardIcon aria-hidden />
            Type instead
          </Button>
        )}
        {canFinish && (
          <Button
            variant="outline"
            size="lg"
            className="ml-auto text-base"
            disabled={busy}
            onClick={() => {
              voice.reset();
              finishing.run(() => finishConversationAction(conversationId));
            }}
          >
            {finishing.pending && (
              <LoaderCircleIcon className="animate-spin" aria-hidden />
            )}
            {finishing.pending ? "Writing your summary…" : "Finish and get a summary"}
          </Button>
        )}
      </div>
    </div>
  );
}

/** The reply was saved, but the AI could not answer it, usually because of a limit. */
function Interrupted({ id }: { id: string }) {
  const next = useAction();
  const finishing = useAction();
  const busy = next.pending || finishing.pending;
  return (
    <div className="mt-8 rounded-3xl bg-muted p-7">
      <h2 className="text-xl font-bold">Your reply is saved, but nobody answered.</h2>
      <p className="mt-2 text-lg">
        The AI may be busy or a daily limit may be reached. Wait a moment, then continue.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          size="xl"
          disabled={busy}
          onClick={() => next.run(() => continueConversationAction(id))}
        >
          {next.pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          Continue talking
        </Button>
        <Button
          size="xl"
          variant="outline"
          disabled={busy}
          onClick={() => finishing.run(() => finishConversationAction(id))}
        >
          {finishing.pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          Finish and get a summary
        </Button>
      </div>
      <ErrorText>{next.error ?? finishing.error}</ErrorText>
    </div>
  );
}

export function SummaryButton({ id }: { id: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button
        size="xl"
        className="bg-ink text-white hover:bg-ink/85"
        disabled={pending}
        onClick={() => run(() => finishConversationAction(id))}
      >
        {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {pending ? "Writing your summary…" : "Write my summary"}
      </Button>
      <p role="alert" className="mt-4 font-semibold empty:hidden">
        {error}
      </p>
    </div>
  );
}
