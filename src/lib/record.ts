const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export type Recording = {
  analyser: AnalyserNode;
  /** Ends the recording and returns the audio. */
  finish: () => Promise<Blob>;
  /** Ends the recording and throws the audio away. */
  cancel: () => void;
};

/** A message that tells the user what to do. */
export class MicrophoneError extends Error {}

async function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia || !("MediaRecorder" in window)) {
    throw new MicrophoneError(
      "This browser cannot record. Use a recent version, or type.",
    );
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError") {
      throw new MicrophoneError(
        "The microphone is blocked. Click the icon to the left of the web address, allow the microphone and try again.",
      );
    }
    if (name === "NotFoundError") {
      throw new MicrophoneError("No microphone was found. Connect one and try again.");
    }
    throw new MicrophoneError(
      "The microphone could not start. Close other apps that use it and try again.",
    );
  }
}

export async function startRecording(): Promise<Recording> {
  const stream = await openMicrophone();
  const context = new AudioContext();
  const release = () => {
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };

  try {
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);

    const recorder = new MediaRecorder(stream, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      // Enough for speech: three minutes stay well under the upload limit.
      audioBitsPerSecond: 32_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.start();

    return {
      analyser,
      finish: () =>
        new Promise((resolve) => {
          const done = () => {
            release();
            resolve(new Blob(chunks, { type: recorder.mimeType }));
          };
          // The recorder stops by itself when the microphone is unplugged.
          if (recorder.state === "inactive") return done();
          recorder.onstop = done;
          recorder.stop();
        }),
      cancel: () => {
        if (recorder.state !== "inactive") recorder.stop();
        release();
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}
