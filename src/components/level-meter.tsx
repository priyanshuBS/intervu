"use client";

import { useEffect, useRef } from "react";

const BARS = 24;

/** Moves with the voice, so people can see that the microphone hears them. */
export function LevelMeter({ analyser }: { analyser: AnalyserNode }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(data);
      const bars = container.current?.children ?? [];
      for (let index = 0; index < bars.length; index++) {
        const level = data[index * 2 + 1] / 255;
        (bars[index] as HTMLElement).style.transform = `scaleY(${Math.max(0.08, level)})`;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  return (
    <div ref={container} aria-hidden className="flex h-20 items-center gap-1.5">
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} className="h-full w-1.5 rounded-sm bg-current" />
      ))}
    </div>
  );
}
