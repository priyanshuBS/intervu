"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const notes = [
  {
    quote: "So, um, basically",
    title: "Three fillers before the first fact",
    detail: "Start with the result. A short pause sounds more confident than a filler.",
  },
  {
    quote: "we fixed the queries",
    title: "“We” hides your part",
    detail: "The interviewer is hiring you. Say which queries you changed, and how.",
  },
  {
    quote: "much faster",
    title: "No number to believe",
    detail: "Give the load time before and after, and say how you measured it.",
  },
];

function Blank({ children }: { children: React.ReactNode }) {
  return (
    <span className="border-b-2 border-dashed border-primary px-1 text-primary">
      {children}
    </span>
  );
}

/** An example answer whose highlights can be opened one at a time. */
export function AnswerDemo() {
  const [view, setView] = useState<"answer" | "stronger">("answer");
  const [selected, setSelected] = useState(0);
  const note = notes[selected];

  const mark = (index: number) => (
    <button
      type="button"
      aria-pressed={selected === index}
      onClick={() => setSelected(index)}
      className={cn(
        "cursor-pointer rounded-sm px-1 text-left leading-snug transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring",
        selected === index
          ? "bg-marker text-marker-foreground"
          : "bg-marker/30 hover:bg-marker/55",
      )}
    >
      {notes[index].quote}
    </button>
  );

  return (
    <section
      aria-label="Example of marked-up feedback"
      className="overflow-hidden rounded-2xl border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 sm:px-8">
        <p className="font-medium">“Tell me about a project you are proud of.”</p>
        <div className="flex rounded-lg bg-muted p-1 text-sm">
          {(["answer", "stronger"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring",
                view === option
                  ? "bg-card font-medium shadow-sm"
                  : "text-muted-foreground",
              )}
            >
              {option === "answer" ? "Example answer" : "Stronger version"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid lg:grid-cols-[1.6fr_1fr]">
        <div className="px-5 py-7 text-xl leading-loose sm:px-8 sm:text-2xl sm:leading-loose">
          {view === "answer" ? (
            <p>
              {mark(0)} there was this reporting page that took ages to load, and{" "}
              {mark(1)}. After that it was {mark(2)} and people were happy.
            </p>
          ) : (
            <p>
              Our reporting page took <Blank>seconds before</Blank> to load. I found the
              slow queries and <Blank>what you changed</Blank>, which brought it down to{" "}
              <Blank>seconds after</Blank>.
            </p>
          )}
        </div>
        <div
          aria-live="polite"
          className="border-t bg-muted/60 px-5 py-7 sm:px-8 lg:border-t-0 lg:border-l"
        >
          <p className="font-heading text-lg font-semibold">
            {view === "answer" ? note.title : "The blanks are for you"}
          </p>
          <p className="mt-2 text-muted-foreground">
            {view === "answer"
              ? note.detail
              : "Intervu never makes up numbers or experience. Where your answer lacks a fact, it asks you for it."}
          </p>
        </div>
      </div>
    </section>
  );
}
