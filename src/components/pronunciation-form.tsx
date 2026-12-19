"use client";

import { useState } from "react";
import { Choices, fieldStyle, toChoices } from "@/components/form-fields";
import { PronunciationRecorder } from "@/components/pronunciation-recorder";
import { Label } from "@/components/ui/label";
import { type Accent, ACCENTS, MAX_TEXT, PASSAGES } from "@/lib/pronunciation";

type Source = keyof typeof PASSAGES | "own";

const SOURCES = [
  ...Object.entries(PASSAGES).map(([value, { label }]) => ({ value, label })),
  { value: "own", label: "Your own text" },
];

export function PronunciationForm({ defaultAccent }: { defaultAccent: Accent }) {
  const [source, setSource] = useState<Source>("introduction");
  const [ownText, setOwnText] = useState("");
  const [accent, setAccent] = useState(defaultAccent);
  const [busy, setBusy] = useState(false);
  const text = source === "own" ? ownText : PASSAGES[source].text;

  return (
    <div className="space-y-10">
      <div inert={busy} className={`space-y-10 ${busy ? "opacity-60" : ""}`}>
        <Choices
          legend="Accent"
          name="accent"
          choices={toChoices(ACCENTS)}
          defaultValue={accent}
          onChange={(value) => setAccent(value as Accent)}
        />
        <Choices
          legend="What do you want to read?"
          name="source"
          choices={SOURCES}
          defaultValue={source}
          onChange={(value) => setSource(value as Source)}
          columns="sm:grid-cols-2 lg:grid-cols-5"
        />
        {source === "own" && (
          <div>
            <Label htmlFor="ownText" className="mb-3 text-lg font-bold">
              Your text
            </Label>
            <textarea
              id="ownText"
              rows={3}
              maxLength={MAX_TEXT}
              value={ownText}
              onChange={(event) => setOwnText(event.target.value)}
              aria-describedby="own-text-hint"
              className={`${fieldStyle} block w-full py-3`}
            />
            <p id="own-text-hint" className="mt-2 text-muted-foreground">
              In English, up to {MAX_TEXT} characters. Write numbers as words.
            </p>
          </div>
        )}
      </div>
      <div className="space-y-5">
        {text.trim() && (
          <p className="rounded-3xl rounded-bl-none bg-card p-7 text-2xl leading-relaxed font-semibold break-words sm:p-10 sm:text-3xl sm:leading-relaxed">
            {text}
          </p>
        )}
        <PronunciationRecorder text={text} accent={accent} onBusyChange={setBusy} />
      </div>
    </div>
  );
}
