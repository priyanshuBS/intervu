/** Azure accepts 16 kHz mono WAV, which browsers cannot record directly. */
export const WAV_RATE = 16_000;
const HEADER_BYTES = 44;

export function encodeWav(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(HEADER_BYTES + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset: number, text: string) =>
    bytes.set(new TextEncoder().encode(text), offset);
  write(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  write(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, WAV_RATE, true);
  view.setUint32(28, WAV_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, index) =>
    view.setInt16(
      HEADER_BYTES + index * 2,
      Math.max(-1, Math.min(1, sample)) * 0x7fff,
      true,
    ),
  );
  return bytes;
}

/** The length in seconds, or null when the bytes are not in the format `encodeWav` writes. */
export function readWavSeconds(bytes: Uint8Array<ArrayBuffer>): number | null {
  if (bytes.length <= HEADER_BYTES) return null;
  const expected = encodeWav(new Float32Array((bytes.length - HEADER_BYTES) >> 1));
  if (expected.length !== bytes.length) return null;
  for (let index = 0; index < HEADER_BYTES; index++) {
    if (bytes[index] !== expected[index]) return null;
  }
  return (bytes.length - HEADER_BYTES) / 2 / WAV_RATE;
}

/** Converts a browser recording. Decoding in a 16 kHz context also resamples it. */
export async function toWav(recording: Blob): Promise<Blob> {
  const context = new OfflineAudioContext(1, 1, WAV_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  const mono = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    audio.getChannelData(channel).forEach((sample, index) => {
      mono[index] += sample / audio.numberOfChannels;
    });
  }
  return new Blob([encodeWav(mono)], { type: "audio/wav" });
}
