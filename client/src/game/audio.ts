let ctx: AudioContext;
const noise = new Map<string, AudioBuffer>();
window.addEventListener("pointerdown", () => {
  ctx ??= new AudioContext();
  void ctx.resume();
});
const tones: Record<string, number[]> = {
  boing: [735, 93, 0.33],
  bell: [950, 1370, 0.45],
  load: [80, 420, 0.32],
  spit: [670, 88, 0.16],
  wet: [300, 49, 0.23],
  eye: [490, 47, 0.28],
  heavy: [144, 28, 0.23],
  punch: [126, 41, 0.11],
  kick: [113, 37, 0.15],
  clang: [2030, 1220, 0.45],
  dash: [440, 70, 0.23],
  yell: [195, 62, 0.48],
  impact: [230, 32, 0.17],
};
export function sound(s: string) {
  if (!ctx) return;
  const [f, end, d] = tones[s] ?? [270, 85, 0.12],
    t = ctx.currentTime;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.type = s === "clang" || s === "load" ? "triangle" : "sine";
  osc.frequency.setValueAtTime(f, t).exponentialRampToValueAtTime(end, t + d);
  gain.gain.setValueAtTime(0.15, t).exponentialRampToValueAtTime(0.001, t + d);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(t + d);
  if (!["bell", "clang"].includes(s)) {
    const n = ctx.createBufferSource();
    let b = noise.get(s);
    if (!b) {
      b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate);
      const data = b.getChannelData(0);
      for (let i = 1; i < data.length; i++)
        data[i] =
          0.79 * data[i - 1] +
          (Math.random() - 0.5) * (s === "dash" ? 0.38 : 0.66);
      noise.set(s, b);
    }
    n.buffer = b;
    n.connect(gain);
    n.start();
  }
}
