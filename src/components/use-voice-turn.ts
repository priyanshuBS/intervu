"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { MicrophoneError, type Recording, startRecording } from "@/lib/record";
import { createSilenceDetector, loudness } from "@/lib/silence";
import { canSpeak, type Speaker, speak } from "@/lib/speak";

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

/** heard: there is text to check or send. */
export type VoicePhase = "asking" | "ready" | "recording" | "transcribing" | "heard";

/**
 * One spoken exchange: says `text` aloud, records the answer and turns it into text.
 * `url` is the API address of the turn, with `/voice` and `/recording` below it.
 */
export function useVoiceTurn({
  text,
  url,
  hasAnswer,
  readAloud,
  handsFree,
  speaker = null,
  isReady = true,
  isCall = false,
  onRecorded,
  onTranscript,
}: {
  text: string;
  url: string;
  /** True when there is already an answer to go back to. */
  hasAnswer: boolean;
  /** Say the text aloud as soon as it appears. The user chooses this, whatever the answer mode. */
  readAloud: boolean;
  /** Open the microphone as soon as the text has been spoken. False while the user types. */
  handsFree: boolean;
  /** A face that speaks the text, such as the 3D interviewer. */
  speaker?: Speaker | null;
  /** False while that face is still loading, so that the first question waits for it. */
  isReady?: boolean;
  /**
   * Like a real call: the microphone opens after the question even when it is not read aloud,
   * and the answer ends by itself when the user stops talking.
   */
  isCall?: boolean;
  onRecorded: () => void;
  onTranscript: (transcript: string) => void;
}) {
  const [phase, setPhase] = useState<VoicePhase>(hasAnswer ? "heard" : "ready");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** A recording that could not be transcribed, kept so nobody has to repeat themselves. */
  const [unsent, setUnsent] = useState<Blob | null>(null);

  const recording = useRef<Recording | null>(null);
  const stopSpeaking = useRef<(() => void) | null>(null);
  /** Changes whenever earlier asynchronous work must no longer have an effect. */
  const session = useRef(0);
  /** Set once the user has started something, so the automatic start does not interrupt it. */
  const hasActed = useRef(false);

  function stopEverything() {
    session.current++;
    stopSpeaking.current?.();
    recording.current?.cancel();
    recording.current = null;
  }

  /** Speaks without changing what is on the screen. */
  function play(onDone: () => void = () => {}) {
    stopSpeaking.current?.();
    stopSpeaking.current = speak(text, `${url}/voice`, onDone, speaker);
  }

  function ask(thenListen = false) {
    hasActed.current = true;
    setPhase("asking");
    play(() => {
      if (thenListen) void listen();
      else setPhase("ready");
    });
  }

  async function listen() {
    hasActed.current = true;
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
      setPhase(hasAnswer ? "heard" : "ready");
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
    const result = await transcribe(`${url}/recording`, audio);
    if (current !== session.current) return;
    if ("transcript" in result) {
      setUnsent(null);
      setPhase("heard");
      onTranscript(result.transcript);
    } else {
      setUnsent(audio);
      setProblem(result.error);
      setPhase("ready");
    }
  }

  /** Stops the voice but leaves a recording alone. */
  function quiet() {
    stopSpeaking.current?.();
    stopSpeaking.current = null;
    setPhase((current) =>
      current === "asking" ? (hasAnswer ? "heard" : "ready") : current,
    );
  }

  /** Turning reading aloud on says the text now, and turning it off stops the voice at once. */
  function changeReadAloud(on: boolean) {
    if (!on) quiet();
    else if (phase === "ready") ask();
    else if (phase === "heard") play();
  }

  /** Stops all sound and recording, for example before typing or leaving. */
  function reset() {
    stopEverything();
    setProblem(null);
    setPhase(hasAnswer ? "heard" : "ready");
  }

  const begin = useEffectEvent(() => {
    if (phase === "recording" || hasActed.current) return;
    if (readAloud && canSpeak()) {
      if (phase === "ready") ask(handsFree);
      else play();
    } else if (isCall && handsFree && phase === "ready") void listen();
  });

  // In a call, a long pause after speaking ends the answer.
  const onPause = useEffectEvent(() => void finish());
  useEffect(() => {
    if (!isCall || phase !== "recording" || !analyser) return;
    const isFinished = createSilenceDetector();
    const samples = new Float32Array(analyser.fftSize);
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      if (isFinished(loudness(samples), performance.now())) {
        clearInterval(timer);
        onPause();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [isCall, phase, analyser]);
  const leave = useEffectEvent(stopEverything);
  useEffect(() => leave, []);
  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => begin(), 400);
    return () => clearTimeout(timer);
  }, [isReady]);

  return {
    phase,
    analyser,
    problem,
    canRetry: unsent !== null,
    ask,
    play,
    listen,
    finish,
    retry: () => {
      if (unsent) void send(unsent);
    },
    reset,
    stopSpeaking: quiet,
    changeReadAloud,
  };
}

export type VoiceTurn = ReturnType<typeof useVoiceTurn>;
