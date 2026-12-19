import { describe, expect, it } from "vitest";
import { detectAudioType } from "@/server/ai/audio-type";
import { combineSpeech, measureSpeech } from "./speech";

describe("measureSpeech", () => {
  it("calculates the pace from words and time", () => {
    const result = measureSpeech("I don't use Node.js for a well-known task", 4);
    expect(result).toEqual({ seconds: 4, wordsPerMinute: 120, fillers: [] });
    expect(measureSpeech("Yes", 1).wordsPerMinute).toBe(0);
  });

  it("counts fillers but not the same words used normally", () => {
    const { fillers } = measureSpeech(
      "Umm, I, like, built it. Uh, um, you know, it was fast. I like it, so do you know why? My summer umbrella.",
      20,
    );
    expect(fillers).toEqual([
      { word: "um", count: 2 },
      { word: "uh", count: 1 },
      { word: "you know", count: 1 },
      { word: "like", count: 1 },
    ]);
  });
});

it("weights the combined pace by time and ignores answers that were too short", () => {
  const um = { word: "um", count: 2 };
  expect(
    combineSpeech([
      { seconds: 60, wordsPerMinute: 100, fillers: [um] },
      { seconds: 30, wordsPerMinute: 160, fillers: [um] },
      { seconds: 1, wordsPerMinute: 0, fillers: [] },
    ]),
  ).toEqual({ seconds: 90, wordsPerMinute: 120, fillers: [{ word: "um", count: 4 }] });
  expect(combineSpeech([])).toBeNull();
});

it("recognises recordings by their content", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  expect(detectAudioType(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))?.extension).toBe(
    "webm",
  );
  expect(detectAudioType(bytes("OggS"))?.extension).toBe("ogg");
  expect(detectAudioType(bytes("\0\0\0 ftypM4A "))?.extension).toBe("mp4");
  expect(detectAudioType(bytes("<html></html>"))).toBeNull();
});
