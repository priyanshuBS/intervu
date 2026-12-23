import { describe, expect, it } from "vitest";
import { findSpeech, timeWords } from "./lip-timing";

describe("lip timing", () => {
  it("finds the speech between quiet parts", () => {
    const rate = 1000;
    const samples = new Float32Array(3000);
    for (let index = 1000; index < 2000; index++) samples[index] = Math.sin(index) * 0.5;
    const { start, end } = findSpeech(samples, rate);
    expect(start).toBeGreaterThanOrEqual(990);
    expect(start).toBeLessThanOrEqual(1010);
    expect(end).toBeGreaterThanOrEqual(1990);
    expect(end).toBeLessThanOrEqual(2020);
  });

  it("treats a silent recording as all speech, so nothing is lost", () => {
    expect(findSpeech(new Float32Array(500), 1000)).toEqual({ start: 0, end: 500 });
  });

  it("gives long words more time and pauses after full stops", () => {
    const { words, wtimes, wdurations } = timeWords(
      "Hello. Tell me about yourself.",
      100,
      2100,
    );
    expect(words).toEqual(["Hello.", "Tell", "me", "about", "yourself."]);
    expect(wtimes[0]).toBe(100);
    expect(wdurations[4]).toBeGreaterThan(wdurations[2]);
    // The pause after "Hello." is longer than the gap after "Tell".
    expect(wtimes[1] - (wtimes[0] + wdurations[0])).toBeGreaterThan(
      wtimes[2] - (wtimes[1] + wdurations[1]),
    );
    // The last word ends exactly when the speech ends.
    expect(wtimes[4] + wdurations[4]).toBeCloseTo(2100);
  });

  it("handles empty text", () => {
    expect(timeWords("  ", 0, 1000)).toEqual({ words: [], wtimes: [], wdurations: [] });
  });
});
