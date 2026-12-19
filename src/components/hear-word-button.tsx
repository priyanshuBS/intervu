"use client";

import { Volume2Icon } from "lucide-react";
import type { Accent } from "@/lib/pronunciation";
import { sayWord } from "@/lib/speak";

export function HearWordButton({ word, accent }: { word: string; accent: Accent }) {
  return (
    <button
      type="button"
      onClick={() => sayWord(word, accent)}
      aria-label={`Hear ${word}`}
      className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-white outline-none hover:bg-ink/85 focus-visible:ring-4 focus-visible:ring-ink/40"
    >
      <Volume2Icon className="size-5" aria-hidden />
    </button>
  );
}
