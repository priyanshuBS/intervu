"use client";

import type { TalkingHead } from "@met4citizen/talkinghead";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Interviewer } from "@/lib/interviewer";
import { BROWSER_VOICE_MS_PER_WORD, findSpeech, timeWords } from "@/lib/lip-timing";
import type { Speaker } from "@/lib/speak";

export type AvatarStatus = "loading" | "ready" | "failed";

/** How long to wait for the 3D interviewer before the interview starts without it. */
const LOAD_TIMEOUT_MS = 20_000;

function silence(context: AudioContext, ms: number) {
  return context.createBuffer(
    1,
    Math.ceil((context.sampleRate * ms) / 1000),
    context.sampleRate,
  );
}

/** Lets the 3D head speak: it plays the recording and moves its lips in time with the words. */
function createSpeaker(head: TalkingHead): Speaker {
  return {
    async say(audio, text, signal) {
      try {
        const context = head.audioCtx;
        if (context.state !== "running") await context.resume();
        const words = text.split(/\s+/).filter(Boolean).length;
        const buffer = audio
          ? await context.decodeAudioData(audio)
          : silence(context, Math.max(1, words) * BROWSER_VOICE_MS_PER_WORD);
        if (signal.aborted) return true;
        const { start, end } = audio
          ? findSpeech(buffer.getChannelData(0), buffer.sampleRate)
          : { start: 0, end: buffer.duration * 1000 };
        return await new Promise<boolean>((resolve) => {
          const stop = () => {
            head.stopSpeaking();
            resolve(true);
          };
          signal.addEventListener("abort", stop, { once: true });
          head.speakAudio(
            { audio: buffer, ...timeWords(text, start, end) },
            { lipsyncLang: "en" },
          );
          head.speakMarker(() => {
            signal.removeEventListener("abort", stop);
            resolve(true);
          });
        });
      } catch {
        // For example a recording the browser cannot decode: it is then played without the face.
        return false;
      }
    },
  };
}

/**
 * The interviewer's side of the video call: a 3D person who looks at the user, blinks, moves a
 * little while listening and moves the lips while speaking. Runs only in the browser.
 */
export function InterviewerVideo({
  interviewer,
  onStatus,
}: {
  interviewer: Interviewer;
  onStatus: (status: AvatarStatus, speaker: Speaker | null) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<AvatarStatus>("loading");
  const report = useEffectEvent((next: AvatarStatus, speaker: Speaker | null) => {
    setStatus(next);
    onStatus(next, speaker);
  });

  useEffect(() => {
    let head: TalkingHead | null = null;
    let cancelled = false;
    const timeout = setTimeout(() => report("failed", null), LOAD_TIMEOUT_MS);

    async function load() {
      const [{ TalkingHead }, { LipsyncEn }] = await Promise.all([
        import("@met4citizen/talkinghead"),
        import("@met4citizen/talkinghead/modules/lipsync-en.mjs"),
      ]);
      if (cancelled || !node.current) return;
      head = new TalkingHead(node.current, {
        // Language modules are loaded here instead, because the library's own loader does
        // not work with a bundler.
        lipsyncModules: [],
        lipsyncLang: "en",
        cameraView: "head",
        // A little further back than the library's close-up, as a webcam would be.
        cameraDistance: 0.35,
        cameraY: 0.1,
        cameraRotateEnable: false,
        cameraPanEnable: false,
        cameraZoomEnable: false,
        modelPixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        modelFPS: 30,
        avatarIdleEyeContact: 0.6,
        avatarSpeakingEyeContact: 0.8,
        avatarIdleHeadMove: 0.4,
        // Softer light than the library's default, which makes the skin look washed out.
        lightAmbientIntensity: 1,
        lightDirectColor: 0xfff3e8,
        lightDirectIntensity: 15,
      });
      head.renderer.toneMappingExposure = 0.6;
      head.scene.environmentIntensity = 0.5;
      head.lipsync.en = new LipsyncEn();
      await head.showAvatar({
        url: interviewer.model,
        body: interviewer.body,
        avatarMood: "neutral",
        lipsyncLang: "en",
      });
      if (cancelled) return;
      clearTimeout(timeout);
      // Soft edges for hair, brows and lashes, instead of jagged cut-outs.
      head.armature.traverse((object) => {
        for (const material of [object.material ?? []].flat()) {
          if (material.alphaTest > 0) {
            material.alphaToCoverage = true;
            material.needsUpdate = true;
          }
        }
      });
      head.makeEyeContact(3000);
      report("ready", createSpeaker(head));
    }

    load().catch(() => {
      clearTimeout(timeout);
      if (!cancelled) report("failed", null);
    });

    // No drawing while the tab is hidden, to save battery.
    const onVisibility = () => (document.hidden ? head?.stop() : head?.start());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisibility);
      head?.dispose();
      head = null;
    };
  }, [interviewer.model, interviewer.body]);

  return (
    <div className="absolute inset-0">
      <div ref={node} className="absolute inset-0" />
      {status === "failed" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            aria-hidden
            className="grid size-24 place-items-center rounded-full bg-white/15 text-4xl font-bold text-white"
          >
            {interviewer.name[0]}
          </span>
        </div>
      )}
    </div>
  );
}
