// 3D 화면: 장면 세 개(투기장, 정비소, 건물 단면), 로봇 자세, 타격 효과, 카메라
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAPass} from 'three/addons/postprocessing/FXAAPass.js';
import {bot, weld, paint, steel, dark, glow, M, B, C, rng, partNode, coarse, plain, halo} from './bot.js';
import {V, env, spot, cone, concrete, fence, chain, truss, lamp, person, crowd, neon, wreck, tires, drum, mirror} from './props.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rnd = (a, b) => a + Math.random() * (b - a);
let R3, comp, bloom, pass, W = 1, H = 1, q = { lv: 0, pr: 1.5, shadow: 1 }, slow = 0, grade, rt;
const cam = new THREE.PerspectiveCamera(40, 1, .1, 120), look = V(0, 3, 0), camTo = V(0, 5, 15), lookTo = V(0, 3, 0), inset = { x: 0, y: 0, tx: 0, ty: 0 };
let fovTo = 40, camK = 5, shake = 0, punch = 0;
export const S = { mode: 'home', me: null, foe: null };
const scenes = {}, ar = {}, home = {}, shop = {};

/* ---------- 자세 ---------- */
// 팔: [앞뒤, 바깥, 비틀기, 팔꿈치]
const POSE = {
  idle: { b: [.16, 0, 0], R: [-.62, .16, 0, -1.45], L: [-.62, .16, 0, -1.45], h: [-.05, 0, 0], l: [-.42, .55], r: [.2, .32], k: 7 },
  roar: { b: [-.3, 0, 0], R: [.45, .75, 0, -1.2], L: [.45, .75, 0, -1.2], h: [-.3, 0, 0], l: [-.5, .7], r: [-.2, .6], z: -.35, k: 8 },
  blast: { b: [.42, 0, 0], R: [.6, .6, 0, -.6], L: [.6, .6, 0, -.6], h: [-.25, 0, 0], l: [-.7, .8], r: [.4, .35], z: .35, k: 26 },
  guard: { b: [.3, 0, 0], R: [-1.5, -.18, .25, -1.75], L: [-1.5, -.18, -.25, -1.75], h: [.25, 0, 0], l: [-.6, .8], r: [.1, .5], k: 26 },
  hit: { b: [-.38, .2, .1], R: [-.2, .5, 0, -.7], L: [-.2, .5, 0, -.7], h: [-.4, .2, .1], l: [-.2, .4], r: [-.35, .6], z: -.55, k: 20 },
  stun: { b: [.5, 0, .08], R: [-.1, .2, 0, -.2], L: [-.1, .2, 0, -.2], h: [.5, 0, .2], l: [-.5, .8], r: [-.2, .6], k: 7 },
  ko: { b: [-.2, .1, .06], R: [.12, .34, 0, -.35], L: [-.05, .42, 0, -.55], h: [.55, .2, .26], l: [-1.5, .32], r: [-1.4, .12], y: -1.52, sit: 1, k: 6 },
  stand: { b: [.05, 0, 0], R: [-.1, .2, 0, -.32], L: [-.1, .24, 0, -.36], h: [.1, -.05, 0], l: [-.1, .18], r: [-.04, .16], k: 5 },
  win: { b: [-.12, .1, 0], R: [-2.7, .25, 0, -.35], L: [-.2, .4, 0, -1.2], h: [-.25, 0, 0], l: [-.1, .18], r: [-.04, .16], k: 7 },
};
const swing = (id, side, c, hit) => { // 장전과 타격 자세. 무기마다 휘두르는 길이 다르다
  const s = side == 'armR' ? -1 : 1, arm = hit ? (id == 'hammer' ? [-1.18, -.05, 0, -.12] : id == 'saw' ? [-1.35, -.25, 0, -.35] : [-1.55, -.06, 0, -.06])
    : id == 'hammer' ? [-.6 - 2.1 * c, .18, 0, -1.3 + .3 * c] : id == 'saw' ? [-.7, .2 + 1.1 * c, 0, -1.3 + .5 * c] : [-.62 + .75 * c, .16 + .3 * c, 0, -1.45 - .6 * c], rest = hit ? [-.3, .3, 0, -1.7] : [-.85, .1, 0, -1.6];
  return { b: hit ? [.34, -s * .62, 0] : [.12 - .16 * c, s * .75 * c, 0], [s < 0 ? 'R' : 'L']: arm, [s < 0 ? 'L' : 'R']: rest, h: [0, (hit ? s * .5 : -s * .6 * c), 0], l: hit ? [-.75, .8] : [-.42 - .15 * c, .6 + .2 * c], r: hit ? [.45, .35] : [.25, .35 + .15 * c], z: hit ? 1.75 : -.35 * c, k: hit ? 34 : 13 };
};
const r0 = a => { const z = a.J.root.position.z, d = z - (a.lz ?? z); a.lz = z; return d * Math.cos(a.ry); };
class Actor {
  constructor(J, x, z, ry, sc = 1) { this.J = J; this.p = V(x, 0, z); this.ry = ry; this.sc = sc; this.pose = POSE.idle; this.t = Math.random() * 9; this.hold = 0; this.next = 'idle'; this.z = 0; this.y = 0; this.lost = {}; J.root.scale.setScalar(sc); J.root.position.copy(this.p); J.root.rotation.y = ry; this.v = {}; }
  set(p, hold = 0, next) { this.pose = typeof p == 'string' ? POSE[p] : p; this.hold = hold; this.next = next || 'idle'; }
  tick(dt) {
    const J = this.J, P = this.pose, k = P.k; this.t += dt; if (this.hold > 0 && (this.hold -= dt) <= 0) this.set(this.next);
    const j = (o, a, v) => o.rotation[a] = damp(o.rotation[a], v, k, dt), br = Math.sin(this.t * 2.2) * .025;
    j(J.body, 'x', P.b[0] + br); j(J.body, 'y', P.b[1]); j(J.body, 'z', P.b[2]); j(J.head, 'x', P.h[0]); j(J.head, 'y', P.h[1]); j(J.head, 'z', P.h[2]);
    for (const [n, a] of [['armR', P.R], ['armL', P.L]]) { const A = J[n]; if (this.lost[n]) continue; j(A.sh, 'x', a[0] - br * 1.5); j(A.sh, 'z', A.s * a[1]); j(A.sh, 'y', a[2]); j(A.el, 'x', a[3]); }
    if (J.base) { const d = r0(this); for (const o of J.roll) o.rotation.x += d * 1.3; j(J.base, 'z', P.sit ? .1 : 0); } else for (const [L, a, out] of [[J.legL, P.l, .14], [J.legR, P.r, .14]]) { j(L.h, 'x', a[0]); j(L.k, 'x', a[1]); j(L.h, 'z', L.s * (P.sit ? .26 : out)); L.f.rotation.x = P.sit ? damp(L.f.rotation.x, .1, k, dt) : -(L.h.rotation.x + L.k.rotation.x); L.f.rotation.z = -L.h.rotation.z; }
    const len = L => .9 * Math.cos(L.h.rotation.x) + .86 * Math.cos(L.h.rotation.x + L.k.rotation.x) + .16;
    this.y = damp(this.y, J.base ? (P.sit ? -.28 : Math.sin(this.t * 2.2) * .02) : P.y ?? Math.max(len(J.legL), len(J.legR)) - 1.92, P.sit ? 7 : 30, dt); this.z = damp(this.z, P.z || 0, k, dt);
    const r = J.root; r.rotation.y = damp(r.rotation.y, this.ry, 6, dt); r.position.set(damp(r.position.x, this.p.x + Math.sin(this.ry) * this.z, 40, dt), this.y * this.sc + (this.gy || 0), damp(r.position.z, this.p.z + Math.cos(this.ry) * this.z, 40, dt));
    for (const o of J.spin) o.rotation.z += dt * (this.spin ?? 7); J.eye.emissiveIntensity = damp(J.eye.emissiveIntensity, this.eyeI ?? 8, 14, dt);
  }
  snap(p) { this.set(p); const k = this.pose; this.pose = { ...k, k: 999 }; this.tick(.1); this.pose = k; }
}
export const swingPose = swing;

/* ---------- 불꽃, 연기, 파편 ---------- */
const NS = coarse ? 170 : 420, sp = [...Array(NS)].map(() => ({ l: 0, p: V(0, -9, 0), v: V(0, 0, 0), w: .02 })); let spi = 0, sparkM, live = 1; const smoke = [], debris = [], O = new THREE.Object3D();
export function sparks(p, dir, n, speed = 9, col = '#ff9a3a') { const c = new THREE.Color(col).multiplyScalar(5); live = 1; if (coarse) n = Math.ceil(n * .55); for (let i = 0; i < n; i++) { const s = sp[spi = (spi + 1) % NS]; s.p.copy(p); s.v.set(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)).normalize().multiplyScalar(.9).add(dir).normalize().multiplyScalar(speed * rnd(.35, 1.25)); s.m = s.l = rnd(.25, .8); s.w = rnd(.012, .032); sparkM.setColorAt(spi, c); } sparkM.instanceColor.needsUpdate = true; }
// 특수 공격 그림: 광선, 기 모으는 빛, 충격파, 날아오는 미사일
const shotsFx = []; let orb, ringFx;
const flat = (c, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(coarse ? 1.6 : 4), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
export function beam(a, b, col = '#ff3a2a', dur = .5, w = .2) { const g = new THREE.Group(), l = a.distanceTo(b); for (const [r, c, o] of [[w, col, .55], [w * .45, '#ffffff', .95]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14, 1, true), flat(c, o)); g.add(m); } g.position.copy(a).lerp(b, .5); g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); ar.s.add(g); shotsFx.push({ o: g, l: dur, m: dur, kind: 'beam', b: b.clone(), col }); }
export function gather(p, k, col) { if (!orb) { orb = halo('#ffffff', 1, 0, 0, 0, 1); { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, a] of [[0, 1], [.16, 1], [.3, .72], [.55, .5], [.8, .24], [1, 0]]) q.addColorStop(s, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); orb.material.map = new THREE.CanvasTexture(c); } ar.s.add(orb); } orb.visible = k > 0; if (!(k > 0)) return; orb.position.copy(p); orb.material.color.set(col).multiplyScalar(1 + k * 1.6); orb.scale.setScalar((.5 + k * 3) * (1 + Math.sin(performance.now() * .05) * .1)); orb.material.opacity = Math.min(1, .3 + k); ar.flash.color.set(col); ar.flash.position.copy(p).add(V(0, 0, 1)); ar.flash.intensity = k * 60; if (Math.random() < .3 + k * .5) { const d = V(rnd(-1, 1), rnd(-.7, 1), rnd(-.2, 1)).normalize(); sparks(p.clone().addScaledVector(d, 1.9), d.multiplyScalar(-1), 1, 8, col); } }
export function shock(p, col = '#ffb070', k = 1) { const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48), flat(col, .8)); m.rotation.x = -Math.PI / 2; m.position.set(p.x, .08, p.z); ar.s.add(m); shotsFx.push({ o: m, l: .6, m: .6, kind: 'ring', w: k }); }
export function missiles(a, b, dur = .3) { for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.1, .42, 8), i % 2 ? steel : dark), s = a[i % a.length].clone().add(V(rnd(-.25, .25), rnd(0, .3), .3)), c = s.clone().lerp(b, .45).add(V(rnd(-1.6, 1.6), rnd(1, 2.6), 0)); m.position.copy(s); ar.s.add(m); shotsFx.push({ o: m, l: dur + i * .035, m: dur + i * .035, kind: 'missile', a: s, c, b: b.clone().add(V(rnd(-.5, .5), rnd(-.6, .6), 0)) }); } }
function specialFx(dt) { for (let i = shotsFx.length - 1; i >= 0; i--) { const s = shotsFx[i], o = s.o; s.l -= dt; const k = Math.max(0, s.l / s.m); if (s.kind == 'beam') { const w = Math.min(1, k * 2.2) * (1 + rnd(-.18, .18)); o.scale.set(w, 1, w); if (Math.random() < .7) sparks(s.b, V(rnd(-.4, .4), .6, rnd(-.6, .6)), 4, 9, s.col); } else if (s.kind == 'ring') { o.scale.setScalar((1 + (1 - k) * 8) * s.w); o.material.opacity = k * .8; } else if (s.kind == 'slash') { o.scale.setScalar(1 + (1 - k) * .35); o.material.opacity = k * .9; } else if (s.kind == 'bolt') o.position.copy(s.a).lerp(s.b, 1 - k); else if (s.kind == 'mark') o.material.opacity = Math.min(1, k * 2) * .8; else { const t = 1 - k, q = 1 - t; const p = V(0, 0, 0).addScaledVector(s.a, q * q).addScaledVector(s.c, 2 * q * t).addScaledVector(s.b, t * t); o.quaternion.setFromUnitVectors(V(0, 1, 0), p.clone().sub(o.position).normalize()); o.position.copy(p); if (Math.random() < .5) puff(p, 1, .5, '#c9c2b8', .35); } if (s.l <= 0) { if (s.kind == 'missile') { puff(s.b, 2, 1.3, '#ff9a50', .5); sparks(s.b, V(0, .6, .2), 12, 9); } o.removeFromParent(); o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (s.kind != 'missile') m.material.dispose(); } }); shotsFx.splice(i, 1); } } }
export const clearShots = () => { gather(null, 0); for (const s of shotsFx) s.o.removeFromParent(); shotsFx.length = 0; };
export function puff(p, n, size, col, o = .3) { for (const s of smoke) { if (!n) break; if (s.l > 0) continue; n--; s.l = s.m = rnd(.6, 1.3); s.o = o; s.sz = size * rnd(.6, 1.2); s.s.material.color.set(col); s.s.position.copy(p).add(V(rnd(-.3, .3), rnd(-.2, .3), rnd(-.3, .3))); s.v = V(rnd(-.6, .6), rnd(.3, 1.2), rnd(-.3, .6)); } }
export function chunks(p, n, col) { for (const d of debris) { if (!n) break; if (d.l > 0) continue; n--; d.l = 2.2; d.m.visible = true; d.m.material = n % 2 ? steel : paint(col, { seed: 11, wear: 1.1 }); d.m.position.copy(p); d.v = V(rnd(-4, 4), rnd(2, 7), rnd(-2, 5)); d.r = V(rnd(-9, 9), rnd(-9, 9), 0); } }
function fx(dt) {
  specialFx(dt);
  if (live) { let any = 0; sp.forEach((s, i) => { if (s.l > 0) { any = 1; s.l -= dt; s.v.y -= 16 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .03) { s.p.y = .03; s.v.y *= -.35; s.v.x *= .6; s.v.z *= .6; } O.position.copy(s.p); O.lookAt(s.p.x + s.v.x, s.p.y + s.v.y, s.p.z + s.v.z); const k = Math.max(0, s.l / s.m); O.scale.set(s.w * k, s.w * k, Math.min(.7, s.v.length() * .045) * k + .001); } else { O.position.set(0, -9, 0); O.scale.setScalar(.0001); } O.updateMatrix(); sparkM.setMatrixAt(i, O.matrix); }); sparkM.instanceMatrix.needsUpdate = true; live = any; }
  for (const s of smoke) { s.l = Math.max(0, s.l - dt); s.s.visible = s.l > 0; if (s.l > 0) { const k = 1 - s.l / s.m; s.s.position.addScaledVector(s.v, dt); s.s.scale.setScalar(s.sz * (.5 + k)); s.s.material.opacity = s.o * (1 - k) * Math.min(1, k * 8); } }
  for (const d of debris) if (d.l > 0) { d.l -= dt; if (d.l <= 0 && !d.keep) { d.m.visible = false; continue; } d.v.y -= 18 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.r.x * dt; d.m.rotation.y += d.r.y * dt; if (d.m.position.y < .06) { d.m.position.y = .06; d.v.y *= -.3; d.v.x *= .5; d.v.z *= .5; d.r.multiplyScalar(.4); } }
  for (const f of ar.loose) { f.v.y -= 17 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += f.r * dt; f.o.rotation.z += f.r * .5 * dt; const g = f.g; if (f.o.position.y < g) { f.o.position.y = g; f.v.y *= -.28; f.v.x *= .55; f.v.z *= .55; f.r *= .35; } }
  if (coarse && S.mode == 'greed') { ar.flash.color.set('#ff3010'); ar.flash.position.set(1.4, 5.6, -3.2); ar.flash.intensity = damp(ar.flash.intensity, 120, 4, dt); } else ar.flash.intensity = damp(ar.flash.intensity, 0, 13, dt);
}

/* ---------- 장면 만들기 ---------- */
const mk = (bg, fog, k) => { const s = new THREE.Scene(); s.background = new THREE.Color(bg); s.fog = new THREE.FogExp2(bg, fog); env(R3, s, k); return s; };
const pillar = (g, x, z, n) => { g.add(M(new THREE.BoxGeometry(1.3, 10, 1.3), ar.wall, x, 5, z), M(B(1.36, 1.1, 1.36, .03), paint('#c8901a', { seed: 9, decal: 'stripe' }), x, .8, z)); };
function buildArena() {
  const s = scenes.arena = mk('#07090c', .021, .5), R = rng(5), st = new THREE.Group(); ar.s = s; ar.wall = concrete(1, 0, 17); s.add(M(new THREE.PlaneGeometry(60, 60), concrete(6, 1, 4, 1), 0, 0, 0, -Math.PI / 2)); ar.floor = s.children.at(-1);
  fence(st, R, 19, -7, 4.2); truss(st, 9.6, -5); for (const x of [-3, .4, 3.8]) lamp(st, x, 9.6, -4.8, x > 3 ? '#cfe9ff' : '#ffe2b8'); for (const x of [-9, 9]) { pillar(st, x, -3); pillar(st, x, 5); pillar(st, x * 1.25, -10); }
  const white = new THREE.MeshStandardMaterial({ color: '#a9a596', roughness: .9, transparent: true, opacity: .5, depthWrite: false }); for (let i = -3; i < 4; i++) st.add(M(new THREE.PlaneGeometry(.13, 5), white, i * 3.1 + 1.5, .012, -1, -Math.PI / 2)); st.add(M(new THREE.PlaneGeometry(22, .13), white, 0, .012, 1.6, -Math.PI / 2));
  // 천장 배관과 형광등, 뒷벽, 폐차와 드럼통
  const rf = ar.roof = new THREE.Group();
  rf.add(M(new THREE.BoxGeometry(60, .6, 40), ar.wall, 0, 11.6, -4), M(new THREE.BoxGeometry(60, 12, .5), ar.wall, 0, 6, -19)); for (let i = 0; i < 5; i++) rf.add(M(B(40, .7, .5, .05), ar.wall, 0, 11, -15 + i * 4.4)); for (let i = 0; i < 4; i++) rf.add(M(C(.16, .16, 40, 12), i % 2 ? steel : paint('#7a1712', { seed: 11, wear: 1.1 }), 0, 10.6 - i * .1, -8 - i * .5, 0, 0, Math.PI / 2));
  for (const x of [-7, 0, 7]) rf.add(M(B(3, .08, .16, .02), glow('#cfe6ff', 5), x, 10.2, -13));
  weld(rf); s.add(rf);
  wreck(st, -12.5, 1.5, .5, '#4a5a4c'); wreck(st, 12.2, 1, 2.5, '#6b3a22'); tires(st, -8, -4.6, 4); tires(st, 7.4, -5.2, 3); drum(st, 8.3, -4.9, '#2f4a63'); drum(st, -7.1, -5.5, '#8a3a18'); drum(st, -6.2, -5.9, '#c8901a');
  const sg = neon('쇳밥', '#ff5a1a', 6.4, 3, 1.9); sg.position.set(-8, 7.4, -16.5); s.add(sg); const s2 = neon('지하 투기장', '#59c8ff', 6, 1.4, 1.6); s2.position.set(8, 7.2, -16.5); s.add(s2); ar.neon = [sg, s2]; ar.sets = [s2];
  weld(st); s.add(st); { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rnd(-10, 10), rnd(.3, 9), rnd(-7, 7)], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); ar.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd9a8', size: .035, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); s.add(ar.dust); }
  ar.crowd = crowd(s, R, coarse ? { r0: 11, rows: 5, n: 30, a0: -.95, a1: .95, phones: .12 } : { r0: 11, rows: 6, n: 40, phones: .12 });
  const l = ar.l = { key: spot(s, '#ffe0b5', 480, V(-4, 10, 8), V(.2, 1.8, -1), .46), cool: spot(s, '#9fd0ee', 380, V(5.5, 8.4, -5), V(0, 2, 0), .55, 0), rim: spot(s, '#ff6a2a', 240, V(-7, 6, -5), V(-.5, 2, 0), .55, 0), crowd: spot(s, '#7fa9c4', 800, V(0, 10, 0), V(0, 1.5, -13), .95, 0), red: spot(s, '#ff4a18', 0, V(0, 8.5, -12), V(0, 3.4, -1), .8, 0) };
  if (coarse) { for (const k of ['crowd', 'red']) { s.remove(l[k], l[k].target); delete l[k]; } s.traverse(o => { if (o.isInstancedMesh && o.material.isMeshStandardMaterial && o.material.emissiveIntensity == 1) o.material.color.set('#c9d6e0'); }); s.add(ar.hemi = new THREE.HemisphereLight('#7fa6c0', '#2a1c12', 2.6)); }
  ar.to = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.intensity])); cone(s, V(-3, 9.6, -4.8), V(-1.2, 0, -1.5), 3, '#ffd9a5', .14); cone(s, V(3.8, 9.6, -4.8), V(1.6, 0, -1.5), 3, '#a8d6f2', .12);
  ar.flash = new THREE.PointLight('#ff9340', 0, 13, 1.6); s.add(ar.flash); ar.loose = [];
  sparkM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), NS); sparkM.frustumCulled = false; for (let i = 0; i < NS; i++) sparkM.setColorAt(i, new THREE.Color(1, 1, 1)); s.add(sparkM);
  const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(.5, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(k);
  for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); m.visible = false; s.add(m); smoke.push({ s: m, l: 0 }); }
  for (let i = 0; i < 22; i++) { const m = M(B(rnd(.12, .4), .07, rnd(.12, .3), .02), steel); m.visible = false; s.add(m); debris.push({ m, l: 0 }); }
}
// 구역마다 하늘, 조명 색, 배경 구조물을 바꾼다. 구조물은 처음 갈 때 한 번만 만든다
const LOOK = [
  { bg: '#07090c', fog: .021, key: '#ffe0b5', cool: '#9fd0ee', rim: '#ff6a2a', hemi: '#7fa6c0', roof: 1 },
  { bg: '#1a1410', fog: .017, key: '#ffd090', cool: '#c9b48a', rim: '#ff8a2a', hemi: '#b39a72', sign: ['폐차장', '#ffb02a'] },
  { bg: '#1c0905', fog: .024, key: '#ffb070', cool: '#ff8a4a', rim: '#ff3a10', hemi: '#c0704a', roof: 1, sign: ['제철소', '#ff4a18'] },
  { bg: '#06141a', fog: .022, key: '#dff2ea', cool: '#5fd0e0', rim: '#3aa0c0', hemi: '#5fa8b0', sign: ['부두', '#4fe0d0'] },
  { bg: '#0c0f22', fog: .013, key: '#eaf0ff', cool: '#8fa0ff', rim: '#c060ff', hemi: '#8a94d0', sign: ['마천루', '#b08aff'] },
];
import { BANDS } from './deep.js'; for (const b of BANDS) LOOK.push({ ...b.look, roof: b.z == 0 || b.z == 2, set: b.z, sign: LOOK[b.z].sign }); // 5번부터는 끝없는 지하의 열 구간
let zoneNow = 0;
function zoneSet(z) {
  if (ar.sets[z]) return ar.sets[z]; const g = new THREE.Group(), R = rng(60 + z), P = (c, x = {}) => paint(c, { seed: 11, wear: 1.3, ...x });
  if (z == 1) { for (const [x, zz, n] of [[-10, -11, 5], [-4.6, -14, 4], [9.5, -12, 5], [4.6, -15, 3]]) for (let i = 0; i < n; i++) { wreck(g, x + (R() - .5) * .8, zz, R() * .5 - .25 + (i % 2 ? 3.1 : 0), ['#6b3a22', '#4a5a4c', '#7a1712', '#3f6076'][(i + n) % 4]); g.children.at(-1).position.y = i * 1.35; } const y = P('#c8901a', { decal: 'stripe' }); g.add(M(B(.8, 14, .8, .05), y, 7, 7, -16), M(B(15, .7, .7, .05), y, .5, 13.6, -16), M(C(.05, .05, 5), dark, -3, 11, -16), M(C(1.3, 1.3, .5, 20), dark, -3, 8.4, -16)); }
  if (z == 2) { const hot = glow('#ff5a12', 5), br = P('#3a2a24'); g.add(M(C(3.4, 4.2, 9, 24), br, 0, 4.5, -17), M(C(1.5, 1.5, .4, 24), hot, 0, 2.6, -12.95, Math.PI / 2), M(new THREE.TorusGeometry(1.7, .28, 10, 24), steel, 0, 2.6, -12.9)); for (const x of [-7.2, 7.2]) { g.add(M(B(1.1, .06, 14, .02), hot, x, .06, -5), M(B(.3, .34, 14, .03), dark, x - .75, .17, -5), M(B(.3, .34, 14, .03), dark, x + .75, .17, -5), M(C(1.5, 1.1, 2, 20), P('#5a5f66'), x, 5.6, -12), M(C(1.35, 1.35, .1, 20), hot, x, 6.6, -12), M(C(.13, .13, 4.4), hot, x, 2.6, -12)); } for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(3.7 + i * .1, .12, 8, 28), steel, 0, 7.4 - i * 1.9, -17, Math.PI / 2)); }
  if (z == 3) { const cs = ['#b5541c', '#2f5f73', '#7a1712', '#56786a', '#c8901a']; for (let i = 0; i < 13; i++) { const x = -13.5 + (i % 5) * 6.6 + (i > 9 ? 3 : 0), y = 1.3 + (i / 5 | 0) * 2.65; g.add(M(B(6, 2.6, 2.6, .05), P(cs[(i * 3) % 5]), x, y, -14.5 - (i % 2) * .5)); for (let k = 0; k < 7; k++) g.add(M(B(.1, 2.2, .1, .01), dark, x - 2.6 + k * .86, y, -13.15 - (i % 2) * .5)); } const o = P('#b5541c'); for (const x of [-12, 12]) g.add(M(B(.9, 15, .9, .05), o, x, 7.5, -18)); g.add(M(B(27, 1, 1, .05), o, 0, 14.6, -18), M(C(.06, .06, 6), dark, 4, 11.4, -17.6), M(B(2.2, .5, 1.4, .05), dark, 4, 8.4, -17.6)); for (const x of [-6.4, 6.6]) g.add(M(C(.45, .55, 1, 16), dark, x, .5, -4.6), M(C(.62, .62, .2, 16), steel, x, 1, -4.6)); }
  if (z == 4) { const sky = new THREE.MeshStandardMaterial({ color: '#0b0e1a', roughness: 1 }), w = [glow('#ffd9a0', 1.6), glow('#a8c0ff', 1.5), glow('#e0a0ff', 1.4)]; for (let i = 0; i < 17; i++) { const x = -26 + i * 3.3, h = 7 + R() * 13, d = -22 - R() * 8; g.add(M(new THREE.BoxGeometry(2.9, h, 2), sky, x, h / 2 - 1, d)); for (let a = 0; a < 5; a++) for (let b = 0; b < h / .8 - 2; b++) if (R() > .58) g.add(M(new THREE.PlaneGeometry(.3, .42), w[R() * 3 | 0], x - 1.1 + a * .55, b * .8 + .4, d + 1.02)); } const e = glow('#c060ff', 6); for (const x of [-9, 9]) g.add(M(B(.12, .12, 20, .02), e, x, .1, -4), M(C(.09, .12, 11), steel, x, 5.5, -9), M(new THREE.SphereGeometry(.2, 12, 8), glow('#ff2a1c', 9), x, 11.1, -9)); g.add(M(C(4.4, 4.4, .05, 48), P('#2a2f3a'), 0, .012, -.6), M(new THREE.TorusGeometry(4.4, .05, 8, 64), e, 0, .05, -.6, Math.PI / 2)); }
  weld(g); g.traverse(o => o.castShadow = false); const L = LOOK[z]; if (L.sign) { const n = neon(...L.sign, L.sign[0].length > 2 ? 6 : 4.4, 1.9, 1.7); n.position.set(8, 7.6, -11.6); g.add(n); } ar.s.add(g); return ar.sets[z] = g;
}
export function zone(z) {
  if (z === zoneNow) return; zoneNow = z; const L = LOOK[z], s = ar.s, k0 = L.set ?? z; zoneSet(k0); ar.sets.forEach((g, i) => g && (g.visible = i == k0)); ar.roof.visible = !!L.roof; s.background.set(L.bg); s.fog.color.set(L.bg); s.fog.density = L.fog; for (const k of ['key', 'cool', 'rim']) ar.l[k].color.set(L[k]); ar.hemi && ar.hemi.color.set(L.hemi);
}
function buildShop() {
  const s = scenes.shop = mk('#0a0b0d', .018, .5), st = new THREE.Group(), w = concrete(3, 0, 17); w.envMapIntensity = .3; s.add(shop.floor = M(new THREE.PlaneGeometry(40, 40), concrete(5, 1, 9, 1), 0, 0, 0, -Math.PI / 2)); st.add(M(new THREE.PlaneGeometry(34, 16), w, 0, 8, -4.6)); for (let i = 0; i < 3; i++) st.add(M(B(13, .1, .6, .03), dark, 0, 3.1 + i * 1.6, -4.25));
  drum(st, -4.9, -2.6, '#2f4a63'); drum(st, 5, -2.9, '#8a3a18'); tires(st, 4.4, -1.4, 3); { const n = neon('정비소', '#ff7a2a', 2.6, .95, 1.8); n.position.set(0, 6.55, -4.0); s.add(n); }
  const ids = ['claw', 'drill', 'saw', 'flame', 'piston', 'hook'], cols = ['#a3a8ad', '#3f6076', '#b98a1e', '#7a1712', '#77736a']; for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const J = bot({ parts: { armR: { id: ids[(i * 2 + j) % 6], color: cols[(i + j) % 5] }, armL: { id: 'fist' }, head: { id: 'visor' }, body: { id: 'plate' } } }), a = J.armR.sh; a.removeFromParent(); a.scale.setScalar(.52); a.position.set(-5 + j * 1.66, 4.05 + i * 1.6, -4.05); a.rotation.set(0, (j % 3 - 1) * .5, 0); s.add(a); }
  st.add(M(C(2.2, 2.35, .38, 40), dark, 0, .2, 0), M(new THREE.TorusGeometry(2.22, .035, 8, 60), glow('#ff7a22', 7), 0, .4, 0, Math.PI / 2)); for (const x of [-3.4, 3.4]) st.add(M(B(.3, 7.8, .3, .03), paint('#c8901a', { seed: 9 }), x, 3.9, -2.2)); st.add(M(B(7.4, .4, .4, .04), paint('#c8901a', { seed: 9, decal: 'stripe' }), 0, 7.7, -2.2)); for (const x of [-.7, .7]) chain(st, x, -.9, 5.1, 7.7); for (const x of [-2.4, 2.4]) st.add(M(B(2.6, .08, .14, .03), glow('#d9efff', 7), x, 8.3, -1));
  const R = rng(3); for (let i = 0; i < 12; i++) st.add(M(B(.3 + R() * .5, .25 + R() * .4, .3 + R() * .4, .04), [steel, dark, paint('#7a1712', { seed: 11, wear: 1.1 })][i % 3], (i % 2 ? 1 : -1) * (2.9 + R() * 2), .2, R() * 3 - 1, 0, R() * 3)); weld(st); s.add(st);
  spot(s, '#ffe2bd', 400, V(-4, 8.5, 6), V(0, 2.2, 0), .42); spot(s, '#8cc7ee', 330, V(5, 7, -2.5), V(0, 2.5, 0), .5, 0); spot(s, '#ffbf85', 260, V(0, 9, 1), V(0, 4, -5), .9, 0);
}
function buildHome() {
  const s = scenes.home = mk('#0b0e12', 0, .55), R = rng(31), g = new THREE.Group(), cw = concrete(1.6, 0, 17), cf = concrete(2, 1, 9); s.fog = null;
  const room = (y, h, w = 9) => { g.add(M(new THREE.BoxGeometry(w, .35, 7), cf, 0, y - .18, 0), M(new THREE.BoxGeometry(w, h, .3), cw, 0, y + h / 2, -3.4), M(new THREE.BoxGeometry(.3, h, 7), cw, -w / 2, y + h / 2, 0)); for (let i = 0; i < 4; i++) g.add(M(C(.09, .09, w), i % 2 ? steel : paint('#7a1712', { seed: 11, wear: 1.1 }), 0, y + h - .4 - i * .24, -3.1, 0, 0, Math.PI / 2)); };
  room(0, 6.4); room(7, 4.1); room(-5.2, 4.6); g.add(M(new THREE.BoxGeometry(9.4, .4, 7.2), dark, 0, 11.3, 0), M(C(2.7, 2.8, .3, 8), dark, .2, .15, .2), M(new THREE.TorusGeometry(2.66, .05, 8, 8), glow('#ff6a1a', 7), .2, .33, .2, Math.PI / 2, 0, Math.PI / 8)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; g.add(M(C(.05, .05, 1.9), steel, .2 + Math.cos(a) * 2.6, 1.2, .2 + Math.sin(a) * 2.6)); }
  const red = paint('#7a1712', { seed: 11, wear: 1.1 }), ye = paint('#c8901a', { seed: 9, decal: 'stripe' }); g.add(M(B(4.2, 1.05, .7, .05), red, 1.4, 7.55, -1.2), M(B(4.4, .1, .95, .03), steel, 1.4, 8.12, -1.2), M(B(4, .08, .4, .02), dark, 1.4, 9, -3), M(B(4, .05, .05, .01), glow('#ff8b3a', 6), 1.4, 8.95, -2.8), M(B(1.5, 2.2, .12, .04), dark, -3.2, 8.1, -3.15), M(B(1.2, .3, .06, .02), glow('#ff5a1a', 5), -3.2, 9.5, -3.1)); const bt = ['#8a4a12', '#1f5c40', '#a88a3a', '#7a1f1a'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .15, emissive: c, emissiveIntensity: .7 })); for (let i = 0; i < 14; i++) g.add(M(C(.07, .08, .42, 8), bt[i % 4], -.4 + i * .27, 9.25, -3));
  g.add(M(B(2.9, .9, .9, .05), steel, 2.4, -4.75, -2.2), M(B(1.3, 1.6, 1.1, .06), ye, 3.1, -4.4, .7)); for (let i = 0; i < 9; i++) g.add(M(B(.25 + R() * .4, .2 + R() * .3, .3, .03), [steel, dark, ye][i % 3], 1.2 + R() * 2.5, -4.15, -2.2 + R() * .4, 0, R() * 3)); lamp(g, .2, 6.1, .2);
  // 건물을 둘러싼 땅속 단면과 지상의 고물상
  const soil = concrete(3, 0, 23), rock = concrete(1, 0, 29); soil.color.set('#8a6244'); rock.color.set('#8d8a86'); soil.roughness = rock.roughness = 1; soil.emissive.set('#c08a5c'); soil.emissiveMap = soil.map; soil.emissiveIntensity = 1.1; rock.emissive.set('#a8a098'); rock.emissiveMap = rock.map; rock.emissiveIntensity = 1.3; for (const x of [-1, 1]) { g.add(M(new THREE.BoxGeometry(16, 19, 6), soil, x * 12.75, 1.8, 0), M(new THREE.BoxGeometry(17, 14, 6), soil, x * 8.4, -12.6, 0), M(B(.5, 17.6, 7.2, .05), cw, x * 4.72, 3, 0)); for (let i = 0; i < 26; i++) { const k = .2 + R() * .75, m = M(new THREE.DodecahedronGeometry(k, 0), rock, x * (5.6 + R() * 11), -7 + R() * 17.6, 2.9 - k * .25, R() * 6, R() * 6); g.add(m); } }
  for (const [y, c] of [[9.4, '#7a1712'], [2.9, '#4a5a4c'], [-2.6, '#c8901a']]) for (const x of [-1, 1]) { g.add(M(C(.26, .26, 13, 16), paint(c, { seed: 11, wear: 1.4 }), x * 11.6, y, 3.05, 0, 0, Math.PI / 2)); for (let i = 0; i < 3; i++) g.add(M(C(.36, .36, .22, 16), steel, x * (6.6 + i * 4), y, 3.05, 0, 0, Math.PI / 2)); }
  g.add(M(new THREE.BoxGeometry(44, .4, 8), cw, 0, 11.45, 0), M(B(6.6, 2.3, 3, .06), paint('#3f4a4f', { seed: 17, wear: 1.6 }), -.4, 12.8, -1.4), M(B(7, .2, 3.4, .05), dark, -.4, 14, -1.4), M(B(1.7, 1.7, .1, .03), dark, 1.9, 12.5, .12)); for (let i = 0; i < 6; i++) g.add(M(B(1.6, .05, .08, .01), steel, 1.9, 11.95 + i * .26, .19)); wreck(g, 7.6, 0, .2, '#6b3a22'); wreck(g, -7.8, -.4, 2.9, '#4a5a4c'); g.children.slice(-2).forEach(o => o.position.y = 11.65); g.children.at(-1).position.y = 11.65;
  for (const x of [-5.3, 5.2]) g.add(M(C(.05, .07, 3.6, 10), dark, x, 13.4, .8), M(B(.7, .1, .24, .03), glow('#ffcf8a', 9), x + (x < 0 ? .3 : -.3), 15.15, .8)); { const n = neon('폐차장', '#ff5a1a', 3.4, 1.15, 1.7); n.position.set(-1, 13.15, .3); s.add(n); }
  const sky = new THREE.MeshStandardMaterial({ color: '#0a0d12', roughness: 1 }), win = [glow('#ffcf8a', 1.1), glow('#9fc8ff', .9)]; for (let i = 0; i < 22; i++) { const w = 1.6 + R() * 2, h = 3 + R() * 6, x = -21 + i * 2; g.add(M(new THREE.BoxGeometry(w, h, 1), sky, x, 11.5 + h / 2, -9)); for (let a = 0; a < w / .4 - 1; a++) for (let b = 0; b < h / .55 - 1; b++) if (R() > .66) g.add(M(new THREE.PlaneGeometry(.17, .24), win[R() * 2 | 0], x - w / 2 + .35 + a * .4, 11.9 + b * .55, -8.48)); } for (const [y, c] of [[10.7, '#ffb878'], [-1, '#cfe6ff']]) for (const x of [-2.2, 2.2]) g.add(M(B(1.6, .07, .12, .02), glow(c, 6), x, y, -.5)); weld(g); s.add(g);
  home.people = [[1.1, .1, '#3a2c22'], [2.2, 0, '#20262b'], [.2, -.1, '#26323c'], [3.2, .2, '#4a2a1e'], [-2.9, 1, '#26323c'], [-2.3, 1.7, '#2b2b2f'], [-3.4, 2, '#3a2c22'], [-1.3, .6, '#33302a'], [3.7, 1.4, '#22303a'], [0, 1.9, '#3a2c22']].map(([x, z, c]) => person(s, x, 7, z, c, R)); person(s, 1.6, 7, -2.2, '#b9481a', R); person(s, -3.3, -5.2, 1.2, '#b9481a', R);
  home.crowd = []; for (let i = 0; i < 5; i++) home.crowd.push(crowd(s, R, { r0: 3.35 + i * .62, rows: 1, cx: .2, cz: .4, n: 12 + i * 2, step: 0, phones: .2 }).map(o => (o.position.y = i * .38, o)));
  cone(s, V(.2, 6, .2), V(.2, .3, .2), 2.6, '#ffdca8', .2); spot(s, '#ffe0b0', 300, V(.2, 6, .2), V(.2, 0, .2), .62); spot(s, '#8fb8d8', 420, V(9, 16, 14), V(0, 3, 0), .6, 0); for (const [x, y, c, i] of [[0, 10, '#ffb878', 95], [0, -1.7, '#cfe6ff', 80], [-3, 4.6, '#ff8a4a', 26], ...(coarse ? [] : [[-7.5, 15, '#ffb878', 70], [7.5, 15, '#ffb878', 70]])]) { const l = new THREE.PointLight(c, i, 12, 1.6); l.position.set(x, y, 1.6); s.add(l); }
}
export function homeLevels(up) { home.people.forEach((p, i) => p.visible = i < 1 + up.bar); home.crowd.forEach((c, i) => c.forEach(o => o.visible = i <= up.seats)); }

/* ---------- 로봇 배치 ---------- */
const free = o => o.traverse(m => m.isMesh && m.geometry.dispose()), drop = a => { if (a) { a.J.root.removeFromParent(); free(a.J.root); } };
export function setMe(p, where) { drop(S.me); S.me = new Actor(bot(p), -1.45, 3, 3, .92); S.me.p0 = S.me.p.clone(); (where == 'shop' ? scenes.shop : scenes.arena).add(S.me.J.root); if (where == 'shop') { S.me.p.set(0, 0, 0); S.me.ry = -.42; S.me.sc = 1; S.me.J.root.scale.setScalar(1); S.me.gy = .4; S.me.J.root.rotation.y = 1.2; S.me.snap('stand'); S.me.J.root.position.set(0, .4, 0); S.me.spin = 1; } else S.me.snap('idle'); }
export function setFoe(f) { clearShots(); drop(S.foe); for (const l of ar.loose) { l.o.removeFromParent(); free(l.o); } ar.loose = []; for (const d of debris) { d.l = 0; d.m.visible = false; } S.foe = new Actor(bot(f), 1, -3.1, -.2, 1.2 * (f.look?.size?.[0] || 1)); scenes.arena.add(S.foe.J.root); S.foe.snap('idle'); }
export function setHomeBots(me, foe, mate) { for (const k of ['a', 'b', 'c']) drop(home[k]); const put = (k, J, x, y, z, ry, sc, p) => { const a = home[k] = new Actor(J, x, z, ry, sc); a.gy = y; a.snap(p); scenes.home.add(J.root); a.J.root.position.set(x, y + a.y * sc, z); }; put('a', bot(me), -1, .31, .4, 1.5, .5, 'idle'); put('b', bot(foe), 1.4, .31, .1, -1.5, .52, 'idle'); put('c', bot(mate || { ...me, no: '2', color: '#3f6076', parts: { armR: { id: 'fist' }, armL: { id: 'piston' }, head: { id: 'visor' }, body: { id: 'plate' } } }), -1.7, -5.2, -.6, .45, .7, 'stand'); }

/* ---------- 카메라와 모드 ---------- */
const T3 = V(0, 0, 0), fit = (w, h) => Math.max(w / (2 * Math.tan(fovTo * Math.PI / 360) * cam.aspect * (1 - inset.tx / W)), h / (2 * Math.tan(fovTo * Math.PI / 360) * (1 - inset.ty / H)));
const from = (t, dx, dy, dz, w, h) => { lookTo.copy(t); camTo.set(dx, dy, dz).normalize().multiplyScalar(fit(w, h)).add(t); };
export function setInset(right = 0, bottom = 0) { inset.tx = right; inset.ty = bottom; frameMode(); }
export function mode(m, snap) { S.mode = m; S.scene = m == 'home' ? 'home' : m == 'shop' ? 'shop' : 'arena'; const N = { key: 480, cool: 380, rim: 240, crowd: 800, red: 0 }; ar.to = m == 'greed' && coarse ? { key: 330, cool: 260, rim: 260, flash: 1 } : m == 'greed' ? { key: 300, cool: 260, rim: 60, crowd: 130, red: 900 } : m == 'loot' ? { ...N, key: 620 } : m == 'army' ? { ...N, key: 1500, cool: 900, rim: 420 } : N; ar.roof.visible = m != 'army' && !!LOOK[zoneNow].roof; if (ar.hemi) ar.hemi.intensity = m == 'army' ? 5 : 2.6; frameMode(); if (snap) { cam.position.copy(camTo); look.copy(lookTo); inset.x = inset.tx; inset.y = inset.ty; cam.fov = fovTo; for (const k in ar.l) ar.l[k].intensity = ar.to[k]; } }
function frameMode() {
  const m = S.mode, tall = cam.aspect < .8; const big = S.foe?.J.W > 1.3 ? 1.09 : 1; fovTo = m == 'home' ? 26 : 40; camK = m == 'fight' ? 7 : m == 'loot' ? 6.5 : m == 'army' ? 5 : 3.4;
  if (m == 'home') tall ? from(V(0, H < 720 ? 4.55 : 3.75, 0), .07, .05, 1, 10.1, H < 720 ? 20.2 : 18.6) : from(V(0, 4.1, 0), .18, .08, 1, 12, 19.4);
  if (m == 'shop') from(V(0, 2.75, 0), .02, .06, 1, 6.6, 6.4);
  if (m == 'fight') tall ? from(V(.0, 2.7, -.6), -.09, .4, 1, 6.7 * big, 11 * big) : from(V(.25, 3.15, -.9), -.42, .3, 1, 10, 8.6);
  if (m == 'army') inset.ty > 230 ? from(V(0, .8, -.9), 0, PIT[1], 1, 7.6, 9.2) : from(V(0, .5, tall ? .35 : 0), 0, PIT[1], 1, tall ? 8.7 : 13, 13.2);
  if (m == 'loot') from(V(1, 2.1, -3.2), -.06, .1, 1, 7.4, 6);
  if (m == 'greed') from(V(0, 3.3, 0), -.04, -.09, 1, 6.2, 8), camTo.y = Math.max(camTo.y, .9);
}
export function toScreen(v) { T3.copy(v).project(cam); return [(T3.x + 1) / 2 * W, (1 - T3.y) / 2 * H]; }
export function partPos(a, s) { const n = partNode(a.J, s), v = new THREE.Vector3(0, s == 'head' ? .2 : s == 'body' ? 0 : -.6, s == 'body' ? .2 : 0); return n.localToWorld(v); }
export const roomPos = (id, tall) => tall ? V(0, id == 'bar' ? 10.35 : id == 'seats' ? 5.65 : -1.35, 3) : V(-4.4, id == 'bar' ? 8.4 : id == 'seats' ? 1.7 : -3.6, 3);

/* ---------- 사건 ---------- */
export const kick = (s, p = 0) => { shake = Math.max(shake, s); punch = Math.max(punch, p); };
export function flash(p, i = 60, col = '#ff9340') { ar.flash.color.set(col); ar.flash.position.copy(p).add(V(-.1, .4, 1)); ar.flash.intensity = i; }
export function tear(a, s, fling) { const n = partNode(a.J, s), p = n.getWorldPosition(V(0, 0, 0)); a.lost[s] = 1; scenes.arena.attach(n); sparks(p, V(0, .6, .5), 70, 9); sparks(p, V(0, .8, .3), 24, 7, '#bfe4ff'); puff(p, 5, 1.4, '#8a8178', .3); if (fling) ar.loose.push({ o: n, v: V(s == 'armR' ? -4.5 : s == 'armL' ? 4 : .5, 6, 2.5), r: rnd(-6, 6), g: s == 'head' ? .4 : .55 }); return n; }
export function shakePart(a, s, k) { const n = partNode(a.J, s); n.position.x += rnd(-.03, .03) * k; n.position.y += rnd(-.03, .03) * k; if (Math.random() < k * .7) sparks(n.getWorldPosition(V(0, 0, 0)), V(0, .5, .8), 3, 6); }
export function greedStage(next) { drop(S.foe); for (const l of ar.loose) { l.o.removeFromParent(); free(l.o); } ar.loose = []; S.foe = new Actor(bot(next), .5, -5.6, -.05, 1.75 * (next.look?.size?.[0] || 1)); scenes.arena.add(S.foe.J.root); S.foe.snap('stand'); S.foe.eyeI = 16; const m = S.me; m.p.set(-.1, 0, 1.6); m.ry = .26; m.set('stand'); m.J.root.rotation.y = 1.1; m.z = 0; }
export function fightStage() { const m = S.me; m.p.copy(m.p0); m.ry = 3; m.J.root.rotation.y = 3; m.J.root.position.set(m.p.x, 0, m.p.z); m.snap('idle'); }

/* ---------- 시작과 매 프레임 ---------- */
// 톤과 선명도: 살짝 또렷하게, 가장자리는 어둡게, 미세한 입자
const Grade = { uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, t: { value: 0 }, fv: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 px;uniform float t,fv;varying vec2 u;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(tDiffuse,u).rgb,a=texture2D(tDiffuse,u+vec2(px.x,0.)).rgb,b=texture2D(tDiffuse,u-vec2(px.x,0.)).rgb,d=texture2D(tDiffuse,u+vec2(0.,px.y)).rgb,e=texture2D(tDiffuse,u-vec2(0.,px.y)).rgb;vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));c=clamp(c+(c*4.-a-b-d-e)*.16,mn,mx);
float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.1);c+=(1.-l)*(1.-l)*vec3(-.006,.002,.01);c=mix(c,c*c*(3.-2.*c),.16);vec2 v=u-.5;float r=dot(v,v);c*=1.-r*.55;c=mix(c,c*vec3(1.35,.82,.6)+vec3(.16,.03,0.)*r*3.,fv);c+=(h(u*719.+t)-.5)*.022;gl_FragColor=vec4(c,1.);}` };
// direct: 후처리 없이 화면에 바로 그린다. 휴대폰은 처음부터, PC는 후처리 결과가 검으면 이 길로 간다
let direct = false, checked = false; const px4 = new Uint8Array(4);
const lum = (x, y) => { const g = R3.getContext(); g.readPixels(x, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px4); return px4[0] + px4[1] + px4[2]; };
// 시작할 때 금속과 바닥 재질을 작은 상자에 칠해 보고, 검게 나오면 기본 재질로 바꾼다
function probe() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(40, 1, .1, 20), l = new THREE.DirectionalLight('#fff', 6); l.position.set(1, 2, 4); s.environment = scenes.arena.environment; s.add(l); c.position.set(0, .4, 3.2); c.lookAt(0, 0, 0); R3.setPixelRatio(1); R3.setSize(48, 48, false); R3.toneMappingExposure = 1; let bad = false; R3.debug.onShaderError = () => { bad = true; };
  for (const m of [paint('#b9481a', { seed: 11, wear: 1.1 }), ar.floor.material]) { const o = M(B(1.6, 1.6, 1.6, .1), m); s.add(o); R3.render(s, c); let n = 0; for (const [x, y] of [[24, 24], [18, 20], [30, 20], [20, 28], [28, 28]]) n += lum(x, y); if (n < 30) bad = true; s.remove(o); }
  if (bad) plain(); q.plain = bad; R3.debug.onShaderError = null;
}
export const force = v => { direct = v; checked = true; resize(W, H); };
export function init(canvas) {
  R3 = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R3.shadowMap.enabled = true; R3.debug.checkShaderErrors = true; if (coarse) direct = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.toneMapping = THREE.ACESFilmicToneMapping; cam.position.set(4, 6, 40);
  return [buildArena, buildShop, buildHome, () => { if (coarse) for (const s of Object.values(scenes)) s.traverse(o => { if (o.isMesh) o.castShadow = false; else if (o.isSpotLight && s == scenes.home) o.castShadow = false; }); probe(); }];
}
// 화질 단계: 0 전부, 1 반사 끔, 2 해상도 조금 낮춤, 3 해상도 1배, 4 그림자 끔. 그 아래로는 내리지 않는다
const setLevel = l => { q.lv = l; const cap = Math.sqrt((coarse ? 1.1e6 : 4.2e6) / (W * H)), full = Math.max(.9, Math.min(devicePixelRatio || 1, 2, cap)); q.pr = l < 2 && !(coarse && l) ? full : l < 3 ? Math.max(1, full * .82) : Math.min(1, full); q.refl = l < 1 && !direct; const sh = l < 4 ? 1 : 0; if (sh != q.shadow) { q.shadow = sh; R3.shadowMap.enabled = !!sh; for (const s of Object.values(scenes)) s.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); } };
export function resize(w, h) {
  W = w; H = h; setLevel(q.lv); cam.aspect = w / h; R3.setPixelRatio(q.pr); R3.setSize(w, h, false); frameMode(); if (comp) { comp.passes.forEach(p => p.dispose && p.dispose()); comp.dispose(); comp = null; } if (direct) { grade = null; return; }
  comp = new EffectComposer(R3, new THREE.WebGLRenderTarget(w * q.pr, h * q.pr, { type: THREE.HalfFloatType, samples: 4 })); comp.setPixelRatio(q.pr); comp.setSize(w, h); comp.addPass(pass = new RenderPass(scenes.arena, cam)); comp.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), .17, .42, 2.1)); comp.addPass(new OutputPass()); comp.addPass(new FXAAPass()); comp.addPass(grade = new ShaderPass(Grade)); grade.uniforms.px.value.set(1 / (w * q.pr), 1 / (h * q.pr)); comp.setSize(w, h);
  rt?.dispose(); rt = new THREE.WebGLRenderTarget(Math.round(w * q.pr * .5), Math.round(h * q.pr * .5), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
}
// 바닥(y=0) 아래로 뒤집은 카메라로 한 번 더 그려 젖은 바닥에 비춘다
const mc = new THREE.PerspectiveCamera(), mt = V(0, 0, 0), md = V(0, 0, 0);
function reflect(sc, floor) {
  if (!q.refl || !floor) { mirror.rK.value = 0; return; } cam.getWorldDirection(md); mt.copy(cam.position).add(md); mc.position.set(cam.position.x, -cam.position.y, cam.position.z); mc.up.set(0, 1, 0).applyQuaternion(cam.quaternion); mc.up.y *= -1; mc.lookAt(mt.x, -mt.y, mt.z); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrix.elements[8] *= -1; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  mirror.rM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse); mirror.rT.value = null; mirror.rK.value = 0; floor.visible = false; R3.setRenderTarget(rt); R3.render(sc, mc); R3.setRenderTarget(null); floor.visible = true; mirror.rT.value = rt.texture; mirror.rK.value = 1;
}
export const warm = async () => { const rt = direct ? null : comp.readBuffer; for (const s of Object.values(scenes)) { R3.setRenderTarget(rt); const p = R3.compileAsync(s, cam); R3.setRenderTarget(null); await Promise.race([p, new Promise(r => setTimeout(r, 4000))]); } };
// 부품 사진: 정비소, 뜯기, 도감에서 쓴다
const shots = {}; let booth;
export function thumb(slot, p, color) {
  const key = [slot == 'armR' || slot == 'armL' ? 'arm' : slot, p.id, p.g, color, p.look].join(); if (shots[key]) return shots[key];
  const F = id => ({ id }), J = bot({ color, no: '7', parts: { armR: slot[0] == 'a' ? { ...p, color } : F('fist'), armL: F('fist'), head: slot == 'head' ? { ...p, color } : F('visor'), body: slot == 'body' ? { ...p, color } : F('plate') } }), n = partNode(J, slot[0] == 'a' ? 'armR' : slot); n.removeFromParent(); n.position.set(0, 0, 0); n.rotation.set(0, slot[0] == 'a' ? -.6 : -.45, 0); if (slot[0] == 'a') J.armR.el.rotation.x = -.75;
  free(J.root); if (slot[0] == 'a') { const g = new THREE.Group(); n.rotation.set(0, -.9, 0); g.rotation.z = .72; g.add(n); return shots[key] = photo(g); } return shots[key] = photo(n);
}
// 로봇 전신 사진: 로봇 목록에서 쓴다
const lookKey = b => JSON.stringify([b.color, b.eye, b.no, b.style, b.look, SLOT4.map(s => { const p = b.parts[s]; return [p.id, p.g, p.color, p.look, p.legs]; })]), SLOT4 = ['armR', 'armL', 'head', 'body'];
export function portrait(b) { const key = 'bot' + lookKey(b); if (shots[key]) return shots[key]; const a = new Actor(bot(b), 0, 0, -.5); a.snap('stand'); a.J.blob.visible = false; return shots[key] = photo(a.J.root); }
export const hasPortrait = b => shots['bot' + lookKey(b)];
function booth0() {
  if (booth) return; const N = 176; booth = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(28, 1, .1, 50), t: new THREE.WebGLRenderTarget(N, N, coarse ? {} : { type: THREE.HalfFloatType, samples: 4 }) }; booth.s.environment = scenes.shop.environment; booth.s.environmentIntensity = coarse ? .5 : 1; const a = new THREE.DirectionalLight('#ffe2c0', coarse ? 2.5 : 5), b = new THREE.DirectionalLight('#8fc8ff', coarse ? 2 : 4); a.position.set(-3, 5, 6); b.position.set(5, 2, -3); booth.s.add(a, b);
}
const toBooth = (target, c, fn) => { const old = R3.getRenderTarget(), cc = new THREE.Color(), ca = R3.getClearAlpha(), au = R3.shadowMap.autoUpdate; R3.getClearColor(cc); R3.setClearColor(0, 0); R3.setRenderTarget(target); fn(() => R3.render(booth.s, c)); R3.setRenderTarget(old); R3.setClearColor(cc, ca); R3.shadowMap.autoUpdate = au; };
function photo(n) {
  booth0(); const N = 176; n.traverse(o => { if (o.isSprite) o.visible = false; }); booth.s.add(n); n.updateMatrixWorld(true);
  const bx = new THREE.Box3().setFromObject(n), c = bx.getCenter(V(0, 0, 0)), r = bx.getSize(V(0, 0, 0)), d = Math.max(r.x, r.y) * 1.1 / (2 * Math.tan(14 * Math.PI / 180)) + r.z / 2; booth.c.position.set(c.x, c.y + d * .12, c.z + d); booth.c.lookAt(c); const px = new (coarse ? Uint8Array : Uint16Array)(N * N * 4); toBooth(booth.t, booth.c, draw => { R3.clear(); draw(); R3.readRenderTargetPixels(booth.t, 0, 0, N, N, px); }); n.removeFromParent(); free(n);
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N), f = coarse ? v => v / 255 : THREE.DataUtils.fromHalfFloat; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4; for (let k = 0; k < 3; k++) { const v = f(px[a + k]) * (coarse ? 2.3 : 1.1); im.data[b + k] = 255 * Math.pow(Math.min(1, v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14)), 1 / 2.2); } im.data[b + 3] = 255 * Math.min(1, f(px[a + 3])); } g.putImageData(im, 0, 0); return cv.toDataURL();
}

/* ---------- 군단전 ---------- */
// 로봇이 스무 대까지 나오므로 자세별 사진을 미리 찍어 판으로 세우고, 몸짓은 판을 움직여 만든다. 휴대폰에서도 가볍다
const SPAN = 6.4, CELL = coarse ? 224 : 256, PIT = [0, 1.12, 1], CELLS = { idle: 0, walkA: 1, walkB: 2, armRw: 3, armR: 4, armLw: 5, armL: 6, ko: 7, roar: 8 }, atlas = new Map(), SC = .47; let ocam, squad = [], blobT, war = null;
export function sheetOf(b, side) {
  const key = side + lookKey(b); if (atlas.has(key)) { const a = atlas.get(key); atlas.delete(key); atlas.set(key, a); return a; } booth0();
  if (!ocam) { ocam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, .1, 40); ocam.position.set(...PIT).normalize().multiplyScalar(15).add(V(0, 2, 0)); ocam.lookAt(0, 2, 0); ocam.updateMatrixWorld(); }
  const rt = new THREE.WebGLRenderTarget(CELL * 3, CELL * 3, coarse ? {} : { type: THREE.HalfFloatType, samples: 4 }), a = new Actor(bot(b), 0, 0, side ? -.4 : 2.55); a.J.root.traverse(o => { if (o.isSprite) o.visible = false; }); a.J.blob.visible = false; booth.s.add(a.J.root); a.J.eye.emissiveIntensity = 8;
  const W1 = { ...POSE.idle, b: [.24, .16, .05], R: [-1.05, .16, 0, -1.3], L: [-.1, .16, 0, -1.2], l: [-.85, .75], r: [.55, .3] }, W2 = { ...POSE.idle, b: [.24, -.16, -.05], R: [-.1, .16, 0, -1.2], L: [-1.05, .16, 0, -1.3], l: [.55, .3], r: [-.85, .75] }, R = b.parts.armR.id, L = b.parts.armL.id;
  toBooth(rt, ocam, draw => { R3.clear(); rt.scissorTest = true; [POSE.idle, W1, W2, swing(R, 'armR', 1), swing(R, 'armR', 1, true), swing(L, 'armL', 1), swing(L, 'armL', 1, true), POSE.ko, POSE.roar].forEach((p, i) => { a.snap({ ...p, z: 0 }); a.J.root.updateMatrixWorld(true); rt.viewport.set(i % 3 * CELL, (i / 3 | 0) * CELL, CELL, CELL); rt.scissor.copy(rt.viewport); R3.setRenderTarget(rt); draw(); }); });
  a.J.root.removeFromParent(); free(a.J.root); rt.texture.repeat.set(1 / 3, 1 / 3); atlas.set(key, rt); if (atlas.size > 26) for (const [k, v] of atlas) { if (atlas.size <= 26) break; if (squad.some(s => s.rt === v)) continue; v.dispose(); atlas.delete(k); } return rt;
}
const plain2 = (c, o = 1, map) => new THREE.SpriteMaterial({ color: c, opacity: o, transparent: true, depthWrite: false, map: map || null, fog: false });
const scrap = s => { s.g.removeFromParent(); s.g.traverse(o => { if (o.material) o.material.dispose(); }); };
export function squadClear() { squad.forEach(scrap); squad = []; if (war) war.visible = false; clearShots(); }
export function squadHide() { if (S.me) S.me.J.root.visible = false; if (S.foe) S.foe.J.root.visible = false; for (const l of ar.loose) l.o.visible = false; clearShots(); }
let sheenG;
// 로봇 하나를 전장에 세운다. u: {bot, side, x, z, boss}. fall을 주면 하늘에서 떨어진다
export function squadAdd(u, fall = 0) {
  if (!blobT) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.55, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobT = new THREE.CanvasTexture(c); } sheenG ||= new THREE.RingGeometry(.86, 1, 36);
  const rt = sheetOf(u.bot, u.side), sc = SC * (u.boss ? 1.6 : 1), g = new THREE.Group(), m = new THREE.SpriteMaterial({ map: rt.texture, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), b = new THREE.Sprite(m);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.9), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })), ri = new THREE.Mesh(sheenG, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })), hb = new THREE.Sprite(plain2('#0a0c0e', .85)), hf = new THREE.Sprite(plain2(u.side ? '#ff4a30' : '#6fe08a')), ef = new THREE.Sprite(plain2('#ffc23a'));
  b.center.set(.5, .5 - 2 * Math.cos(Math.atan2(PIT[1], PIT[2])) / SPAN); sh.rotation.x = ri.rotation.x = -Math.PI / 2; sh.position.y = .02; ri.position.y = .03; sh.scale.setScalar(sc * 1.2); ri.scale.setScalar(sc * 1.75); const w = u.boss ? 2 : 1.05, y = 4.9 * sc * .92; hb.scale.set(w + .08, .19, 1); for (const o of [hb, hf, ef]) o.renderOrder = 5; hf.renderOrder = ef.renderOrder = 6;
  g.add(sh, ri, b, hb, hf, ef); ar.s.add(g); const s = { u, g, b, m, sh, ri, hb, hf, ef, w, y, rt, sc, cell: 'idle', hold: 0, fl: 0, lx: 0, lz: 0, t: rnd(0, 6), dead: 0, gone: 0, sq: 0, sv: 0, up: 0, uv: 0, wx: 0, wz: 0, fall, f0: fall, spin: 0 }; b.onBeforeRender = () => aim2(s); squad.push(s); place(s, 0); return s;
}
export function squadBind(u) { const s = squad.find(q => q.u.ghost && q.u.bot === u.bot && q.u.side == u.side && (q.u.boss || 0) == (u.boss || 0)) || squadAdd(u); s.u = u; s.fall = 0; s.sq = -.42; s.sv = 0; return s; }
export const squadOf = u => squad.find(s => s.u === u);
// 여러 로봇이 한 장의 사진을 같이 쓸 수 있어 그리기 직전에 칸을 맞춘다
const aim2 = s => { const i = CELLS[s.cell]; s.rt.texture.offset.set(i % 3 / 3, (i / 3 | 0) / 3); s.rt.texture.updateMatrix(); };
const unit = (u, f) => { const x = f.x - u.x, z = f.z - u.z, l = Math.hypot(x, z) || 1; return [x / l, z / l, l]; };
// 뒤로 젖혔다가(wind) 앞으로 파고들며 친다(act)
export const squadWind = (u, arm, t, f) => { const s = squadOf(u); if (!s) return; s.cell = arm + 'w'; s.hold = t + .1; const [x, z] = unit(u, f); s.wx = -x * .22; s.wz = -z * .22; s.sq = -.06; };
export const squadAct = (u, cell, hold = .26, f, far) => { const s = squadOf(u); if (!s) return; s.cell = cell; s.hold = hold; s.wx = s.wz = 0; s.sq = .13; if (f) { const [x, z, l] = unit(u, f), k = far ? -.22 : Math.min(.85, l * .5); s.lx = x * k; s.lz = z * k; } };
export const squadFlash = (u, k = 1, back) => { const s = squadOf(u); if (!s) return; s.fl = Math.max(s.fl, k); s.sq = Math.min(s.sq, -.1 * k); if (back) { const [x, z] = unit(back, u); s.lx += x * .3 * k; s.lz += z * .3 * k; } };
export const squadLeap = (u, v = 6) => { const s = squadOf(u); if (s) { s.uv = v; s.cell = 'roar'; s.hold = .3; } };
export const squadSpin = u => { const s = squadOf(u); if (s) s.spin = .5; };
export const squadFling = (u, by) => { const s = squadOf(u); if (!s) return; s.uv = 5; s.fly = by ? unit(by, u) : [rnd(-1, 1), 0]; s.fl = 2; };
export const squadPos = (u, h = 1.1) => { const s = squadOf(u); return V(u.x + (s ? s.lx : 0), h * (u.boss ? 1.55 : 1) + (s ? s.up : 0), u.z + (s ? s.lz : 0)); };
function place(s, dt) {
  const u = s.u, dead = u.hp <= 0, mv = u.move && !dead && s.hold <= 0; s.t += dt; if (s.hold > 0 && (s.hold -= dt) <= 0) { s.cell = 'idle'; s.wx = s.wz = 0; }
  if (dead) { s.cell = 'ko'; s.gone += dt; if (s.fly && s.up > 0) { u.x += s.fly[0] * 2.6 * dt; u.z += s.fly[1] * 2.6 * dt; } } else if (s.fall > 0) s.cell = 'roar'; else if (s.hold <= 0) s.cell = mv ? Math.sin(s.t * 8.5 * (u.v || 1.5) / 1.5) > 0 ? 'walkA' : 'walkB' : 'idle';
  s.lx = damp(s.lx, s.wx, 11, dt); s.lz = damp(s.lz, s.wz, 11, dt); s.fl = damp(s.fl, 0, 10, dt); s.dead = damp(s.dead, dead ? 1 : 0, 5, dt); s.sv += (-s.sq * 260 - s.sv * 17) * dt; s.sq += s.sv * dt; s.fall = Math.max(0, s.fall - dt); s.spin = Math.max(0, s.spin - dt);
  if (s.up > 0 || s.uv > 0) { s.uv -= 26 * dt; s.up = Math.max(0, s.up + s.uv * dt); if (!s.up) { s.uv = 0; s.sq = -.25; } } const drop = s.f0 ? s.fall / s.f0 : 0, hop = mv ? Math.abs(Math.sin(s.t * 8.5 * (u.v || 1.5) / 1.5)) * .13 : 0, br = 1 + Math.sin(s.t * 2.4) * .012 + Math.max(-.45, Math.min(.35, s.sq)), full = u.en >= 100 && !dead;
  s.g.position.set(u.x + s.lx, 0, u.z + s.lz); s.b.position.y = hop + s.up + drop * 12; s.b.scale.set(SPAN * s.sc / Math.sqrt(br) * (s.spin ? Math.cos(s.spin * 38) : 1), SPAN * s.sc * br, 1); s.m.rotation = s.up > 0 && dead ? s.t * 5 % 6.28 : mv ? Math.sin(s.t * 8.5) * .05 : u.stun > .15 && !dead ? Math.sin(s.t * 26) * .06 : 0;
  s.sh.material.opacity = (1 - drop * .5) * (dead ? Math.max(0, 1 - s.gone / 1.6) : 1); s.sh.scale.setScalar(s.sc * 1.2 * (1 - Math.min(.5, s.up * .15))); s.ri.visible = !dead; s.ri.material.opacity = full ? .75 + Math.sin(s.t * 12) * .25 : s.fall > 0 ? .9 : .85; s.ri.material.color.set(full ? '#ffc23a' : u.side ? '#ff2a14' : '#12b4ff').multiplyScalar(coarse ? 1.3 : 2); s.ri.scale.setScalar(s.sc * (full ? 2 + Math.sin(s.t * 12) * .12 : 1.75) * (1 + drop * 1.4));
  const k = (coarse ? 2.9 : 1.8) * (1 - s.dead * .62), f = s.fl, o = dead ? Math.max(0, Math.min(1, (1.7 - s.gone) * 2)) : 1; s.m.opacity = o; s.m.color.setRGB(k * (1 + f * 2.2) * o, k * (1 + f * .9) * o, k * (1 + f * .5) * o); const up = !dead && s.bars !== false && !(s.fall > 0) && !u.ghost; s.hb.visible = s.hf.visible = up; s.ef.visible = up && !u.side;
  if (up) { const v = Math.max(.001, u.hp / u.max), e = Math.max(.001, Math.min(1, (u.en || 0) / 100)); s.hb.position.y = s.hf.position.y = s.ef.position.y = s.y + s.up; s.hf.scale.set(s.w * v, .11, 1); s.ef.scale.set(s.w * e, .05, 1); s.hf.center.set(.5 / v, -.05); s.ef.center.set(.5 / e, 1.5); }
}
export function squadTick(dt) { for (const s of squad) place(s, dt); squad = squad.filter(s => s.gone < 1.7 || (scrap(s), false)); if (war && war.visible) coreTick(dt); }
/* 핵: 세 겹 껍질을 두른 발전기와 포탑. 껍질은 한 겹씩 떨어져 나간다 */
const cores = []; let lanes = [], aimR, boxM;
export function warStage(X, LEN) {
  if (!war) {
    war = new THREE.Group(); ar.s.add(war);
    for (const side of [0, 1]) {
      const g = new THREE.Group(), z = side ? -LEN : LEN, col = side ? '#ff3a20' : '#3fd0ff', pc = paint(side ? '#7a1712' : '#28506a', { seed: 5, wear: 1 }); g.position.z = z;
      const st = new THREE.Group(); st.add(M(C(1.75, 2, .35, 8), dark, 0, .17, 0), M(C(1.4, 1.55, .3, 8), steel, 0, .5, 0), M(C(.62, .8, .7, 12), dark, 0, .95, 0)); for (const x of [-2.5, 2.5]) st.add(M(B(1.1, 1.0, .8, .06), pc, x, .5, 0), M(B(1.2, .16, .9, .04), steel, x, 1.05, 0)); for (const x of [-3.5, 3.5]) st.add(M(C(.2, .26, 1.5, 8), steel, x, .75, 0)); weld(st); g.add(st);
      const orb = M(new THREE.SphereGeometry(.62, 18, 14), glow(col, coarse ? 1.1 : 4), 0, 1.75, 0), h = halo(col, 3.2, 0, 1.75, 0, .5), pl = [0, 1, 2].map(i => { const a = i * 2.094 + (side ? .5 : 3.6), p = M(new THREE.CylinderGeometry(.95, 1.02, 1.35, 10, 1, true, 0, 1.75), pc, 0, 1.75, 0); p.material = pc.clone(); p.material.side = THREE.DoubleSide; p.rotation.y = a; return p; }), gun = new THREE.Group(); gun.position.y = 2.75; gun.add(M(C(.42, .5, .3, 10), dark, 0, -.1, 0), M(B(.62, .42, .8, .05), pc, 0, .15, 0), M(C(.08, .1, 1.2, 10), steel, -.16, .15, .85, Math.PI / 2), M(C(.08, .1, 1.2, 10), steel, .16, .15, .85, Math.PI / 2)); g.add(orb, h, ...pl, gun); war.add(g); cores.push({ g, orb, h, pl, gun, hit: 0, ry: side ? 0 : Math.PI, back: 0, col });
    }
    lanes = X.map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.35, LEN * 2 - 2.6), flat('#3fd0ff', .06)); m.rotation.x = -Math.PI / 2; m.position.set(x, .025, 0); war.add(m); return m; }); aimR = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.9, 40), flat('#ffb03a', .9)); aimR.rotation.x = -Math.PI / 2; aimR.position.y = .05; aimR.visible = false; war.add(aimR);
    boxM = new THREE.Group(); boxM.add(M(B(.9, .7, .9, .05), paint('#c8901a', { seed: 9, decal: 'stripe' }), 0, .35, 0), halo('#ffc23a', 2.2, 0, .5, 0, .5)); boxM.visible = false; war.add(boxM);
  }
  war.visible = true; aimR.visible = boxM.visible = false; laneGlow(-1); cores.forEach(c => { c.hit = 0; c.dead = 0; c.g.visible = true; c.pl.forEach(p => { p.visible = true; p.position.set(0, 1.75, 0); }); c.orb.visible = c.h.visible = c.gun.visible = true; });
}
export const laneGlow = (l, hot = -1) => lanes.forEach((m, i) => { const h = i == hot; m.material.color.set(h ? '#ff4a10' : '#3fd0ff').multiplyScalar(coarse ? 1.2 : 2); m.material.opacity = h ? .16 : l == -1 ? .035 : l === i ? .34 : .13; });
export const aimAt = p => { aimR.visible = !!p; if (p) aimR.position.set(p[0], .05, p[1]); };
export const crateAt = c => { if (boxM) { boxM.visible = !!c; if (c) { boxM.position.set(c.x, 9, c.z); boxM.v = 0; } } };
export const coreHit = (i, k = 1) => { cores[i].hit = Math.min(1.4, cores[i].hit + k); };
export const corePos = (i, y = 1.7) => V(0, y, cores[i].g.position.z);
export function coreGun(i, p) { const c = cores[i], a = corePos(i, 2.9); c.ry = Math.atan2(p.x, p.z - a.z); c.back = .3; bolt(a.add(V(Math.sin(c.ry) * 1.3, 0, Math.cos(c.ry) * 1.3)), p, c.col, .13, .11); }
export function coreBreak(i, l) { const c = cores[i], p = c.pl[l], q = corePos(i); p.visible = false; chunks(q, 8, i ? '#7a1712' : '#28506a'); sparks(q, V(0, 1, i ? .7 : -.7), 80, 13); puff(q, 7, 2.4, '#8a7a6c', .4); shock(q, c.col, .8); flash(q, 180, c.col); c.hit = 1.4; if (!l) { c.orb.visible = c.h.visible = c.gun.visible = false; for (let k = 0; k < 5; k++) setTimeout(() => { if (!war.visible) return; const o = q.clone().add(V(rnd(-2.6, 2.6), rnd(-.8, 1), rnd(-.6, .6))); puff(o, 4, 2, '#ff8a3a', .5); sparks(o, V(0, 1, 0), 40, 11); shock(o, '#ffb070', .4); flash(o, 160); }, 90 + k * 170); } }
function coreTick(dt) { for (const c of cores) { c.hit = damp(c.hit, 0, 7, dt); c.back = damp(c.back, 0, 9, dt); c.g.position.x = Math.sin(tt * 60) * c.hit * .07; c.orb.scale.setScalar(1 + Math.sin(tt * 4) * .05 + c.hit * .25); c.gun.rotation.y = c.ry; c.gun.position.z = -Math.cos(c.ry) * c.back; } if (boxM.visible) { boxM.v += 26 * dt; const y = boxM.position.y; boxM.position.y = Math.max(0, y - boxM.v * dt); if (y > 0 && !boxM.position.y) { puff(boxM.position, 4, 1.4, '#8a8178', .35); shock(boxM.position, '#ffc23a', .3); } boxM.rotation.y += dt; } }
// 휘두른 자국, 날아가는 탄, 바닥의 그을음
export function slash(p, f, col = '#fff0d0', r = 1.5, wide = 2.2) { const a = Math.atan2(-(f.z - p.z), f.x - p.x), m = new THREE.Mesh(new THREE.RingGeometry(r * .62, r, 22, 1, a - wide / 2, wide), flat(col, .85)); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 1.05, p.z); ar.s.add(m); shotsFx.push({ o: m, l: .2, m: .2, kind: 'slash' }); }
export function bolt(a, b, col = '#ffd24a', dur = .12, w = .07) { const m = new THREE.Mesh(new THREE.CylinderGeometry(w * .3, w, .9, 6), flat(col, 1)); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.position.copy(a); ar.s.add(m); shotsFx.push({ o: m, l: dur, m: dur, kind: 'bolt', a: a.clone(), b: b.clone() }); }
export function scorch(p, r = 1.6) { if (!blobT) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, .015, p.z); ar.s.add(m); shotsFx.push({ o: m, l: 5, m: 5, kind: 'mark' }); }
export function shell(x, z, t) { const m = new THREE.Mesh(new THREE.ConeGeometry(.2, 1, 8), flat('#ffb03a', 1)); m.rotation.x = Math.PI; m.position.set(x, 14, z); ar.s.add(m); shotsFx.push({ o: m, l: t, m: t, kind: 'bolt', a: V(x + 1.5, 15, z + 2), b: V(x, .2, z) }); }
// 화면의 한 점이 바닥 어디인지
const RC = new THREE.Raycaster(), FL = new THREE.Plane(V(0, 1, 0), 0); export const ground = (x, y) => { RC.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const o = RC.ray.intersectPlane(FL, V(0, 0, 0)); return o ? [o.x, o.z] : null; };

// 느린 기기만 화질을 낮춘다. 잠깐 끊긴 것은 무시하고, 여유가 생기면 되돌린다
let locked = false, dry = false, buf = [], calmN = 0, ceil = 0, rest = 1.5; export const lock = d => { locked = true; dry = !!d; }; // 점검용: 화질 고정, 그리기 생략
function tune(raw) {
  if (locked) return; if (raw > .12) { rest = 1; return; } if ((rest -= raw) > 0) return; buf.push(raw * 1000); if (buf.length < 90) return; slow = buf.sort((a, b) => a - b)[45]; buf = [];
  if (slow > 25 && q.lv < 4) { calmN = 0; ceil = q.lv + 1; q.lv++; resize(W, H); rest = 1.5; } else if (slow < 17.6 && q.lv > ceil - 1 && q.lv > 0) { if (++calmN > (ceil > 1 ? 14 : 8)) { calmN = 0; ceil = q.lv + 2; q.lv--; resize(W, H); rest = 1.5; } }
}
export const info = () => { const g = R3.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return `${e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''} · 단계 ${q.lv} · 해상도 ${q.pr.toFixed(2)} · ${slow.toFixed(1)}ms · ${direct ? '바로 그리기' : '후처리'}${q.plain ? ' · 기본 재질' : ''}`; };
export const quality = () => ({ ...q, slow, direct, calls: R3.info.render.calls, tris: R3.info.render.triangles });
export const fever = v => { feverTo = v; document.body.classList.toggle('fever', !!v); }; let feverTo = 0, fn = 0;
const EXP = { home: .5, shop: .42, fight: .52, loot: .52, greed: .95, army: .5 }; let ex = .5, tt = 0;
export function frame(dt, raw) {
  tt += dt; tune(raw); if (grade) { grade.uniforms.t.value = tt % 7; grade.uniforms.fv.value = damp(grade.uniforms.fv.value, feverTo, 9, raw); } const cd = Math.min(raw, .05);
  if (S.scene == 'home') for (const k of ['a', 'b', 'c']) { const a = home[k]; if (!a) continue; if (k != 'c') { a.nx = (a.nx ?? rnd(.5, 2)) - dt; if (a.nx < 0) { const s = Math.random() < .5 ? 'armR' : 'armL'; a.set({ ...swing('fist', s, 1, 1), z: .5 }, .22); a.nx = rnd(.8, 2.4); } } a.tick(dt); }
  else { S.me && S.me.tick(dt); if (S.scene == 'arena') { S.foe && S.foe.tick(dt); fx(dt); ar.dust.rotation.y += dt * .02; ar.dust.position.y = Math.sin(tt * .3) * .3; ar.neon[0].material.opacity = Math.sin(tt * 31) > .97 || tt % 9 < .12 ? .35 : 1; ar.crowd.forEach((c, i) => c.position.y = Math.abs(Math.sin(tt * (3.4 + i * .5) + i)) * (ar.hype || .06)); ar.hype = damp(ar.hype || .06, .06, 1.2, dt); for (const k in ar.l) ar.l[k].intensity = damp(ar.l[k].intensity, ar.to[k], 5, cd); } else if (S.me) S.me.ry = (S.me.face ?? -.42) + Math.sin(tt * .5) * .3; }
  cam.position.x = damp(cam.position.x, camTo.x, camK, cd); cam.position.y = damp(cam.position.y, camTo.y, camK, cd); cam.position.z = damp(cam.position.z, camTo.z, camK, cd); look.lerp(lookTo, 1 - Math.exp(-camK * cd)); inset.x = damp(inset.x, inset.tx, 5, cd); inset.y = damp(inset.y, inset.ty, 5, cd);
  shake = damp(shake, 0, 9, cd); punch = damp(punch, 0, 8, cd); cam.fov = damp(cam.fov, fovTo, 5, cd); const f = cam.fov; cam.fov = f - punch; const sx = rnd(-1, 1) * shake, sy = rnd(-1, 1) * shake; cam.position.x += sx; cam.position.y += sy; cam.lookAt(look.x + sx * .5, look.y + sy * .5, look.z); cam.setViewOffset(W, H, inset.x / 2, inset.y / 2, W, H); cam.updateMatrixWorld();
  if (dry) { cam.position.x -= sx; cam.position.y -= sy; cam.fov = f; return; } ex = damp(ex, EXP[S.mode], 6, cd); R3.toneMappingExposure = ex * (direct ? 1.45 : 1); { const sc = scenes[S.scene], fl = S.scene == 'arena' ? ar.floor : S.scene == 'shop' ? shop.floor : null; R3.shadowMap.autoUpdate = true; reflect(sc, fl); if (q.refl && fl) R3.shadowMap.autoUpdate = false; if (direct) { if (coarse) { R3.shadowMap.autoUpdate = false; if (++fn % 2 || S.mode != 'fight') R3.shadowMap.needsUpdate = true; } R3.render(sc, cam); } else { pass.scene = sc; comp.render();
      if (!checked && S.scene == 'home') { checked = true; let n = 0; const w = R3.domElement.width, h = R3.domElement.height; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) n = Math.max(n, lum(w * i / 12 | 0, h * j / 12 | 0)); if (n < 60) { direct = true; resize(W, H); R3.render(sc, cam); } } } } cam.position.x -= sx; cam.position.y -= sy; cam.fov = f;
}
export const hype = v => ar.hype = v;
export const meArm = () => S.me;
