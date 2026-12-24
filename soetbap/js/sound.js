// 소리는 전부 즉석에서 합성한다. 음원 파일이 없다.
let A, out, noise, hum, humG, crowdG, beat, on = true, crushed;
const t0 = () => A.currentTime;
export function wake() { if (A) { A.state == 'suspended' && A.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; try { A = new X(); } catch { return; }
  const c = A.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; out = A.createGain(); out.gain.value = on ? .8 : 0; out.connect(c).connect(A.destination);
  const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
  crushed = A.createWaveShaper(); const cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 4); crushed.curve = cv; crushed.connect(out);
  const n = src(1), f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .5; crowdG = A.createGain(); crowdG.gain.value = 0; n.loop = true; n.connect(f).connect(crowdG).connect(out); n.start();
  hum = A.createOscillator(); hum.type = 'sawtooth'; const hf = A.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 700; humG = A.createGain(); humG.gain.value = 0; hum.connect(hf).connect(humG).connect(out); hum.start(); }
const src = r => { const s = A.createBufferSource(); s.buffer = noise; s.playbackRate.value = r; return s; };
const env = (g, v, a, d, t) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f, f2, v, d, type = 'sine', dl = 0, to = out) { const o = A.createOscillator(), g = A.createGain(), t = t0() + dl; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); env(g, v, .002, d, t); o.connect(g).connect(to); o.start(t); o.stop(t + d + .05); }
function hiss(f, v, d, q = .8, type = 'bandpass', dl = 0, f2) { const n = src(1), b = A.createBiquadFilter(), g = A.createGain(), t = t0() + dl; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, v, .002, d, t); n.connect(b).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + d + .05); }
const clang = (b, v, d) => [1, 1.48, 2.09, 2.76, 3.9].forEach((k, i) => tone(b * k, b * k * .985, v / (i + 1.2), d / (1 + i * .35), 'triangle'));
const ok = fn => (...a) => { if (A && on) try { fn(...a); } catch { } };
export const play = {
  hit: ok((p, big) => { tone(150, 34, .95 * p, .32 + p * .18, 'sine', 0, crushed); hiss(1900, .75 * p, .13, .5); clang(170 + Math.random() * 70, .26 * p, .5 + p * .4); if (big) { tone(75, 24, .9, .7, 'sine', .02); hiss(400, .5, .5, .5, 'lowpass'); } }),
  hurt: ok(() => { tone(105, 28, .9, .4, 'sine', 0, crushed); hiss(700, .6, .22, .6); clang(110, .22, .5); }),
  block: ok(() => { hiss(2600, .35, .09); clang(300, .22, .35); }), parry: ok(() => { clang(620, .42, 1.1); hiss(5200, .4, .16, 2); tone(80, 30, .7, .3); }),
  guard: ok(() => hiss(900, .12, .08)), warn: ok(() => { tone(880, 860, .1, .09, 'square'); tone(1175, 1150, .08, .1, 'square', .09); }),
  heat: ok(() => { hiss(5200, .5, 1.1, .7, 'highpass', 0, 1800); tone(240, 60, .3, .8, 'sawtooth'); }), rip: ok(() => { hiss(3000, .8, .5, 1.5, 'bandpass', 0, 500); clang(130, .4, 1.2); tone(90, 26, .9, .6, 'sine', 0, crushed); }), grind: ok(() => hiss(2400 + Math.random() * 1800, .16, .09, 4)),
  click: ok(() => { hiss(1800, .22, .035); tone(210, 120, .2, .06, 'square'); }), cash: ok(() => { for (let i = 0; i < 5; i++) clang(900 + i * 130 + Math.random() * 60, .07, .25); hiss(4200, .15, .2, 3); }), up: ok(() => { tone(220, 330, .2, .12, 'square'); tone(330, 495, .2, .16, 'square', .1); clang(420, .14, .5); }),
  ko: ok(() => { tone(62, 22, 1, 1.4, 'sine', 0, crushed); hiss(260, .8, 1, .4, 'lowpass'); clang(82, .5, 1.6); }), bell: ok(() => { clang(520, .32, 1.6); }), cheer: ok(v => { const g = crowdG.gain, t = t0(); g.cancelScheduledValues(t); g.setTargetAtTime(.16 * v, t, .07); g.setTargetAtTime(.035, t + .7, .7); }),
  gather: ok(d => { tone(90, 900, .16, d, 'sawtooth'); tone(180, 1500, .07, d, 'sine'); hiss(700, .12, d, 1.5, 'bandpass', 0, 5200); }), beam: ok(() => { tone(1500, 160, .4, .55, 'sawtooth', 0, crushed); tone(70, 30, .9, .6, 'sine', 0, crushed); hiss(5200, .6, .5, .6, 'highpass', 0, 1500); }),
  launch: ok(() => { for (let i = 0; i < 4; i++) hiss(900, .4, .3, .8, 'bandpass', i * .05, 3400); }), boom: ok(() => { tone(85, 24, 1, .7, 'sine', 0, crushed); hiss(500, .8, .6, .5, 'lowpass'); }),
  fever: ok(() => { tone(70, 420, .5, .5, 'sawtooth', 0, crushed); tone(48, 30, .9, .8, 'sine', .3, crushed); hiss(900, .6, .7, .6, 'bandpass', 0, 4200); clang(330, .3, .9); }), jab: ok(n => { tone(170 + n * 7, 45, .6, .12, 'sine', 0, crushed); hiss(2100, .4, .06, .6); clang(240 + n * 22, .13, .2); }), zap: ok(() => { hiss(6200, .5, .18, 3); tone(1400, 180, .25, .16, 'sawtooth'); }), card: ok(() => { hiss(3400, .3, .08, 1.5); tone(330, 660, .18, .16, 'triangle'); tone(495, 990, .14, .22, 'triangle', .08); }), coin: ok(() => { clang(1250, .1, .3); clang(1650, .09, .35); }),
  crowd: ok(v => crowdG.gain.setTargetAtTime(v, t0(), .5)), charge: ok((c, hot) => { humG.gain.setTargetAtTime(c > 0 ? .05 + c * .07 : 0, t0(), .025); hum.frequency.setTargetAtTime(52 + c * 105 + (hot ? Math.random() * 40 : 0), t0(), .02); }),
};
// 싸우는 동안 깔리는 쇠망치 리듬
export function music(go) { clearInterval(beat); beat = 0; if (!go) return; let i = 0, next = 0; beat = setInterval(() => { if (!A || !on || A.state != 'running' || document.hidden) { next = 0; return; } if (next < t0()) next = t0() + .05; while (next < t0() + .25) { const d = next - t0(), k = i++ % 16; if ([0, 6, 8, 11].includes(k)) tone(96, 36, .34, .2, 'sine', d); if (k == 4 || k == 12) { hiss(1500, .16, .13, .7, 'bandpass', d); tone(330, 320, .05, .2, 'triangle', d); } if (k % 2) hiss(7000, .035, .04, 1, 'highpass', d); if (k % 4 == 0) tone([41, 41, 49, 36.7][(i >> 4) % 4], 40, .15, .3, 'sawtooth', d); next += .142; } }, 90); }
export function mute(m) { on = !m; if (A) out.gain.value = on ? .8 : 0; }
