import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { joinWavs, splitForSpeech, toSpeakable } from "./voice-audio";

function wav(sound: number[], statedSize = sound.length) {
  const bytes = new Uint8Array(44 + sound.length);
  bytes.set(strToU8("RIFF"), 0);
  bytes.set(strToU8("WAVEfmt "), 8);
  bytes.set(strToU8("data"), 36);
  bytes.set(sound, 44);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, 16, true);
  view.setUint32(40, statedSize, true);
  return bytes;
}

it("removes characters that speech models stumble over", () => {
  expect(
    toSpeakable("your day\u2011to\u2011day work\u2014what\u2019s  \u201Cnew\u201D?"),
  ).toBe("your day-to-day work, what's new?");
});

describe("splitForSpeech", () => {
  it("keeps short text whole and splits long text at natural pauses", () => {
    expect(splitForSpeech("Why?", 10)).toEqual(["Why?"]);
    expect(splitForSpeech("First part. Second part, and more", 22)).toEqual([
      "First part.",
      "Second part, and more",
    ]);
    expect(splitForSpeech("one two three", 8)).toEqual(["one two", "three"]);
    expect(splitForSpeech("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });
});

describe("joinWavs", () => {
  it("joins the sound and corrects placeholder sizes", () => {
    const joined = joinWavs([wav([1, 2], 0xffffffff), wav([3, 4])]);
    expect(joined).toEqual(
      (() => {
        const expected = wav([1, 2, 3, 4]);
        new DataView(expected.buffer).setUint32(4, 40, true);
        return expected;
      })(),
    );
  });

  it("returns null for anything that is not a WAV file", () => {
    expect(joinWavs([wav([1, 2]), strToU8("not a wav file")])).toBeNull();
    expect(joinWavs([])).toBeNull();
  });
});
