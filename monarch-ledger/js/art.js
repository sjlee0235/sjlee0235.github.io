// 군주의 장부 — 도트 그림 (코드로 1픽셀 단위로 그린다). 지도·성·초상·아이콘.
import { TERRITORIES, KINGDOMS, LINKS } from './data.js';

export const MAP_W = 192, MAP_H = 128;

const C = {
  k: '#1a1320', w: '#f4ecd8', s: '#c2b8a3', S: '#8a7f6c', d: '#5a5248', b: '#94603a', B: '#5e3a22',
  y: '#f2cd55', Y: '#b48a22', r: '#c4503c', g: '#5f9e3c', G: '#3a6e2c', m: '#d0d6de', M: '#7f8a96',
  p: '#f2c9a0', P: '#c99470',
};

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return [c, x];
}
const R = (x, px, py, w, h, col) => { x.fillStyle = col; x.fillRect(px, py, w, h); };

// ── 결정적 잡음 (지도 지형) ──────────────────────────────────────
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

// 지역 기후: 북서 설원, 남동 사막, 동쪽 늪, 가운데 호수
const biomes = [
  { kind: 'snow', x: 18, y: 22, r: 34 },
  { kind: 'sand', x: 168, y: 112, r: 38 },
  { kind: 'swamp', x: 176, y: 50, r: 16 },
];
const lakes = [{ x: 112, y: 98, rx: 13, ry: 7 }, { x: 72, y: 66, rx: 5, ry: 3 }];
const mountains = [[100, 18], [114, 20], [120, 34], [96, 36], [184, 70], [184, 92], [68, 28], [10, 60], [36, 34]];
const forests = [[132, 14, 14], [150, 36, 10], [84, 52, 9], [40, 64, 8], [70, 92, 8], [152, 82, 7]];

function biomeAt(x, y) {
  for (const b of biomes) {
    const n = noise(x, y, 9, 7) * 10;
    if (Math.hypot(x - b.x, y - b.y) < b.r + n - 5) return b.kind;
  }
  return 'grass';
}
function inLake(x, y) {
  return lakes.some((l) => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 + (noise(x, y, 4, 3) - 0.5) * 0.5 < 1);
}
// 강: 북쪽 산에서 호수로
function riverX(y) { return 104 + Math.sin(y / 9) * 5 + (y - 40) * 0.12; }

const GROUND = {
  grass: ['#6faa48', '#62993f', '#7ab653'],
  snow: ['#e6eef2', '#d4e0e8', '#f4f8fa'],
  sand: ['#e2c27a', '#d4b064', '#ecd08e'],
  swamp: ['#5a7a4a', '#4d6b40', '#66884f'],
};

// 군집 소속 (가까운 군집) — 한 번만 계산
let nearest = null;
function computeNearest() {
  nearest = new Int16Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let best = -1, bd = 1e9;
    for (const t of TERRITORIES) {
      const d = (x - t.x) ** 2 + (y - t.y) ** 2 * 1.15;
      if (d < bd) { bd = d; best = t.id; }
    }
    nearest[y * MAP_W + x] = bd < 34 * 34 ? best : -1;
  }
}

let terrainCache = null;
export function terrain() {
  if (terrainCache) return terrainCache;
  if (!nearest) computeNearest();
  const [c, x] = cv(MAP_W, MAP_H);
  const img = x.createImageData(MAP_W, MAP_H);
  const put = (px, py, hex) => {
    const i = (py * MAP_W + px) * 4;
    img.data[i] = parseInt(hex.slice(1, 3), 16); img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
    img.data[i + 2] = parseInt(hex.slice(5, 7), 16); img.data[i + 3] = 255;
  };
  for (let py = 0; py < MAP_H; py++) for (let px = 0; px < MAP_W; px++) {
    const b = biomeAt(px, py);
    const n = noise(px, py, 5, 1) + hash(px, py, 2) * 0.35;
    const pal = GROUND[b];
    let col = n < 0.45 ? pal[1] : n > 0.95 ? pal[2] : pal[0];
    if (inLake(px, py)) col = hash(px, py, 9) < 0.08 ? '#8fd0f0' : '#3f86c8';
    else if (py > 26 && py < 92 && Math.abs(px - riverX(py)) < 1.4) col = '#4a92d0';
    // 바다 (가장자리 남서·북동은 땅, 오른쪽 위 구석에 작은 만)
    put(px, py, col);
  }
  x.putImageData(img, 0, 0);
  // 길: 이웃 군집 사이 흙길 점선
  x.fillStyle = '#a07a4c';
  for (const [a, b] of LINKS) {
    const A = TERRITORIES[a], B = TERRITORIES[b];
    const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y));
    for (let i = 0; i <= n; i++) {
      if (i % 3 === 2) continue;
      const px = Math.round(A.x + ((B.x - A.x) * i) / n), py = Math.round(A.y + ((B.y - A.y) * i) / n);
      x.fillRect(px, py, 1, 1);
    }
  }
  // 숲
  for (const [fx, fy, fr] of forests) {
    for (let i = 0; i < fr * 3; i++) {
      const tx = Math.round(fx + (hash(i, fx, 4) - 0.5) * fr * 2.2), ty = Math.round(fy + (hash(i, fy, 5) - 0.5) * fr * 1.6);
      if (TERRITORIES.some((t) => Math.abs(t.x - tx) < 7 && Math.abs(t.y - ty) < 7)) continue;
      tree(x, tx, ty, biomeAt(tx, ty));
    }
  }
  // 산
  for (const [mx, my] of mountains) mountain(x, mx, my, biomeAt(mx, my) === 'snow');
  // 늪 웅덩이, 사막 선인장
  for (let i = 0; i < 40; i++) {
    const px = Math.floor(hash(i, 1, 11) * MAP_W), py = Math.floor(hash(i, 2, 11) * MAP_H);
    const bi = biomeAt(px, py);
    if (TERRITORIES.some((t) => Math.abs(t.x - px) < 8 && Math.abs(t.y - py) < 8)) continue;
    if (bi === 'swamp') { R(x, px, py, 3, 1, '#2f5a4a'); R(x, px + 1, py - 1, 1, 1, '#7aa05a'); }
    if (bi === 'sand') { R(x, px, py - 3, 1, 4, '#4f8a3a'); R(x, px - 1, py - 2, 1, 1, '#4f8a3a'); R(x, px + 1, py - 1, 1, 1, '#4f8a3a'); }
    if (bi === 'grass' && i % 3 === 0) { R(x, px, py, 1, 1, '#e8d060'); R(x, px + 2, py + 1, 1, 1, '#f0f0f0'); }
  }
  terrainCache = c;
  return c;
}

function tree(x, tx, ty, bi) {
  const leaf = bi === 'snow' ? '#2f5f4a' : bi === 'swamp' ? '#3a5a32' : '#2f6a2a';
  const lit = bi === 'snow' ? '#e8f0f4' : '#4a8a36';
  R(x, tx, ty - 5, 1, 1, leaf);
  R(x, tx - 1, ty - 4, 3, 1, leaf);
  R(x, tx - 1, ty - 3, 3, 1, leaf);
  R(x, tx - 2, ty - 2, 5, 1, leaf);
  R(x, tx - 1, ty - 4, 1, 1, lit);
  R(x, tx - 2, ty - 2, 1, 1, lit);
  R(x, tx, ty - 1, 1, 2, '#5e3a22');
  R(x, tx - 2, ty + 1, 5, 1, 'rgba(0,0,0,.18)');
}
function mountain(x, mx, my, snowy) {
  for (let i = 0; i < 8; i++) {
    R(x, mx - i, my - 8 + i, i * 2 + 1, 1, i < 3 ? '#f4f6f8' : i % 2 ? '#8a7f74' : '#9a8f84');
    R(x, mx - i, my - 8 + i, 1, 1, '#5a5248');
  }
  R(x, mx, my - 6, 1, 6, '#6e655c');
  R(x, mx - 7, my, 15, 1, 'rgba(0,0,0,.2)');
  if (!snowy) R(x, mx - 1, my - 7, 3, 1, '#f4f6f8');
}

// 영토 색 덧칠 + 경계선
export function ownership(terr) {
  if (!nearest) computeNearest();
  const [c, x] = cv(MAP_W, MAP_H);
  const img = x.createImageData(MAP_W, MAP_H);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const cols = {};
  for (const k in KINGDOMS) cols[k] = rgb(KINGDOMS[k].color);
  for (let y = 0; y < MAP_H; y++) for (let px = 0; px < MAP_W; px++) {
    const id = nearest[y * MAP_W + px];
    if (id < 0) continue;
    const owner = terr[id].owner;
    const edge = [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => {
      const nx = px + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) return false;
      const n = nearest[ny * MAP_W + nx];
      return n !== id && (n < 0 || terr[n].owner !== owner);
    });
    const i = (y * MAP_W + px) * 4;
    const [r, g, b] = cols[owner];
    if (edge) { img.data[i] = r * 0.55; img.data[i + 1] = g * 0.55; img.data[i + 2] = b * 0.55; img.data[i + 3] = owner === 'N' ? 90 : 230; }
    else { img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = owner === 'N' ? 0 : 58; }
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ── 성·마을 (레벨별) ─────────────────────────────────────────────
export function settlement(x, cx, cy, level, owner) {
  const K = KINGDOMS[owner];
  const roof = owner === 'N' ? '#a8503a' : K.color, roofD = owner === 'N' ? '#6a2e22' : K.dark;
  const wall = '#d8ccb4', wallD = '#9a8c74', k = C.k;
  R(x, cx - 8, cy + 4, 17, 2, 'rgba(0,0,0,.22)');
  const flag = (fx, fy) => { R(x, fx, fy, 1, 5, k); R(x, fx + 1, fy, 3, 2, K.color); R(x, fx + 1, fy + 1, 3, 1, K.dark); };
  const house = (hx, hy, w) => {
    R(x, hx, hy, w, 3, wall); R(x, hx, hy + 2, w, 1, wallD);
    R(x, hx + Math.floor(w / 2), hy + 1, 1, 2, '#5e3a22');
    for (let i = 0; i < 2; i++) R(x, hx - 1 + i, hy - 1 - i, w + 2 - i * 2, 1, i ? roof : roofD);
    R(x, hx + 1, hy - 3, w - 2, 1, roof);
  };
  const tower = (tx, ty, h) => {
    R(x, tx - 1, ty - 1, 5, h + 1, k);
    R(x, tx, ty, 3, h, wall); R(x, tx + 2, ty, 1, h, wallD);
    R(x, tx + 1, ty + 1, 1, 1, k);
    R(x, tx - 1, ty - 2, 5, 1, roofD); R(x, tx, ty - 3, 3, 1, roof); R(x, tx + 1, ty - 4, 1, 1, roof);
  };
  if (level === 1) {
    // 천막 야영지
    for (let i = 0; i < 5; i++) R(x, cx - i, cy - 3 + i, i * 2 + 1, 1, i === 4 ? roofD : roof);
    R(x, cx, cy - 1, 1, 3, k);
    R(x, cx + 4, cy + 1, 2, 1, '#f08a30'); R(x, cx + 4, cy, 1, 1, '#f2cd55');
    flag(cx, cy - 8);
  } else if (level === 2) {
    house(cx - 5, cy - 1, 4); house(cx + 1, cy, 4);
    flag(cx - 1, cy - 8);
  } else if (level === 3) {
    R(x, cx - 7, cy + 1, 15, 3, k); R(x, cx - 6, cy + 1, 13, 2, wall); R(x, cx - 6, cy + 2, 13, 1, wallD);
    for (let i = -6; i <= 6; i += 2) R(x, cx + i, cy, 1, 1, wall);
    house(cx - 4, cy - 3, 4); tower(cx + 2, cy - 5, 6);
    flag(cx + 3, cy - 13);
  } else {
    const big = level === 5;
    const hw = big ? 8 : 6;
    R(x, cx - hw - 1, cy - 4, hw * 2 + 3, 9, k);
    R(x, cx - hw, cy - 3, hw * 2 + 1, 7, wall); R(x, cx - hw, cy + 2, hw * 2 + 1, 2, wallD);
    for (let i = -hw; i <= hw; i += 2) R(x, cx + i, cy - 5, 1, 1, wall);
    R(x, cx - 1, cy, 3, 4, '#3a2a1c'); R(x, cx, cy - 1, 1, 1, '#3a2a1c');
    tower(cx - hw - 1, cy - 8, 12); tower(cx + hw - 1, cy - 8, 12);
    if (big) {
      R(x, cx - 3, cy - 12, 7, 9, k); R(x, cx - 2, cy - 11, 5, 8, wall); R(x, cx + 2, cy - 11, 1, 8, wallD);
      R(x, cx - 3, cy - 13, 7, 1, roofD); R(x, cx - 2, cy - 14, 5, 1, roof); R(x, cx - 1, cy - 15, 3, 1, roof); R(x, cx, cy - 16, 1, 1, roof);
      R(x, cx, cy - 9, 1, 2, k);
      flag(cx, cy - 22);
    } else flag(cx, cy - 13);
  }
}

// ── 흉상 초상 (용병·상인) ────────────────────────────────────────
const MERC_LOOK = {
  militia: { hat: 'cap', hatC: '#8a6a44', cloth: '#7a6a50', trim: '#5a4a36', weapon: 'pitch' },
  spear: { hat: 'helm', hatC: '#9aa4b0', cloth: '#5a7a9a', trim: '#3a5470', weapon: 'spear' },
  archer: { hat: 'hood', hatC: '#4f7a3a', cloth: '#4f7a3a', trim: '#33552a', weapon: 'bow' },
  sword: { hat: 'helm', hatC: '#c8d0d8', cloth: '#a8463a', trim: '#6a2a22', weapon: 'sword' },
  dwarf: { hat: 'horn', hatC: '#9aa4b0', cloth: '#8a5a32', trim: '#5e3a22', beard: '#c8662a', weapon: 'axe', short: true },
  elf: { hat: 'none', hair: '#f2e08a', cloth: '#3a8a6a', trim: '#22604a', ears: true, weapon: 'bow' },
  knight: { hat: 'great', hatC: '#d8dee6', cloth: '#3a5aa8', trim: '#f2cd55', weapon: 'lance' },
  mage: { hat: 'wizard', hatC: '#5a3a9a', cloth: '#6a4aaa', trim: '#f2cd55', beard: '#e8e8f0', weapon: 'staff' },
  griffin: { hat: 'wing', hatC: '#e8d8a8', cloth: '#b0782a', trim: '#6a4418', weapon: 'spear' },
  ogre: { hat: 'none', skin: '#8aa860', skinD: '#5f7a40', hair: '#3a3020', cloth: '#7a5a3a', trim: '#4a3420', tusk: true, weapon: 'club' },
};
const MERCHANT_LOOK = {
  hamel: { hat: 'wide', hatC: '#6a4a2a', cloth: '#a8463a', trim: '#f2cd55', mustache: '#5a3a20', hair: '#5a3a20' },
  grom: { hat: 'horn', hatC: '#b0782a', cloth: '#5a6a7a', trim: '#f2cd55', beard: '#a8a8b0', short: true },
  lysel: { hat: 'hood', hatC: '#2f7a5a', cloth: '#2f7a5a', trim: '#e8d8a8', hair: '#f2e08a', ears: true },
  kasim: { hat: 'turban', hatC: '#f0ece0', cloth: '#3a6ab0', trim: '#f2cd55', skin: '#b07a4a', skinD: '#8a5a32', beard: '#2a1a12' },
};

export function bust(look, size = 16) {
  const [c, x] = cv(size, size);
  const L = look;
  const skin = L.skin || C.p, skinD = L.skinD || C.P, k = C.k;
  const o = size === 16 ? 0 : 0;
  const top = L.short ? 5 : 4;
  // 몸
  R(x, 2, 12, 12, 4, k); R(x, 3, 12, 10, 4, L.cloth); R(x, 7, 12, 2, 4, L.trim);
  R(x, 1, 14, 14, 2, k); R(x, 2, 14, 12, 2, L.cloth); R(x, 7, 14, 2, 2, L.trim);
  // 얼굴
  R(x, 4, top, 8, 8, k); R(x, 5, top + 1, 6, 7, skin); R(x, 10, top + 1, 1, 7, skinD);
  R(x, 6, top + 3, 1, 1, k); R(x, 9, top + 3, 1, 1, k);
  R(x, 7, top + 5, 2, 1, skinD);
  if (L.ears) { R(x, 3, top + 2, 1, 2, skin); R(x, 2, top + 1, 1, 1, skin); R(x, 12, top + 2, 1, 2, skin); R(x, 13, top + 1, 1, 1, skin); }
  if (L.hair) { R(x, 4, top, 8, 2, L.hair); R(x, 4, top, 1, 6, L.hair); R(x, 11, top, 1, 6, L.hair); }
  if (L.beard) { R(x, 5, top + 5, 6, 3, L.beard); R(x, 6, top + 8, 4, 2, L.beard); R(x, 7, top + 5, 2, 1, skinD); }
  if (L.mustache) R(x, 6, top + 5, 4, 1, L.mustache);
  if (L.tusk) { R(x, 6, top + 6, 1, 1, '#f4ecd8'); R(x, 9, top + 6, 1, 1, '#f4ecd8'); }
  const hc = L.hatC;
  switch (L.hat) {
    case 'cap': R(x, 4, top - 1, 8, 3, hc); R(x, 3, top + 1, 10, 1, k); break;
    case 'helm': R(x, 4, top - 1, 8, 3, hc); R(x, 4, top - 1, 8, 1, '#e8eef4'); R(x, 7, top + 2, 2, 2, hc); R(x, 3, top + 1, 1, 2, k); R(x, 12, top + 1, 1, 2, k); break;
    case 'great': R(x, 4, top - 1, 8, 6, hc); R(x, 5, top + 2, 6, 1, k); R(x, 7, top - 3, 2, 2, C.r); R(x, 11, top, 1, 5, '#9aa4b0'); break;
    case 'horn': R(x, 4, top - 1, 8, 3, hc); R(x, 2, top - 3, 2, 3, '#f4ecd8'); R(x, 12, top - 3, 2, 3, '#f4ecd8'); R(x, 4, top + 1, 8, 1, k); break;
    case 'hood': R(x, 3, top - 1, 10, 3, hc); R(x, 3, top - 1, 1, 9, hc); R(x, 12, top - 1, 1, 9, hc); R(x, 5, top - 2, 6, 1, hc); break;
    case 'wizard': R(x, 3, top, 10, 1, hc); R(x, 5, top - 2, 6, 2, hc); R(x, 6, top - 3, 4, 1, hc); R(x, 7, top - 4, 3, 1, hc); R(x, 9, top - 5, 2, 1, hc); R(x, 6, top - 1, 4, 1, L.trim); break;
    case 'wing': R(x, 4, top - 1, 8, 3, '#c8d0d8'); R(x, 1, top - 3, 3, 4, hc); R(x, 12, top - 3, 3, 4, hc); R(x, 0, top - 4, 2, 2, hc); R(x, 14, top - 4, 2, 2, hc); break;
    case 'wide': R(x, 2, top, 12, 1, hc); R(x, 4, top - 2, 8, 2, hc); R(x, 4, top - 1, 8, 1, C.r); break;
    case 'turban': R(x, 4, top - 2, 8, 4, hc); R(x, 5, top - 3, 6, 1, hc); R(x, 7, top - 1, 2, 2, C.r); break;
    default: break;
  }
  // 무기
  switch (L.weapon) {
    case 'sword': R(x, 14, 4, 1, 8, '#e8eef4'); R(x, 13, 11, 3, 1, C.y); R(x, 14, 12, 1, 2, C.B); break;
    case 'spear': case 'lance': R(x, 14, 1, 1, 14, C.B); R(x, 13, 1, 3, 1, '#e8eef4'); R(x, 14, 0, 1, 1, '#e8eef4'); if (L.weapon === 'lance') R(x, 13, 3, 3, 1, C.r); break;
    case 'pitch': R(x, 14, 2, 1, 13, C.b); R(x, 13, 1, 1, 2, '#c8d0d8'); R(x, 15, 1, 1, 2, '#c8d0d8'); R(x, 14, 1, 1, 1, '#c8d0d8'); break;
    case 'bow': R(x, 14, 3, 1, 1, C.b); R(x, 15, 4, 1, 7, C.b); R(x, 14, 11, 1, 1, C.b); R(x, 14, 4, 1, 7, '#e8e0c8'); break;
    case 'axe': R(x, 14, 3, 1, 12, C.B); R(x, 12, 3, 2, 4, '#c8d0d8'); R(x, 15, 3, 1, 4, '#c8d0d8'); break;
    case 'staff': R(x, 14, 3, 1, 12, C.b); R(x, 13, 1, 3, 3, '#7ad8f8'); R(x, 14, 2, 1, 1, '#ffffff'); break;
    case 'club': R(x, 13, 3, 3, 5, C.b); R(x, 14, 8, 1, 7, C.B); R(x, 13, 4, 1, 1, '#c8d0d8'); break;
    default: break;
  }
  return c;
}
export const mercLook = (cls) => MERC_LOOK[cls] || MERC_LOOK.militia;
export const merchantLook = (id) => MERCHANT_LOOK[id] || MERCHANT_LOOK.hamel;

// ── 품목 아이콘 12×12 ───────────────────────────────────────────
const GEM = { ruby: ['#e03a4a', '#8a1a2a'], sapphire: ['#3a6ae0', '#1a3a8a'], emerald: ['#3ac070', '#1a7a40'] };
export function icon(name, tint) {
  const [c, x] = cv(12, 12);
  const k = C.k;
  switch (name) {
    case 'wheat':
      for (const sx of [3, 6, 9]) { R(x, sx, 5, 1, 7, '#b48a22'); for (let i = 0; i < 4; i++) { R(x, sx - 1, 1 + i, 1, 1, '#f2cd55'); R(x, sx + 1, 1 + i, 1, 1, '#e0b840'); } R(x, sx, 0, 1, 1, '#f2cd55'); }
      R(x, 2, 8, 8, 1, '#8a5a32'); break;
    case 'wine':
      R(x, 5, 0, 2, 3, '#3a6a3a'); R(x, 4, 3, 4, 1, '#3a6a3a'); R(x, 3, 4, 6, 8, '#2f5a2f'); R(x, 4, 6, 4, 4, '#e8d8b8'); R(x, 5, 7, 2, 2, '#8a1a3a'); R(x, 4, 4, 1, 7, '#5a8a5a'); break;
    case 'wool':
      R(x, 2, 3, 8, 7, '#f4f0e8'); R(x, 3, 2, 6, 9, '#f4f0e8'); R(x, 1, 4, 10, 5, '#f4f0e8'); R(x, 3, 5, 6, 1, '#d8d0c0'); R(x, 2, 7, 8, 1, '#d8d0c0'); R(x, 4, 9, 4, 1, '#d8d0c0'); R(x, 9, 9, 2, 2, '#c8b8a0'); break;
    case 'ore':
      R(x, 2, 4, 8, 6, '#6a6058'); R(x, 3, 3, 6, 8, '#6a6058'); R(x, 1, 6, 10, 3, '#5a5048'); R(x, 4, 5, 2, 2, '#c87a4a'); R(x, 7, 7, 2, 1, '#d88a5a'); R(x, 3, 8, 1, 1, '#c87a4a'); R(x, 4, 3, 3, 1, '#8a8078'); break;
    case 'log':
      R(x, 1, 4, 9, 5, '#94603a'); R(x, 1, 4, 9, 1, '#b07a4a'); R(x, 1, 8, 9, 1, '#5e3a22'); R(x, 8, 3, 4, 7, '#d8b080'); R(x, 9, 5, 2, 3, '#b08050'); R(x, 9, 6, 1, 1, '#8a5a32'); break;
    case 'salt':
      R(x, 3, 3, 6, 8, '#e8dcc0'); R(x, 2, 5, 8, 6, '#e8dcc0'); R(x, 4, 1, 4, 2, '#d8c8a0'); R(x, 4, 3, 4, 1, '#94603a'); R(x, 4, 6, 4, 3, '#ffffff'); R(x, 5, 7, 2, 1, '#c8d8e8'); break;
    case 'gem': {
      const [a, b] = GEM[tint] || GEM.ruby;
      R(x, 3, 2, 6, 2, a); R(x, 2, 4, 8, 2, a); R(x, 3, 6, 6, 2, b); R(x, 4, 8, 4, 1, b); R(x, 5, 9, 2, 1, b); R(x, 4, 3, 2, 2, '#ffffff'); R(x, 2, 4, 8, 1, b); break;
    }
    case 'cup':
      R(x, 2, 1, 8, 1, '#f2cd55'); R(x, 2, 2, 8, 4, '#d8a830'); R(x, 3, 6, 6, 1, '#b48a22'); R(x, 5, 7, 2, 3, '#d8a830'); R(x, 3, 10, 6, 1, '#b48a22'); R(x, 4, 3, 1, 2, '#ffffff'); R(x, 6, 3, 2, 2, '#e03a4a'); break;
    case 'cloak':
      R(x, 4, 1, 4, 2, '#c8d0d8'); R(x, 3, 3, 6, 2, '#a8b4c4'); R(x, 2, 5, 8, 6, '#a8b4c4'); R(x, 5, 5, 2, 6, '#e8eef4'); R(x, 5, 3, 2, 1, '#3ac070'); R(x, 2, 10, 8, 1, '#7a8a9a'); break;
    case 'box':
      R(x, 1, 4, 10, 7, '#8a4a9a'); R(x, 1, 3, 10, 2, '#a86ab8'); R(x, 5, 6, 2, 2, '#f2cd55'); R(x, 2, 1, 3, 1, '#7ad8f8'); R(x, 7, 0, 2, 2, '#7ad8f8'); R(x, 1, 10, 10, 1, '#5a2a6a'); break;
    case 'fur':
      R(x, 2, 2, 8, 8, '#8a6a4a'); R(x, 1, 3, 10, 6, '#8a6a4a'); R(x, 0, 1, 2, 2, '#8a6a4a'); R(x, 10, 1, 2, 2, '#8a6a4a'); R(x, 0, 9, 2, 2, '#8a6a4a'); R(x, 10, 9, 2, 2, '#8a6a4a'); R(x, 4, 4, 4, 4, '#a8885a'); break;
    case 'tooth':
      R(x, 3, 2, 6, 4, '#f2cd55'); R(x, 3, 6, 2, 4, '#f2cd55'); R(x, 7, 6, 2, 4, '#e0b840'); R(x, 4, 3, 2, 1, '#ffffff'); break;
    case 'bone':
      R(x, 3, 5, 6, 2, '#ece4d0'); R(x, 1, 3, 3, 3, '#ece4d0'); R(x, 1, 6, 3, 3, '#ece4d0'); R(x, 8, 3, 3, 3, '#ece4d0'); R(x, 8, 6, 3, 3, '#ece4d0'); R(x, 3, 6, 6, 1, '#c8bca0'); break;
    case 'rune':
      R(x, 2, 1, 8, 10, '#7a7a8a'); R(x, 1, 3, 10, 6, '#7a7a8a'); R(x, 5, 3, 2, 6, '#7ad8f8'); R(x, 4, 4, 1, 1, '#7ad8f8'); R(x, 7, 6, 1, 1, '#7ad8f8'); R(x, 2, 10, 8, 1, '#5a5a6a'); break;
    case 'relic':
      R(x, 5, 0, 2, 4, '#f2cd55'); R(x, 3, 1, 6, 2, '#f2cd55'); R(x, 4, 4, 4, 4, '#d8a830'); R(x, 3, 8, 6, 1, '#b48a22'); R(x, 2, 9, 8, 2, '#94603a'); R(x, 5, 5, 2, 2, '#7ad8f8'); break;
    case 'armor':
      R(x, 2, 2, 8, 8, '#a8b4c4'); R(x, 1, 2, 2, 3, '#a8b4c4'); R(x, 9, 2, 2, 3, '#a8b4c4'); R(x, 4, 1, 4, 2, '#1a1320'); R(x, 5, 3, 2, 6, '#d8e0e8'); R(x, 2, 9, 8, 1, '#7a8696'); break;
    case 'banner':
      R(x, 2, 0, 1, 12, '#5e3a22'); R(x, 3, 1, 7, 7, '#c4503c'); R(x, 3, 8, 3, 2, '#c4503c'); R(x, 7, 8, 3, 2, '#c4503c'); R(x, 5, 3, 3, 3, '#f2cd55'); break;
    case 'crown':
      R(x, 1, 5, 10, 5, '#f2cd55'); R(x, 1, 2, 2, 3, '#f2cd55'); R(x, 5, 1, 2, 4, '#f2cd55'); R(x, 9, 2, 2, 3, '#f2cd55'); R(x, 1, 9, 10, 1, '#b48a22'); R(x, 3, 6, 2, 2, '#e03a4a'); R(x, 7, 6, 2, 2, '#3a6ae0'); break;
    case 'gold':
      R(x, 2, 6, 8, 3, '#b48a22'); R(x, 2, 5, 8, 1, '#f2cd55'); R(x, 3, 3, 7, 3, '#d8a830'); R(x, 3, 2, 7, 1, '#f2cd55'); R(x, 5, 3, 3, 1, '#fff2a8'); R(x, 4, 7, 4, 1, '#d8a830'); break;
    case 'sword':
      R(x, 8, 1, 2, 2, '#e8eef4'); R(x, 7, 2, 2, 2, '#e8eef4'); R(x, 6, 3, 2, 2, '#e8eef4'); R(x, 5, 4, 2, 2, '#c8d0d8'); R(x, 2, 6, 4, 1, '#f2cd55'); R(x, 4, 5, 1, 4, '#f2cd55'); R(x, 2, 8, 2, 2, '#5e3a22'); break;
    case 'shield':
      R(x, 2, 1, 8, 6, '#4a8fe0'); R(x, 3, 7, 6, 2, '#4a8fe0'); R(x, 4, 9, 4, 1, '#4a8fe0'); R(x, 5, 10, 2, 1, '#4a8fe0'); R(x, 5, 1, 2, 9, '#f2cd55'); R(x, 2, 3, 8, 2, '#f2cd55'); break;
    case 'scroll':
      R(x, 2, 2, 8, 8, '#ece0c0'); R(x, 1, 1, 10, 2, '#c8b080'); R(x, 1, 9, 10, 2, '#c8b080'); R(x, 3, 4, 6, 1, '#8a7a5a'); R(x, 3, 6, 5, 1, '#8a7a5a'); break;
    default: R(x, 3, 3, 6, 6, '#999');
  }
  return c;
}

const urlCache = new Map();
export function toURL(key, make) {
  if (!urlCache.has(key)) urlCache.set(key, make().toDataURL());
  return urlCache.get(key);
}
export const iconURL = (name, tint) => toURL(`i:${name}:${tint || ''}`, () => icon(name, tint));
export const mercURL = (cls) => toURL(`m:${cls}`, () => bust(mercLook(cls)));
export const merchantURL = (id) => toURL(`h:${id}`, () => bust(merchantLook(id)));
