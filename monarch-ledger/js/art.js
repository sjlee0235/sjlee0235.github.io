// 군주의 장부 — 도트 그림. 1픽셀 단위 버퍼(Pix)에 명암 타원·외곽선을 얹어 그린다.
// 톤: 짙은 보라 외곽선, 차가운 그림자, 3~4단 명암 (눈 덮인 숲 + 꼬마 기사 느낌)
import { TERRITORIES, KINGDOMS, LINKS } from './data.js';

export const MAP_W = 288, MAP_H = 192;
export const OL = '#24182e';

const RGB = new Map();
function rgb(hex) {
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
const cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// ── 잡음 ─────────────────────────────────────────────────────────
function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, sc, s) {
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

function pineSprite(snowy) {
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

// ── 성·마을 ──────────────────────────────────────────────────────
const STONE = ['#5c5672', '#8a86a0', '#b8b6c8', '#e0dfe8'];
function roofT(owner) { const K = KINGDOMS[owner]; return owner === 'N' ? ['#5a3040', '#9a4a4a', '#c87060', '#e8a088'] : [K.dark, K.color, K.light, '#ffffff']; }

function tower(p, x, y, w, h, owner, cone = true) {
  const R = roofT(owner);
  p.rect(x, y, w, h, STONE[1]);
  p.rect(x, y, 1, h, STONE[2]);
  p.rect(x + w - 2, y, 2, h, STONE[0]);
  for (let j = 2; j < h; j += 3) for (let i = (j % 2) + 1; i < w - 2; i += 3) p.set(x + i, y + j, STONE[0]);
  p.rect(x + Math.floor(w / 2) - 1, y + 3, 2, 3, OL);
  p.set(x + Math.floor(w / 2) - 1, y + 4, '#f2c75c');
  if (cone) {
    const ch = Math.ceil(w * 0.9);
    p.tri(x + w / 2 - 0.5, y - ch, ch, 1, w + 2, R[0]);
    p.tri(x + w / 2 - 1, y - ch + 1, ch - 1, 1, w - 1, R[1]);
    p.tri(x + w / 2 - 1.5, y - ch + 2, ch - 3, 1, Math.max(1, w - 5), R[2]);
  } else {
    for (let i = 0; i < w; i += 2) p.rect(x + i, y - 2, 1, 2, i === 0 ? STONE[2] : STONE[1]);
  }
}
function wall(p, x, y, w, h) {
  p.rect(x, y, w, h, STONE[1]);
  p.rect(x, y, w, 1, STONE[2]);
  p.rect(x, y + h - 2, w, 2, STONE[0]);
  for (let i = 0; i < w; i += 2) p.set(x + i, y - 1, STONE[2]);
  for (let j = 2; j < h - 2; j += 3) for (let i = (j % 2) * 2; i < w; i += 4) p.set(x + i, y + j, STONE[0]);
}
function house(p, x, y, w, owner) {
  const R = roofT(owner);
  p.rect(x, y, w, 5, '#d8c8b0'); p.rect(x, y + 4, w, 1, '#a08870'); p.rect(x + w - 1, y, 1, 5, '#b8a088');
  p.rect(x + Math.floor(w / 2), y + 2, 2, 3, '#5a3a3a');
  p.set(x + 1, y + 1, '#f2c75c');
  for (let j = 0; j < 4; j++) { p.rect(x - 1 + j, y - 1 - j, w + 2 - j * 2, 1, j === 0 ? R[0] : j === 3 ? R[2] : R[1]); }
}
function flag(p, x, y, owner) {
  const R = roofT(owner);
  p.rect(x, y, 1, 7, '#4a3040');
  p.rect(x + 1, y, 4, 3, R[1]); p.rect(x + 1, y + 2, 4, 1, R[0]); p.set(x + 5, y + 1, R[1]); p.set(x + 1, y, R[2]);
}

export function settlementSprite(level, owner) {
  return cached(`set${level}${owner}`, () => {
    const p = new Pix(40, 36);
    const cx = 20, by = 30;
    if (level === 1) {
      const R = roofT(owner);
      p.tri(cx, by - 9, 9, 1, 13, R[0]); p.tri(cx - 1, by - 8, 8, 1, 8, R[1]); p.tri(cx - 2, by - 7, 6, 1, 3, R[2]);
      p.rect(cx - 1, by - 4, 2, 4, OL);
      p.rect(cx + 7, by - 1, 3, 1, '#8a5a3a'); p.set(cx + 8, by - 2, '#f2a040'); p.set(cx + 8, by - 3, '#f8e07a');
      flag(p, cx, by - 16, owner);
    } else if (level === 2) {
      house(p, cx - 9, by - 6, 7, owner); house(p, cx + 1, by - 5, 8, owner);
      p.rect(cx - 2, by - 1, 3, 1, '#a08870');
      flag(p, cx - 1, by - 17, owner);
    } else if (level === 3) {
      house(p, cx - 9, by - 9, 7, owner);
      tower(p, cx + 2, by - 14, 6, 13, owner);
      wall(p, cx - 12, by - 4, 24, 5);
      p.rect(cx - 2, by - 3, 3, 4, '#3a2a30');
      flag(p, cx + 4, by - 27, owner);
    } else {
      const big = level === 5;
      const hw = big ? 14 : 11;
      wall(p, cx - hw, by - 9, hw * 2, 10);
      p.rect(cx - 2, by - 6, 5, 7, '#3a2a30'); p.rect(cx - 1, by - 7, 3, 1, '#3a2a30'); p.rect(cx - 1, by - 5, 3, 6, '#5a3a3a');
      for (let j = by - 5; j < by; j += 2) p.rect(cx - 1, j, 3, 1, '#3a2a30');
      tower(p, cx - hw - 2, by - 17, 7, 18, owner);
      tower(p, cx + hw - 5, by - 17, 7, 18, owner);
      if (big) {
        tower(p, cx - 4, by - 22, 9, 14, owner);
        flag(p, cx, by - 36, owner);
      } else {
        tower(p, cx - 3, by - 16, 7, 8, owner, false);
        flag(p, cx, by - 25, owner);
      }
    }
    return p.outline().canvas();
  });
}
export function settlement(ctx, cx, cy, level, owner) {
  ctx.fillStyle = 'rgba(36,24,46,.28)';
  const w = level >= 4 ? 30 : level === 3 ? 24 : 18;
  ctx.fillRect(cx - w / 2, cy + 1, w, 3); ctx.fillRect(cx - w / 2 + 2, cy + 4, w - 4, 1);
  ctx.drawImage(settlementSprite(level, owner), cx - 20, cy - 30);
}

// ── 꼬마 병사 (지도 위 부대) ──────────────────────────────────────
// 일반 병사 12×15: 무기만 종류에 따라 (창·활·칼)
const WEAPON_OF = { militia: 'pitch', spear: 'spear', pike: 'spear', archer: 'bow', crossbow: 'bow', cavalry: 'spear' };
export function trooper(owner, cls = 'sword') {
  const w = WEAPON_OF[cls] || 'sword';
  return cached(`tr${owner}${w}`, () => {
    const R = roofT(owner);
    const p = new Pix(12, 15);
    const arm = ['#4a4a66', '#7a7a96', '#b0b0c8', '#e8ecf4'];
    if (w === 'sword') { p.line(9, 7, 11, 4, '#8fe0ff'); p.set(10, 6, '#ffffff'); p.set(8, 8, '#f2c75c'); }
    else if (w === 'spear' || w === 'pitch') { p.line(10, 14, 10, 1, '#8a6a3a'); p.rect(9, 0, 3, 2, '#d0d8e8'); p.set(10, 0, '#ffffff'); }
    else { for (let y = 3; y < 13; y++) p.set(9 + Math.round(Math.sin(((y - 3) / 10) * Math.PI) * 2), y, '#8a5a2a'); p.line(9, 3, 9, 12, '#e8e0c8'); }
    p.rect(3, 9, 5, 3, arm[1]); p.rect(3, 9, 1, 3, arm[2]); p.rect(7, 9, 1, 3, arm[0]);
    p.rect(3, 8, 5, 1, R[1]);
    p.rect(3, 12, 2, 2, arm[0]); p.rect(6, 12, 2, 2, arm[0]);
    p.rect(1, 10, 2, 3, R[1]); p.set(1, 10, R[2]);
    p.ball(5.5, 4.5, 4, 3.8, arm);
    p.rect(3, 5, 5, 3, '#f4c7a8'); p.rect(3, 4, 5, 1, '#c0602e'); p.set(3, 5, '#c0602e');
    p.set(4, 6, '#2f6fd0'); p.set(6, 6, '#2f6fd0');
    p.set(5, 0, R[1]); p.set(6, 0, R[2]); p.set(7, 1, R[1]); p.set(8, 2, R[0]);
    return p.outline().canvas();
  });
}

// 특수 용병 20×20: 종류마다 모습이 다르다 (발밑 가운데가 기준점)
const SK = ['#b8705e', '#d99a82', '#f4c7a8', '#fde2cc'];
const STEEL = ['#4a4a66', '#7a7a96', '#b0b0c8', '#e8ecf4'];
const GOLD = ['#8a5a10', '#c8902a', '#f2c75c', '#fff2a8'];
const SPECIAL_DRAW = {
  dwarf(p, R) {
    p.rect(5, 17, 3, 2, STEEL[0]); p.rect(11, 17, 3, 2, STEEL[0]);
    p.ball(9.5, 13, 6, 4.5, STEEL); p.rect(5, 11, 10, 2, R[1]); p.rect(5, 11, 10, 1, R[2]);
    p.line(16, 18, 16, 5, '#6a4a30'); p.ball(17, 7, 2.5, 3, ['#5c5672', '#9c9cb8', '#e0e4f0', '#ffffff']);
    p.ball(9.5, 7, 4.5, 4, STEEL); p.rect(6, 8, 7, 3, SK[2]);
    p.ell(9.5, 11, 4, 2.2, '#c86a2a'); p.ell(9, 10.5, 3, 1.4, '#f09a4a');
    p.set(7, 8, '#2a1a10'); p.set(11, 8, '#2a1a10');
    p.ball(4, 4, 1.5, 2.5, ['#b0a080', '#e8dcc0', '#fff8e8']); p.ball(15, 4, 1.5, 2.5, ['#b0a080', '#e8dcc0', '#fff8e8']);
  },
  elf(p, R) {
    p.rect(7, 16, 2, 3, '#2f4a3a'); p.rect(11, 16, 2, 3, '#2f4a3a');
    p.tri(10, 9, 8, 5, 9, '#1f6a4a'); p.rect(6, 12, 8, 1, R[1]);
    p.tri(6, 9, 8, 2, 4, R[1]);
    for (let y = 2; y < 17; y++) p.set(15 + Math.round(Math.sin(((y - 2) / 15) * Math.PI) * 3), y, '#8a5a2a');
    p.line(15, 2, 15, 16, '#e8e0c8');
    p.ball(10, 6, 4, 4, ['#14402f', '#1f6a4a', '#3a9a6a', '#8ad0a0']); p.tri(10, 0, 3, 1, 3, '#1f6a4a');
    p.rect(8, 6, 5, 3, SK[2]); p.rect(8, 5, 5, 1, '#f2e08a'); p.set(8, 6, '#f2e08a');
    p.set(9, 7, '#1f6a4a'); p.set(11, 7, '#1f6a4a'); p.set(6, 6, SK[2]); p.set(5, 5, SK[2]);
  },
  knight(p, R) {
    p.rect(4, 16, 2, 3, '#8a8aa0'); p.rect(7, 16, 2, 3, '#8a8aa0'); p.rect(12, 16, 2, 3, '#8a8aa0'); p.rect(15, 16, 2, 3, '#8a8aa0');
    p.ball(10, 14, 7, 3.5, ['#8a8aa0', '#c8c8d8', '#ecf0f8', '#ffffff']);
    p.ball(17, 10, 2.3, 3, ['#8a8aa0', '#c8c8d8', '#ecf0f8']); p.set(19, 11, '#5a5a70'); p.rect(16, 7, 2, 2, '#c8c8d8');
    p.rect(3, 14, 13, 3, R[1]); p.rect(3, 14, 13, 1, R[2]); p.rect(3, 16, 13, 1, R[0]);
    p.ball(9, 9, 3, 3, STEEL); p.ball(9, 5, 3, 3, STEEL); p.rect(8, 5, 3, 1, '#2a2440');
    p.ball(6, 2, 2, 1.5, R); p.ball(4, 3, 1.5, 1.5, R);
    p.line(11, 9, 19, 1, '#d0d8e8'); p.set(19, 1, '#ffffff'); p.rect(10, 8, 2, 2, GOLD[2]);
  },
  mage(p, R) {
    p.tri(9, 8, 11, 5, 12, '#4a3a9a'); p.tri(8, 9, 10, 2, 5, '#7a6ad0'); p.rect(4, 18, 12, 1, '#2a1f5a');
    p.rect(6, 11, 7, 1, R[1]);
    p.line(16, 19, 16, 4, '#7a5a3a'); p.ball(16, 3, 2.5, 2.5, ['#5a2a9a', '#a060f0', '#e0c0ff', '#ffffff']);
    p.rect(7, 6, 5, 3, SK[2]); p.ell(9.5, 9.5, 3, 1.6, '#e8e8f4'); p.set(8, 7, '#2a1a40'); p.set(11, 7, '#2a1a40');
    p.ell(9.5, 5.5, 6, 1.3, '#2a1f5a'); p.tri(9.5, 0, 5, 1, 7, '#4a3a9a'); p.set(8, 2, '#7a6ad0'); p.set(10, 1, '#f2c75c');
  },
  griffin(p, R) {
    p.rect(4, 16, 2, 3, '#8a6a2a'); p.rect(13, 16, 2, 3, '#8a6a2a'); p.set(3, 18, '#f2a040'); p.set(15, 18, '#f2a040');
    p.ball(9, 13, 6.5, 3.8, ['#8a6a2a', '#c8a04a', '#f2d88a', '#ffffff']);
    p.ball(5, 7, 4, 5, ['#a08a5a', '#e8dcc0', '#fff8e8', '#ffffff']); p.ball(3, 3, 2.5, 3, ['#a08a5a', '#e8dcc0', '#fff8e8']);
    p.ball(16, 10, 3, 3, ['#a0a0b8', '#e8e8f4', '#ffffff']); p.rect(18, 10, 2, 1, '#f2a040'); p.set(19, 11, '#c87020'); p.set(16, 9, '#2a1a10');
    p.rect(7, 11, 6, 2, R[1]);
    p.ball(10, 8, 2.3, 2.3, STEEL); p.ball(10, 5, 2.3, 2.3, STEEL); p.set(10, 2, R[1]); p.set(11, 2, R[2]);
  },
  ogre(p, R) {
    p.rect(5, 16, 4, 3, '#3a5a30'); p.rect(11, 16, 4, 3, '#3a5a30');
    p.ball(10, 11, 7, 6, ['#3a5a30', '#5a8040', '#7aa858', '#a8d080']);
    p.rect(4, 14, 12, 3, '#7a5030'); p.rect(4, 14, 12, 1, '#a07048'); p.rect(8, 14, 4, 3, R[1]);
    p.ball(17, 6, 2.5, 5, ['#4a3020', '#7a5030', '#a07048']); p.line(16, 15, 16, 9, '#4a3020');
    p.ball(10, 4, 4, 3.5, ['#3a5a30', '#5a8040', '#7aa858', '#a8d080']);
    p.set(8, 4, '#f0602a'); p.set(12, 4, '#f0602a'); p.set(8, 6, '#fff8e8'); p.set(12, 6, '#fff8e8'); p.rect(8, 1, 5, 1, '#3a2a20');
  },
  dragon(p, R) {
    p.ball(4, 7, 4, 5.5, ['#5a1f2a', '#a02a3a', '#e05a4a', '#f8b090']); p.ball(2, 2, 2, 2.5, ['#5a1f2a', '#a02a3a', '#e05a4a']);
    p.rect(5, 16, 2, 3, '#5a1f2a'); p.rect(13, 16, 2, 3, '#5a1f2a');
    p.ball(10, 13, 7, 3.8, ['#5a1f2a', '#a02a3a', '#e05a4a', '#f8b090']);
    p.ball(17, 10, 2.8, 2.3, ['#5a1f2a', '#a02a3a', '#e05a4a']); p.set(19, 9, '#f2c75c'); p.set(18, 8, '#fff2a8'); p.rect(19, 11, 1, 1, '#ffb070');
    p.rect(7, 11, 7, 2, R[1]);
    p.ball(10, 8, 2.5, 2.5, GOLD); p.ball(10, 5, 2.5, 2.5, GOLD); p.rect(9, 5, 3, 1, '#2a1a10');
    p.ball(8, 2, 1.8, 1.3, ['#8a1f30', '#c83a4a', '#f07a7a']);
    p.line(12, 8, 19, 3, GOLD[2]); p.set(19, 3, '#ffffff');
  },
  archmage(p, R) {
    p.tri(9.5, 7, 12, 6, 14, '#1f5a8a'); p.tri(8, 8, 11, 2, 5, '#3a90c8'); p.rect(3, 18, 14, 1, '#0f2a4a');
    p.rect(6, 10, 8, 1, R[1]);
    p.line(17, 19, 17, 3, '#c8d0e0'); p.ball(17, 2.5, 2.8, 2.8, ['#1f6aa0', '#5ab0f0', '#bff0ff', '#ffffff']);
    p.rect(7, 5, 5, 3, SK[2]); p.ell(9.5, 10, 3.2, 3, '#ffffff'); p.ell(9.5, 9.5, 2.5, 2.2, '#e8e8f4'); p.set(8, 6, '#1f4a7a'); p.set(11, 6, '#1f4a7a');
    p.ell(9.5, 4.5, 6, 1.5, '#0f2a4a'); p.tri(9.5, 0, 4, 1, 6, '#1f5a8a'); p.set(9, 1, '#9ad8f8');
    p.set(2, 4, '#bff0ff'); p.set(1, 12, '#9ad8f8'); p.set(19, 13, '#bff0ff');
  },
  titan(p, R) {
    p.rect(4, 15, 4, 4, '#8a5a40'); p.rect(12, 15, 4, 4, '#8a5a40');
    p.ball(10, 10, 7.5, 6.5, ['#8a5a40', '#b07a5a', '#d8a07a', '#f0c8a0']);
    p.rect(3, 13, 14, 3, '#3a2a20'); p.rect(3, 13, 14, 1, '#6a4a30'); p.rect(8, 13, 4, 3, R[1]);
    p.ball(18, 5, 2, 5, ['#4a3020', '#7a5030', '#a07048']);
    p.ball(10, 3.5, 4, 3.5, ['#8a5a40', '#b07a5a', '#d8a07a', '#f0c8a0']); p.ell(10, 6.5, 2.6, 1.1, '#6a4030'); p.set(10, 5, '#8a5a40');
    p.set(8, 3, '#d06a2a'); p.set(12, 3, '#d06a2a');
    p.ball(5, 1, 1.4, 1.8, ['#b0a080', '#e8dcc0', '#fff8e8']); p.ball(15, 1, 1.4, 1.8, ['#b0a080', '#e8dcc0', '#fff8e8']);
  },
};
export const hasSpecialSprite = (cls) => cls in SPECIAL_DRAW;
export function unitSprite(owner, cls) {
  if (!SPECIAL_DRAW[cls]) return trooper(owner, cls);
  return cached(`sp${owner}${cls}`, () => {
    const p = new Pix(21, 20);
    SPECIAL_DRAW[cls](p, roofT(owner));
    return p.outline().canvas();
  });
}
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
  x.drawImage(settlementSprite(5, 'P'), 100, 52);
  for (let i = 0; i < 6; i++) x.drawImage(bushSprite('grass', i), [6, 24, 196, 214, 150, 70][i], [96, 102, 94, 104, 106, 104][i]);
  return c;
}

// ── 내 성 (낮 · 성안 살림) ─────────────────────────────────────────
// 288×192. 바깥은 눈밭, 성벽 안 돌바닥에 건물 다섯(민가·병영·농지·밀정의 다락방·예배당)과 광장, 본성.
// CASTLE: 건물 자리와 백성이 걸어 다닐 구역 (화면 좌표). 건물 레벨이 오르면 그림이 커진다.
export const CASTLE = {
  wall: { x0: 58, y0: 20, x1: 230, y1: 176 },
  gate: { x: 144, y: 178 },
  keep: { x: 144, y: 62, name: '본성' },
  spots: {
    house: { x: 200, y: 58, area: [180, 40, 222, 86] },
    barracks: { x: 88, y: 58, area: [70, 64, 112, 90] },
    farm: { x: 92, y: 132, area: [70, 112, 118, 160] },
    attic: { x: 216, y: 128, area: [196, 108, 222, 140] },
    chapel: { x: 196, y: 150, area: [174, 152, 216, 168] },
  },
  plaza: [122, 98, 166, 140],
  well: { x: 144, y: 118 },
  graves: [154, 150, 172, 168],
};
export function castleScene(build) {
  const key = `castle${build.house}${build.barracks}${build.farm}${build.attic}${build.chapel}`;
  return cached(key, () => {
    const W = MAP_W, H = MAP_H;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const img = x.createImageData(W, H);
    const put = (px, py, hex) => { const i = (py * W + px) * 4, [r, g, b] = rgb(hex); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; };
    const { x0, y0, x1, y1 } = CASTLE.wall;
    const inside = (px, py) => px > x0 + 3 && px < x1 - 3 && py > y0 + 4 && py < y1 - 3;
    const farm = CASTLE.spots.farm.area;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      let col;
      if (inside(px, py)) {
        const tile = (Math.floor((px - x0) / 8) + Math.floor((py - y0) / 8)) % 2;
        const n = hash(px, py, 9);
        col = tile ? (n > 0.85 ? '#8a86a0' : '#7a7690') : (n > 0.85 ? '#9894ae' : '#86829c');
        if ((px - x0) % 8 === 0 || (py - y0) % 8 === 0) col = '#6c6884';
        // 광장 길 (성문 → 본성)
        if (Math.abs(px - 144) < 4 && py > 70) col = (px + py) % 3 ? '#c8b088' : '#b89c74';
        if (Math.abs(px - 144) === 4 && py > 70) col = '#8a7458';
      } else {
        const v = fbm(px, py, 4) + (hash(px, py, 6) - 0.5) * 0.1 + ((px + py) % 2 ? 0.02 : -0.02);
        col = v < 0.4 ? '#c8d4e6' : v < 0.56 ? '#dce5f1' : v < 0.7 ? '#eef3f9' : '#f7fafd';
        if (Math.abs(px - 144) < 4 && py >= y1) col = '#d8c8a8';
      }
      put(px, py, col);
    }
    // 농지: 레벨마다 밭 이랑이 늘어난다
    const plots = [2, 3, 4][build.farm - 1];
    for (let k = 0; k < plots; k++) {
      const fx = farm[0] + (k % 2) * 25, fy = farm[1] + Math.floor(k / 2) * 25;
      for (let py = fy; py < fy + 21; py++) for (let px = fx; px < fx + 22; px++) {
        if (px >= W || py >= H) continue;
        const edge = px === fx || py === fy || px === fx + 21 || py === fy + 20;
        put(px, py, edge ? '#5a4030' : (py - fy) % 4 < 2 ? '#7a5a3a' : (hash(px, py, 3) > 0.5 ? '#62a555' : '#4f8f4c'));
      }
    }
    x.putImageData(img, 0, 0);
    // 바깥 숲
    const pines = [[8, 10], [26, 30], [12, 62], [34, 88], [6, 120], [28, 146], [14, 172], [40, 8], [250, 12], [268, 40], [246, 70], [272, 98], [252, 128], [270, 158], [244, 176], [40, 168]];
    for (const [px, py] of pines) x.drawImage(pineSprite(true), px, py);
    // 성벽과 망루
    const p = new Pix(W, H);
    wall(p, x0, y0, x1 - x0, 7);
    wall(p, x0, y1 - 6, 76, 7); wall(p, 152, y1 - 6, x1 - 152, 7);
    for (let py = y0; py < y1; py++) { p.rect(x0, py, 5, 1, py % 3 ? STONE[1] : STONE[0]); p.rect(x1 - 5, py, 5, 1, py % 3 ? STONE[1] : STONE[0]); p.set(x0, py, STONE[2]); p.set(x1 - 1, py, STONE[0]); }
    tower(p, x0 - 4, y0 - 2, 10, 14, 'P'); tower(p, x1 - 6, y0 - 2, 10, 14, 'P');
    tower(p, x0 - 4, y1 - 10, 10, 14, 'P'); tower(p, x1 - 6, y1 - 10, 10, 14, 'P');
    tower(p, 126, y1 - 12, 9, 15, 'P'); tower(p, 153, y1 - 12, 9, 15, 'P');
    // 본성
    p.stamp(settlementSpritePix(5, 'P'), CASTLE.keep.x - 20, CASTLE.keep.y - 32);
    // 병영: 긴 막사 + 천막 (레벨마다 천막이 늘어난다) + 허수아비
    const B = CASTLE.spots.barracks;
    p.rect(B.x - 18, B.y - 10, 34, 10, '#8a6a4a'); p.rect(B.x - 18, B.y - 10, 34, 1, '#a88a62'); p.rect(B.x - 18, B.y - 1, 34, 1, '#5a4030');
    for (let j = 0; j < 4; j++) p.rect(B.x - 19 + j, B.y - 11 - j, 36 - j * 2, 1, j === 0 ? '#23508f' : j === 3 ? '#8cc4f8' : '#4a8fe0');
    p.rect(B.x - 2, B.y - 6, 4, 6, '#3a2a30');
    for (let k = 0; k < build.barracks + 1; k++) {
      const tx = B.x - 18 + k * 10, ty = B.y + 12;
      p.tri(tx + 4, ty - 8, 8, 1, 10, '#23508f'); p.tri(tx + 3.5, ty - 7, 7, 1, 6, '#4a8fe0'); p.rect(tx + 3, ty - 3, 2, 3, OL);
    }
    for (let k = 0; k < 2; k++) { const dx = B.x + 26, dy = B.y + 10 + k * 12; p.rect(dx, dy - 8, 1, 9, '#8a6a3a'); p.rect(dx - 3, dy - 6, 7, 1, '#8a6a3a'); p.ball(dx, dy - 9, 2, 2, ['#a08050', '#d8b878', '#f0d8a0']); }
    // 민가: 3 / 5 / 8채
    const Hs = CASTLE.spots.house;
    const hp = [[0, 0], [16, 4], [-14, 8], [6, 14], [-6, 22], [16, 22], [-18, 20], [26, 12]];
    for (const [dx, dy] of hp.slice(0, [3, 5, 8][build.house - 1])) house(p, Hs.x + dx - 4, Hs.y + dy - 14, 9, 'P');
    // 밀정의 다락방: 좁고 높은 탑, 레벨마다 한 층씩
    const A = CASTLE.spots.attic;
    const ah = 14 + build.attic * 5;
    p.rect(A.x - 5, A.y - ah, 10, ah, '#5a5070'); p.rect(A.x - 5, A.y - ah, 1, ah, '#7a7090'); p.rect(A.x + 4, A.y - ah, 1, ah, '#3c3550');
    for (let j = 6; j < ah; j += 7) { p.rect(A.x - 2, A.y - ah + j, 3, 3, OL); p.set(A.x - 1, A.y - ah + j + 1, '#f2c75c'); }
    p.tri(A.x - 0.5, A.y - ah - 8, 8, 1, 13, '#2a2440'); p.tri(A.x - 1, A.y - ah - 7, 7, 1, 8, '#3c3460');
    p.rect(A.x - 1, A.y - 3, 3, 3, '#2a2030');
    flag(p, A.x, A.y - ah - 15, 'P');
    // 예배당: 종탑 + 장미창, 레벨마다 넓어진다
    const Cp = CASTLE.spots.chapel;
    const cw = 16 + build.chapel * 4;
    p.rect(Cp.x - cw / 2, Cp.y - 12, cw, 12, '#e8e4f0'); p.rect(Cp.x - cw / 2, Cp.y - 12, cw, 1, '#ffffff'); p.rect(Cp.x + cw / 2 - 2, Cp.y - 12, 2, 12, '#b8b4c8');
    for (let j = 0; j < 5; j++) p.rect(Cp.x - cw / 2 - 1 + j, Cp.y - 13 - j, cw + 2 - j * 2, 1, j < 2 ? '#8a5a2a' : '#c8902a');
    p.rect(Cp.x - 3, Cp.y - 26, 6, 13, '#d8d4e4'); p.tri(Cp.x - 0.5, Cp.y - 34, 8, 1, 8, '#c8902a');
    p.rect(Cp.x - 1, Cp.y - 23, 2, 3, '#f2c75c'); p.rect(Cp.x, Cp.y - 38, 1, 4, '#f2c75c'); p.rect(Cp.x - 1, Cp.y - 37, 3, 1, '#f2c75c');
    p.ball(Cp.x - 0.5, Cp.y - 8, 2.5, 2.5, ['#6a3a8a', '#c86ad0', '#f0b0f8']);
    p.rect(Cp.x - 2, Cp.y - 4, 4, 4, '#5a3a3a');
    // 광장 우물과 장터 좌판
    const Wl = CASTLE.well;
    p.ball(Wl.x, Wl.y, 5, 3, STONE); p.ell(Wl.x, Wl.y - 0.5, 3, 1.6, '#2f5fa8'); p.set(Wl.x - 1, Wl.y - 1, '#6aa8e0');
    p.rect(Wl.x - 5, Wl.y - 9, 1, 8, '#6a4a3a'); p.rect(Wl.x + 4, Wl.y - 9, 1, 8, '#6a4a3a'); p.rect(Wl.x - 6, Wl.y - 10, 12, 2, '#9a4a4a');
    const stall = (sx, sy, a, b) => { p.rect(sx, sy, 14, 4, '#8a6a4a'); for (let i = 0; i < 14; i += 2) { p.rect(sx + i, sy - 4, 2, 3, i % 4 ? a : b); } p.set(sx + 3, sy - 1, '#f2c75c'); p.set(sx + 8, sy - 1, '#d84a4a'); };
    stall(122, 140, '#d84a4a', '#f7fafd'); stall(152, 140, '#4a8fe0', '#f7fafd');
    x.drawImage(p.outline().canvas(), 0, 0);
    return c;
  });
}
function settlementSpritePix(level, owner) {
  // settlementSprite와 같은 그림을 Pix로 (성 장면에 얹기 위해)
  const c = settlementSprite(level, owner), cx = c.getContext('2d');
  const d = cx.getImageData(0, 0, c.width, c.height).data;
  const p = new Pix(c.width, c.height);
  for (let i = 0; i < c.width * c.height; i++) if (d[i * 4 + 3]) p.d[i] = '#' + [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  return p;
}

// 백성 7×11: 직업마다 옷이 다르다. frame 0 서기 · 1 걷기 · 2 팔 들기(춤·주먹), sick = 역병(초록빛)
const VILLAGER = {
  farmer: { hat: ['#a8862a', '#e8c86a', '#f8e8a0'], body: ['#5a3a22', '#8a5a3a', '#b07a4a'] },
  spy: { hat: ['#1e1a2e', '#3a3450', '#5a5478'], body: ['#1e1a2e', '#3a3450', '#5a5478'], hood: true },
  priest: { hat: null, body: ['#a8a2c0', '#e8e4f0', '#ffffff'], trim: '#f2c75c' },
};
export function villager(job, frame = 0, sick = false) {
  return cached(`vil${job}${frame}${sick}`, () => {
    const L = VILLAGER[job] || VILLAGER.farmer;
    const p = new Pix(9, 12);
    const skin = sick ? ['#6a8a5a', '#8ab070', '#b0d098'] : ['#b8705e', '#d99a82', '#f4c7a8'];
    const B = L.body;
    // 다리
    if (frame === 1) { p.rect(2, 9, 2, 2, '#3a2a30'); p.rect(5, 9, 2, 2, '#3a2a30'); }
    else { p.rect(3, 9, 1, 2, '#3a2a30'); p.rect(5, 9, 1, 2, '#3a2a30'); }
    // 몸
    p.rect(2, 5, 5, 5, B[1]); p.rect(2, 5, 1, 5, B[2]); p.rect(6, 5, 1, 5, B[0]);
    if (job === 'priest') { p.rect(2, 9, 5, 2, B[1]); p.rect(4, 5, 1, 5, L.trim); }
    // 팔
    if (frame === 2) { p.rect(1, 2, 1, 4, skin[1]); p.rect(7, 2, 1, 4, skin[1]); p.set(1, 1, skin[2]); p.set(7, 1, skin[2]); }
    else { p.rect(1, 6, 1, 3, B[0]); p.rect(7, 6, 1, 3, B[0]); p.set(1, 8, skin[1]); p.set(7, 8, skin[1]); }
    // 머리
    p.ball(4.5, 3, 2.6, 2.4, skin);
    p.set(3, 3, OL); p.set(5, 3, OL);
    if (L.hood) { p.rect(2, 0, 5, 2, B[1]); p.set(2, 2, B[1]); p.set(6, 2, B[0]); p.set(2, 3, B[0]); p.set(6, 3, B[0]); }
    else if (L.hat) { p.rect(1, 1, 7, 1, L.hat[1]); p.rect(3, 0, 3, 1, L.hat[2]); p.set(1, 1, L.hat[0]); }
    else { p.rect(3, 0, 3, 1, '#c8b8a0'); }
    return p.outline().canvas();
  });
}
export function graveSprite() {
  return cached('grave', () => {
    const p = new Pix(7, 8);
    p.rect(1, 2, 5, 6, '#8a86a0'); p.rect(2, 1, 3, 1, '#8a86a0'); p.rect(1, 2, 1, 6, '#b8b6c8'); p.rect(3, 3, 1, 3, '#5c5672'); p.rect(2, 4, 3, 1, '#5c5672');
    p.rect(0, 7, 7, 1, '#6a5a4a');
    return p.outline().canvas();
  });
}
