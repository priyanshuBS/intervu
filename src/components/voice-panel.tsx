"use client";

import { LoaderCircleIcon, MicIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { LevelMeter } from "@/components/level-meter";
import { Button } from "@/components/ui/button";
import type { VoiceTurn } from "@/components/use-voice-turn";
import { MAX_RECORDING_SECONDS } from "@/lib/speech";

const inkButton = "bg-ink text-white hover:bg-ink/85";

/** Shows whose turn it is to speak, with the microphone controls. */
export function VoicePanel({
  voice,
  handsFree,
  askingTitle,
  hint,
  doneLabel,
  className = "",
}: {
  voice: VoiceTurn;
  handsFree: boolean;
  askingTitle: string;
  hint: string;
  doneLabel: string;
  className?: string;
}) {
  const { phase, analyser, canRetry } = voice;
  return (
    <div
      className={`flex flex-col items-center justify-center gap-5 rounded-3xl rounded-br-none bg-sun p-7 text-center text-ink ${className}`}
    >
      {phase === "recording" && analyser ? (
        <>
          <LevelMeter analyser={analyser} />
          <RecordingTimer max={MAX_RECORDING_SECONDS} onEnd={() => void voice.finish()} />
          <Button size="xl" className={inkButton} onClick={() => void voice.finish()}>
            {doneLabel}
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
            {phase === "asking" ? askingTitle : "Your turn to speak"}
          </p>
          <p className="max-w-md text-lg">
            {phase === "asking" && handsFree
              ? "Your microphone opens by itself after this."
              : hint}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {canRetry && (
              <Button size="xl" className={inkButton} onClick={voice.retry}>
                Try the same recording
              </Button>
            )}
            <Button
              size="xl"
              className={canRetry ? "bg-white text-ink hover:bg-white/80" : inkButton}
              onClick={() => void voice.listen()}
            >
              <MicIcon aria-hidden />
              {canRetry ? "Record again" : "Start speaking"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function RecordingTimer({ max, onEnd }: { max: number; onEnd: () => void }) {
  const [seconds, setSeconds] = useState(0);
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      setSeconds(elapsed);
      if (elapsed >= max) {
        clearInterval(timer);
        end();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [max]);

  const left = max - seconds;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <p className="text-xl font-bold tabular-nums">
      <span className="sr-only">Recording. </span>
      {clock}
      {left <= Math.min(30, max / 3) && `, ${left} seconds left`}
    </p>
  );
}
