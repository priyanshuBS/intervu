/** Finds the real type of a recording from its first bytes. The browser's label is not trusted. */
export function detectAudioType(
  bytes: Uint8Array,
): { extension: string; mimeType: string } | null {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { extension: "webm", mimeType: "audio/webm" };
  }
  if (ascii(0, 4) === "OggS") return { extension: "ogg", mimeType: "audio/ogg" };
  if (ascii(4, 8) === "ftyp") return { extension: "mp4", mimeType: "audio/mp4" };
  return null;
}
