"use client";

import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Flag = "filler" | "we" | "vague";

const FLAGGED: Record<string, Flag> = {
  "um,": "filler",
  basically: "filler",
  "like,": "filler",
  we: "we",
  much: "vague",
  "faster,": "vague",
};

const TAKE =
  "So um, basically there was this reporting page that took ages to load, and we like, fixed the queries. After that it was much faster, and people were happy.";

const words = TAKE.split(" ").map((text) => ({ text, flag: FLAGGED[text] }));

const flagStyles: Record<Flag, string> = {
  filler: "text-ink/45 line-through decoration-tomato decoration-[3px]",
  we: "rounded-md bg-sun px-1",
  vague: "rounded-md bg-pink px-1",
};

const BAR_COUNT = 56;
// A fixed, uneven pattern, so the server and the browser render the same bars.
const bars = Array.from({ length: BAR_COUNT }, (_, i) => ({
  height: 25 + ((i * 37) % 75),
  delay: -((i * 173) % 900),
}));

/** Plays an example answer word by word and marks the problems as they are spoken. */
export function LiveTake() {
  const [spoken, setSpoken] = useState(0);
  const [playing, setPlaying] = useState(true);
  const finished = spoken >= words.length;
  const running = playing && !finished;

  useEffect(() => {
    if (!running) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(
      () => setSpoken((count) => (reduceMotion ? words.length : count + 1)),
      reduceMotion ? 0 : 260,
    );
    return () => clearInterval(timer);
  }, [running]);

  const heard = words.slice(0, spoken);
  const count = (flag: Flag) => heard.filter((word) => word.flag === flag).length;

  function toggle() {
    if (finished) {
      setSpoken(0);
      setPlaying(true);
    } else {
      setPlaying(!playing);
    }
  }

  const label = finished ? "Play again" : playing ? "Pause" : "Play";
  const Icon = finished ? RotateCcwIcon : playing ? PauseIcon : PlayIcon;

  return (
    <figure className="overflow-hidden rounded-3xl bg-white text-ink">
      <figcaption className="px-6 pt-6 text-sm font-semibold sm:px-8 sm:pt-7">
        Example answer to “Tell me about a project you are proud of.”
      </figcaption>

      <div className="flex items-center gap-5 px-6 pt-5 sm:px-8">
        <button
          type="button"
          onClick={toggle}
          aria-label={`${label} the example answer`}
          className="grid size-14 shrink-0 cursor-pointer place-items-center rounded-full bg-blue text-white transition-transform outline-none hover:scale-105 focus-visible:ring-4 focus-visible:ring-sun"
        >
          <Icon className="size-6 fill-current" aria-hidden />
        </button>
        <div
          aria-hidden
          className="flex h-14 flex-1 items-center gap-[3px] overflow-hidden"
        >
          {bars.map((bar, index) => {
            const played = index / BAR_COUNT <= spoken / words.length;
            return (
              <span
                key={index}
                className={cn(
                  "flex-1 rounded-full",
                  played ? "bg-blue" : "bg-ink/15",
                  running && "wave-bar",
                )}
                style={{ height: `${bar.height}%`, animationDelay: `${bar.delay}ms` }}
              />
            );
          })}
        </div>
      </div>

      <p className="sr-only">{TAKE}</p>
      <p
        aria-hidden
        className="px-6 py-6 text-xl leading-relaxed font-medium sm:px-8 sm:text-2xl sm:leading-relaxed"
      >
        {words.map((word, index) => (
          <span
            key={index}
            className={cn("transition-opacity", index >= spoken && "opacity-0")}
          >
            <span className={word.flag && flagStyles[word.flag]}>{word.text}</span>{" "}
          </span>
        ))}
      </p>

      <dl className="grid grid-cols-3 border-t border-ink/10">
        {[
          { label: "Filler words", value: count("filler"), tone: "bg-tomato" },
          { label: "“We”, not “I”", value: count("we"), tone: "bg-sun" },
          { label: "Results with a number", value: 0, tone: "bg-pink" },
        ].map((item) => (
          <div
            key={item.label}
            className={cn(
              "flex flex-col-reverse justify-end p-4 sm:px-8 sm:py-5",
              item.tone,
            )}
          >
            <dt className="text-sm leading-tight font-medium">{item.label}</dt>
            <dd className="display text-4xl tabular-nums sm:text-5xl">{item.value}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
