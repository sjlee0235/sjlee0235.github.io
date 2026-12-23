// 군주의 장부 — 소리. 음원 파일 없이 WebAudio로 그때그때 만든다 (효과음 + 낮·밤·전투 가락).
// 브라우저 규칙 때문에 첫 클릭 뒤에야 소리가 난다. 창을 숨기면 멈춘다.
const KEY = 'monarch-ledger-sound';
const set = { sfx: true, music: true };
try { Object.assign(set, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 무시 */ }
let ac = null, out = null, mus = null, timer = 0, noiseBuf = null;

const hz = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI 음 번호 → 진동수
function boot(ctx) {
  ac = ctx;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ac.destination);
  out = ac.createGain(); out.gain.value = 0.5; out.connect(comp);
  mus = ac.createGain(); mus.gain.value = 0.16; mus.connect(comp);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); let s = 12345;
  for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
}
export function unlock() {
  if (!ac) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; try { boot(new C()); } catch { return; } }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
function tone(t, n, len, o = {}) {
  const g = ac.createGain(), v = o.v ?? 0.2, os = ac.createOscillator();
  os.type = o.type || 'square'; os.frequency.setValueAtTime(hz(n), t);
  if (o.to) os.frequency.exponentialRampToValueAtTime(hz(o.to), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  os.connect(g).connect(o.bus || out); os.start(t); os.stop(t + len + 0.02);
}
function hiss(t, len, o = {}) {
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = o.kind || 'bandpass'; f.frequency.setValueAtTime(o.f || 2000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + len); f.Q.value = o.q ?? 0.8;
  g.gain.setValueAtTime(o.v ?? 0.25, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(f).connect(g).connect(o.bus || out); s.start(t, 0, len + 0.02);
}
const run = (t, notes, gap, len, o) => notes.forEach((n, i) => tone(t + i * gap, n, len, o));

const FX = {
  tap: (t) => tone(t, 76, 0.05, { v: 0.07, type: 'triangle' }),
  page: (t) => { hiss(t, 0.09, { f: 1800, f2: 4200, v: 0.12 }); hiss(t + 0.07, 0.07, { f: 3000, v: 0.08 }); },
  coin: (t) => { tone(t, 83, 0.07, { v: 0.13 }); tone(t + 0.06, 88, 0.22, { v: 0.13 }); },
  hire: (t) => { run(t, [62, 67, 71, 74], 0.06, 0.14, { v: 0.12 }); hiss(t + 0.2, 0.1, { f: 5000, v: 0.08 }); },
  star: (t) => { run(t, [74, 78, 81, 86, 90, 93], 0.055, 0.24, { v: 0.1, type: 'triangle' }); run(t + 0.33, [98, 93, 98], 0.08, 0.2, { v: 0.06 }); },
  build: (t) => { for (let i = 0; i < 3; i++) { hiss(t + i * 0.13, 0.08, { f: 420, v: 0.45 }); tone(t + i * 0.13, 43 + i * 3, 0.09, { v: 0.2, type: 'triangle' }); } run(t + 0.42, [67, 72], 0.08, 0.2, { v: 0.1 }); },
  no: (t) => { tone(t, 50, 0.1, { v: 0.12 }); tone(t + 0.1, 45, 0.16, { v: 0.12 }); },
  order: (t) => { tone(t, 62, 0.07, { v: 0.1 }); tone(t + 0.07, 69, 0.1, { v: 0.1 }); },
  quest: (t) => { run(t, [67, 72, 76], 0.08, 0.16, { v: 0.12 }); run(t + 0.26, [79, 84], 0.1, 0.34, { v: 0.12 }); },
  level: (t) => { run(t, [60, 64, 67, 72, 76, 79, 84], 0.07, 0.3, { v: 0.11 }); [60, 64, 67].forEach((n) => tone(t + 0.5, n, 0.8, { v: 0.09, type: 'triangle' })); },
  edict: (t) => { hiss(t, 0.05, { f: 300, v: 0.5 }); tone(t, 48, 0.3, { v: 0.22, type: 'triangle' }); run(t + 0.08, [72, 79, 84], 0.06, 0.4, { v: 0.09, type: 'triangle' }); },
  bell: (t) => { tone(t, 81, 0.9, { v: 0.12, type: 'sine' }); tone(t, 93, 0.5, { v: 0.05, type: 'sine' }); },
  night: (t) => { tone(t, 57, 0.9, { v: 0.12, type: 'triangle' }); tone(t + 0.25, 52, 1.1, { v: 0.12, type: 'triangle' }); },
  day: (t) => run(t, [67, 71, 74, 79], 0.1, 0.3, { v: 0.08, type: 'triangle' }),
  drum: (t) => { tone(t, 45, 0.22, { v: 0.4, type: 'sine', to: 31 }); hiss(t, 0.05, { f: 900, v: 0.25 }); },
  drumPerfect: (t) => { FX.drum(t); FX.drum(t + 0.12); run(t + 0.16, [72, 76, 79, 84], 0.05, 0.3, { v: 0.12 }); },
  march: (t) => { for (let i = 0; i < 4; i++) hiss(t + i * 0.16, 0.05, { f: 260, v: 0.2 }); },
  clash: (t) => { hiss(t, 0.07, { f: 5200, q: 3, v: 0.16 }); tone(t, 95 + Math.floor((t * 97) % 5), 0.06, { v: 0.045 }); },
  hit: (t) => { hiss(t, 0.12, { f: 500, f2: 120, v: 0.3, kind: 'lowpass' }); },
  win: (t) => { run(t, [67, 67, 67, 72], 0.11, 0.18, { v: 0.13 }); [72, 76, 79].forEach((n) => tone(t + 0.46, n, 0.6, { v: 0.08 })); },
  lose: (t) => run(t, [60, 58, 55, 48], 0.16, 0.34, { v: 0.12, type: 'triangle' }),
  fall: (t) => { hiss(t, 0.45, { f: 700, f2: 70, v: 0.5, kind: 'lowpass' }); FX.win(t + 0.25); },
  crown: (t) => { run(t, [60, 64, 67, 72, 67, 72, 76, 79, 84], 0.12, 0.4, { v: 0.12 }); [48, 60, 64, 67, 72].forEach((n) => tone(t + 1.1, n, 1.6, { v: 0.08, type: 'triangle' })); },
};
export function sfx(name) { if (set.sfx && ac && ac.state === 'running' && FX[name]) FX[name](ac.currentTime + 0.005); }

// ── 가락: 8분음표 칸마다 음 번호(0은 쉼). lead 네모파, bass 세모파, hat 잡음 ───────
const TUNES = {
  day: { bpm: 104, lead: '74 0 78 0 81 0 78 76 74 0 71 0 74 0 0 0 76 0 79 0 83 0 81 79 78 0 76 0 74 0 0 0 81 0 0 83 81 0 78 0 79 0 0 81 79 0 76 0 78 76 74 0 71 0 69 0 74 0 0 0 0 0 0 0',
    bass: '50 0 57 0 54 0 57 0 47 0 54 0 50 0 54 0 52 0 59 0 55 0 59 0 45 0 52 0 49 0 52 0 50 0 57 0 54 0 57 0 55 0 59 0 52 0 59 0 47 0 54 0 45 0 52 0 50 0 57 0 50 0 45 0', hat: 0, v: 0.2 },
  night: { bpm: 76, lead: '69 0 0 72 0 0 71 0 69 0 0 0 64 0 0 0 67 0 0 71 0 0 69 0 67 0 0 0 62 0 0 0 65 0 0 69 0 0 72 0 74 0 72 0 71 0 0 0 69 0 68 0 71 0 0 0 69 0 0 0 0 0 0 0',
    bass: '45 0 52 0 57 0 52 0 45 0 52 0 57 0 52 0 43 0 50 0 55 0 50 0 43 0 50 0 55 0 50 0 41 0 48 0 53 0 48 0 38 0 45 0 50 0 45 0 40 0 47 0 52 0 47 0 45 0 52 0 45 0 40 0', hat: 0, v: 0.17, type: 'triangle' },
  battle: { bpm: 168, lead: '69 0 69 72 0 69 74 0 72 0 71 0 69 0 67 0 69 0 69 72 0 76 0 74 72 0 74 0 71 0 0 0 77 0 77 76 0 74 0 72 74 0 72 0 71 0 69 0 68 0 71 0 74 0 76 0 77 0 76 0 74 0 71 0',
    bass: '45 45 57 45 45 57 45 57 43 43 55 43 43 55 43 55 41 41 53 41 41 53 41 53 40 40 52 40 40 52 40 52 41 41 53 41 41 53 41 53 43 43 55 43 43 55 43 55 40 40 52 40 40 52 40 52 40 40 52 40 44 44 47 47', hat: 1, v: 0.2 },
};
for (const T of Object.values(TUNES)) { T.lead = T.lead.split(' ').map(Number); T.bass = T.bass.split(' ').map(Number); }
let cur = null, step = 0, next = 0;
function playStep(T, i, t) {
  const len = 60 / T.bpm / 2, a = T.lead[i % T.lead.length], b = T.bass[i % T.bass.length];
  if (a) tone(t, a, len * 1.9, { v: T.v, type: T.type || 'square', bus: mus });
  if (b) tone(t, b, len * 1.6, { v: 0.42, type: 'triangle', bus: mus });
  if (T.hat) { hiss(t, 0.03, { f: 7000, v: i % 2 ? 0.1 : 0.2, bus: mus }); if (i % 4 === 0) tone(t, 40, 0.12, { v: 0.6, type: 'sine', to: 28, bus: mus }); }
  return len;
}
function pump() {
  if (!ac || !cur || !set.music || ac.state !== 'running' || document.hidden) return;
  if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.35) next += playStep(TUNES[cur], step++, next);
}
export function music(name) {
  if (name === cur) return;
  cur = name; step = 0; next = ac ? ac.currentTime + 0.25 : 0;
  if (!timer && name) timer = setInterval(pump, 120);
}
export const soundOn = (k) => set[k];
export function toggleSound(k) { set[k] = !set[k]; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* 무시 */ } }
// 점검용: 화면 밖 버퍼에 그려 크기를 잰다
export async function probe() {
  const res = {}, keep = [ac, out, mus, noiseBuf];
  for (const k of [...Object.keys(FX), ...Object.keys(TUNES).map((x) => `♪${x}`)]) {
    const oc = new OfflineAudioContext(1, 44100 * 3, 44100); boot(oc);
    if (k[0] === '♪') { let t = 0.02, i = 0; while (t < 2.8) t += playStep(TUNES[k.slice(1)], i++, t); } else FX[k](0.02);
    const d = (await oc.startRendering()).getChannelData(0);
    let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); res[k] = +p.toFixed(3);
  }
  [ac, out, mus, noiseBuf] = keep;
  return res;
}
