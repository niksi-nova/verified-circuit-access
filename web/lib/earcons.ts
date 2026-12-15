export type EarconKind = "step" | "confirm" | "error";

const FREQUENCIES: Record<EarconKind, number> = {
  step: 440,
  confirm: 660,
  error: 220,
};

let sharedContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext;
  if (!Ctor) return null;
  if (!sharedContext) sharedContext = new Ctor();
  return sharedContext;
}

/** Short Web Audio tone, no audio files. Must follow a user gesture the
 * first time (browsers suspend new AudioContexts until then). Volume is
 * 0–1; callers read the stored sound-cue volume from settings. */
export function playEarcon(kind: EarconKind, volume: number): void {
  if (volume <= 0) return;
  const context = getContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = FREQUENCIES[kind];
  oscillator.type = "sine";
  gain.gain.value = Math.min(1, Math.max(0, volume)) * 0.2;
  oscillator.connect(gain);
  gain.connect(context.destination);
  const now = context.currentTime;
  oscillator.start(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.18);
  oscillator.stop(now + 0.18);
}
