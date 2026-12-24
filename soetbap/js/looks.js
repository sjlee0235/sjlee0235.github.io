// 로봇의 생김새 조각: 다리, 몸통, 얼굴, 어깨, 등, 머리 장식. bot.js가 골라 붙인다
import * as THREE from 'three';
import { M, B, C, steel, dark, chrome, rubber, glow, paint } from './bot.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), HP = Math.PI / 2;
// 두 점을 잇는 기둥. r2를 주면 끝으로 갈수록 가늘어지는 원기둥이 된다
const link = (a, b, w, d, m, r2) => { const p = V(...a), q = V(...b), l = p.distanceTo(q), o = M(r2 === undefined ? B(w, l, d, .04) : C(r2, w, l, 12), m); o.position.copy(p).lerp(q, .5); o.quaternion.setFromUnitVectors(UP, q.sub(p).normalize()); return o; };
const horn = (g, pts, r, m) => { for (let i = 1; i < pts.length; i++) g.add(link(pts[i - 1], pts[i], r * (1 - (i - 1) / pts.length), 0, m, i == pts.length - 1 ? .005 : r * (1 - i / pts.length))); };
const disc = (R, n, m) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? R : R * .82; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return M(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), m); };
const bone = () => paint('#cfc5b0', { seed: 15, wear: .7, rough: .6 }), gold = () => paint('#c79a2e', { seed: 16, wear: .5, rough: .3, metal: .85 });

/* 다리: 두 다리(biped)와 장화(boots)는 bot.js의 관절을 쓰고, 나머지는 통째로 움직인다 */
export function base(kind, { W, p, ps }) {
  const g = new THREE.Group(), roll = [];
  if (kind == 'tread') {
    g.add(M(B(1.1 * W, .8, 1.1, .08), dark, 0, 1.35, 0), M(C(.55, .66, .3, 20), steel, 0, 1.82, 0));
    for (const s of [-1, 1]) { const x = s * .86 * W; g.add(M(B(.56, .84, 1.9, .06), rubber, x, .5, 0), M(B(.62, .16, 2.3, .04), p, x, 1.02, 0), M(B(.1, .4, 1.5, .03), ps, x + s * .3, .72, 0)); for (const z of [-.95, .95]) g.add(M(C(.42, .42, .56, 20), rubber, x, .5, z, 0, 0, HP), M(C(.2, .2, .62, 12), steel, x, .5, z, 0, 0, HP)); for (let i = 0; i < 4; i++) g.add(M(C(.2, .2, .64, 14), steel, x, .28, -.6 + i * .4, 0, 0, HP)); for (let i = 0; i < 9; i++) g.add(M(B(.66, .07, .1, .02), dark, x, .06, -1 + i * .25)); for (const z of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -.9 + i * .6; g.add(M(B(.66, .1, .07, .02), dark, x, .5 + Math.sin(a) * .43, z * (.95 + Math.cos(a) * .43), -z * a)); } }
  }
  if (kind == 'quad') {
    g.add(M(C(.62 * W, .8 * W, .5, 8), dark, 0, 1.65, 0), M(C(.4, .5, .3, 16), steel, 0, 1.95, 0));
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const k = [x * 1.35 * W, 1.95, z * 1.0], f = [x * 1.75 * W, .12, z * 1.35]; g.add(link([x * .45 * W, 1.6, z * .4], k, .36, .4, p), link(k, f, .24, .26, steel), link([k[0] + x * .1, 1.7, k[2] + z * .06], [k[0] + x * .3, .8, k[2] + z * .22], .34, .16, ps), M(new THREE.SphereGeometry(.26, 16, 12), chrome, ...k), M(C(.16, .34, .22, 10), dark, f[0], .11, f[2]), link([x * .3, 1.3, z * .3], [x * 1.1 * W, 1.6, z * .85], .07, 0, chrome, .07)); }
  }
  if (kind == 'wheel') {
    const w = new THREE.Group(); w.position.y = .92; w.add(M(new THREE.TorusGeometry(.62, .3, 14, 30), rubber, 0, 0, 0, 0, HP), M(C(.42, .42, .3, 20), steel, 0, 0, 0, 0, 0, HP), M(C(.14, .14, .9, 14), chrome, 0, 0, 0, 0, 0, HP)); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; w.add(M(B(.44, .1, .12, .02), dark, 0, Math.cos(a) * .9, Math.sin(a) * .9, a)); } g.add(w); roll.push(w);
    for (const s of [-1, 1]) { g.add(link([s * .5, .92, 0], [s * .62 * W, 1.95, -.1], .2, .34, p), M(C(.24, .24, .14, 16), ps, s * .52, .92, 0, 0, 0, HP), link([s * .5, 1.0, -.2], [s * .85 * W, .2, -1.05], .12, .16, steel), M(C(.2, .2, .16, 14), rubber, s * .85 * W, .2, -1.08, 0, 0, HP)); } g.add(M(B(.9 * W, .16, 1.5, .05), ps, 0, 1.86, .1), M(B(.6, .3, .1, .03), p, 0, 1.7, .86, .3));
  }
  if (kind == 'spider') {
    g.add(M(C(.66 * W, .5 * W, .42, 10), dark, 0, 1.62, 0), M(C(.5, .6, .24, 18), steel, 0, 1.92, 0), M(new THREE.SphereGeometry(.4, 18, 12), p, 0, 1.4, -.1));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = (i - 1) * .85, x = s * Math.cos(a), z = Math.sin(a), k = [x * 1.3 * W, 2.15 - Math.abs(i - 1) * .1, z * 1.25], f = [x * 1.95 * W, .06, z * 1.85]; g.add(link([x * .4 * W, 1.6, z * .4], k, .2, .26, p), link(k, f, .13, 0, steel, .02), link([k[0] + x * .06, 1.95, k[2]], [k[0] + x * .34, .95, k[2] + z * .3], .2, .1, ps), M(new THREE.SphereGeometry(.17, 14, 10), chrome, ...k), link([x * .3, 1.35, z * .3], [x * 1.0 * W, 1.85, z * .95], .05, 0, chrome, .05)); }
  }
  if (kind == 'hover') {
    const gl = glow('#7fe9ff', 3); g.add(M(C(.62 * W, .34, .5, 18), dark, 0, 1.66, 0), M(C(.36, .16, .5, 16), steel, 0, 1.25, 0), M(C(.17, .05, .5, 14), gl, 0, .85, 0), M(new THREE.TorusGeometry(.95 * W, .1, 10, 36), p, 0, 1.2, 0, HP), M(new THREE.TorusGeometry(.95 * W, .035, 8, 36), gl, 0, 1.09, 0, HP), M(new THREE.TorusGeometry(.62 * W, .06, 8, 30), steel, 0, .82, 0, HP));
    for (let i = 0; i < 4; i++) { const a = i * HP + HP / 2, x = Math.sin(a), z = Math.cos(a); g.add(link([x * .35, 1.55, z * .35], [x * .95 * W, 1.22, z * .95 * W], .1, .16, steel), M(C(.17, .12, .34, 12), ps, x * .95 * W, 1.16, z * .95 * W), M(C(.1, .02, .3, 10), gl, x * .95 * W, .86, z * .95 * W)); }
  }
  return { g, roll };
}
// 장화: 두 다리에 덧대는 넓은 정강이판
export const boot = (k, W, p) => k.add(M(B(.86 * W, .62, .3, .07), p, 0, -.55, .5, -.12), M(B(.24 * W, .5, .5, .05), steel, .42 * W, -.5, .1), M(B(.24 * W, .5, .5, .05), steel, -.42 * W, -.5, .1), M(new THREE.ConeGeometry(.12, .34, 6), chrome, 0, -.02, .66, HP));

/* 몸통. chest에 담긴 것은 뜯긴다 */
export function torso(kind, body, chest, { W, bp, pn, sp, core }) {
  if (kind == 'barrel') {
    const b = M(C(1.0, .82, 1.3, 24), bp, 0, .86, 0); b.scale.x = W; body.add(b, M(C(.7, .98, .22, 24), steel, 0, 1.58, 0)); for (const y of [.34, .86, 1.38]) { const t = M(new THREE.TorusGeometry(y < .5 ? .86 : 1, .05, 8, 30), steel, 0, y, 0, HP); t.scale.x = W; body.add(t); }
    chest.add(M(C(.46, .46, .3, 24), dark, 0, 0, .26, HP), M(new THREE.TorusGeometry(.46, .08, 10, 26), sp, 0, 0, .42), M(C(.38, .38, .05, 24), core, 0, 0, .4, HP)); for (let i = 0; i < 4; i++) chest.add(M(B(.05, .8, .06, .01), dark, -.24 + i * .16, 0, .46)); chest.add(M(B(.5 * W, .44, .12, .04), pn, -.72 * W, .24, .16, 0, -.55)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; chest.add(M(C(.04, .04, .08, 6), chrome, Math.cos(a) * .46, Math.sin(a) * .46, .5, HP)); }
  } else if (kind == 'wedge') {
    const b = M(new THREE.CylinderGeometry(1.5, .74, 1.15, 4, 1), bp, 0, .92, -.05, 0, Math.PI / 4); const s = new THREE.Group(); s.add(b); s.scale.set(W, 1, .66); b.geometry = b.geometry.toNonIndexed(); b.geometry.computeVertexNormals(); body.add(s, M(B(1.5 * W, .16, .7, .04), steel, 0, 1.52, -.1), M(B(.9 * W, .4, .8, .06), dark, 0, .3, 0));
    for (const x of [-1, 1]) chest.add(M(B(.86 * W, .66, .16, .05), x < 0 ? pn : bp, x * .5 * W, .2, .1, -.12, x * .3, x * .1), M(B(.6 * W, .1, .2, .03), sp, x * .52 * W, -.24, -.02, -.2, x * .3, x * .5)); chest.add(M(B(.13, .8, .16, .03), dark, 0, .06, .2), M(B(.06, .66, .06, .02), core, 0, .06, .29), M(B(.5 * W, .24, .3, .05), sp, 0, -.42, -.06, -.3));
  } else if (kind == 'plow') {
    body.add(M(B(2.1 * W, .95, 1.2, .1), bp, 0, .95, -.05), M(B(1.5 * W, .46, 1.0, .1), dark, 0, .42, 0), M(B(1.8 * W, .24, 1, .08), steel, 0, 1.46, -.04)); chest.add(M(B(.8 * W, .5, .18, .05), pn, 0, .24, .06), M(B(2.2 * W, .46, .12, .03), sp, 0, -.26, .3, .5), M(B(2.2 * W, .3, .12, .03), steel, 0, -.54, .42, -.1)); for (let i = 0; i < 5; i++) chest.add(M(new THREE.ConeGeometry(.1, .3, 4), steel, (-.88 + i * .44) * W, -.56, .58, HP)); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) chest.add(M(B(.4 * W, .05, .06, .01), core, x * .68 * W, .12 + i * .13, .06));
  } else if (kind == 'ribs') {
    const b = bone(); body.add(M(C(.16, .2, 1.4, 10), steel, 0, .86, -.42), M(B(1.3 * W, .3, .8, .08), bp, 0, 1.46, -.08), M(B(1.0 * W, .34, .8, .08), bp, 0, .2, 0), M(new THREE.SphereGeometry(.34, 18, 14), core, 0, .86, -.02)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const o = M(new THREE.TorusGeometry(.8 - Math.abs(i - 1.3) * .06, .075, 8, 18, 2.5), i % 2 ? b : steel, 0, .42 + i * .28, -.05, HP, 0, s > 0 ? -.95 : 1.6); o.scale.x = W * 1.06; body.add(o); }
    chest.add(M(B(.24, 1.02, .16, .04), sp, 0, .02, .16), M(B(.5 * W, .34, .14, .04), pn, 0, .36, .22)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) chest.add(link([s * .1, .22 - i * .24, .2], [s * .62 * W, .32 - i * .24, -.02], .09, .1, b));
  } else if (kind == 'orb') {
    const b = M(new THREE.SphereGeometry(.98, 30, 20), bp, 0, .86, -.08); b.scale.x = W; body.add(b, M(C(.5, .7, .24, 22), steel, 0, 1.68, -.06)); for (const a of [-.5, .5]) { const t = M(new THREE.TorusGeometry(1.04, .055, 8, 36), steel, 0, .86, -.08, HP, a); t.scale.x = W; body.add(t); }
    chest.add(M(C(.52, .58, .3, 26), dark, 0, -.02, .16, HP), M(new THREE.SphereGeometry(.42, 22, 16), core, 0, -.02, .16), M(new THREE.TorusGeometry(.52, .09, 10, 30), sp, 0, -.02, .32), M(B(.44 * W, .26, .1, .03), pn, 0, .54, .1, -.5)); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5; chest.add(link([Math.cos(a) * .5, Math.sin(a) * .5 - .02, .34], [Math.cos(a) * .16, Math.sin(a) * .16 - .02, .56], .11, .08, steel)); }
  } else return false;
  return true;
}

/* 얼굴. e는 빛나는 눈, hc는 색칠한 철판 */
export const FACES = {
  skull(g, e) { const b = bone(), s = M(new THREE.SphereGeometry(.44, 22, 16), b, 0, .42, -.04); s.scale.set(.96, .9, 1); g.add(s, M(B(.6, .24, .5, .08), b, 0, .2, .1), M(B(.44, .14, .4, .05), b, 0, -.06, .12), M(new THREE.ConeGeometry(.055, .12, 3), dark, 0, .24, .37)); for (const x of [-1, 1]) g.add(M(C(.13, .13, .1, 14), dark, x * .17, .38, .33, HP), M(new THREE.SphereGeometry(.062, 12, 8), e, x * .17, .38, .39), M(C(.05, .05, .1, 8), steel, x * .32, .1, .1, 0, 0, HP)); for (let i = 0; i < 6; i++) g.add(M(B(.065, .13, .05, .015), b, -.19 + i * .076, .06, .34)); },
  tv(g, e, hc) { g.add(M(B(.94, .72, .62, .07), hc, 0, .38, -.02), M(B(.78, .56, .06, .03), dark, 0, .4, .3), M(B(.13, .2, .03, .02), e, -.18, .45, .34), M(B(.13, .2, .03, .02), e, .18, .45, .34), M(B(.36, .045, .03, .01), e, 0, .22, .34), M(C(.05, .05, .06, 10), chrome, .4, .1, .3, HP)); g.add(link([-.1, .74, -.1], [-.42, 1.25, -.15], .02, 0, steel, .02), link([.1, .74, -.1], [.36, 1.32, -.15], .02, 0, steel, .02), M(new THREE.SphereGeometry(.05, 10, 8), e, -.42, 1.25, -.15), M(new THREE.SphereGeometry(.05, 10, 8), e, .36, 1.32, -.15)); },
  horn(g, e, hc) { const s = M(new THREE.SphereGeometry(.4, 20, 14), hc, 0, .3, -.02); g.add(s, M(B(.56, .3, .24, .05), steel, 0, .1, .28), M(B(.62, .12, .18, .03), dark, 0, .32, .3), M(B(.16, .05, .05, .01), e, -.15, .32, .4, 0, 0, -.25), M(B(.16, .05, .05, .01), e, .15, .32, .4, 0, 0, .25), M(new THREE.TorusGeometry(.1, .025, 8, 16), chrome, 0, -.02, .42)); for (const x of [-1, 1]) horn(g, [[x * .3, .42, 0], [x * .62, .46, .04], [x * .86, .66, .12], [x * .9, .96, .24], [x * .78, 1.2, .36]], .14, bone()); },
  samurai(g, e, hc) { const s = M(new THREE.SphereGeometry(.44, 22, 12, 0, 6.3, 0, HP), hc, 0, .34, -.02); g.add(s, M(C(.46, .66, .16, 22), dark, 0, .32, -.04), M(B(.5, .36, .3, .06), steel, 0, .1, .2), M(B(.42, .055, .05, .01), e, 0, .2, .37), M(B(.3, .05, .06, .01), dark, 0, .02, .37)); for (const x of [-1, 1]) g.add(M(B(.1, .36, .5, .03), hc, x * .5, .12, -.06, 0, 0, x * .4), M(B(.1, .3, .4, .03), dark, x * .62, .0, -.1, 0, 0, x * .6)); const G = gold(); horn(g, [[0, .5, .42], [-.26, .6, .44], [-.44, .84, .42], [-.46, 1.14, .36]], .075, G); horn(g, [[0, .5, .42], [.26, .6, .44], [.44, .84, .42], [.46, 1.14, .36]], .075, G); g.add(M(C(.12, .12, .06, 16), G, 0, .5, .45, HP)); },
  lamp(g, e, hc) { g.add(M(C(.42, .3, .5, 24), hc, 0, .34, .04, HP), M(new THREE.TorusGeometry(.4, .06, 10, 28), chrome, 0, .34, .3), M(C(.32, .32, .04, 24), e, 0, .34, .29, HP), M(B(.7, .06, .4, .02), dark, 0, .76, .24, .2), M(B(.12, .5, .16, .03), steel, -.46, .2, 0), M(B(.12, .5, .16, .03), steel, .46, .2, 0)); for (let i = 0; i < 3; i++) g.add(M(B(.05, .72, .04, .01), dark, -.18 + i * .18, .34, .36)); },
  shark(g, e, hc) { g.add(M(C(.17, .44, .95, 6), hc, 0, .36, .3, HP), M(B(.5, .12, .7, .04), steel, 0, .04, .26, .18), M(new THREE.ConeGeometry(.26, .5, 3), hc, 0, .82, -.06, -.5)); for (const x of [-1, 1]) { g.add(M(new THREE.SphereGeometry(.07, 12, 8), e, x * .3, .46, .3)); for (let i = 0; i < 4; i++) g.add(M(new THREE.ConeGeometry(.045, .15, 4), chrome, x * (.26 - i * .045), .16, .14 + i * .15, Math.PI), M(new THREE.ConeGeometry(.04, .12, 4), chrome, x * (.22 - i * .04), .14, .2 + i * .13)); } },
  gas(g, e, hc) { g.add(M(new THREE.SphereGeometry(.42, 20, 14), hc, 0, .32, -.04), M(B(.36, .26, .3, .06), rubber, 0, .08, .28), M(C(.14, .17, .22, 14), steel, 0, .04, .48, HP)); for (const x of [-1, 1]) g.add(M(new THREE.TorusGeometry(.14, .04, 8, 20), chrome, x * .19, .36, .33, 0, x * .3), M(C(.12, .12, .04, 18), e, x * .19, .36, .32, HP, 0, -x * .3), M(C(.13, .13, .26, 14), dark, x * .32, -.02, .34, HP, 0, -x * .7), M(C(.14, .14, .05, 14), steel, x * .4, -.02, .43, HP, 0, -x * .7)); },
  hawk(g, e, hc) { g.add(M(B(.6, .5, .66, .1), hc, 0, .24, 0), M(B(.5, .1, .1, .03), dark, 0, .3, .32), M(B(.14, .05, .05, .01), e, -.13, .3, .37, 0, 0, -.2), M(B(.14, .05, .05, .01), e, .13, .3, .37, 0, 0, .2), M(B(.44, .16, .2, .04), steel, 0, .06, .3)); for (let i = 0; i < 6; i++) g.add(M(new THREE.ConeGeometry(.09, .5 - Math.abs(i - 2) * .06, 4), i % 2 ? steel : chrome, 0, .68 - i * .04, .28 - i * .14, .3 - i * .28)); },
};

Object.assign(FACES, {
  // 겹눈과 턱을 가진 벌레
  insect(g, e, hc) { g.add(M(new THREE.ConeGeometry(.4, .72, 3), hc, 0, .3, .04, Math.PI, Math.PI), M(B(.3, .16, .3, .04), steel, 0, .04, .18)); for (const x of [-1, 1]) { const o = M(new THREE.SphereGeometry(.19, 16, 12), e, x * .32, .44, .16); o.scale.set(.8, 1.2, .9); g.add(o, M(new THREE.TorusGeometry(.18, .035, 8, 18), dark, x * .32, .44, .2, 0, x * .5)); horn(g, [[x * .12, .02, .3], [x * .26, -.12, .46], [x * .16, -.26, .6], [x * .02, -.3, .62]], .06, chrome); horn(g, [[x * .12, .62, .1], [x * .26, .95, .2], [x * .5, 1.18, .02], [x * .74, 1.16, -.2]], .035, dark); } },
  // 커다란 눈 하나
  mono(g, e, hc) { g.add(M(new THREE.SphereGeometry(.48, 26, 18), hc, 0, .36, -.04), M(new THREE.TorusGeometry(.32, .08, 10, 28), steel, 0, .38, .3), M(C(.3, .3, .06, 26), dark, 0, .38, .32, HP), M(new THREE.SphereGeometry(.17, 18, 12), e, 0, .38, .34), M(B(.7, .1, .3, .03), hc, 0, .7, .26, .45)); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + HP; g.add(link([Math.cos(a) * .3, .38 + Math.sin(a) * .3, .36], [Math.cos(a) * .15, .38 + Math.sin(a) * .15, .42], .05, .03, chrome)); } for (const x of [-1, 1]) g.add(M(C(.13, .13, .14, 14), steel, x * .48, .34, -.02, 0, 0, HP)); },
  // 표정 없는 가면
  mask(g, e, hc) { const w = paint('#e4ddcc', { seed: 15, wear: .8, rough: .45 }), s = M(new THREE.SphereGeometry(.42, 22, 16), w, 0, .32, .08); s.scale.set(.86, 1.18, .72); g.add(M(B(.66, .72, .46, .12), hc, 0, .34, -.14), s); for (const x of [-1, 1]) g.add(M(B(.19, .05, .06, .02), dark, x * .15, .38, .36, 0, x * .3, x * -.22), M(B(.13, .025, .05, .01), e, x * .15, .38, .385, 0, x * .3, x * -.22), M(B(.05, .3, .04, .01), paint('#a01f1a', { seed: 15, wear: .4 }), x * .17, .16, .33, .1, x * .3)); g.add(M(B(.12, .03, .04, .01), dark, 0, .06, .35), M(B(.06, .3, .06, .02), gold(), 0, .72, .22, -.5)); },
  // 왕관과 긴 턱을 가진 우두머리
  king(g, e, hc) { const G = gold(); g.add(M(B(.64, .62, .6, .1), hc, 0, .3, -.02), M(B(.5, .34, .3, .06), steel, 0, .04, .22), M(B(.17, .06, .05, .01), e, -.15, .34, .3, 0, 0, -.28), M(B(.17, .06, .05, .01), e, .15, .34, .3, 0, 0, .28), M(B(.6, .1, .16, .03), dark, 0, .44, .28), M(C(.42, .38, .16, 18), G, 0, .64, 0)); for (let i = 0; i < 7; i++) { const a = (i - 3) * .55; g.add(M(new THREE.ConeGeometry(.075, .5 - Math.abs(i - 3) * .07, 4), G, Math.sin(a) * .4, .92 - Math.abs(i - 3) * .03, Math.cos(a) * .4 - .02, Math.cos(a) * .12, 0, -Math.sin(a) * .25)); } for (let i = 0; i < 5; i++) g.add(M(B(.05, .26 - Math.abs(i - 2) * .05, .05, .01), chrome, -.16 + i * .08, -.16, .3)); g.add(M(new THREE.OctahedronGeometry(.08), e, 0, .66, .42)); },
});

/* 어깨 장식 */
export const SHOULDERS = {
  spike(g, s) { for (let i = 0; i < 3; i++) g.add(M(new THREE.ConeGeometry(.13, .55 - Math.abs(i - 1) * .1, 6), chrome, s * (.05 + i * .22), .9 - i * .12, .1 - i * .05, 0, 0, -s * (.05 + i * .4))); },
  dome(g, s, p, q) { const o = M(new THREE.SphereGeometry(.7, 24, 14, 0, 6.3, 0, HP), p, s * .22, .3, 0, 0, 0, -s * .3); g.add(o, M(new THREE.TorusGeometry(.7, .07, 8, 28), q, s * .22, .3, 0, HP, s * .3)); for (let i = 0; i < 5; i++) { const a = i / 5 * 3.14; g.add(M(C(.05, .05, .07, 6), chrome, s * .22 + Math.cos(a) * .56, .66, Math.sin(a) * .52)); } },
  pod(g, s, p, q) { g.add(M(B(.84, .6, 1, .06), p, s * .26, 1.0, -.05), M(B(.9, .1, 1.04, .03), q, s * .26, 1.33, -.05)); for (let i = 0; i < 6; i++) { const x = s * .26 - .25 + i % 3 * .25, y = .88 + (i / 3 | 0) * .25; g.add(M(C(.1, .1, .08, 12), dark, x, y, .46, HP), M(new THREE.ConeGeometry(.07, .16, 10), q, x, y, .52, HP)); } },
  tire(g, s, p, q) { for (const x of [.1, .5]) g.add(M(new THREE.TorusGeometry(.5, .2, 10, 24), rubber, s * x, .5, 0, 0, HP)); g.add(M(C(.3, .3, .2, 14), q, s * .66, .5, 0, 0, 0, HP), M(C(.08, .08, .3, 8), chrome, s * .7, .5, 0, 0, 0, HP)); },
  fin(g, s, p, q) { for (let i = 0; i < 3; i++) g.add(M(B(.07, .9 - i * .16, .62 - i * .1, .03), i % 2 ? p : q, s * (.1 + i * .22), .96 - i * .12, -.22, -.55, 0, -s * (.25 + i * .24))); },
  stack(g, s, p, q) { for (let i = 0; i < 3; i++) g.add(M(C(.12, .12, .8 - i * .14, 14), chrome, s * (.05 + i * .26), 1.0 - i * .1, -.2, -.2), M(C(.15, .15, .1, 14), dark, s * (.05 + i * .26), 1.4 - i * .17, -.28, -.2)); g.add(M(B(.86, .16, .5, .04), q, s * .28, .72, -.15)); },
};
Object.assign(SHOULDERS, {
  crystal(g, s, p, q) { const m = new THREE.MeshStandardMaterial({ color: '#9fdcf0', emissive: '#3aa8d8', emissiveIntensity: .9, roughness: .12, metalness: .2, flatShading: true }); for (const [x, y, z, h, a, b] of [[.18, .98, 0, .9, -.1, .1], [.42, .9, .16, .66, -.45, -.25], [.02, .9, -.2, .6, .25, .3], [.52, .74, -.12, .46, -.85, .15], [.24, .84, .3, .44, -.15, -.6]]) g.add(M(new THREE.CylinderGeometry(.02, .13, h, 5), m, s * x, y, z, -b, 0, s * a)); g.add(M(B(.8, .16, .8, .05), q, s * .24, .62, 0, 0, 0, -s * .14)); },
  blade(g, s, p, q) { for (let i = 0; i < 3; i++) { g.add(link([s * .1, .62 - i * .05, .2 - i * .28], [s * (.95 - i * .1), 1.5 - i * .22, .1 - i * .34], .3 - i * .04, .06, i % 2 ? q : chrome)); g.add(M(C(.09, .09, .12, 10), dark, s * .16, .66, .2 - i * .28)); } },
});
/* 등 장식 */
export const BACKS = {
  wings(g, W, p, q) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const o = new THREE.Group(); o.add(M(B(.34 - i * .02, 2.5 - i * .3, .07, .03), i % 2 ? q : p, 0, 1.2 - i * .14, 0), M(B(.08, 2.3 - i * .3, .04, .01), steel, .15, 1.2 - i * .14, .04)); o.position.set(s * .36 * W, 1.35, -.9 - i * .04); o.rotation.set(-.2, 0, -s * (.26 + i * .3)); g.add(o); } },
  saw(g) { const b = new THREE.Group(); b.position.set(0, 1.75, -.95); b.userData.spin = 1; b.add(disc(.95, 20, steel), M(C(.2, .2, .16, 16), chrome, 0, 0, .03, HP)); g.add(b, M(B(.24, 1.2, .2, .04), dark, 0, 1.1, -1.08), M(B(.7, .2, .3, .04), dark, 0, .9, -1.0)); },
  crane(g, W, p, q) { g.add(link([.5 * W, .9, -.95], [.62 * W, 2.6, -.8], .24, .24, p), link([.62 * W, 2.55, -.85], [-.2, 3.1, .5], .2, .22, q), M(C(.13, .13, .4, 14), chrome, .62 * W, 2.58, -.83, 0, 0, HP), link([-.2, 3.05, .5], [-.2, 2.6, .5], .02, 0, dark, .02), M(new THREE.TorusGeometry(.13, .045, 8, 16, 4.6), steel, -.2, 2.44, .5, 0, 0, -.8)); },
  tanks(g, W, p, q, core) { for (const s of [-1, 1]) g.add(M(C(.32, .32, 1.3, 20), p, s * .42 * W, 1.15, -1.1), M(new THREE.SphereGeometry(.32, 18, 10), q, s * .42 * W, 1.8, -1.1), M(C(.335, .335, .12, 20), core, s * .42 * W, 1.3, -1.1), M(C(.34, .34, .08, 20), steel, s * .42 * W, .8, -1.1), M(C(.07, .07, .24, 10), chrome, s * .42 * W, 2.2, -1.1)); },
  flag(g, W, p, q) { const f = new THREE.PlaneGeometry(1.2, .8, 10, 1), a = f.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 4.5) * .1); f.computeVertexNormals(); const m = q.clone(); m.side = THREE.DoubleSide; m.onBeforeCompile = q.onBeforeCompile; m.customProgramCacheKey = q.customProgramCacheKey; g.add(M(C(.035, .035, 2.6, 8), chrome, .6 * W, 2.1, -.95), M(f, m, .6 * W - .62, 2.95, -.95), M(new THREE.SphereGeometry(.08, 10, 8), gold(), .6 * W, 3.42, -.95)); },
};
Object.assign(BACKS, {
  halo(g, W, p, q, core) { g.add(M(new THREE.TorusGeometry(1.25, .07, 10, 48), gold(), 0, 1.95, -.95), M(new THREE.TorusGeometry(1.1, .03, 8, 48), core, 0, 1.95, -.95), link([0, .9, -.9], [0, 1.3, -.98], .16, .12, dark)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.add(link([Math.cos(a) * 1.28, 1.95 + Math.sin(a) * 1.28, -.95], [Math.cos(a) * (i % 2 ? 1.5 : 1.8), 1.95 + Math.sin(a) * (i % 2 ? 1.5 : 1.8), -.98], .09, 0, i % 2 ? steel : gold(), .01)); } },
  spines(g, W, p, q) { for (let i = 0; i < 5; i++) for (const s of i % 2 ? [-1, 1] : [0]) g.add(link([s * .34 * W, .5 + i * .28, -.7], [s * .85 * W, 1.1 + i * .42, -1.5 - (4 - i) * .06], .15, 0, i % 2 ? q : chrome, .012)); },
  cannon(g, W, p, q, core) { const x = .72 * W; g.add(link([x, .9, -.8], [x, 1.9, -.7], .3, .3, dark), M(B(.5, .46, 1.0, .06), p, x, 2.15, -.5), M(C(.15, .17, 1.5, 16), steel, x, 2.2, .55, HP), M(C(.21, .21, .26, 16), q, x, 2.2, 1.25, HP), M(C(.11, .11, .04, 14), core, x, 2.2, 1.4, HP)); for (let i = 0; i < 3; i++) g.add(M(new THREE.TorusGeometry(.18, .03, 8, 16), chrome, x, 2.2, .2 + i * .24)); },
});
/* 내 로봇 머리 장식 */
export const TOPS = {
  horns(g) { const b = bone(); for (const x of [-1, 1]) horn(g, [[x * .24, .5, 0], [x * .5, .58, .02], [x * .68, .8, .1], [x * .66, 1.1, .2]], .12, b); },
  mohawk(g, p, q) { for (let i = 0; i < 6; i++) g.add(M(new THREE.ConeGeometry(.1, .52 - Math.abs(i - 2) * .06, 4), q, 0, .72 - i * .04, .26 - i * .13, .3 - i * .26)); },
  crown(g) { const G = gold(); g.add(M(C(.4, .36, .2, 20), G, 0, .6, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.add(M(new THREE.ConeGeometry(.09, .28, 4), G, Math.sin(a) * .37, .82, Math.cos(a) * .37), M(new THREE.SphereGeometry(.045, 10, 8), i % 2 ? chrome : glow('#ff3a2a', 2), Math.sin(a) * .39, .62, Math.cos(a) * .39)); } },
  helmet(g) { const y = paint('#e0b020', { seed: 17, wear: .5, rough: .4 }); g.add(M(new THREE.SphereGeometry(.46, 22, 12, 0, 6.3, 0, HP), y, 0, .44, 0), M(C(.6, .6, .05, 24), y, 0, .45, .08), M(B(.1, .1, .84, .03), y, 0, .87, 0)); },
  crest(g) { const G = gold(); for (const x of [-1, 1]) horn(g, [[0, .5, .36], [x * .3, .62, .38], [x * .5, .9, .36], [x * .5, 1.26, .3]], .08, G); g.add(M(C(.13, .13, .07, 16), G, 0, .5, .4, HP)); },
  siren(g) { g.add(M(C(.24, .27, .1, 18), dark, 0, .54, 0), M(C(.17, .2, .24, 18), glow('#ff2a1c', 4), 0, .7, 0), M(new THREE.SphereGeometry(.17, 16, 8, 0, 6.3, 0, HP), glow('#ff2a1c', 4), 0, .82, 0)); },
};
