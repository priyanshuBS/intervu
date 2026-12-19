/** Replaces typographic characters that speech models stumble over. */
export const toSpeakable = (text: string) =>
  text
    .replace(/[\u2010-\u2012]/g, "-")
    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D"]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Splits text at the most natural pause that keeps every part within `limit`. */
export function splitForSpeech(text: string, limit: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const start = rest.slice(0, limit + 1);
    const pause = [/^.*[.?!;:](?=\s)/, /^.*,(?=\s)/, /^.*(?=\s)/]
      .map((pattern) => start.match(pattern)?.[0].length ?? 0)
      .find((length) => length > 0);
    const end = pause ?? limit;
    parts.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  return rest ? [...parts, rest] : parts;
}

/** Finds the sound data in a WAV file and everything before it. Null if it is not a WAV. */
function readWav(wav: Uint8Array) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const label = (offset: number) =>
    String.fromCharCode(...wav.subarray(offset, offset + 4));
  if (wav.length < 44 || label(0) !== "RIFF" || label(8) !== "WAVE") return null;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (label(offset) === "data") {
      // Generated files can state a placeholder size, so it is limited to what is there.
      const end = Math.min(start + size, wav.length);
      return { header: wav.subarray(0, start), sound: wav.subarray(start, end) };
    }
    offset = start + size + (size % 2);
  }
  return null;
}

/** Joins WAV files of the same format and corrects the sizes in the header. */
export function joinWavs(files: Uint8Array[]): Uint8Array<ArrayBuffer> | null {
  const parsed = files.map(readWav);
  const first = parsed[0];
  if (!first || parsed.includes(null)) return null;
  const sounds = parsed.flatMap((file) => (file ? [file.sound] : []));
  const soundLength = sounds.reduce((sum, sound) => sum + sound.length, 0);

  const result = new Uint8Array(first.header.length + soundLength);
  result.set(first.header);
  let offset = first.header.length;
  for (const sound of sounds) {
    result.set(sound, offset);
    offset += sound.length;
  }
  const view = new DataView(result.buffer);
  view.setUint32(4, result.length - 8, true);
  view.setUint32(first.header.length - 4, soundLength, true);
  return result;
}
