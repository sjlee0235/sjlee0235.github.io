// 군주의 장부 — 성·마을·건물 도트. 인물(hero.js)과 같은 결로 그린다:
// 굵은 외곽선, 부위마다 따로 두른 선, 왼쪽 위 빛, 벽돌 줄눈, 기와 한 장 한 장.
import { Pix, OL, MAP_W, MAP_H, rgb, hash, noise, cached, pineSprite } from './art.js';
import { KINGDOMS } from './data.js';

const ST = ['#45415e', '#6e6a8a', '#9a97b2', '#c6c4d6', '#f0eff8']; // 돌
const WD = ['#38222a', '#5e3a2c', '#8a5a38', '#b88452', '#dcb07a']; // 나무
const PL = ['#8c7462', '#b89c80', '#dcc6a4', '#f4e6cc']; // 회벽
const GL = ['#74470f', '#bb8526', '#ecbc4c', '#fff0a0'];
const SNOW = ['#a9b9d8', '#d4deee', '#f4f8fd'];
const LIT = '#ffd76a', LIT2 = '#ff9a3c';
export const teamRoof = (o) => { const K = KINGDOMS[o]; return o === 'N' ? ['#4a2430', '#83404a', '#b8645a', '#e09a80'] : [K.dark, K.color, K.light, '#ffffff']; };

// 따로 그려 외곽선을 두르고 얹는다
export function part(p, f, ol = true) { const l = new Pix(p.w, p.h); f(l); if (ol) l.outline(OL); p.stamp(l, 0, 0); }

// 벽돌 벽: 왼쪽 밝게, 오른쪽 어둡게, 줄눈
function bricks(p, x, y, w, h, T = ST) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const f = i / w;
    let c = f < 0.22 ? T[3] : f < 0.72 ? T[2] : T[1];
    const row = Math.floor(j / 3), off = (row % 2) * 2;
    if (j % 3 === 2) { if (hash(i + x, row + y, 7) > 0.35) c = f < 0.72 ? T[1] : T[0]; }
    else if ((i + off) % 4 === 3 && hash(i + x, row + y, 8) > 0.4) c = f < 0.72 ? T[1] : T[0];
    if (j === h - 1) c = T[0];
    p.set(x + i, y + j, c);
  }
}
// 총안: 위로 튀어나온 이빨 모양
function battlement(p, x, y, w, T = ST, snow = false) {
  p.rect(x - 1, y, w + 2, 2, T[2]); p.rect(x - 1, y, w + 2, 1, T[3]); p.rect(x - 1, y + 2, w + 2, 1, T[0]);
  for (let i = -1; i < w + 1; i += 3) { p.rect(x + i, y - 2, 2, 2, T[2]); p.rect(x + i, y - 2, 2, 1, snow ? SNOW[2] : T[3]); p.set(x + i, y - 1, T[3]); }
}
function win(p, x, y, lit = true, h = 3) { p.rect(x, y, 2, h, OL); if (lit) { p.rect(x, y + 1, 2, h - 1, LIT2); p.set(x, y + 1, LIT); } p.rect(x, y + h, 2, 1, ST[3]); }
// 고깔지붕: 기와 줄, 처마 그림자, 금 꼭대기
function cone(p, cx, base, w, h, R, snow) {
  for (let j = 0; j < h; j++) {
    const f = (j + 1) / h, ww = Math.max(1, Math.round(w * f ** 1.15));
    const x0 = Math.round(cx - ww / 2);
    for (let i = 0; i < ww; i++) {
      const g = i / ww;
      let c = g < 0.35 ? R[2] : g < 0.7 ? R[1] : R[0];
      if (j % 3 === 2) c = g < 0.35 ? R[1] : R[0];
      p.set(x0 + i, base - h + j, c);
    }
    if (snow && j < h * 0.45) p.set(x0, base - h + j, SNOW[2]);
  }
  p.rect(Math.round(cx - w / 2), base, w, 1, R[0]);
  p.rect(Math.round(cx) - (w % 2 ? 1 : 0), base - h - 2, 1, 3, GL[2]); p.set(Math.round(cx) - (w % 2 ? 1 : 0), base - h - 3, GL[3]);
}
// 맞배지붕 (옆에서 본 긴 집)
function gable(p, x, base, w, h, R, snow) {
  for (let j = 0; j < h; j++) {
    const x0 = x - 1 + Math.floor((h - 1 - j) * 0.8), ww = w + 2 - Math.floor((h - 1 - j) * 0.8) * 2;
    for (let i = 0; i < ww; i++) {
      let c = j < 1 ? R[2] : j >= h - 1 ? R[0] : R[1];
      if (j > 0 && (i + (j % 2) * 2) % 4 === 0) c = R[0];
      if (i < 2 && j > 0 && j < h - 1) c = R[2];
      if (snow && (j === 0 || (j === 1 && hash(x0 + i, base, 5) > 0.4))) c = SNOW[2];
      p.set(x0 + i, base - h + j, c);
    }
  }
}
export function flagPole(p, x, y, R, h = 9) {
  p.rect(x, y, 1, h, WD[2]); p.set(x, y - 1, GL[3]);
  p.rect(x + 1, y, 6, 4, R[1]); p.rect(x + 1, y, 6, 1, R[2]); p.rect(x + 1, y + 3, 5, 1, R[0]); p.set(x + 6, y + 1, null); p.set(x + 6, y + 2, null);
}
function hanging(p, x, y, R, h = 7) { // 벽에 늘어뜨린 깃발
  p.rect(x, y, 5, h, R[1]); p.rect(x, y, 1, h, R[2]); p.rect(x + 4, y, 1, h, R[0]); p.rect(x - 1, y - 1, 7, 1, GL[1]);
  p.set(x + 2, y + h - 1, null); p.set(x + 2, y + 2, GL[2]); p.rect(x + 1, y + 3, 3, 1, GL[2]);
}
function tower(p, cx, base, w, h, R, o = {}) {
  const x = Math.round(cx - w / 2);
  part(p, (l) => {
    bricks(l, x, base - h, w, h);
    if (o.win !== false) for (let k = 0; k < (o.n || 1); k++) win(l, Math.round(cx) - 1, base - h + 4 + k * 8);
  });
  part(p, (l) => { if (o.flat) battlement(l, x, base - h, w, ST, o.snow); else cone(l, cx, base - h + 1, w + 4, o.roof || Math.round(w * 1.15), R, o.snow); });
}
function gate(p, cx, base, w, h) {
  const x = cx - Math.floor(w / 2);
  p.rect(x - 1, base - h, w + 2, h, ST[3]); p.rect(x, base - h - 1, w, 1, ST[3]);
  p.rect(x, base - h + 1, w, h - 1, WD[1]); p.rect(x + 1, base - h, w - 2, 1, WD[1]);
  for (let i = 0; i < w; i += 2) p.rect(x + i, base - h + 1, 1, h - 1, WD[2]);
  p.rect(x, base - Math.floor(h / 2), w, 1, OL); p.set(cx, base - Math.floor(h / 2) + 1, GL[2]);
}
function cottage(p, x, base, w, R, o = {}) {
  const h = o.h || 6;
  part(p, (l) => {
    l.rect(x, base - h, w, h, PL[2]); l.rect(x, base - h, 2, h, PL[3]); l.rect(x + w - 2, base - h, 2, h, PL[1]); l.rect(x, base - 1, w, 1, PL[0]);
    l.rect(x, base - h, 1, h, WD[2]); l.rect(x + w - 1, base - h, 1, h, WD[1]);
    const d = x + Math.floor(w * 0.55); l.rect(d, base - 4, 3, 4, WD[1]); l.rect(d, base - 4, 1, 4, WD[2]);
    l.rect(x + 2, base - h + 2, 2, 2, LIT2); l.set(x + 2, base - h + 2, LIT);
  });
  part(p, (l) => gable(l, x - 1, base - h + 1, w + 2, o.roof || 6, R, o.snow));
  if (o.chimney !== false) part(p, (l) => { l.rect(x + w - 4, base - h - (o.roof || 6) - 1, 2, 4, ST[2]); l.rect(x + w - 4, base - h - (o.roof || 6) - 1, 2, 1, o.snow ? SNOW[2] : ST[3]); });
}

// ── 대륙 지도 위 영지 (레벨 1~5) 56×54, 발밑 가운데 (28, 46) ───────────
export const SET_W = 56, SET_H = 54, SET_CX = 28, SET_BY = 46;
export function settlementPix(level, owner) {
  const p = new Pix(SET_W, SET_H), cx = SET_CX, by = SET_BY, R = teamRoof(owner);
  if (level === 1) { // 천막 야영지
    part(p, (l) => flagPole(l, cx - 1, by - 21, R, 9));
    const tent = (tx, tb, w, h) => part(p, (l) => {
      for (let j = 0; j < h; j++) { const ww = Math.max(1, Math.round((w * (j + 1)) / h)), x0 = Math.round(tx - ww / 2); for (let i = 0; i < ww; i++) l.set(x0 + i, tb - h + j, i < ww * 0.35 ? R[2] : i < ww * 0.62 ? R[1] : R[0]); }
      l.rect(Math.round(tx) - 1, tb - 5, 3, 5, OL); l.set(Math.round(tx), tb - 6, OL);
    });
    tent(cx - 1, by - 2, 15, 12); tent(cx + 9, by, 9, 7);
    part(p, (l) => { l.rect(cx - 11, by - 1, 4, 1, WD[2]); l.set(cx - 10, by - 2, LIT2); l.set(cx - 9, by - 3, LIT); l.set(cx - 9, by - 2, LIT); });
  } else if (level === 2) { // 마을
    part(p, (l) => flagPole(l, cx - 1, by - 24, R, 12));
    cottage(p, cx - 13, by - 5, 10, R); cottage(p, cx + 3, by - 6, 10, R);
    cottage(p, cx - 6, by + 1, 11, R, { h: 6, roof: 7 });
    part(p, (l) => { for (let i = 0; i < 4; i++) l.rect(cx + 8 + i * 2, by - 2, 1, 3, WD[3]); l.rect(cx + 8, by - 1, 8, 1, WD[2]); });
  } else if (level === 3) { // 망루가 선 읍
    tower(p, cx + 6, by - 3, 9, 19, R, { roof: 11, n: 2 });
    part(p, (l) => flagPole(l, cx + 6, by - 42, R, 8));
    cottage(p, cx - 13, by - 6, 12, R, { h: 7, roof: 7 });
    part(p, (l) => bricks(l, cx - 16, by - 6, 32, 7));
    part(p, (l) => battlement(l, cx - 16, by - 7, 32));
    part(p, (l) => gate(l, cx - 3, by + 1, 6, 6));
  } else { // 성
    const big = level === 5, hw = big ? 19 : 15;
    const kh = big ? 27 : 21;
    if (big) { tower(p, cx - 9, by - 8, 7, 22, R, { roof: 9 }); tower(p, cx + 9, by - 8, 7, 22, R, { roof: 9 }); }
    tower(p, cx, by - 5, big ? 13 : 11, kh, R, { roof: big ? 12 : 10, flat: false, n: 2 });
    if (big) part(p, (l) => hanging(l, cx - 2, by - 20, R, 8));
    part(p, (l) => bricks(l, cx - hw, by - 9, hw * 2, 10));
    part(p, (l) => battlement(l, cx - hw, by - 11, hw * 2));
    part(p, (l) => gate(l, cx, by + 1, 7, 7));
    for (const s of [-1, 1]) part(p, (l) => { l.rect(cx + s * 9 - 2, by - 7, 4, 5, R[1]); l.rect(cx + s * 9 - 2, by - 7, 1, 5, R[2]); l.rect(cx + s * 9 - 1, by - 5, 2, 1, GL[2]); });
    tower(p, cx - hw - 1, by + 1, 8, big ? 20 : 17, R, { roof: 9 });
    tower(p, cx + hw + 1, by + 1, 8, big ? 20 : 17, R, { roof: 9 });
  }
  return p;
}

// ── 내 성 (낮) ─────────────────────────────────────────────────────
// CASTLE: 건물 자리와 백성이 걸어 다닐 구역 (288×192 화면 좌표)
export const CASTLE = {
  wall: { x0: 28, y0: 16, x1: 260, y1: 180 },
  gate: { x: 144, y: 184 },
  keep: { x: 144, y: 76, name: '본성' },
  spots: {
    house: { x: 222, y: 90, area: [190, 78, 246, 96] },
    barracks: { x: 68, y: 74, area: [46, 82, 104, 100] },
    farm: { x: 70, y: 160, area: [46, 122, 98, 164] },
    attic: { x: 240, y: 146, area: [216, 128, 246, 152] },
    chapel: { x: 200, y: 162, area: [180, 164, 222, 172] },
  },
  plaza: [118, 104, 170, 142],
  well: { x: 144, y: 122 },
  graves: [226, 158, 246, 172],
};
export function castleScene(build) {
  const key = `castle${build.house}${build.barracks}${build.farm}${build.attic}${build.chapel}`;
  return cached(key, () => {
    const W = MAP_W, H = MAP_H, R = teamRoof('P');
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const img = x.createImageData(W, H);
    const put = (px, py, hex) => { const i = (py * W + px) * 4, [r, g, b] = rgb(hex); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; };
    const { x0, y0, x1, y1 } = CASTLE.wall, WL = CASTLE.well;
    // 길: 광장(타원) + 성문·본성·각 건물로 뻗은 돌길
    const road = (px, py) => {
      const n = (hash(px >> 1, py >> 1, 12) - 0.5) * 1.6;
      if (((px - WL.x) / 31) ** 2 + ((py - WL.y) / 21) ** 2 < 1 + n * 0.05) return true;
      if (Math.abs(px - 144) < 8 + n && py > 74) return true;
      if (Math.abs(py - 104 - (px - 144) * -0.02) < 4.5 + n && px > 60 && px < 232) return true;
      if (Math.abs(px - 70) < 4 + n && py > 72 && py < 118) return true;
      if (Math.abs(px - 218) < 4 + n && py > 88 && py < 168) return true;
      if (Math.abs(py - 166) < 3.5 + n && px > 140 && px < 224) return true;
      return false;
    };
    const cob = ['#6a5f70', '#8d8090', '#a89ba6', '#c4b8bc'];
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const inside = px > x0 && px < x1 && py > y0 && py < y1;
      const n = hash(px, py, 6), v = noise(px, py, 15, 4) * 0.55 + noise(px, py, 5, 5) * 0.25 + n * 0.14 + ((px + py) % 2) * 0.05;
      let col;
      if (inside && road(px, py)) { // 자갈길: 어긋난 돌
        const row = Math.floor(py / 4), sx = px + (row % 2) * 3, k = hash(Math.floor(sx / 6), row, 13);
        const edge = py % 4 === 3 || sx % 6 === 5;
        col = edge ? cob[0] : py % 4 === 0 && k > 0.3 ? cob[3] : k > 0.66 ? cob[2] : cob[1];
      } else if (inside) col = v < 0.3 ? '#aebdd6' : v < 0.52 ? '#c3cfe2' : v < 0.74 ? '#d5deec' : '#e6ecf5';
      else if (Math.abs(px - 144) < 8 && py >= y1) col = n > 0.4 ? '#a89ba6' : '#8d8090';
      else col = v < 0.34 ? '#8fa2c6' : v < 0.56 ? '#a9b9d8' : v < 0.78 ? '#c3d0e6' : '#dbe4f2';
      if (inside && !road(px, py) && n > 0.988) col = '#8a7a5a'; // 마른 풀
      put(px, py, col);
    }
    // 농지: 레벨마다 밭이 늘어난다
    const plots = [2, 3, 4][build.farm - 1];
    const FX = 44, FY = 118;
    for (let k = 0; k < plots; k++) {
      const fx = FX + (k % 2) * 30, fy = FY + Math.floor(k / 2) * 25;
      for (let py = fy; py < fy + 22; py++) for (let px = fx; px < fx + 27; px++) {
        const j = (py - fy) % 5, e = px === fx || px === fx + 26 || py === fy || py === fy + 21;
        let col = j === 0 ? '#3c2a24' : j === 4 ? '#5a3e2e' : '#6e4e38';
        const crop = (px - fx) % 3 === 1;
        if (!e && crop && j === 1) col = k % 2 ? '#f0cc58' : '#8ecb62';
        if (!e && crop && j === 2) col = k % 2 ? '#c89a30' : '#4f9448';
        if (!e && (px - fx) % 3 === 2 && j === 2) col = k % 2 ? '#8a6418' : '#2f6a3a';
        if (e) col = '#38222a';
        put(px, py, col);
      }
    }
    x.putImageData(img, 0, 0);
    // 성 밖 겨울 숲
    const pines = [];
    for (let i = 0; i < 60; i++) { const s = i % 2, px = s ? x1 + 6 + hash(i, 1, 40) * 20 : hash(i, 1, 40) * 16 - 4, py = hash(i, 2, 40) * 186 - 8; pines.push([px, py]); }
    pines.sort((a, b) => a[1] - b[1]).forEach(([px, py]) => { x.fillStyle = 'rgba(60,76,130,.3)'; x.fillRect(px + 1, py + 13, 9, 2); x.drawImage(pineSprite(true), Math.round(px), Math.round(py)); });

    const p = new Pix(W, H);
    const shade = (sx, sy, w, h) => { x.fillStyle = 'rgba(40,34,78,.32)'; x.fillRect(sx, sy, w, h); };
    // 뒤 성벽
    part(p, (l) => bricks(l, x0, y0, x1 - x0, 11)); part(p, (l) => battlement(l, x0, y0 - 1, x1 - x0, ST, true));
    shade(x0, y0 + 12, x1 - x0, 4);
    // 옆 성벽 (위에서 본 폭)
    for (const [sx, d] of [[x0 - 1, 0], [x1 - 6, 1]]) part(p, (l) => {
      for (let py = y0 + 8; py < y1; py++) { l.rect(sx, py, 7, 1, ST[2]); l.set(sx + (d ? 0 : 6), py, ST[1]); l.set(sx + (d ? 6 : 0), py, ST[3]); if (py % 4 === 0) l.rect(sx + 1, py, 5, 1, ST[1]); if (py % 6 < 3) { l.rect(sx + (d ? 5 : 0), py, 2, 1, ST[3]); } }
    });
    shade(x0 + 6, y0 + 12, 3, y1 - y0 - 12);
    for (const tx of [96, 192]) part(p, (l) => hanging(l, tx - 2, y0 + 3, R, 8));
    tower(p, x0 + 2, y0 + 17, 14, 22, R, { roof: 14, snow: true }); tower(p, x1 - 2, y0 + 17, 14, 22, R, { roof: 14, snow: true });

    // 본성: 세 겹 탑
    const K = CASTLE.keep, kx = K.x, kb = K.y;
    shade(kx - 40, kb - 2, 82, 6);
    tower(p, kx, kb - 16, 22, 34, R, { roof: 19, n: 2, snow: true });
    tower(p, kx - 17, kb - 10, 12, 28, R, { roof: 13, n: 2, snow: true }); tower(p, kx + 17, kb - 10, 12, 28, R, { roof: 13, n: 2, snow: true });
    part(p, (l) => bricks(l, kx - 32, kb - 21, 64, 21)); part(p, (l) => battlement(l, kx - 32, kb - 23, 64, ST, true));
    for (const d of [-20, 20]) part(p, (l) => hanging(l, kx + d - 2, kb - 17, R, 11));
    for (const d of [-13, 11]) win(p, kx + d, kb - 15, true, 4);
    part(p, (l) => gate(l, kx, kb, 11, 13));
    part(p, (l) => { l.rect(kx - 9, kb, 19, 2, ST[3]); l.rect(kx - 11, kb + 2, 23, 2, ST[2]); l.rect(kx - 11, kb + 3, 23, 1, ST[1]); });
    tower(p, kx - 34, kb + 1, 13, 29, R, { roof: 13, n: 2, snow: true }); tower(p, kx + 34, kb + 1, 13, 29, R, { roof: 13, n: 2, snow: true });
    part(p, (l) => flagPole(l, kx, kb - 74, R, 6));

    // 병영: 통나무 막사 + 훈련장. 레벨마다 막사가 길어지고 천막이 는다
    const B = CASTLE.spots.barracks, bw = 34 + build.barracks * 5, bx = B.x - 22;
    shade(bx - 2, B.y, bw + 6, 4);
    part(p, (l) => {
      for (let j = 0; j < 13; j++) l.rect(bx, B.y - 13 + j, bw, 1, j % 4 === 3 ? WD[0] : j % 4 === 0 ? WD[3] : WD[2]);
      l.rect(bx, B.y - 13, 2, 13, WD[4]); l.rect(bx + bw - 3, B.y - 13, 3, 13, WD[1]);
      for (let k = 0; k < Math.floor(bw / 13); k++) win(l, bx + 7 + k * 13 + (k > 0 ? 3 : 0), B.y - 10, true, 4);
      l.rect(bx + 13, B.y - 9, 5, 9, OL); l.rect(bx + 14, B.y - 8, 3, 8, WD[1]);
    });
    part(p, (l) => gable(l, bx - 1, B.y - 12, bw + 2, 11, R, true));
    part(p, (l) => { const sx = bx + bw - 12, sy = B.y - 9; l.ball(sx, sy, 3.5, 3.5, [R[0], R[1], R[2], '#ffffff']); l.line(sx - 3, sy + 3, sx + 3, sy - 3, ST[4]); });
    for (let k = 0; k < build.barracks; k++) part(p, (l) => { // 천막
      const tx = 44 + k * 13, ty = B.y + 15;
      for (let j = 0; j < 9; j++) { const ww = 1 + j * 1.35, a = Math.round(tx - ww / 2); for (let i = 0; i < ww; i++) l.set(a + i, ty - 9 + j, i < ww * 0.4 ? '#f4e6cc' : i < ww * 0.65 ? '#c8b090' : '#8c7462'); }
      l.rect(tx - 1, ty - 4, 2, 4, OL);
    });
    for (let k = 0; k < 2; k++) part(p, (l) => { const dx = B.x + 26 + k * 9, dy = B.y + 13; l.rect(dx, dy - 9, 1, 10, WD[2]); l.rect(dx - 3, dy - 7, 7, 2, '#d8b878'); l.ball(dx, dy - 10, 2, 2, ['#a08050', '#d8b878', '#f0d8a0']); l.rect(dx - 1, dy - 5, 3, 3, '#c89a50'); });
    part(p, (l) => { const rx = 47, ry = B.y - 1; for (let i = 0; i < 3; i++) { l.rect(rx - 8 + i * 2, ry - 8, 1, 9, WD[3]); l.set(rx - 8 + i * 2, ry - 9, ST[4]); } l.rect(rx - 9, ry - 3, 7, 1, WD[1]); });

    // 민가: 3 / 5 / 8채
    const hp = [[-24, -20, 13], [-4, -26, 14], [16, -20, 13], [-14, -5, 13], [8, -4, 14], [-32, -2, 12], [22, -3, 11], [-24, 11, 12]];
    const hr = [R, ['#4a2430', '#a04848', '#d07060', '#f0a890'], ['#3c3a24', '#7a7a3c', '#a8a85a', '#d8d890']];
    const HS = CASTLE.spots.house;
    hp.slice(0, [3, 5, 8][build.house - 1]).map((h, i) => [...h, i]).sort((a, b) => a[1] - b[1]).forEach(([dx, dy, w, i]) => {
      shade(HS.x + dx - 1, HS.y + dy, w + 4, 3);
      cottage(p, HS.x + dx, HS.y + dy, w, hr[i % 3], { h: 8, roof: 8, snow: true });
    });

    // 밀정의 다락방: 높고 가는 탑. 레벨마다 한 층
    const A = CASTLE.spots.attic, ah = 24 + build.attic * 5, NT = ['#1e1a34', '#3a3458', '#565080', '#7a74a4', '#a8a2cc'];
    shade(A.x - 8, A.y, 20, 4);
    part(p, (l) => { bricks(l, A.x - 6, A.y - ah, 12, ah, NT); for (let j = 5; j < ah - 9; j += 7) win(l, A.x - 1, A.y - ah + j, true, 4); l.rect(A.x - 2, A.y - 7, 5, 7, OL); l.rect(A.x - 1, A.y - 6, 3, 6, WD[1]); });
    part(p, (l) => { l.rect(A.x - 8, A.y - ah - 1, 16, 3, WD[2]); l.rect(A.x - 8, A.y - ah - 1, 16, 1, WD[3]); });
    part(p, (l) => cone(l, A.x, A.y - ah, 15, 15, ['#1a1430', '#352a5a', '#5a4a8a', '#a08cd8'], true));
    part(p, (l) => { l.line(A.x + 6, A.y - ah + 6, A.x + 12, A.y - ah + 3, GL[1]); l.rect(A.x + 12, A.y - ah + 1, 2, 3, GL[2]); }); // 망원경

    // 예배당: 레벨마다 넓어지고 창이 늘어난다
    const C = CASTLE.spots.chapel, cw = 22 + build.chapel * 5, cl = C.x - Math.floor(cw / 2), GR = ['#5e3a10', '#b07a24', '#e0ac48', '#fff0a0'], MB = ['#8a86a4', '#b8b4cc', '#dedbea', '#f4f2fa', '#ffffff'];
    shade(cl - 2, C.y, cw + 8, 4);
    part(p, (l) => { bricks(l, C.x - 5, C.y - 38, 10, 38, MB); win(l, C.x - 1, C.y - 34, true, 5); });
    part(p, (l) => cone(l, C.x, C.y - 37, 13, 13, GR, true));
    part(p, (l) => { l.rect(C.x - 1, C.y - 58, 1, 6, GL[3]); l.rect(C.x - 3, C.y - 56, 5, 1, GL[3]); });
    part(p, (l) => bricks(l, cl, C.y - 15, cw, 15, MB));
    part(p, (l) => gable(l, cl - 1, C.y - 14, cw + 2, 9, GR, true));
    for (let k = 0; k < build.chapel; k++) for (const s of [-1, 1]) { const wx = C.x + s * (7 + k * 4) - 1; p.rect(wx, C.y - 11, 2, 6, ['#7a3ac0', '#3aa0e0', '#e05a7a'][k]); p.set(wx, C.y - 11, '#ffffff'); p.rect(wx, C.y - 5, 2, 1, MB[0]); }
    part(p, (l) => l.ball(C.x - 0.5, C.y - 12, 2.6, 2.6, ['#6a3a8a', '#c86ad0', '#f8c0ff', '#ffffff']));
    part(p, (l) => { l.rect(C.x - 3, C.y - 7, 6, 7, WD[1]); l.rect(C.x - 3, C.y - 7, 1, 7, WD[2]); l.rect(C.x, C.y - 7, 1, 7, OL); });

    // 광장: 사자 분수, 장터 좌판, 등불, 통
    shade(WL.x - 13, WL.y + 3, 27, 5);
    part(p, (l) => { l.ell(WL.x, WL.y + 1, 12, 6, ST[1]); l.ell(WL.x, WL.y, 12, 6, ST[3]); l.ell(WL.x, WL.y, 10, 4.5, '#2f5fa8'); l.ell(WL.x - 1, WL.y - 1, 7, 2.5, '#5f9fe0'); l.rect(WL.x - 6, WL.y - 2, 3, 1, '#d8f0ff'); l.rect(WL.x + 4, WL.y + 1, 3, 1, '#a8d8ff'); });
    part(p, (l) => { l.rect(WL.x - 2, WL.y - 6, 5, 7, ST[2]); l.rect(WL.x - 2, WL.y - 6, 1, 7, ST[4]); l.rect(WL.x + 2, WL.y - 6, 1, 7, ST[0]); l.rect(WL.x - 4, WL.y - 8, 9, 2, ST[3]); });
    part(p, (l) => { l.ball(WL.x, WL.y - 12, 3.5, 3.5, [GL[0], GL[1], GL[2], GL[3]]); l.rect(WL.x - 3, WL.y - 10, 6, 2, GL[1]); l.set(WL.x - 1, WL.y - 12, OL); l.set(WL.x + 1, WL.y - 12, OL); });
    const stall = (sx, sy, a, b) => {
      shade(sx, sy, 22, 3);
      part(p, (l) => { l.rect(sx + 1, sy - 12, 1, 12, WD[2]); l.rect(sx + 18, sy - 12, 1, 12, WD[1]); l.rect(sx, sy - 6, 20, 6, WD[2]); l.rect(sx, sy - 6, 20, 1, WD[4]); l.rect(sx, sy - 1, 20, 1, WD[0]); for (let i = 0; i < 5; i++) l.rect(sx + 2 + i * 3.5, sy - 8, 2, 2, ['#e0503c', '#f2c75c', '#6ac06a', '#f2c75c', '#d070c0'][i]); });
      part(p, (l) => { for (let i = 0; i < 22; i++) { const q = Math.floor(i / 3) % 2 ? a : b; l.rect(sx - 1 + i, sy - 16, 1, 4 + ((i % 3) === 1 ? 1 : 0), q); } l.rect(sx - 1, sy - 16, 22, 1, '#ffffff'); });
    };
    stall(108, 152, '#d84a4a', '#f7fafd'); stall(158, 152, '#4a8fe0', '#f7fafd');
    for (const [lx, ly] of [[126, 96], [162, 96], [112, 130], [176, 130], [132, 170], [156, 170]]) part(p, (l) => { l.rect(lx, ly - 10, 1, 11, WD[0]); l.rect(lx - 1, ly - 13, 3, 4, GL[1]); l.rect(lx - 1, ly - 12, 2, 2, LIT); l.rect(lx - 1, ly - 14, 3, 1, GL[2]); });
    for (const [bx2, by2] of [[102, 151], [106, 163], [88, 72], [180, 78]]) part(p, (l) => { l.rect(bx2, by2 - 7, 6, 7, WD[2]); l.rect(bx2, by2 - 7, 2, 7, WD[3]); l.rect(bx2 + 5, by2 - 7, 1, 7, WD[1]); l.rect(bx2, by2 - 5, 6, 1, ST[1]); l.rect(bx2, by2 - 2, 6, 1, ST[1]); });

    // 앞 성벽과 성문
    const gx = CASTLE.gate.x;
    for (const [a, b] of [[x0, gx - 12], [gx + 12, x1]]) { part(p, (l) => bricks(l, a, y1 - 6, b - a, 12)); part(p, (l) => battlement(l, a, y1 - 8, b - a, ST, true)); }
    tower(p, x0 + 2, y1 + 8, 14, 24, R, { roof: 14, snow: true }); tower(p, x1 - 2, y1 + 8, 14, 24, R, { roof: 14, snow: true });
    tower(p, gx - 16, y1 + 8, 12, 25, R, { roof: 12, snow: true }); tower(p, gx + 16, y1 + 8, 12, 25, R, { roof: 12, snow: true });
    x.drawImage(p.canvas(), 0, 0);
    return c;
  });
}

// ── 밤: 불 켜진 창의 빛무리 ─────────────────────────────────────────
export function glow(r, col = '255,196,92') {
  return cached(`glow${r}${col}`, () => {
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const x = c.getContext('2d');
    for (let k = 4; k > 0; k--) { x.fillStyle = `rgba(${col},${0.1 + (4 - k) * 0.05})`; for (let y = 0; y < r * 2; y++) { const h = Math.sqrt(Math.max(0, (r * k / 4) ** 2 - (y - r) ** 2)); if (h > 0) x.fillRect(Math.round(r - h), y, Math.round(h * 2), 1); } }
    return c;
  });
}
