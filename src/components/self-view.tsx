"use client";

import { VideoIcon, VideoOffIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type CameraState = "starting" | "on" | "off" | "blocked";

/** Resolves to null when the camera is blocked or there is none. */
function requestCamera(): Promise<MediaStream | null> {
  return navigator.mediaDevices
    .getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    })
    .catch(() => null);
}

function stopStream(media: MediaStream | null) {
  media?.getTracks().forEach((track) => track.stop());
}

/**
 * The user's own camera, as in a video call. The picture is shown only on this screen: it is never
 * recorded, sent or stored.
 */
export function SelfView({ name, isSpeaking }: { name: string; isSpeaking: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CameraState>("starting");

  function stopCamera() {
    stopStream(stream.current);
    stream.current = null;
  }

  function show(media: MediaStream | null) {
    stopCamera();
    stream.current = media;
    if (video.current) video.current.srcObject = media;
    return media ? "on" : "blocked";
  }

  // The browser asks for the camera when the interview starts.
  useEffect(() => {
    let active = true;
    const element = video.current;
    void requestCamera().then((media) => {
      if (!active) return stopStream(media);
      stream.current = media;
      if (element) element.srcObject = media;
      setState(media ? "on" : "blocked");
    });
    return () => {
      active = false;
      stopStream(stream.current);
      stream.current = null;
    };
  }, []);

  const isOn = state === "on";
  return (
    <div
      className={`relative size-full overflow-hidden rounded-2xl bg-ink ring-white/20 transition-shadow ${
        isSpeaking ? "ring-4 ring-sun" : "ring-1"
      }`}
    >
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        aria-label="Your camera, shown only to you"
        className={`size-full -scale-x-100 object-cover ${isOn ? "" : "hidden"}`}
      />
      {!isOn && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 text-center text-white">
          <span
            aria-hidden
            className="grid size-10 place-items-center rounded-full bg-white/15 text-lg font-bold md:size-20 md:text-3xl"
          >
            {name.trim()[0]?.toUpperCase() ?? "Y"}
          </span>
          <span className="hidden text-sm text-white/70 md:block">
            {state === "blocked"
              ? "The camera is blocked or not available."
              : state === "starting"
                ? "Starting your camera…"
                : "Your camera is off."}
          </span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 rounded-md bg-black/50 px-2 py-0.5 text-xs font-semibold text-white md:bottom-3 md:left-3 md:text-sm">
        You
      </span>
      <button
        type="button"
        onClick={() => {
          if (isOn) {
            stopCamera();
            setState("off");
          } else {
            setState("starting");
            void requestCamera().then((media) => setState(show(media)));
          }
        }}
        aria-label={isOn ? "Turn your camera off" : "Turn your camera on"}
        title={isOn ? "Turn your camera off" : "Turn your camera on"}
        className="absolute top-1.5 right-1.5 grid size-8 cursor-pointer place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none md:top-3 md:right-3 md:size-10"
      >
        {isOn ? (
          <VideoIcon className="size-4 md:size-5" aria-hidden />
        ) : (
          <VideoOffIcon className="size-4 md:size-5" aria-hidden />
        )}
      </button>
    </div>
  );
}
