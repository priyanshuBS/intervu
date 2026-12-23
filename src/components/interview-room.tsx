"use client";

import {
  KeyboardIcon,
  LoaderCircleIcon,
  MicIcon,
  PhoneOffIcon,
  RotateCcwIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import {
  answerQuestionAction,
  continueInterviewAction,
  endInterviewAction,
} from "@/app/(app)/interviews/actions";
import { AnswerEditor } from "@/components/answer-editor";
import { type AvatarStatus, InterviewerVideo } from "@/components/interviewer-video";
import { LevelMeter } from "@/components/level-meter";
import { ReadAloudToggle } from "@/components/read-aloud-toggle";
import { SelfView } from "@/components/self-view";
import { Button } from "@/components/ui/button";
import { ErrorText, useAction } from "@/components/use-action";
import { useStoredChoice } from "@/components/use-stored-choice";
import {
  type VoicePhase,
  type VoiceTurn,
  useVoiceTurn,
} from "@/components/use-voice-turn";
import type { AnswerMode } from "@/lib/interview";
import { type Interviewer, interviewerFor, OFFICE_BACKGROUND } from "@/lib/interviewer";
import type { Speaker } from "@/lib/speak";
import { MAX_RECORDING_SECONDS } from "@/lib/speech";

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

/**
 * The interview as a video call. It stays on the page from question to question, so the call
 * does not restart; everything about one question is in `Turn`.
 */
export function InterviewRoom(props: RoomProps) {
  const [mode, setMode] = useState<AnswerMode>("voice");
  const [readAloud, setReadAloud] = useStoredChoice("read-aloud");
  const [avatar, setAvatar] = useState<{ status: AvatarStatus; speaker: Speaker | null }>(
    { status: "loading", speaker: null },
  );
  // Joining is a click, which also lets the browser play the interviewer's voice.
  const [hasJoined, setHasJoined] = useState(false);
  const [phase, setPhase] = useState<VoicePhase>("ready");
  const interviewer = interviewerFor(props.interviewId);

  return (
    <>
      <section
        aria-label="Video call"
        className="relative h-[46dvh] min-h-72 overflow-hidden rounded-3xl bg-[#3a332d] bg-cover bg-center sm:h-[60dvh] sm:max-h-[720px]"
        style={{ backgroundImage: `url(${OFFICE_BACKGROUND})` }}
      >
        <InterviewerVideo
          interviewer={interviewer}
          onStatus={(status, speaker) => setAvatar({ status, speaker })}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-3xl transition-shadow ${
            phase === "asking" ? "shadow-[inset_0_0_0_4px_var(--color-sun)]" : ""
          }`}
        />
        <span className="absolute top-3 left-3 rounded-lg bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur sm:top-4 sm:left-4 sm:text-sm">
          {interviewer.name}, interviewer
        </span>
        <div className="absolute top-3 right-3 aspect-[3/4] w-24 overflow-hidden rounded-2xl shadow-xl sm:top-4 sm:right-4 sm:aspect-[4/3] sm:w-44 lg:w-56">
          <SelfView name={props.userName} isSpeaking={phase === "recording"} />
        </div>

        {hasJoined ? (
          <div className="absolute inset-x-3 bottom-3 flex justify-center sm:inset-x-6 sm:bottom-5">
            <h1
              aria-live="polite"
              className="max-w-3xl rounded-2xl bg-black/65 px-4 py-3 text-center text-base leading-snug font-semibold text-balance text-white backdrop-blur sm:text-xl"
            >
              {props.question.text}
            </h1>
          </div>
        ) : (
          <JoinScreen
            interviewer={interviewer}
            isConnecting={avatar.status === "loading"}
            onJoin={() => {
              warmUpMicrophone();
              setHasJoined(true);
            }}
          />
        )}
      </section>

      {hasJoined && (
        <Turn
          key={props.question.id}
          {...props}
          interviewer={interviewer}
          speaker={avatar.speaker}
          isReady={avatar.status !== "loading"}
          onPhase={setPhase}
          mode={mode}
          onModeChange={setMode}
          readAloud={readAloud}
          onReadAloudChange={setReadAloud}
        />
      )}
    </>
  );
}

/** Asks for the microphone at the start, so that the browser does not ask in the middle. */
function warmUpMicrophone() {
  void navigator.mediaDevices
    ?.getUserMedia({ audio: true })
    .then((stream) => stream.getTracks().forEach((track) => track.stop()))
    .catch(() => {});
}

function Turn({
  interviewId,
  question,
  isLast,
  canEnd,
  interviewer,
  speaker,
  isReady,
  onPhase,
  mode,
  onModeChange,
  readAloud,
  onReadAloudChange,
}: RoomProps & {
  interviewer: Interviewer;
  speaker: Speaker | null;
  isReady: boolean;
  onPhase: (phase: VoicePhase) => void;
  mode: AnswerMode;
  onModeChange: (mode: AnswerMode) => void;
  readAloud: boolean;
  onReadAloudChange: (readAloud: boolean) => void;
}) {
  const [answer, setAnswer] = useState(question.transcript ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const { pending, error, run } = useAction();

  function send(text: string, answerMode: AnswerMode) {
    voice.stopSpeaking();
    run(() => answerQuestionAction(interviewId, question.id, text, answerMode));
  }

  const voice = useVoiceTurn({
    text: question.text,
    url: `/api/interviews/${interviewId}/turns/${question.id}`,
    hasAnswer: answer !== "",
    readAloud,
    handsFree: mode === "voice",
    speaker,
    isReady,
    isCall: true,
    onRecorded: () => setNotice(null),
    onTranscript: (transcript) => {
      setAnswer(transcript);
      // As in a real interview, the answer goes in as soon as it is finished.
      if (transcript.trim()) send(transcript, "voice");
      else setNotice("I did not hear an answer. Press “Answer” and try again.");
    },
  });
  const { phase } = voice;
  const isBusy = pending || phase === "transcribing";
  const showEditor = mode === "text" || (phase === "heard" && !pending);

  // The call above shows who is speaking.
  useEffect(() => onPhase(phase), [onPhase, phase]);

  return (
    <>
      {
        <ControlBar
          voice={voice}
          interviewer={interviewer}
          mode={mode}
          pending={pending}
          readAloud={readAloud}
          onReadAloudChange={(on) => {
            onReadAloudChange(on);
            voice.changeReadAloud(on);
          }}
          onRepeat={() => (showEditor ? voice.play() : voice.ask(mode === "voice"))}
          onAnswer={() => {
            onModeChange("voice");
            setNotice(null);
            void voice.listen();
          }}
          onType={() => {
            voice.reset();
            onModeChange("text");
          }}
          end={
            canEnd && (
              <EndEarly
                disabled={isBusy}
                onEnd={() => {
                  voice.reset();
                  run(() => endInterviewAction(interviewId));
                }}
              />
            )
          }
        />
      }
      <ErrorText>{voice.problem ?? error ?? notice}</ErrorText>

      {showEditor && (
        <div className="mt-6">
          <AnswerEditor
            answer={answer}
            onChange={setAnswer}
            onSubmit={() => send(answer, mode)}
            onRecord={() => {
              onModeChange("voice");
              void voice.listen();
            }}
            pending={pending}
            isLast={isLast}
            isTranscript={mode === "voice"}
          />
        </div>
      )}
    </>
  );
}

function JoinScreen({
  interviewer,
  isConnecting,
  onJoin,
}: {
  interviewer: Interviewer;
  isConnecting: boolean;
  onJoin: () => void;
}) {
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-linear-to-t from-black/80 via-black/30 to-transparent p-4 pb-6 sm:items-center sm:p-8">
      <div className="max-w-md text-center text-white">
        <h1 className="display text-2xl sm:text-4xl">Ready to join?</h1>
        <p className="mt-2 text-sm text-white/85 sm:mt-3 sm:text-lg">
          {interviewer.name} will ask each question out loud. Answer out loud too. When
          you stop talking for a few seconds, your answer is sent and the next question
          follows.
        </p>
        <Button
          size="xl"
          className="mt-4 sm:mt-6"
          disabled={isConnecting}
          onClick={onJoin}
        >
          {isConnecting ? (
            <>
              <LoaderCircleIcon className="animate-spin" aria-hidden />
              Connecting…
            </>
          ) : (
            "Join the interview"
          )}
        </Button>
      </div>
    </div>
  );
}

/** What is happening now, and the few controls a call needs. */
function ControlBar({
  voice,
  interviewer,
  mode,
  pending,
  readAloud,
  onReadAloudChange,
  onRepeat,
  onAnswer,
  onType,
  end,
}: {
  voice: VoiceTurn;
  interviewer: Interviewer;
  mode: AnswerMode;
  pending: boolean;
  readAloud: boolean;
  onReadAloudChange: (on: boolean) => void;
  onRepeat: () => void;
  onAnswer: () => void;
  onType: () => void;
  end: ReactNode;
}) {
  const { phase, analyser } = voice;
  const isBusy = pending || phase === "transcribing";

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-ink px-4 py-3 text-white sm:px-6">
      <div
        role="status"
        className="flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-3"
      >
        {isBusy ? (
          <>
            <LoaderCircleIcon className="size-5 shrink-0 animate-spin" aria-hidden />
            <span className="font-semibold">{interviewer.name} is listening back…</span>
          </>
        ) : phase === "recording" && analyser ? (
          <>
            <LevelMeter
              analyser={analyser}
              bars={12}
              className="h-8 shrink-0 gap-1 text-sun"
            />
            <span className="min-w-0">
              <span className="block font-semibold">Listening</span>
              <span className="block text-sm text-white/70">
                Pause for a few seconds when you are done.{" "}
                <RecordingTimerInline onEnd={() => void voice.finish()} />
              </span>
            </span>
          </>
        ) : phase === "asking" ? (
          <span className="font-semibold">{interviewer.name} is asking…</span>
        ) : mode === "text" ? (
          <span className="font-semibold">Type your answer below.</span>
        ) : phase === "heard" ? (
          <span className="font-semibold">Check your answer below, then send it.</span>
        ) : (
          <span className="font-semibold">Your turn. Press “Answer” to speak.</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {phase === "recording" ? (
          <Button size="lg" onClick={() => void voice.finish()}>
            Done
          </Button>
        ) : (
          mode === "voice" &&
          phase !== "heard" && (
            <Button size="lg" disabled={isBusy || phase === "asking"} onClick={onAnswer}>
              <MicIcon aria-hidden />
              Answer
            </Button>
          )
        )}
        <Button
          size="lg"
          variant="ghost"
          className="text-white hover:bg-white/15 hover:text-white"
          disabled={isBusy || phase === "asking" || phase === "recording"}
          onClick={onRepeat}
          title="Hear the question again"
        >
          <RotateCcwIcon aria-hidden />
          <span className="max-sm:sr-only">Repeat</span>
        </Button>
        {mode === "voice" && (
          <Button
            size="lg"
            variant="ghost"
            className="text-white hover:bg-white/15 hover:text-white"
            disabled={isBusy}
            onClick={onType}
            title="Type your answer instead"
          >
            <KeyboardIcon aria-hidden />
            <span className="max-sm:sr-only">Type</span>
          </Button>
        )}
        <ReadAloudToggle
          checked={readAloud}
          onChange={onReadAloudChange}
          className="px-2 [&_input]:accent-sun"
        />
        {end}
      </div>
    </div>
  );
}

/** The time spent answering. The answer ends by itself at the limit. */
function RecordingTimerInline({ onEnd }: { onEnd: () => void }) {
  const [seconds, setSeconds] = useState(0);
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) {
        clearInterval(timer);
        end();
      }
    }, 250);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

function EndEarly({ disabled, onEnd }: { disabled: boolean; onEnd: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button
        size="lg"
        variant="destructive"
        disabled={disabled}
        onClick={() => setConfirming(true)}
        title="End the interview"
      >
        <PhoneOffIcon aria-hidden />
        <span className="max-sm:sr-only">End</span>
      </Button>
    );
  }
  return (
    <div className="flex basis-full flex-wrap items-center gap-3 pt-1">
      <p className="mr-2">End now? Your report will cover only the answers you sent.</p>
      <Button
        variant="secondary"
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
