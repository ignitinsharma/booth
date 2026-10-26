let context: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!context || context.state === "closed") context = new window.AudioContext();
  return context;
}

function tone(ctx: AudioContext, frequency: number, start: number, duration: number, peak: number) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function unlockChime(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(1, 1, 22050);
  source.connect(ctx.destination);
  source.start(0);
}

export function playChime(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const play = () => {
    const now = ctx.currentTime + 0.01;
    tone(ctx, 880, now, 0.09, 0.12);
    tone(ctx, 1318.51, now + 0.1, 0.13, 0.1);
  };
  if (ctx.state === "suspended") {
    void ctx.resume().then(play).catch(() => {});
    return;
  }
  play();
}
