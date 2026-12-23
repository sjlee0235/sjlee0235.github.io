// 군주의 장부 — 도트 그림. 1픽셀 단위 버퍼(Pix)에 명암 타원·외곽선을 얹어 그린다.
// 톤: 짙은 보라 외곽선, 차가운 그림자, 3~4단 명암 (눈 덮인 숲 + 꼬마 기사 느낌)
import { TERRITORIES, KINGDOMS, LINKS } from './data.js';
import { HERO, heroPix, miniPix, folkPix } from './hero.js';
import { settlementPix, SET_CX, SET_BY } from './build.js';
export { CASTLE, castleScene, glow } from './build.js';

export const MAP_W = 288, MAP_H = 192;
export const OL = '#24182e';

const RGB = new Map();
export function rgb(hex) {
  let v = RGB.get(hex);
  if (!v) { v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; RGB.set(hex, v); }
  return v;
}

// ── 픽셀 버퍼 ────────────────────────────────────────────────────
export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  ell(cx, cy, rx, ry, c, only) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / (rx + 0.35)) ** 2 + ((y - cy) / (ry + 0.35)) ** 2 <= 1 && (!only || this.get(x, y) != null)) this.set(x, y, c);
    }
    return this;
  }
  // 명암 공: [어둠, 중간, 밝음, 반짝]
  ball(cx, cy, rx, ry, t) {
    this.ell(cx, cy, rx, ry, t[0]);
    this.ell(cx - 0.5, cy - 0.7, rx - 0.7, ry - 0.8, t[1]);
    if (rx > 2) this.ell(cx - rx * 0.32, cy - ry * 0.38, rx * 0.42, ry * 0.36, t[2]);
    if (t[3] && rx > 3) this.set(cx - rx * 0.48, cy - ry * 0.55, t[3]);
    return this;
  }
  tri(cx, top, h, w0, w1, c) { for (let j = 0; j < h; j++) { const w = w0 + ((w1 - w0) * j) / Math.max(1, h - 1); this.rect(Math.round(cx - w / 2), top + j, Math.round(w), 1, c); } return this; }
  line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c); return this; }
  outline(c = OL) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) != null) continue;
      if (this.get(x + 1, y) != null || this.get(x - 1, y) != null || this.get(x, y + 1) != null || this.get(x, y - 1) != null) add.push([x, y]);
    }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }
  stamp(p, ox, oy) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.d[y * p.w + x]; if (c) this.set(ox + x, oy + y, c); } return this; }
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const x = c.getContext('2d');
    const img = x.createImageData(this.w, this.h);
    this.d.forEach((col, i) => {
      if (!col) return;
      const [r, g, b] = rgb(col);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    });
    x.putImageData(img, 0, 0);
    return c;
  }
}
const cache = new Map();
export const cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// ── 잡음 ─────────────────────────────────────────────────────────
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, sc, s) {
  const fx = x / sc, fy = y / sc, x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x, y, s) => noise(x, y, 18, s) * 0.6 + noise(x, y, 7, s + 1) * 0.3 + noise(x, y, 3, s + 2) * 0.1;

// ── 지형 ─────────────────────────────────────────────────────────
const GROUND = {
  grass: ['#3f7a46', '#4f8f4c', '#62a555', '#7cba62'],
  snow: ['#a9b9d8', '#cfdcec', '#e6eef7', '#f7fafd'],
  sand: ['#c09a5c', '#d6b472', '#e6c98a', '#f2deaa'],
  swamp: ['#33503e', '#3f6048', '#4d7052', '#62845e'],
};
const BIOMES = [
  { kind: 'snow', x: 30, y: 36, r: 62 },
  { kind: 'sand', x: 256, y: 170, r: 62 },
  { kind: 'swamp', x: 264, y: 76, r: 24 },
];
const LAKES = [{ x: 168, y: 148, rx: 20, ry: 10 }, { x: 108, y: 100, rx: 8, ry: 5 }];
const MOUNTAINS = [[150, 26, 9], [166, 22, 11], [180, 46, 8], [142, 52, 7], [276, 104, 9], [280, 136, 8], [100, 40, 7], [14, 92, 8], [58, 52, 7], [120, 20, 6]];
const FORESTS = [[198, 22, 22], [228, 54, 14], [126, 76, 12], [60, 98, 12], [106, 140, 12], [226, 124, 10], [24, 70, 14], [80, 18, 12], [262, 30, 10]];

function biomeAt(x, y) {
  for (const b of BIOMES) if (Math.hypot(x - b.x, y - b.y) < b.r + (fbm(x, y, 7) - 0.5) * 26) return b.kind;
  return 'grass';
}
const lakeV = (x, y) => Math.min(...LAKES.map((l) => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 + (noise(x, y, 5, 3) - 0.5) * 0.6));
const riverX = (y) => 157 + Math.sin(y / 13) * 7 + (y - 60) * 0.12;
const inRiver = (x, y) => y > 36 && y < 142 && Math.abs(x - riverX(y)) < 1.6 + (y > 100 ? 0.6 : 0);
const nearTown = (x, y, d) => TERRITORIES.some((t) => Math.abs(t.x - x) < d && Math.abs(t.y - y) < d * 0.8);

let nearest = null;
function computeNearest() {
  nearest = new Int16Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let best = -1, bd = 1e9;
    for (const t of TERRITORIES) {
      const d = (x - t.x) ** 2 + (y - t.y) ** 2 * 1.15 + (noise(x, y, 6, 21) - 0.5) * 260;
      if (d < bd) { bd = d; best = t.id; }
    }
    nearest[y * MAP_W + x] = bd < 52 * 52 ? best : -1;
  }
}

export function pineSprite(snowy) {
  return cached(`pine${snowy}`, () => {
    const p = new Pix(11, 15);
    const t = ['#173a3c', '#1f5046', '#2c6a52', '#46875c'];
    for (let k = 0; k < 3; k++) {
      const top = 1 + k * 3, h = 5, w1 = 5 + k * 2;
      p.tri(5, top, h, 1, w1, t[0]);
      p.tri(4.6, top, h - 1, 1, w1 - 2, t[1]);
      p.tri(4, top + 1, h - 2, 1, Math.max(1, w1 - 5), t[2]);
      if (snowy) { p.rect(5 - Math.floor(w1 / 2) + 1, top + h - 2, w1 - 3, 1, '#e6eef7'); p.set(4, top, '#f7fafd'); }
    }
    p.rect(4, 12, 2, 2, '#4a3040');
    return p.outline().canvas();
  });
}
function bushSprite(kind, v) {
  return cached(`bush${kind}${v}`, () => {
    const p = new Pix(14, 13);
    const t = kind === 'swamp' ? ['#1f3a34', '#2f5244', '#41684e', '#6a8a5e'] : ['#1f4a3e', '#2c6a4c', '#46905a', '#78b86c'];
    p.ball(5, 7, 4, 3.5, t); p.ball(9, 6.5, 3.5, 3.5, t); p.ball(7, 4, 3.5, 3, t);
    if (v % 2) p.ball(4, 4.5, 2.5, 2.5, t);
    p.set(6, 2, '#8cc47a'); p.set(9, 4, '#8cc47a');
    return p.outline().canvas();
  });
}
function rockSprite(snowy) {
  return cached(`rock${snowy}`, () => {
    const p = new Pix(8, 6);
    p.ball(3.5, 3, 3, 2.2, ['#3c3550', '#5c5672', '#8a86a0', '#b8b6c8']);
    if (snowy) p.rect(2, 1, 3, 1, '#f7fafd');
    return p.outline().canvas();
  });
}
function mountainSprite(r, snowy) {
  return cached(`mt${r}${snowy}`, () => {
    const w = r * 2 + 3, h = r + 4;
    const p = new Pix(w, h);
    const cx = r + 1;
    for (let j = 0; j <= r; j++) {
      for (let i = -j; i <= j; i++) {
        const x = cx + i, y = 1 + j;
        const left = i < -j * 0.15;
        let c = left ? '#8a86a0' : '#5c5672';
        if (j < r * 0.38) c = left ? '#f7fafd' : '#cfdcec';
        else if (j < r * 0.48 && hash(x, y, 4) > 0.45) c = left ? '#e6eef7' : '#a9b9d8';
        if (!left && hash(x, y, 9) > 0.86) c = '#3c3550';
        p.set(x, y, c);
      }
    }
    if (snowy) for (let i = -r; i <= r; i++) if (hash(i, 3, 2) > 0.5) p.set(cx + i, r + 1, '#e6eef7');
    return p.outline().canvas();
  });
}

let terrainCache = null;
export function terrain() {
  if (terrainCache) return terrainCache;
  if (!nearest) computeNearest();
  const c = document.createElement('canvas');
  c.width = MAP_W; c.height = MAP_H;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const img = x.createImageData(MAP_W, MAP_H);
  const put = (px, py, hex) => { const i = (py * MAP_W + px) * 4, [r, g, b] = rgb(hex); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; };
  for (let py = 0; py < MAP_H; py++) for (let px = 0; px < MAP_W; px++) {
    const b = biomeAt(px, py);
    const pal = GROUND[b];
    const n = fbm(px, py, 1) + (hash(px, py, 2) - 0.5) * 0.12;
    const dith = (px + py) % 2 === 0 ? 0.03 : -0.03;
    const v = n + dith;
    let col = v < 0.36 ? pal[0] : v < 0.5 ? pal[1] : v < 0.66 ? pal[2] : pal[3];
    const lv = lakeV(px, py);
    if (lv < 1) col = lv > 0.78 ? '#6aa8e0' : lv > 0.5 ? '#3f7cc8' : '#2f5fa8';
    else if (lv < 1.18) col = b === 'snow' ? '#f7fafd' : '#d6c08a';
    else if (inRiver(px, py)) col = Math.abs(px - riverX(py)) < 0.6 ? '#6aa8e0' : '#3f7cc8';
    if (lv < 0.5 && hash(px, py, 5) > 0.93) col = '#d8ecf8';
    put(px, py, col);
  }
  x.putImageData(img, 0, 0);
  // 풀 뭉치·꽃
  for (let i = 0; i < 900; i++) {
    const px = Math.floor(hash(i, 7, 31) * MAP_W), py = Math.floor(hash(i, 8, 31) * MAP_H);
    if (lakeV(px, py) < 1.3 || inRiver(px, py)) continue;
    const b = biomeAt(px, py);
    if (b === 'grass') {
      x.fillStyle = '#3f7a46'; x.fillRect(px, py, 1, 1); x.fillRect(px + 2, py, 1, 1);
      x.fillStyle = '#7cba62'; x.fillRect(px + 1, py - 1, 1, 1);
      if (i % 23 === 0) { x.fillStyle = i % 2 ? '#f2e07a' : '#f4f7fb'; x.fillRect(px + 4, py + 1, 1, 1); }
    } else if (b === 'snow' && i % 2) { x.fillStyle = '#a9b9d8'; x.fillRect(px, py, 2, 1); }
    else if (b === 'sand' && i % 3 === 0) { x.fillStyle = '#c09a5c'; x.fillRect(px, py, 2, 1); }
  }
  // 길
  for (const [a, b] of LINKS) {
    const A = TERRITORIES[a], B = TERRITORIES[b];
    const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y));
    for (let i = 3; i <= n - 3; i++) {
      const px = Math.round(A.x + ((B.x - A.x) * i) / n), py = Math.round(A.y + ((B.y - A.y) * i) / n);
      if (lakeV(px, py) < 1) continue;
      x.fillStyle = inRiver(px, py) ? '#8a6a44' : biomeAt(px, py) === 'snow' ? '#b8a0a0' : '#b08a5a';
      x.fillRect(px, py, 2, 2);
      if (i % 5 === 0) { x.fillStyle = '#8a6a44'; x.fillRect(px + 1, py + 1, 1, 1); }
    }
  }
  // 장식: 그림자 → 물체 (위에서 아래 순서)
  const props = [];
  for (const [mx, my, r] of MOUNTAINS) props.push({ y: my + r, draw: () => { const s = mountainSprite(r, biomeAt(mx, my) === 'snow'); x.fillStyle = 'rgba(36,24,46,.22)'; x.fillRect(mx - r + 2, my + r + 2, r * 2, 2); x.drawImage(s, mx - r - 1, my - 1); } });
  for (const [fx, fy, fr] of FORESTS) {
    for (let i = 0; i < fr * 2.2; i++) {
      const tx = Math.round(fx + (hash(i, fx, 4) - 0.5) * fr * 2.2), ty = Math.round(fy + (hash(i, fy, 5) - 0.5) * fr * 1.5);
      if (nearTown(tx, ty, 13) || lakeV(tx, ty) < 1.3 || inRiver(tx, ty) || tx < 4 || tx > MAP_W - 6) continue;
      const bi = biomeAt(tx, ty);
      const pine = bi === 'snow' || hash(i, 3, fx) > 0.6;
      props.push({ y: ty, draw: () => {
        x.fillStyle = bi === 'snow' ? 'rgba(80,96,150,.35)' : 'rgba(20,30,30,.28)';
        x.fillRect(tx - 3, ty + 1, 8, 2);
        if (pine) x.drawImage(pineSprite(bi === 'snow'), tx - 5, ty - 13);
        else x.drawImage(bushSprite(bi, i), tx - 7, ty - 10);
      } });
    }
  }
  for (let i = 0; i < 46; i++) {
    const px = Math.floor(hash(i, 1, 11) * (MAP_W - 10)) + 5, py = Math.floor(hash(i, 2, 11) * (MAP_H - 10)) + 6;
    if (nearTown(px, py, 12) || lakeV(px, py) < 1.3 || inRiver(px, py)) continue;
    const bi = biomeAt(px, py);
    props.push({ y: py, draw: () => {
      if (bi === 'sand' && i % 2) { x.fillStyle = '#3c6a3a'; x.fillRect(px, py - 4, 2, 5); x.fillRect(px - 2, py - 3, 1, 2); x.fillRect(px + 3, py - 2, 1, 2); x.fillStyle = '#62a555'; x.fillRect(px, py - 4, 1, 4); }
      else if (bi === 'swamp') { x.fillStyle = '#2a4a48'; x.fillRect(px - 2, py, 6, 2); x.fillStyle = '#6aa8a0'; x.fillRect(px - 1, py, 2, 1); x.fillStyle = '#7a9a5a'; x.fillRect(px + 3, py - 3, 1, 3); }
      else x.drawImage(rockSprite(bi === 'snow'), px - 4, py - 4);
    } });
  }
  props.sort((a, b) => a.y - b.y).forEach((p) => p.draw());
  // 가장자리 그늘
  const g = x.createLinearGradient(0, 0, 0, MAP_H);
  g.addColorStop(0, 'rgba(36,24,46,.18)'); g.addColorStop(0.15, 'rgba(36,24,46,0)'); g.addColorStop(0.85, 'rgba(36,24,46,0)'); g.addColorStop(1, 'rgba(36,24,46,.22)');
  x.fillStyle = g; x.fillRect(0, 0, MAP_W, MAP_H);
  terrainCache = c;
  return c;
}

// 영토 색 + 경계선
export function ownership(owners) {
  if (!nearest) computeNearest();
  const c = document.createElement('canvas');
  c.width = MAP_W; c.height = MAP_H;
  const x = c.getContext('2d');
  const img = x.createImageData(MAP_W, MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let px = 0; px < MAP_W; px++) {
    const id = nearest[y * MAP_W + px];
    if (id < 0) continue;
    const owner = owners[id];
    let edge = false, outer = false;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = px + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const n = nearest[ny * MAP_W + nx];
      if (n !== id) { edge = true; if (n < 0 || owners[n] !== owner) outer = true; }
    }
    const i = (y * MAP_W + px) * 4;
    const K = KINGDOMS[owner];
    if (outer) {
      const [r, g, b] = rgb(owner === 'N' ? '#5a4440' : K.dark);
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = owner === 'N' ? 110 : 235;
    } else if (edge && (px + y) % 2 === 0) {
      img.data[i] = 36; img.data[i + 1] = 24; img.data[i + 2] = 46; img.data[i + 3] = 50;
    } else if (owner !== 'N') {
      const [r, g, b] = rgb(K.color);
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = (px + y) % 2 ? 46 : 62;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ── 성·마을 (그림은 build.js) ─────────────────────────────────────
export function settlementSprite(level, owner) { return cached(`set${level}${owner}`, () => settlementPix(level, owner).canvas()); }
export function settlement(ctx, cx, cy, level, owner) {
  ctx.fillStyle = 'rgba(36,24,46,.28)';
  const w = level >= 4 ? 46 : level === 3 ? 34 : 28;
  ctx.fillRect(cx - w / 2, cy + 1, w, 3); ctx.fillRect(cx - w / 2 + 2, cy + 4, w - 4, 1);
  ctx.drawImage(settlementSprite(level, owner), cx - SET_CX, cy - SET_BY + 2);
}

// ── 꼬마 병사 (지도 위 부대) ──────────────────────────────────────
// 일반 병사 12×15: 무기만 종류에 따라 (창·활·칼)
// 지도·전투 병사는 hero.js의 작은 병사 그림을 쓴다 (나라 색 겉옷·망토)
export function trooper(owner, cls = 'sword') { return unitSprite(owner, cls); }

const SPECIAL_IDS = new Set(['dwarf', 'elf', 'knight', 'mage', 'griffin', 'ogre', 'dragon', 'archmage', 'titan']);
export const hasSpecialSprite = (cls) => SPECIAL_IDS.has(cls);
export function unitSprite(owner, cls) {
  return cached(`mu${owner}${cls}`, () => miniPix(cls, owner).canvas());
}
// 전신 36×40 (모집 카드·상인·제목 화면)
export function hero(id) { return cached(`he${id}`, () => heroPix(id).canvas()); }
export const heroURL = (id) => toURL(`h:${id}`, () => hero(id));
// 발밑 가운데(cx, by)에 맞춰 그린다. flip이면 좌우를 뒤집는다
export function drawUnit(ctx, owner, cls, cx, by, flip = false) {
  const c = unitSprite(owner, cls);
  const x = Math.round(cx - c.width / 2), y = Math.round(by - c.height);
  if (!flip) { ctx.drawImage(c, x, y); return; }
  ctx.save(); ctx.translate(x + c.width, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore();
}
export const unitURL = (owner, cls) => toURL(`u:${owner}:${cls}`, () => unitSprite(owner, cls));

// ── 초상 32×32 (용병·상인) ───────────────────────────────────────
const SKIN = ['#b8705e', '#d99a82', '#f4c7a8', '#fde2cc'];
const ARMOR = ['#3c3a58', '#6a6a8a', '#9c9cb8', '#e0e4f0'];
const LOOKS = {
  militia: { head: 'cap', hc: ['#5a3a2a', '#8a5a3a', '#b0804e', '#d8a870'], hair: '#7a4a2a', body: 'cloth', bc: ['#4a3a30', '#7a6048', '#9a7c5c'], scarf: '#a85a3a', weapon: 'pitch', eye: ['#3a2a20', '#6a4a30'] },
  spear: { head: 'kettle', hc: ARMOR, hair: '#c8a040', body: 'armor', scarf: '#3a6ac8', weapon: 'spear', eye: ['#2a5a3a', '#4a9a5a'] },
  archer: { head: 'hood', hc: ['#1f4a3a', '#2f6a4a', '#4a8a5a', '#7ab07a'], hair: '#5a3a2a', body: 'cloth', bc: ['#1f4a3a', '#2f6a4a', '#4a8a5a'], scarf: '#8a5a3a', weapon: 'bow', eye: ['#3a2a20', '#7a5a3a'] },
  sword: { head: 'knight', hc: ARMOR, plume: ['#8a1f30', '#c83a4a', '#f07a7a'], hair: '#c0602e', body: 'armor', scarf: '#c83a4a', weapon: 'sword', eye: ['#1f4f9a', '#5fb0f0'] },
  pike: { head: 'kettle', hc: ARMOR, hair: '#8a5a2a', body: 'armor', scarf: '#2f8a5a', weapon: 'spear', eye: ['#3a2a20', '#7a5a3a'] },
  crossbow: { head: 'cap', hc: ['#3a2a40', '#5a4060', '#8a6a90', '#b098c0'], hair: '#2a1a14', body: 'cloth', bc: ['#3a2a40', '#5a4060', '#8a6a90'], scarf: '#c8a040', weapon: 'bow', eye: ['#3a2a20', '#6a4a30'] },
  cavalry: { head: 'knight', hc: ARMOR, plume: ['#5a3a10', '#c8902a', '#f2c75c'], hair: '#3a2a20', body: 'armor', scarf: '#3a6ac8', weapon: 'lance', eye: ['#2a3a5a', '#5a7ab0'] },
  veteran: { head: 'kettle', hc: ['#3c3a48', '#5a5868', '#8a8898', '#c0c0d0'], hair: '#c8c8d0', beard: ['#8a8a98', '#b8b8c8', '#e8e8f0'], body: 'armor', scarf: '#7a1f30', weapon: 'sword', eye: ['#3a2a20', '#6a4a30'] },
  heavy: { head: 'knight', hc: ['#2a2838', '#4a4860', '#7a7890', '#b0b0c8'], hair: '#2a1a14', body: 'armor', ac: ['#2a2838', '#4a4860', '#7a7890', '#b0b0c8'], scarf: '#8a1f30', weapon: 'club', eye: ['#5a2a1a', '#a05a2a'] },
  dwarf: { head: 'horn', hc: ARMOR, hair: '#c86a2a', beard: ['#8a3a1a', '#c86a2a', '#f09a4a'], body: 'armor', scarf: '#8a5a3a', weapon: 'axe', eye: ['#3a2a20', '#6a4a30'], short: true },
  elf: { head: 'hair', hair: '#f2e08a', hairT: ['#b8902a', '#e0c050', '#f8ec9a', '#ffffff'], ears: true, body: 'cloth', bc: ['#1f5a4a', '#2f8a6a', '#5ab08a'], scarf: '#e0d8a0', weapon: 'bow', eye: ['#1f6a4a', '#5ad0a0'] },
  knight: { head: 'knight', hc: ARMOR, plume: ['#1f4f9a', '#2f6fd0', '#7fc0f8'], hair: '#c0602e', body: 'armor', scarf: '#c83a4a', weapon: 'sword', eye: ['#1f4f9a', '#5fb0f0'] },
  mage: { head: 'wizard', hc: ['#2a1f5a', '#4a3a9a', '#7a6ad0', '#b0a0f8'], hair: '#e8e8f4', beard: ['#a0a0b8', '#d8d8e8', '#ffffff'], body: 'cloth', bc: ['#2a1f5a', '#4a3a9a', '#7a6ad0'], scarf: '#f2c75c', weapon: 'staff', eye: ['#5a3aa0', '#a080f0'] },
  griffin: { head: 'wing', hc: ['#8a6a2a', '#c8a04a', '#f2d88a', '#ffffff'], hair: '#5a3a2a', body: 'armor', scarf: '#c8a04a', weapon: 'spear', eye: ['#8a5a1a', '#f2b040'] },
  ogre: { head: 'ogre', skin: ['#3a5a30', '#5a8040', '#7aa858', '#a8d080'], hair: '#3a2a20', body: 'cloth', bc: ['#4a3020', '#7a5030', '#a07048'], scarf: '#6a4a30', weapon: 'club', eye: ['#a02a1a', '#f0602a'], tusk: true },
  dragon: { head: 'knight', hc: ['#5a1f2a', '#a02a3a', '#e05a4a', '#f8b090'], plume: ['#8a5a10', '#f2c75c', '#fff2a8'], hair: '#e8e8f4', body: 'armor', ac: ['#5a1f2a', '#a02a3a', '#e05a4a', '#f8b090'], scarf: '#f2c75c', weapon: 'lance', eye: ['#a05a10', '#f2c75c'] },
  archmage: { head: 'wizard', hc: ['#0f2a4a', '#1f5a8a', '#3a90c8', '#9ad8f8'], hair: '#ffffff', beard: ['#a0a0b8', '#e8e8f4', '#ffffff'], body: 'cloth', bc: ['#0f2a4a', '#1f5a8a', '#3a90c8'], scarf: '#9ad8f8', weapon: 'staff', eye: ['#1f6aa0', '#9ad8f8'] },
  titan: { head: 'horn', hc: ['#4a3a2a', '#7a5a3a', '#a8804e', '#d8b080'], skin: ['#8a5a40', '#b07a5a', '#d8a07a', '#f0c8a0'], hair: '#2a1a14', beard: ['#1a1010', '#3a2a20', '#5a4030'], body: 'cloth', bc: ['#3a2a20', '#6a4a30', '#8a6a48'], scarf: '#c83a4a', weapon: 'club', eye: ['#6a2a10', '#d06a2a'] },
  // 상인
  hamel: { head: 'wide', hc: ['#3a2a20', '#6a4a2a', '#8a6a3a', '#b08a5a'], hair: '#7a4a2a', mustache: '#5a3a20', body: 'cloth', bc: ['#6a1f2a', '#a83a3a', '#d06050'], scarf: '#f2c75c', eye: ['#3a2a20', '#6a4a30'] },
  grom: { head: 'horn', hc: ['#6a4a1a', '#b07a2a', '#e0a84a', '#f8d888'], hair: '#9a9ab0', beard: ['#6a6a80', '#a8a8c0', '#e0e0ec'], body: 'cloth', bc: ['#2a3a4a', '#4a6070', '#6a8898'], scarf: '#f2c75c', eye: ['#3a2a20', '#6a4a30'], short: true },
  lysel: { head: 'hood', hc: ['#14402f', '#1f6a4a', '#3a9a6a', '#8ad0a0'], hair: '#f2e08a', ears: true, body: 'cloth', bc: ['#14402f', '#1f6a4a', '#3a9a6a'], scarf: '#e8d8a8', eye: ['#1f6a4a', '#5ad0a0'] },
  kasim: { head: 'turban', hc: ['#a8a090', '#d8d0c0', '#f2ece0', '#ffffff'], skin: ['#6a3a2a', '#9a5a3a', '#c07a50', '#e0a070'], hair: '#1a1010', beard: ['#100808', '#2a1a14', '#4a3020'], body: 'cloth', bc: ['#1f3a7a', '#2f5ab0', '#5a8ad8'], scarf: '#f2c75c', eye: ['#3a2a20', '#6a4a30'] },
};
export const LOOK_IDS = Object.keys(LOOKS);

function face(p, L) {
  const sk = L.skin || SKIN;
  const top = L.short ? 13 : 12;
  p.ball(16, top + 5, 7.5, 6.5, sk);
  if (L.ears) { p.tri(6.5, top + 2, 5, 1, 3, sk[2]); p.set(7, top + 2, sk[3]); p.tri(25.5, top + 2, 5, 1, 3, sk[1]); }
  // 앞머리
  const hT = L.hairT || [shade(L.hair, -0.35), L.hair, shade(L.hair, 0.25), shade(L.hair, 0.5)];
  p.ell(16, top + 1, 7.5, 3, hT[1]);
  p.rect(9, top + 2, 2, 3, hT[1]); p.rect(21, top + 2, 3, 3, hT[0]);
  p.set(13, top + 4, hT[1]); p.set(17, top + 4, hT[1]); p.set(14, top + 3, hT[1]);
  p.rect(11, top, 4, 1, hT[2]); p.set(12, top - 1, hT[3]);
  // 눈
  const ey = top + 5;
  for (const ex of [11, 19]) {
    p.rect(ex, ey - 1, 3, 1, OL);
    p.rect(ex, ey, 3, 3, L.eye[0]);
    p.rect(ex, ey + 2, 3, 1, L.eye[1]);
    p.set(ex, ey, '#ffffff'); p.set(ex + 2, ey + 2, shade(L.eye[1], 0.4));
  }
  if (!L.beard && !L.tusk) { p.set(10, ey + 4, '#f08a9a'); p.set(22, ey + 4, '#f08a9a'); }
  p.set(16, ey + 4, sk[0]);
  if (L.mustache) { p.rect(13, ey + 4, 3, 1, L.mustache); p.rect(17, ey + 4, 3, 1, L.mustache); }
  if (L.tusk) { p.set(13, ey + 4, '#fff8e8'); p.set(19, ey + 4, '#fff8e8'); p.set(13, ey + 3, '#fff8e8'); p.set(19, ey + 3, '#fff8e8'); }
  if (L.beard) {
    const B = L.beard;
    p.ell(16, ey + 7, 7, 4.5, B[0]); p.ell(15.5, ey + 6.5, 6, 3.8, B[1]); p.ell(14, ey + 6, 3, 2, B[2]);
    p.rect(13, ey + 3, 7, 2, B[1]); p.set(16, ey + 4, sk[0]);
  }
}
function shade(hex, amt) {
  const [r, g, b] = rgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function portrait(id) {
  // 전신 그림이 있으면 머리·어깨만 잘라 32×32 흉상으로 쓴다
  if (HERO[id]) return cached(`bu${id}`, () => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    const x = c.getContext('2d'); x.drawImage(hero(id), 2, HERO[id].build === 'short' ? 3 : 0, 32, 32, 0, 0, 32, 32);
    return c;
  });
  return cached(`pt${id}`, () => {
    const L = LOOKS[id] || LOOKS.militia;
    const p = new Pix(32, 32);
    const H = L.hc;
    // 무기 (뒤)
    switch (L.weapon) {
      case 'sword': p.line(26, 31, 31, 14, '#5fb0f0'); p.line(27, 31, 31, 16, '#8fe0ff'); p.set(30, 15, '#ffffff'); break;
      case 'spear': case 'lance': p.line(28, 31, 28, 3, '#6a4a30'); p.rect(27, 1, 3, 4, '#c8d0e0'); p.set(28, 0, '#ffffff'); if (L.weapon === 'lance') p.rect(27, 6, 3, 3, '#f2c75c'); break;
      case 'pitch': p.line(28, 31, 28, 5, '#8a6a3a'); p.rect(26, 3, 1, 3, '#b0b8c8'); p.rect(28, 2, 1, 3, '#b0b8c8'); p.rect(30, 3, 1, 3, '#b0b8c8'); p.rect(26, 5, 5, 1, '#b0b8c8'); break;
      case 'bow': for (let y = 4; y < 28; y++) p.set(29 + Math.round(Math.sin(((y - 4) / 24) * Math.PI) * 2), y, '#8a5a2a'); p.line(29, 4, 29, 27, '#e8e0c8'); break;
      case 'axe': p.line(27, 31, 27, 6, '#6a4a30'); p.ball(29, 8, 3, 4, ['#5c5672', '#9c9cb8', '#e0e4f0']); break;
      case 'staff': p.line(28, 31, 28, 6, '#7a5a3a'); p.ball(28, 5, 3, 3, ['#1f6aa0', '#5ab0f0', '#bff0ff', '#ffffff']); break;
      case 'club': p.ball(28, 10, 3.5, 7, ['#4a3020', '#7a5030', '#a07048']); p.line(27, 31, 27, 16, '#4a3020'); break;
      default: break;
    }
    // 몸
    const A = L.ac || ARMOR;
    if (L.body === 'armor') {
      p.rect(9, 24, 14, 8, A[1]); p.rect(9, 24, 3, 8, A[2]); p.rect(20, 24, 3, 8, A[0]);
      p.ball(7, 26, 5, 4, A); p.ball(25, 26, 5, 4, A);
      p.rect(14, 26, 4, 5, A[2]); p.set(15, 27, A[3]);
    } else {
      const B = L.bc;
      p.ell(16, 29, 12, 6, B[0]); p.ell(15, 28.5, 11, 5.5, B[1]); p.ell(11, 27, 4, 2.5, B[2]);
    }
    p.rect(10, 22, 12, 3, L.scarf); p.rect(10, 22, 12, 1, shade(L.scarf, 0.3)); p.rect(18, 24, 3, 3, shade(L.scarf, -0.25));
    // 머리 장식 뒤쪽 + 얼굴
    const hd = L.head;
    if (hd === 'knight' || hd === 'kettle' || hd === 'horn' || hd === 'wing') {
      const big = hd === 'knight' || hd === 'wing';
      p.ball(16, 14, big ? 11 : 10, big ? 10.5 : 9.5, H);
      if (hd === 'knight') { p.rect(15, 3, 2, 8, H[2]); p.set(15, 4, H[3]); }
      p.ell(16, 18, 7.5, 6.5, null);
      face(p, L);
      // 투구 테두리
      for (let x = 7; x <= 25; x++) { const y = Math.round(11 - Math.sqrt(Math.max(0, 1 - ((x - 16) / 9.5) ** 2)) * 0.5); p.set(x, y + (hd === 'kettle' ? 0 : 0), H[0]); }
      if (hd === 'kettle') { p.rect(3, 12, 26, 2, H[1]); p.rect(3, 12, 26, 1, H[2]); p.rect(3, 13, 26, 1, H[0]); }
      if (hd === 'knight' && L.plume) {
        const P = L.plume;
        p.ball(19, 3, 3, 2.5, P); p.ball(23, 2.5, 3, 2.2, P); p.ball(27, 4, 2.5, 2.5, P); p.ball(29, 7, 2, 2, P);
      }
      if (hd === 'horn') { p.ball(5, 9, 2.5, 3, ['#b0a080', '#e8dcc0', '#fff8e8']); p.ball(3, 5, 1.8, 2.2, ['#b0a080', '#e8dcc0', '#fff8e8']); p.ball(27, 9, 2.5, 3, ['#b0a080', '#e8dcc0', '#fff8e8']); p.ball(29, 5, 1.8, 2.2, ['#b0a080', '#e8dcc0', '#fff8e8']); }
      if (hd === 'wing') { p.ball(4, 9, 3.5, 5, ['#c8a04a', '#f2d88a', '#ffffff']); p.ball(28, 9, 3.5, 5, ['#c8a04a', '#f2d88a', '#ffffff']); p.ball(3, 4, 2, 3, ['#c8a04a', '#f2d88a', '#ffffff']); p.ball(29, 4, 2, 3, ['#c8a04a', '#f2d88a', '#ffffff']); }
      // 얼굴 둘레(투구 안쪽 그림자)
      for (let y = 12; y <= 24; y++) for (let x = 7; x <= 25; x++) {
        const c = p.get(x, y);
        if (H.includes(c) && (SKIN.includes(p.get(x + 1, y)) || SKIN.includes(p.get(x - 1, y)) || (L.skin || []).includes(p.get(x + 1, y)) || (L.skin || []).includes(p.get(x - 1, y)))) p.set(x, y, H[0]);
      }
    } else if (hd === 'hood') {
      p.ball(16, 14, 11, 11, H); p.tri(16, 0, 5, 1, 7, H[1]);
      face(p, L);
      p.rect(8, 11, 16, 1, H[0]);
    } else if (hd === 'wizard') {
      p.ell(16, 11, 13, 3, H[0]); p.ell(16, 10.5, 12, 2.3, H[1]);
      face(p, L);
      p.ell(16, 11, 13, 2, H[1]); p.rect(4, 11, 24, 1, H[0]);
      p.tri(16, 0, 10, 2, 13, H[1]); p.tri(14.5, 1, 9, 1, 6, H[2]); p.set(18, 0, H[1]); p.set(20, 0, H[0]);
      p.rect(10, 8, 12, 2, L.scarf); p.set(16, 3, '#f2c75c'); p.set(13, 6, '#ffffff');
    } else if (hd === 'cap') {
      face(p, L);
      p.ell(16, 10, 9, 4, H[1]); p.ell(14, 9, 5, 2, H[2]); p.rect(6, 12, 20, 1, H[0]); p.set(11, 8, H[3]);
    } else if (hd === 'wide') {
      face(p, L);
      p.ell(16, 11, 15, 2.5, H[0]); p.ell(16, 10.5, 14, 1.8, H[1]);
      p.ell(16, 7, 8, 4, H[1]); p.ell(14, 6, 4, 2, H[2]); p.rect(8, 9, 16, 2, '#c83a4a'); p.rect(8, 9, 16, 1, '#f07a7a');
      p.set(22, 6, '#f2c75c'); p.set(23, 5, '#f8e07a');
    } else if (hd === 'turban') {
      face(p, L);
      p.ball(16, 8, 10, 5.5, H); p.ball(18, 5, 5, 3, H);
      p.line(8, 10, 24, 6, H[0]); p.ball(16, 9, 2, 2, ['#8a1f30', '#c83a4a', '#f07a7a', '#ffffff']);
    } else if (hd === 'ogre') {
      face(p, L);
      p.rect(9, 11, 14, 2, L.hair); p.set(16, 10, L.hair); p.set(12, 10, L.hair);
    } else {
      face(p, L);
      const hT = L.hairT;
      p.ell(16, 10, 9, 4, hT[1]); p.ell(13, 9, 4, 2, hT[2]); p.set(12, 8, hT[3]);
      p.rect(7, 11, 2, 10, hT[1]); p.rect(23, 11, 2, 10, hT[0]);
    }
    return p.outline().canvas();
  });
}

// ── 아이콘 16×16 ─────────────────────────────────────────────────
const GEM = { ruby: ['#7a1a2a', '#c8303a', '#f06a6a', '#ffffff'], sapphire: ['#1a2a7a', '#2f5ad0', '#6aa0f8', '#ffffff'], emerald: ['#0f5a34', '#22a05a', '#6ae0a0', '#ffffff'] };
export function icon(name, tint) {
  return cached(`ic${name}${tint || ''}`, () => {
    const p = new Pix(16, 16);
    switch (name) {
      case 'wheat':
        for (const [sx, h] of [[4, 0], [8, -1], [12, 0]]) { p.line(sx, 15, sx, 7 + h, '#a07a2a'); for (let i = 0; i < 4; i++) { p.set(sx - 1, 2 + h + i * 1.5, '#e0b840'); p.set(sx + 1, 2.5 + h + i * 1.5, '#f2d060'); p.set(sx, 1.5 + h + i * 1.5, '#f8e88a'); } }
        p.rect(3, 10, 11, 2, '#c08a3a'); p.rect(3, 10, 11, 1, '#e0b060'); break;
      case 'wine':
        p.rect(7, 1, 2, 4, '#2a5a2a'); p.rect(6, 1, 4, 1, '#8a5a3a');
        p.ball(8, 10, 4.5, 5, ['#1a3a22', '#2a5a2a', '#4a8a4a', '#bff0c0']); p.rect(5, 8, 6, 4, '#ece0c0'); p.rect(6, 9, 4, 2, '#a02a3a'); break;
      case 'wool': p.ball(8, 9, 6, 5.5, ['#b8b0a8', '#e6e0d8', '#fbf8f2', '#ffffff']); p.line(4, 7, 12, 12, '#c8c0b8'); p.line(3, 10, 10, 14, '#c8c0b8'); break;
      case 'ore': p.ball(8, 9, 6, 5, ['#3c3550', '#5c5672', '#8a86a0', '#b8b6c8']); p.rect(6, 7, 2, 2, '#e08a4a'); p.set(10, 10, '#f0a060'); p.set(5, 11, '#e08a4a'); p.set(9, 7, '#ffe0a0'); break;
      case 'log':
        p.rect(1, 6, 11, 6, '#8a5a32'); p.rect(1, 6, 11, 2, '#b07a4a'); p.rect(1, 11, 11, 1, '#5e3a22');
        p.ball(12, 9, 3, 3.5, ['#a07848', '#d8b080', '#f0d0a0']); p.set(12, 9, '#8a5a32'); break;
      case 'salt':
        p.ball(8, 10, 5.5, 5, ['#a89878', '#d8c8a0', '#f0e4c8']); p.rect(6, 3, 4, 3, '#c8b890'); p.rect(5, 5, 6, 1, '#8a5a3a');
        p.ball(8, 11, 2.5, 2, ['#c8d8e8', '#f4f8fb', '#ffffff']); break;
      case 'gem': {
        const G = GEM[tint] || GEM.ruby;
        p.tri(8, 3, 4, 6, 13, G[1]); p.tri(8, 7, 7, 13, 1, G[0]); p.tri(7, 4, 3, 2, 5, G[2]); p.set(5, 4, G[3]); p.line(4, 6, 12, 6, G[0]); break;
      }
      case 'cup':
        p.ball(8, 5, 5.5, 3.5, ['#8a6010', '#d8a830', '#f8d870', '#ffffff']); p.rect(7, 8, 2, 4, '#b08020'); p.rect(4, 12, 8, 2, '#d8a830'); p.rect(4, 12, 8, 1, '#f8d870'); p.set(8, 5, '#e03a4a'); break;
      case 'cloak':
        p.tri(8, 2, 13, 5, 14, '#8a96b0'); p.tri(7, 3, 11, 3, 8, '#c8d4e8'); p.rect(6, 2, 4, 2, '#e8eef8'); p.ball(8, 4, 1.5, 1.5, GEM.emerald); break;
      case 'box':
        p.rect(2, 6, 12, 8, '#6a2a8a'); p.rect(2, 6, 12, 2, '#9a5ac0'); p.rect(2, 5, 12, 1, '#c08ae0'); p.rect(7, 8, 2, 3, '#f2c75c');
        p.set(4, 2, '#9ad8f8'); p.set(10, 1, '#9ad8f8'); p.set(7, 3, '#ffffff'); break;
      case 'fur': p.ball(8, 8, 6, 5.5, ['#4a3020', '#7a5a3a', '#a8885a']); p.ball(2, 3, 1.5, 1.5, ['#4a3020', '#7a5a3a']); p.ball(14, 3, 1.5, 1.5, ['#4a3020', '#7a5a3a']); p.ball(2, 13, 1.5, 1.5, ['#4a3020', '#7a5a3a']); p.ball(14, 13, 1.5, 1.5, ['#4a3020', '#7a5a3a']); break;
      case 'tooth': p.ball(8, 6, 5, 3.5, ['#a07818', '#e0b840', '#f8e07a', '#ffffff']); p.rect(4, 8, 3, 5, '#e0b840'); p.rect(9, 8, 3, 5, '#b08a22'); break;
      case 'bone': p.rect(4, 7, 8, 2, '#e8e0cc'); for (const [bx, by] of [[3, 6], [3, 10], [13, 6], [13, 10]]) p.ball(bx, by, 1.8, 1.8, ['#b0a890', '#e8e0cc', '#ffffff']); break;
      case 'rune': p.ball(8, 8, 6, 6.5, ['#3c3a58', '#6a6a8a', '#9c9cb8']); p.line(8, 4, 8, 12, '#7fe0ff'); p.line(8, 6, 11, 4, '#7fe0ff'); p.line(8, 9, 5, 7, '#7fe0ff'); break;
      case 'relic': p.rect(7, 1, 2, 5, '#f2c75c'); p.rect(5, 2, 6, 2, '#f2c75c'); p.ball(8, 9, 3.5, 3, ['#8a6010', '#d8a830', '#f8d870']); p.rect(4, 12, 8, 3, '#8a5a3a'); p.set(8, 9, '#7fe0ff'); break;
      case 'armor': p.ball(8, 9, 6, 6, ARMOR); p.ball(3, 5, 2.5, 2, ARMOR); p.ball(13, 5, 2.5, 2, ARMOR); p.rect(6, 2, 4, 3, null); p.line(8, 6, 8, 13, '#e0e4f0'); break;
      case 'banner': p.line(3, 1, 3, 15, '#5e3a22'); p.rect(4, 2, 9, 9, '#c83a4a'); p.rect(4, 2, 9, 1, '#f07a7a'); p.tri(8.5, 11, 3, 9, 1, '#c83a4a'); p.ball(8, 6, 2, 2, ['#8a6010', '#f2c75c', '#fff2a8']); break;
      case 'crown':
        p.rect(2, 7, 12, 6, '#d8a830'); p.rect(2, 7, 12, 1, '#f8d870'); p.rect(2, 12, 12, 1, '#8a6010');
        for (const cx of [2, 7, 12]) { p.rect(cx, 3, 2, 4, '#d8a830'); p.set(cx, 3, '#f8d870'); }
        p.set(5, 9, '#e03a4a'); p.set(10, 9, '#3a6ae0'); p.set(8, 2, '#ffffff'); break;
      case 'gold': p.ball(6, 10, 4.5, 3.5, ['#8a6010', '#d8a830', '#f8d870', '#ffffff']); p.ball(10, 7, 4.5, 3.5, ['#8a6010', '#d8a830', '#f8d870', '#ffffff']); p.rect(8, 6, 4, 1, '#8a6010'); break;
      case 'sword': p.line(4, 12, 12, 4, '#b8c8e0'); p.line(5, 12, 13, 4, '#e8f4ff'); p.set(13, 3, '#ffffff'); p.line(2, 10, 6, 14, '#f2c75c'); p.line(2, 14, 4, 12, '#6a4a30'); break;
      case 'shield': p.ball(8, 7, 6, 6, ['#1d4c8c', '#4a8fe0', '#8cc4f8']); p.tri(8, 11, 4, 9, 1, '#4a8fe0'); p.rect(7, 2, 2, 12, '#f2c75c'); p.rect(3, 6, 10, 2, '#f2c75c'); break;
      case 'scroll': p.rect(3, 3, 10, 10, '#f0e2c0'); p.rect(2, 2, 12, 2, '#c8a870'); p.rect(2, 12, 12, 2, '#c8a870'); p.line(5, 6, 11, 6, '#8a6a4a'); p.line(5, 8, 10, 8, '#8a6a4a'); p.line(5, 10, 9, 10, '#8a6a4a'); break;
      case 'eye': p.ell(8, 8, 6, 3.5, '#f4f7fb'); p.ball(8, 8, 2.5, 2.5, ['#1f4f9a', '#2f6fd0', '#7fc0f8']); p.set(8, 8, OL); p.set(7, 7, '#ffffff'); break;
      case 'coins': p.ball(8, 9, 5, 4, ['#8a6010', '#d8a830', '#f8d870', '#ffffff']); p.rect(5, 8, 6, 1, '#8a6010'); break;
      case 'horn': p.line(3, 5, 6, 10, '#bb8526'); p.ball(9, 10, 5, 3, ['#6a4a2a', '#c8a05a', '#f0d898', '#ffffff']); p.ball(13, 6, 2.5, 3, ['#74470f', '#bb8526', '#ecbc4c']); p.rect(2, 4, 2, 2, '#ecbc4c'); p.rect(6, 8, 1, 4, '#bc3a3c'); p.rect(10, 7, 1, 4, '#bc3a3c'); break;
      case 'flame': p.ball(8, 10, 5, 5, ['#a02a1a', '#e8582a', '#f8a040']); p.tri(8, 1, 7, 1, 8, '#e8582a'); p.tri(11, 4, 4, 1, 4, '#e8582a'); p.ball(8, 11, 2.6, 3, ['#f8a040', '#ffd76a', '#fff6c8']); break;
      case 'phoenix': p.ball(8, 8, 3, 4, ['#a02a1a', '#e8582a', '#f8a040', '#fff0a0']); for (let i = 0; i < 5; i++) { p.rect(5 - i, 4 + i - (i > 2 ? 1 : 0), 1, 6 - i, i % 2 ? '#f8a040' : '#e8582a'); p.rect(11 + i, 4 + i - (i > 2 ? 1 : 0), 1, 6 - i, i % 2 ? '#bb3a2a' : '#e8582a'); } p.ball(8, 3, 1.6, 1.6, ['#e8582a', '#ffd76a']); p.rect(7, 12, 1, 3, '#ffd76a'); p.rect(9, 12, 1, 3, '#f8a040'); p.set(7, 3, OL); break;
      case 'drum': p.ball(8, 11, 5.5, 3, ['#4c1020', '#882232', '#bc3a3c']); p.rect(3, 6, 11, 5, '#bc3a3c'); p.rect(3, 6, 2, 5, '#e8705e'); p.rect(12, 6, 2, 5, '#882232'); p.line(3, 7, 6, 11, '#ecbc4c'); p.line(8, 7, 11, 11, '#ecbc4c'); p.ell(8, 5, 5.5, 2, '#dcc6a4'); p.ell(7, 4.6, 4, 1, '#f4e6cc'); p.line(9, 4, 14, 0, '#946638'); break;
      case 'note': p.rect(6, 3, 2, 9, '#b4f0ff'); p.rect(12, 2, 2, 8, '#b4f0ff'); p.rect(6, 2, 8, 3, '#b4f0ff'); p.ball(5, 12, 2.2, 1.8, ['#3caae8', '#b4f0ff', '#ffffff']); p.ball(11, 10, 2.2, 1.8, ['#3caae8', '#b4f0ff', '#ffffff']); break;
      case 'shard': p.tri(8, 1, 6, 1, 8, '#fff0a0'); p.tri(8, 7, 8, 8, 1, '#bb8526'); p.tri(7, 3, 8, 1, 4, '#ecbc4c'); p.set(6, 6, '#ffffff'); break;
      default: p.ball(8, 8, 5, 5, ARMOR);
    }
    return p.outline().canvas();
  });
}

const urlCache = new Map();
function toURL(key, make) { if (!urlCache.has(key)) urlCache.set(key, make().toDataURL()); return urlCache.get(key); }
export const iconURL = (name, tint) => toURL(`i:${name}:${tint || ''}`, () => icon(name, tint));
export const portraitURL = (id) => toURL(`p:${id}`, () => portrait(id));
export const trooperURL = (owner, cls) => toURL(`t:${owner}:${cls || ''}`, () => trooper(owner, cls));

// ── 전투 효과 (지도에 매 프레임) ─────────────────────────────────
export function spark(ctx, x, y, s, col = '#fff2a8') {
  ctx.fillStyle = col;
  ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1);
}
export function slash(ctx, x, y, len, dir, col = '#e8f4ff') {
  ctx.fillStyle = col;
  for (let i = 0; i < len; i++) ctx.fillRect(Math.round(x + i * dir), Math.round(y - i * 0.7 + (i * i) / (len * 2)), 1, 1);
}
export function puff(ctx, x, y, r, a) {
  ctx.fillStyle = `rgba(230,230,240,${a})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// ── 첫 화면 그림 ─────────────────────────────────────────────────
export function titleScene() {
  const W = 240, Hh = 120;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const sky = ['#1a1430', '#221a3e', '#2c2250', '#3a2c62', '#4c3a72', '#6a4a80'];
  sky.forEach((s, i) => { x.fillStyle = s; x.fillRect(0, i * 11, W, 11); });
  for (let i = 0; i < 70; i++) { x.fillStyle = i % 6 ? 'rgba(255,255,255,.5)' : '#fff'; x.fillRect(Math.floor(hash(i, 1, 3) * W), Math.floor(hash(i, 2, 3) * 60), 1, 1); }
  const moon = new Pix(14, 14).ball(7, 7, 6, 6, ['#c8c0d8', '#ece6f4', '#ffffff']); moon.set(9, 8, '#c8c0d8'); moon.set(5, 9, '#d8d0e4');
  x.drawImage(moon.canvas(), 196, 10);
  for (let i = 0; i < W; i++) { x.fillStyle = '#2a2650'; x.fillRect(i, 58 + Math.round(Math.sin(i / 17) * 6 + Math.sin(i / 5) * 1.5), 1, 70); }
  for (let i = 0; i < W; i++) { x.fillStyle = '#a9b9d8'; x.fillRect(i, 80 + Math.round(Math.sin(i / 11 + 2) * 3), 1, 50); }
  for (let i = 0; i < W; i++) { x.fillStyle = '#e6eef7'; x.fillRect(i, 92 + Math.round(Math.sin(i / 23) * 2), 1, 40); }
  for (let i = 0; i < 300; i++) { x.fillStyle = i % 2 ? '#cfdcec' : '#f7fafd'; x.fillRect(Math.floor(hash(i, 4, 1) * W), 92 + Math.floor(hash(i, 5, 1) * 28), 2, 1); }
  for (let i = 0; i < 14; i++) x.drawImage(pineSprite(true), (i * 37) % W - 4, 70 + (i % 3) * 3);
  x.drawImage(settlementSprite(5, 'P'), 92, 50);
  for (let i = 0; i < 6; i++) x.drawImage(bushSprite('grass', i), [6, 24, 196, 214, 150, 70][i], [96, 102, 94, 104, 106, 104][i]);
  return c;
}

// 백성 12×16 (hero.js): frame 0 서기 · 1 걷기 · 2 팔 들기(춤·주먹), sick = 역병(초록빛)
export function villager(job, frame = 0, sick = false) {
  return cached(`vil${job}${frame}${sick}`, () => folkPix(job, frame, sick).canvas());
}
export function graveSprite() {
  return cached('grave', () => {
    const p = new Pix(7, 8);
    p.rect(1, 2, 5, 6, '#8a86a0'); p.rect(2, 1, 3, 1, '#8a86a0'); p.rect(1, 2, 1, 6, '#b8b6c8'); p.rect(3, 3, 1, 3, '#5c5672'); p.rect(2, 4, 3, 1, '#5c5672');
    p.rect(0, 7, 7, 1, '#6a5a4a');
    return p.outline().canvas();
  });
}
