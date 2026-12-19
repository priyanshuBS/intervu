"use client";

import { KeyboardIcon, LoaderCircleIcon, MicIcon, Volume2Icon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { z } from "zod";
import {
  answerQuestionAction,
  continueInterviewAction,
  endInterviewAction,
  type InterviewActionResult,
} from "@/app/(app)/interviews/actions";
import { AnswerEditor } from "@/components/answer-editor";
import { LevelMeter } from "@/components/level-meter";
import { Button } from "@/components/ui/button";
import type { AnswerMode } from "@/lib/interview";
import { MicrophoneError, type Recording, startRecording } from "@/lib/record";
import { canSpeak, speak } from "@/lib/speak";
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
};

const inkButton = "bg-ink text-white hover:bg-ink/85";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<InterviewActionResult>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        setError(result.error);
      } catch {
        setError("Could not reach the server. Your answer is still here, so try again.");
      }
    });
  return { pending, error, run };
}

function ErrorText({ children }: { children: string | null }) {
  return (
    <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
      {children}
    </p>
  );
}

/** Remembers choices between questions. Everything about one question is in `Turn`. */
export function InterviewRoom(props: RoomProps) {
  const [mode, setMode] = useState<AnswerMode>("voice");
  // After the first recording, later questions open the microphone by themselves.
  const [handsFree, setHandsFree] = useState(false);

  return (
    <Turn
      key={props.question.id}
      {...props}
      mode={mode}
      onModeChange={setMode}
      handsFree={handsFree}
      onRecorded={() => setHandsFree(true)}
    />
  );
}

const responseSchema = z.union([
  z.object({ transcript: z.string() }),
  z.object({ error: z.string() }),
]);

async function transcribe(url: string, audio: Blob) {
  try {
    const response = await fetch(url, { method: "POST", body: audio });
    const result = responseSchema.safeParse(await response.json().catch(() => null));
    if (result.success) return result.data;
  } catch {
    return { error: "Could not reach the server. Your recording is still here." };
  }
  return { error: "The recording could not be turned into text." };
}

type Phase = "asking" | "ready" | "recording" | "transcribing" | "review";

function Turn({
  interviewId,
  question,
  isLast,
  canEnd,
  mode,
  onModeChange,
  handsFree,
  onRecorded,
}: RoomProps & {
  mode: AnswerMode;
  onModeChange: (mode: AnswerMode) => void;
  handsFree: boolean;
  onRecorded: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(question.transcript ? "review" : "ready");
  const [answer, setAnswer] = useState(question.transcript ?? "");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** A recording that could not be transcribed, kept so nobody has to repeat themselves. */
  const [unsent, setUnsent] = useState<Blob | null>(null);
  const { pending, error, run } = useAction();

  const turnUrl = `/api/interviews/${interviewId}/turns/${question.id}`;
  const recording = useRef<Recording | null>(null);
  const stopSpeaking = useRef<(() => void) | null>(null);
  /** Changes whenever earlier asynchronous work must no longer have an effect. */
  const session = useRef(0);

  function stopEverything() {
    session.current++;
    stopSpeaking.current?.();
    recording.current?.cancel();
    recording.current = null;
  }

  function ask(thenListen: boolean) {
    stopSpeaking.current?.();
    setPhase("asking");
    stopSpeaking.current = speak(question.text, `${turnUrl}/voice`, () => {
      if (thenListen) void listen();
      else setPhase("ready");
    });
  }

  async function listen() {
    stopEverything();
    const current = session.current;
    setProblem(null);
    setUnsent(null);
    try {
      const started = await startRecording();
      if (current !== session.current) return started.cancel();
      recording.current = started;
      setAnalyser(started.analyser);
      setPhase("recording");
      onRecorded();
    } catch (failure) {
      if (current !== session.current) return;
      setProblem(
        failure instanceof MicrophoneError
          ? failure.message
          : "The microphone could not start. Try again, or type your answer.",
      );
      setPhase(answer ? "review" : "ready");
    }
  }

  async function finish() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setPhase("transcribing");
    await send(await current.finish());
  }

  async function send(audio: Blob) {
    const current = session.current;
    setProblem(null);
    setPhase("transcribing");
    const result = await transcribe(`${turnUrl}/recording`, audio);
    if (current !== session.current) return;
    if ("transcript" in result) {
      setUnsent(null);
      setAnswer(result.transcript);
      setPhase("review");
    } else {
      setUnsent(audio);
      setProblem(result.error);
      setPhase("ready");
    }
  }

  const begin = useEffectEvent(() => {
    if (mode === "voice" && phase === "ready" && canSpeak()) ask(handsFree);
  });
  const leave = useEffectEvent(stopEverything);
  useEffect(() => {
    const timer = setTimeout(() => begin(), 400);
    return () => {
      clearTimeout(timer);
      leave();
    };
  }, []);

  const showEditor = mode === "text" || phase === "review";

  return (
    <>
      <div className="mb-6 rounded-3xl rounded-bl-none bg-blue p-7 text-white sm:p-10">
        <h1
          aria-live="polite"
          className="text-2xl leading-snug font-bold sm:text-4xl sm:leading-tight"
        >
          {question.text}
        </h1>
        <Button
          size="lg"
          className="mt-6 bg-white/15 text-base text-white hover:bg-white/25"
          disabled={
            phase === "asking" || phase === "recording" || phase === "transcribing"
          }
          onClick={() => {
            if (!showEditor) return ask(false);
            stopSpeaking.current?.();
            stopSpeaking.current = speak(question.text, `${turnUrl}/voice`, () => {});
          }}
        >
          <Volume2Icon aria-hidden />
          {phase === "asking" ? "Speaking…" : "Hear the question"}
        </Button>
      </div>

      {showEditor ? (
        <AnswerEditor
          answer={answer}
          onChange={setAnswer}
          onSubmit={() => {
            stopSpeaking.current?.();
            run(() => answerQuestionAction(interviewId, question.id, answer, mode));
          }}
          onRecord={() => {
            onModeChange("voice");
            void listen();
          }}
          pending={pending}
          isLast={isLast}
          isTranscript={mode === "voice"}
        />
      ) : (
        <div className="flex min-h-72 flex-col items-center justify-center gap-5 rounded-3xl rounded-br-none bg-sun p-7 text-center text-ink">
          {phase === "recording" && analyser ? (
            <>
              <LevelMeter analyser={analyser} />
              <Timer onEnd={() => void finish()} />
              <Button size="xl" className={inkButton} onClick={() => void finish()}>
                Done answering
              </Button>
            </>
          ) : phase === "transcribing" ? (
            <p role="status" className="flex items-center gap-3 text-xl font-bold">
              <LoaderCircleIcon className="animate-spin" aria-hidden />
              Writing down what you said…
            </p>
          ) : (
            <>
              <p className="display text-3xl sm:text-4xl">
                {phase === "asking" ? "Listen to the question" : "Your turn to speak"}
              </p>
              <p className="max-w-md text-lg">
                {phase === "asking" && handsFree
                  ? "Your microphone opens when the question ends."
                  : "Answer out loud, as you would in the room. You have up to 3 minutes."}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {unsent && (
                  <Button
                    size="xl"
                    className={inkButton}
                    onClick={() => void send(unsent)}
                  >
                    Try the same recording
                  </Button>
                )}
                <Button
                  size="xl"
                  className={unsent ? "bg-white text-ink hover:bg-white/80" : inkButton}
                  onClick={() => void listen()}
                >
                  <MicIcon aria-hidden />
                  {unsent ? "Record again" : "Start speaking"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      <ErrorText>{problem ?? error}</ErrorText>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t-2 pt-5">
        {mode === "voice" && (
          <Button
            variant="link"
            className="px-0 text-base"
            disabled={pending || phase === "transcribing"}
            onClick={() => {
              stopEverything();
              setProblem(null);
              setPhase("ready");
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
              stopEverything();
              setPhase(answer ? "review" : "ready");
              run(() => endInterviewAction(interviewId));
            }}
          />
        )}
      </div>
    </>
  );
}

function Timer({ onEnd }: { onEnd: () => void }) {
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

  const left = MAX_RECORDING_SECONDS - seconds;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <p className="text-xl font-bold tabular-nums">
      <span className="sr-only">Recording. </span>
      {clock}
      {left <= 30 && `, ${left} seconds left`}
    </p>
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
