// The package has no types. Only what Intervu uses is declared here.
declare module "@met4citizen/talkinghead" {
  export type TalkingHeadAudio = {
    audio: AudioBuffer;
    words: string[];
    wtimes: number[];
    wdurations: number[];
  };

  export type TalkingHeadMaterial = {
    alphaTest: number;
    alphaToCoverage: boolean;
    needsUpdate: boolean;
  };

  export class TalkingHead {
    constructor(node: HTMLElement, options?: Record<string, unknown>);
    audioCtx: AudioContext;
    renderer: { toneMappingExposure: number };
    scene: { environmentIntensity: number };
    armature: {
      traverse(
        callback: (object: {
          material?: TalkingHeadMaterial | TalkingHeadMaterial[];
        }) => void,
      ): void;
    };
    lipsync: Record<string, unknown>;
    isSpeaking: boolean;
    showAvatar(
      avatar: Record<string, unknown>,
      onprogress?: ((event: ProgressEvent) => void) | null,
    ): Promise<void>;
    speakAudio(audio: TalkingHeadAudio, options?: Record<string, unknown>): void;
    speakMarker(onmarker: () => void): void;
    stopSpeaking(): void;
    makeEyeContact(ms: number): void;
    setMood(mood: string): void;
    start(): void;
    stop(): void;
    dispose(): void;
  }
}

declare module "@met4citizen/talkinghead/modules/lipsync-en.mjs" {
  export class LipsyncEn {}
}
