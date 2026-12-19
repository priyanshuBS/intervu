"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const decks = {
  HR: [
    [
      "Tell me about yourself.",
      "Can you pick what matters, or will you read me your resume?",
    ],
    [
      "Why do you want to leave your job?",
      "Will you complain about us the same way in a year?",
    ],
    [
      "What salary are you expecting?",
      "Have you done your research, and can you say a number calmly?",
    ],
    ["Why should we hire you?", "Did you understand what this job actually needs?"],
  ],
  Behavioral: [
    [
      "Tell me about a time you failed.",
      "Do you own your mistakes, or is it always the team?",
    ],
    [
      "Describe a conflict with a colleague.",
      "Can you disagree without making it personal?",
    ],
    [
      "When did you last change your mind at work?",
      "Do you listen to evidence, or just to yourself?",
    ],
    [
      "Tell me about a deadline you missed.",
      "Did you warn people early, or hope nobody would notice?",
    ],
  ],
  Technical: [
    [
      "What is the hardest bug you have fixed?",
      "Do you debug step by step, or by guessing?",
    ],
    [
      "How would you explain an API to your grandmother?",
      "Do you understand it well enough to make it simple?",
    ],
    [
      "What would you rebuild in your last project?",
      "Can you see the weak points in your own work?",
    ],
    ["How do you know your code works?", "Do you test it, or do your users?"],
  ],
} as const;

type Deck = keyof typeof decks;
const deckNames = Object.keys(decks) as Deck[];

export function QuestionDealer() {
  const [deck, setDeck] = useState<Deck>("HR");
  const [index, setIndex] = useState(0);
  const [question, meaning] = decks[deck][index];

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Question type">
        {deckNames.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === deck}
            onClick={() => {
              setDeck(name);
              setIndex(0);
            }}
            className={cn(
              "h-11 cursor-pointer rounded-xl border-2 border-ink px-5 font-bold outline-none focus-visible:ring-4 focus-visible:ring-blue",
              name === deck ? "bg-ink text-white" : "hover:bg-ink/10",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div
        key={question}
        aria-live="polite"
        className="mt-10 min-h-72 animate-in duration-300 fade-in-0 slide-in-from-right-8 sm:min-h-80"
      >
        <p className="display max-w-5xl text-[clamp(2.25rem,6vw,5rem)]">{question}</p>
        <p className="mt-8 w-fit max-w-xl rounded-2xl rounded-tl-none bg-white px-6 py-4 text-lg">
          <span className="font-bold">What they are really asking:</span> {meaning}
        </p>
      </div>

      <Button
        size="xl"
        className="mt-8 bg-ink text-white hover:bg-ink/85"
        onClick={() => setIndex((index + 1) % decks[deck].length)}
      >
        Ask me another
      </Button>
    </div>
  );
}
