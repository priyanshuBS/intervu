import { describe, expect, it } from "vitest";
import { createSilenceDetector, loudness } from "./silence";

/** Feeds levels every 100 ms and returns the time at which the answer finished, if it did. */
function run(levels: number[]) {
  const detect = createSilenceDetector();
  for (const [index, level] of levels.entries()) {
    if (detect(level, index * 100)) return index * 100;
  }
  return null;
}
const quiet = (ms: number) => Array<number>(ms / 100).fill(0.003);
const talk = (ms: number) => Array<number>(ms / 100).fill(0.08);

describe("silence detector", () => {
  it("waits while nobody has spoken yet", () => {
    expect(run(quiet(10_000))).toBeNull();
  });

  it("finishes after a long pause that follows speech", () => {
    expect(run([...quiet(1000), ...talk(4000), ...quiet(4000)])).toBe(8000);
  });

  it("does not finish on a short pause to think", () => {
    expect(
      run([...talk(3000), ...quiet(2000), ...talk(3000), ...quiet(1000)]),
    ).toBeNull();
  });

  it("ignores a cough", () => {
    expect(run([...quiet(1000), ...talk(300), ...quiet(6000)])).toBeNull();
  });

  it("learns a noisy room", () => {
    const fan = Array<number>(30).fill(0.03);
    expect(run([...fan, ...fan])).toBeNull();
    expect(run([...fan, ...Array<number>(20).fill(0.2), ...fan, ...fan])).not.toBeNull();
  });

  it("measures loudness", () => {
    expect(loudness(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5);
    expect(loudness(new Float32Array(0))).toBe(0);
  });
});
