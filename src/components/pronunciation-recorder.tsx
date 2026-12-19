"use client";

import { LoaderCircleIcon, MicIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { LevelMeter } from "@/components/level-meter";
import { Button } from "@/components/ui/button";
import { RecordingTimer } from "@/components/voice-panel";
import { type Accent, MAX_READING_SECONDS } from "@/lib/pronunciation";
import { MicrophoneError, type Recording, startRecording } from "@/lib/record";
import { toWav } from "@/lib/wav";

const responseSchema = z.union([
  z.object({ id: z.string() }),
  z.object({ error: z.string() }),
]);

async function check(recording: Blob, text: string, accent: Accent) {
  let audio;
  try {
    audio = await toWav(recording);
  } catch {
    return { error: "The recording was empty or could not be read. Record it again." };
  }
  const form = new FormData();
  form.set("text", text);
  form.set("accent", accent);
  form.set("audio", audio, "reading.wav");
  try {
    const response = await fetch("/api/pronunciation", { method: "POST", body: form });
    const result = responseSchema.safeParse(await response.json().catch(() => null));
    if (result.success) return result.data;
  } catch {
    return { error: "Could not reach the server. Your recording is still here." };
  }
  return { error: "The recording could not be scored. Try again." };
}

const inkButton = "bg-ink text-white hover:bg-ink/85";

/** Records the text being read aloud, then opens the result. */
export function PronunciationRecorder({
  text,
  accent,
  onBusyChange,
}: {
  text: string;
  accent: Accent;
  /** The text must not change while it is being read. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "recording" | "checking">("idle");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Kept when the check failed, so nobody has to read it again. */
  const [unsent, setUnsent] = useState<{ audio: Blob; text: string } | null>(null);
  const recording = useRef<Recording | null>(null);
  const isOpen = useRef(true);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      recording.current?.cancel();
    };
  }, []);

  function change(next: typeof phase) {
    setPhase(next);
    onBusyChange?.(next !== "idle");
  }

  async function listen() {
    setError(null);
    setUnsent(null);
    onBusyChange?.(true);
    try {
      const started = await startRecording();
      if (!isOpen.current) return started.cancel();
      recording.current = started;
      setAnalyser(started.analyser);
      change("recording");
    } catch (failure) {
      setError(
        failure instanceof MicrophoneError
          ? failure.message
          : "The microphone could not start. Try again.",
      );
      change("idle");
    }
  }

  async function finish() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    change("checking");
    await send(await current.finish());
  }

  async function send(audio: Blob) {
    change("checking");
    setError(null);
    const result = await check(audio, text, accent);
    if (!isOpen.current) return;
    if ("id" in result) {
      // Stay in the checking state while the result loads.
      router.push(`/pronunciation/${result.id}`);
      return;
    }
    setError(result.error);
    setUnsent({ audio, text });
    change("idle");
  }

  const retry = unsent?.text === text ? unsent.audio : null;

  return (
    <div className="flex flex-col items-center gap-5 rounded-3xl rounded-br-none bg-sun p-7 text-center text-ink sm:p-10">
      {phase === "recording" && analyser ? (
        <>
          <LevelMeter analyser={analyser} />
          <RecordingTimer max={MAX_READING_SECONDS} onEnd={() => void finish()} />
          <Button size="xl" className={inkButton} onClick={() => void finish()}>
            I have read it
          </Button>
        </>
      ) : phase === "checking" ? (
        <p role="status" className="flex items-center gap-3 text-xl font-bold">
          <LoaderCircleIcon className="animate-spin" aria-hidden />
          Checking every word…
        </p>
      ) : (
        <>
          <p className="max-w-md text-lg">
            Read the text above aloud at your normal speed, in a quiet place. You have{" "}
            {MAX_READING_SECONDS} seconds.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {retry && (
              <Button size="xl" className={inkButton} onClick={() => void send(retry)}>
                Try the same recording
              </Button>
            )}
            <Button
              size="xl"
              className={retry ? "bg-white text-ink hover:bg-white/80" : inkButton}
              disabled={!text.trim()}
              onClick={() => void listen()}
            >
              <MicIcon aria-hidden />
              {retry ? "Record again" : "Start reading"}
            </Button>
          </div>
        </>
      )}
      <p role="alert" className="max-w-lg font-semibold empty:hidden">
        {error}
      </p>
    </div>
  );
}
