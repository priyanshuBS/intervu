"use client";

import { KeyboardIcon, LoaderCircleIcon, Volume2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  answerQuestionAction,
  continueInterviewAction,
  endInterviewAction,
} from "@/app/(app)/interviews/actions";
import { AnswerEditor } from "@/components/answer-editor";
import { Button } from "@/components/ui/button";
import { ErrorText, useAction } from "@/components/use-action";
import { ReadAloudToggle } from "@/components/read-aloud-toggle";
import { useStoredChoice } from "@/components/use-stored-choice";
import { type VoicePhase, useVoiceTurn } from "@/components/use-voice-turn";
import { type AvatarStatus, InterviewerVideo } from "@/components/interviewer-video";
import { SelfView } from "@/components/self-view";
import { VoicePanel } from "@/components/voice-panel";
import type { AnswerMode } from "@/lib/interview";
import { type Interviewer, interviewerFor } from "@/lib/interviewer";
import type { Speaker } from "@/lib/speak";

type RoomProps = {
  interviewId: string;
  question: {
    id: string;
    text: string;
    /** Set when an answer was recorded but not sent yet, for example before a refresh. */
    transcript: string | null;
  };
  isLast: boolean;
  canEnd: boolean;
  userName: string;
};

/** Remembers choices between questions. Everything about one question is in `Turn`. */
export function InterviewRoom(props: RoomProps) {
  const [mode, setMode] = useState<AnswerMode>("voice");
  // After the first recording, later questions open the microphone by themselves.
  const [handsFree, setHandsFree] = useState(false);
  const [readAloud, setReadAloud] = useStoredChoice("read-aloud");
  const [avatar, setAvatar] = useState<{ status: AvatarStatus; speaker: Speaker | null }>(
    {
      status: "loading",
      speaker: null,
    },
  );
  const [phase, setPhase] = useState<VoicePhase>("ready");
  const interviewer = interviewerFor(props.interviewId);

  return (
    <>
      <CallStage
        interviewer={interviewer}
        userName={props.userName}
        phase={phase}
        onAvatar={(status, speaker) => setAvatar({ status, speaker })}
      />
      <Turn
        key={props.question.id}
        {...props}
        speaker={avatar.speaker}
        isReady={avatar.status !== "loading"}
        onPhase={setPhase}
        mode={mode}
        onModeChange={setMode}
        readAloud={readAloud}
        onReadAloudChange={setReadAloud}
        handsFree={handsFree}
        onRecorded={() => setHandsFree(true)}
      />
    </>
  );
}

/** The video call: the interviewer, and the user's own camera. */
function CallStage({
  interviewer,
  userName,
  phase,
  onAvatar,
}: {
  interviewer: Interviewer;
  userName: string;
  phase: VoicePhase;
  onAvatar: (status: AvatarStatus, speaker: Speaker | null) => void;
}) {
  return (
    <section
      aria-label="Video call"
      className="relative mb-6 grid grid-cols-1 gap-3 md:grid-cols-2"
    >
      <div
        className={`relative aspect-[4/3] overflow-hidden rounded-2xl bg-linear-to-b from-[#4a5168] to-[#1d2132] transition-shadow ${
          phase === "asking" ? "ring-4 ring-sun" : "ring-1 ring-black/10"
        }`}
      >
        <InterviewerVideo interviewer={interviewer} onStatus={onAvatar} />
        <span className="absolute bottom-2 left-2 rounded-md bg-black/50 px-2 py-0.5 text-xs font-semibold text-white md:bottom-3 md:left-3 md:text-sm">
          {interviewer.name}, interviewer
        </span>
      </div>
      <div className="absolute right-3 bottom-3 z-10 aspect-[3/4] w-24 shadow-lg sm:w-32 md:static md:aspect-[4/3] md:w-auto md:shadow-none">
        <SelfView name={userName} isSpeaking={phase === "recording"} />
      </div>
    </section>
  );
}

function Turn({
  interviewId,
  question,
  isLast,
  canEnd,
  mode,
  onModeChange,
  readAloud,
  onReadAloudChange,
  handsFree,
  onRecorded,
  speaker,
  isReady,
  onPhase,
}: RoomProps & {
  mode: AnswerMode;
  onModeChange: (mode: AnswerMode) => void;
  readAloud: boolean;
  onReadAloudChange: (readAloud: boolean) => void;
  speaker: Speaker | null;
  isReady: boolean;
  onPhase: (phase: VoicePhase) => void;
  handsFree: boolean;
  onRecorded: () => void;
}) {
  const [answer, setAnswer] = useState(question.transcript ?? "");
  const { pending, error, run } = useAction();
  const voice = useVoiceTurn({
    text: question.text,
    url: `/api/interviews/${interviewId}/turns/${question.id}`,
    hasAnswer: answer !== "",
    readAloud,
    handsFree: handsFree && mode === "voice",
    speaker,
    isReady,
    onRecorded,
    onTranscript: setAnswer,
  });
  const { phase } = voice;
  // The call above shows who is speaking.
  useEffect(() => onPhase(phase), [onPhase, phase]);

  const showEditor = mode === "text" || phase === "heard";

  return (
    <>
      <div className="mb-6 rounded-3xl rounded-bl-none bg-blue p-7 text-white sm:p-10">
        <h1
          aria-live="polite"
          className="text-2xl leading-snug font-bold sm:text-4xl sm:leading-tight"
        >
          {question.text}
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button
            size="lg"
            className="bg-white/15 text-base text-white hover:bg-white/25"
            disabled={
              phase === "asking" || phase === "recording" || phase === "transcribing"
            }
            onClick={() => (showEditor ? voice.play() : voice.ask())}
          >
            <Volume2Icon aria-hidden />
            {phase === "asking" ? "Speaking…" : "Hear the question"}
          </Button>
          <ReadAloudToggle
            checked={readAloud}
            onChange={(on) => {
              onReadAloudChange(on);
              voice.changeReadAloud(on);
            }}
            className="[&_input]:accent-sun"
          />
        </div>
      </div>

      {showEditor ? (
        <AnswerEditor
          answer={answer}
          onChange={setAnswer}
          onSubmit={() => {
            voice.stopSpeaking();
            run(() => answerQuestionAction(interviewId, question.id, answer, mode));
          }}
          onRecord={() => {
            onModeChange("voice");
            void voice.listen();
          }}
          pending={pending}
          isLast={isLast}
          isTranscript={mode === "voice"}
        />
      ) : (
        <VoicePanel
          voice={voice}
          handsFree={handsFree}
          askingTitle="Listen to the question"
          hint="Answer out loud, as you would in the room. You have up to 3 minutes."
          doneLabel="Done answering"
          className="min-h-72"
        />
      )}
      <ErrorText>{voice.problem ?? error}</ErrorText>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t-2 pt-5">
        {mode === "voice" && (
          <Button
            variant="link"
            className="px-0 text-base"
            disabled={pending || phase === "transcribing"}
            onClick={() => {
              voice.reset();
              onModeChange("text");
            }}
          >
            <KeyboardIcon aria-hidden />
            Type instead
          </Button>
        )}
        {canEnd && (
          <EndEarly
            disabled={pending || phase === "transcribing"}
            onEnd={() => {
              voice.reset();
              run(() => endInterviewAction(interviewId));
            }}
          />
        )}
      </div>
    </>
  );
}

function EndEarly({ disabled, onEnd }: { disabled: boolean; onEnd: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button
        variant="link"
        className="ml-auto px-0 text-base"
        disabled={disabled}
        onClick={() => setConfirming(true)}
      >
        End the interview early
      </Button>
    );
  }
  return (
    <div className="ml-auto flex flex-wrap items-center gap-3">
      <p className="mr-2">End now? Your report will cover only the answers you sent.</p>
      <Button
        variant="outline"
        size="lg"
        disabled={disabled}
        onClick={() => setConfirming(false)}
      >
        Keep going
      </Button>
      <Button variant="destructive" size="lg" disabled={disabled} onClick={onEnd}>
        End and get the report
      </Button>
    </div>
  );
}

export function ContinueButton({ interviewId }: { interviewId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button
        size="xl"
        disabled={pending}
        onClick={() => run(() => continueInterviewAction(interviewId))}
      >
        {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {pending ? "One moment…" : "Next question"}
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
