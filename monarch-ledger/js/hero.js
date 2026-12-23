// 군주의 장부 — 전신 도트 인물.
// 참고한 결: 굵은 검은 외곽선, 부위마다 따로 두른 외곽선(투구·어깨받이·방패가 또렷이 갈린다),
// 왼쪽 위에서 오는 빛으로 3~4단 판금 명암, 금테, 망토. 둥근 공 대신 각진 덩어리로 그린다.
//  · hero(id)        36×40 전신 (모집 카드·용병단 목록·상인)
//  · mini(owner, id) 지도·전투용 작은 병사 (말·그리폰·용을 탄 용병은 탈것까지)
import { Pix, OL } from './art.js';
import { KINGDOMS } from './data.js';

// ── 색 ───────────────────────────────────────────────────────────
// 모두 [어둠, 중간, 밝음, 반짝]
const STEEL = ['#2e3a62', '#55699c', '#8ea2c8', '#d6e0f0']; // 푸른 강철
const IRON = ['#383c50', '#62687e', '#9aa0b4', '#dadeea']; // 회색 철
const BLACKP = ['#1e1c30', '#3a3852', '#5e5e7c', '#9a9ab4']; // 검은 판금
const GOLD = ['#74470f', '#bb8526', '#ecbc4c', '#fff0a0'];
const BRASS = ['#5e4220', '#94703a', '#c8a05a', '#f0d898'];
const LEATH = ['#3c2418', '#6a4028', '#9c683c', '#c8965c'];
const WOOD = ['#3a2414', '#684224', '#946638', '#bc8c52'];
const SKIN = ['#8c4e3e', '#c87c60', '#f0b890', '#ffdcc0'];
const BLADE = ['#4c5270', '#98a0ba', '#d2dae8', '#ffffff'];
const RED = ['#4c1020', '#882232', '#bc3a3c', '#e8705e'];
const BLUE = ['#1c2c5c', '#2c4c94', '#4c78c8', '#8cb4ec'];
const GREEN = ['#163a2c', '#245c40', '#3c8656', '#78b47a'];
const PURPLE = ['#2a1c48', '#463478', '#6a54aa', '#a08cd8'];
const BROWN = ['#3a2c22', '#64503a', '#8c7254', '#b49a72'];
const CRIMSON = ['#3e0e1c', '#7a1c2c', '#b4303a', '#e86a5a'];
const WHITE = ['#8a88a4', '#c4c4d8', '#ececf6', '#ffffff'];
const GREY = ['#5a5a6c', '#8c8ca0', '#bcbccc', '#e6e6f0'];
const GINGER = ['#7a2e10', '#b4541c', '#e08a34', '#f8c070'];
const BLOND = ['#8a6418', '#c89a30', '#eed060', '#fff4b0'];
const BLACKH = ['#120c10', '#2a1e1c', '#4a3830', '#6a5444'];
const OGRE = ['#2a4424', '#46703a', '#6c9c4e', '#a4cc7a'];
const TAN = ['#6e3e2c', '#a06848', '#cc9268', '#ecc096'];
const DARKSK = ['#4a2418', '#7a4228', '#a8643c', '#cc8a58'];
const ORB_V = ['#4a1c8a', '#8a4ce0', '#d0a8ff', '#ffffff'];
const ORB_C = ['#145c96', '#3caae8', '#b4f0ff', '#ffffff'];
const FEATH = ['#a88a50', '#e0d0a8', '#fffaf0', '#ffffff'];
const EYE = '#1a1424';

// 나라 색으로 만든 망토·방패 색
const teamRamp = (owner) => {
  const K = KINGDOMS[owner];
  if (!K || owner === 'N') return ['#4a2a30', '#7a4440', '#a86a58', '#d8a088'];
  return [K.dark, K.color, K.light, '#ffffff'];
};

// ── 그리기 도구 ───────────────────────────────────────────────────
const clear = (p, x, y) => p.set(x, y, null);
// 판금 덩어리: 왼쪽 띠 밝게, 오른쪽 띠 어둡게, 맨 아래 그림자, 왼쪽 위 반짝. 모서리는 깎는다.
function block(p, x, y, w, h, T, o = {}) {
  p.rect(x, y, w, h, T[1]);
  const lw = Math.max(1, Math.round(w * (o.lw ?? 0.3)));
  const dw = Math.max(1, Math.round(w * (o.dw ?? 0.25)));
  p.rect(x, y, lw, h, T[2]);
  p.rect(x + w - dw, y, dw, h, T[0]);
  if (h > 3 && o.bottom !== false) p.rect(x + 1, y + h - 1, w - 1, 1, T[0]);
  if (T[3] && o.hi !== false && w > 2 && h > 2) p.rect(x + (lw > 1 ? 1 : 0), y + 1, Math.max(1, lw - 1), Math.min(h - 2, o.hiH ?? 2), T[3]);
  const r = o.r ?? 1;
  for (let i = 0; i < r; i++) for (let j = 0; j < r - i; j++) {
    clear(p, x + i, y + j); clear(p, x + w - 1 - i, y + j);
    if (o.rb !== false) { clear(p, x + i, y + h - 1 - j); clear(p, x + w - 1 - i, y + h - 1 - j); }
  }
}
// 사다리꼴 (위 폭 w0 → 아래 폭 w1). 왼쪽 밝게 오른쪽 어둡게
function trap(p, cx, top, h, w0, w1, T, o = {}) {
  for (let j = 0; j < h; j++) {
    const w = Math.round(w0 + ((w1 - w0) * j) / Math.max(1, h - 1));
    const x = Math.round(cx - w / 2);
    p.rect(x, top + j, w, 1, T[1]);
    p.rect(x, top + j, Math.max(1, Math.round(w * 0.28)), 1, T[2]);
    p.rect(x + w - Math.max(1, Math.round(w * 0.22)), top + j, Math.max(1, Math.round(w * 0.22)), 1, T[0]);
  }
  if (o.hem) p.rect(Math.round(cx - w1 / 2), top + h - 1, Math.round(w1), 1, o.hem);
}
// 부위 한 겹: 따로 그리고 외곽선을 두른 뒤 얹는다 (부위 사이에 검은 선이 생긴다)
function layer(main, draw, ol = true) {
  const l = new Pix(main.w, main.h);
  draw(l);
  if (ol) l.outline(OL);
  main.stamp(l, 0, 0);
}
function face(p, x, y, w, h, S, o = {}) {
  block(p, x, y, w, h, S, { hi: false, r: o.r ?? 1, lw: 0.2, dw: 0.2, bottom: false });
  const ey = y + (o.eyeY ?? Math.floor(h / 2) - 1);
  const e1 = x + Math.floor(w / 2) - 3, e2 = x + Math.ceil(w / 2) + 2;
  p.rect(e1, ey, 1, 2, o.eye || EYE); p.rect(e2, ey, 1, 2, o.eye || EYE);
  if (o.glint) { p.set(e1, ey, o.glint); p.set(e2, ey, o.glint); }
  if (o.blush) { p.set(e1 - 1, ey + 2, '#e8807c'); p.set(e2 + 1, ey + 2, '#e8807c'); }
}
function beard(p, cx, y, w, h, T) {
  trap(p, cx, y, h, w, Math.max(2, w - 4), T);
  for (let j = 2; j < h; j += 2) p.set(Math.round(cx - 1 + (j % 4 ? 1 : -1)), y + j, T[0]);
  p.rect(Math.round(cx - w / 2) + 1, y, Math.max(1, Math.round(w * 0.3)), 1, T[3]);
}

// ── 인물 정의 ─────────────────────────────────────────────────────
// build: plate 판금 · light 가벼운 갑옷 · cloth 천옷 · robe 긴 옷 · short 땅딸막(드워프) · big 거구
// head: great 통투구 · sallet 깃 달린 투구 · kettle 챙모자 투구 · barbute 바부타 · open 코가리개 투구 · cap 가죽모자
//       hood 두건 · elf 긴머리 · wizard 고깔모자 · horn 뿔투구 · wing 날개투구 · dragon 용투구 · ogre · titan
//       merchant 넓은 모자 · turban 터번
export const HERO = {
  militia: { build: 'cloth', head: 'cap', hc: LEATH, cloth: BROWN, pants: LEATH, weapon: 'pitch', cape: null, scarf: RED },
  spear: { build: 'light', head: 'kettle', hc: IRON, armor: IRON, cloth: BLUE, weapon: 'spear', shield: 'round' },
  archer: { build: 'cloth', head: 'hood', hc: GREEN, cloth: GREEN, pants: BROWN, weapon: 'bow', quiver: true },
  sword: { build: 'plate', head: 'sallet', armor: IRON, plume: IRON, weapon: 'sword', shield: 'kite', cape: RED },
  pike: { build: 'plate', head: 'barbute', armor: IRON, weapon: 'pike', tabard: BLUE },
  crossbow: { build: 'cloth', head: 'cap', hc: PURPLE, cloth: PURPLE, pants: BROWN, weapon: 'xbow', scarf: GOLD },
  cavalry: { build: 'plate', head: 'great', armor: STEEL, plume: RED, weapon: 'lance', cape: BLUE, trim: BRASS },
  veteran: { build: 'plate', head: 'open', armor: IRON, beard: GREY, hair: GREY, weapon: 'sword', cape: CRIMSON, scar: true },
  heavy: { build: 'plate', head: 'great', armor: BLACKP, weapon: 'mace', shield: 'tower', trim: BRASS, cape: CRIMSON },
  dwarf: { build: 'short', head: 'horn', armor: STEEL, beard: GINGER, weapon: 'axe', trim: GOLD },
  elf: { build: 'cloth', head: 'elf', hair: BLOND, cloth: GREEN, pants: GREEN, weapon: 'longbow', cape: GREEN, quiver: true, trim: GOLD },
  knight: { build: 'plate', head: 'great', armor: STEEL, trim: GOLD, weapon: 'sword', shield: 'kite', cape: RED },
  mage: { build: 'robe', head: 'wizard', hc: PURPLE, cloth: PURPLE, beard: WHITE, weapon: 'staff', orb: ORB_V, trim: GOLD },
  griffin: { build: 'plate', head: 'wing', armor: GOLD, trim: STEEL, weapon: 'spear', cape: BLUE },
  ogre: { build: 'big', head: 'ogre', skin: OGRE, cloth: LEATH, weapon: 'club' },
  dragon: { build: 'plate', head: 'dragon', armor: CRIMSON, trim: GOLD, weapon: 'lance', cape: BLACKP },
  archmage: { build: 'robe', head: 'wizard', hc: BLUE, cloth: BLUE, beard: WHITE, weapon: 'staff', orb: ORB_C, trim: GOLD },
  titan: { build: 'big', head: 'titan', skin: TAN, beard: BLACKH, armor: BRASS, cloth: LEATH, weapon: 'club' },
  // 군주 (왕관 + 머리 모양)
  lordLion: { build: 'plate', head: 'royal', hair: BLOND, beard: BLOND, armor: STEEL, trim: GOLD, weapon: 'sword', shield: 'kite', cape: BLUE },
  lordCoin: { build: 'robe', head: 'royal', hair: BLACKH, mustache: true, cloth: PURPLE, trim: GOLD, weapon: 'purse', skin: TAN },
  lordSaint: { build: 'robe', head: 'royal', hair: WHITE, long: true, cloth: WHITE, trim: GOLD, weapon: 'staff', orb: ORB_C },
  lordShade: { build: 'light', head: 'royal', hair: BLACKH, long: true, armor: BLACKP, cloth: BLACKP, weapon: 'dagger', cape: PURPLE, dark: true },
  lordDrake: { build: 'plate', head: 'royal', hair: CRIMSON, long: true, armor: CRIMSON, trim: GOLD, weapon: 'lance', cape: BLACKP, horns: true },
  // 백성
  farmer: { build: 'cloth', head: 'straw', hc: ['#8a6a20', '#c8a040', '#ecd078', '#fff4b8'], cloth: ['#3a4a22', '#5a7034', '#7e9a4a', '#a8c070'], pants: BROWN, hair: LEATH, weapon: 'hoe' },
  spy: { build: 'cloth', head: 'hood', hc: BLACKP, cloth: BLACKP, pants: BLACKP, weapon: 'dagger', scarf: null, mask: true },
  priest: { build: 'robe', head: 'monk', cloth: WHITE, trim: GOLD, hair: BROWN, weapon: 'book' },
  // 상인
  hamel: { build: 'robe', head: 'merchant', hc: LEATH, cloth: RED, beard: null, mustache: '#5a3420', weapon: 'purse', trim: GOLD, hair: LEATH },
  grom: { build: 'short', head: 'horn', armor: BRASS, beard: GREY, weapon: 'pick', trim: GOLD, cloth: BLUE },
  lysel: { build: 'robe', head: 'hood', hc: GREEN, cloth: GREEN, weapon: 'lantern', trim: GOLD, hair: BLOND, ears: true },
  kasim: { build: 'robe', head: 'turban', hc: WHITE, cloth: BLUE, skin: DARKSK, beard: BLACKH, weapon: 'purse', trim: GOLD },
};

// ── 전신 36×40 ───────────────────────────────────────────────────
const W = 36, H = 40;
// 몸 틀: 머리·몸통·팔·다리 자리 (build마다)
function frame(build) {
  if (build === 'short') return { head: [10, 7, 16, 13], torso: [9, 20, 18, 11], arm: [[5, 22, 5, 8], [26, 22, 5, 8]], sh: [[4, 19, 8, 6], [24, 19, 8, 6]], leg: [[11, 31, 6, 4], [19, 31, 6, 4]], boot: [[10, 34, 7, 4], [19, 34, 7, 4]], LH: [7, 30], RH: [28, 30] };
  if (build === 'big') return { head: [12, 2, 12, 11], torso: [7, 12, 22, 17], arm: [[2, 18, 6, 12], [28, 18, 6, 12]], sh: [[1, 11, 11, 9], [24, 11, 11, 9]], leg: [[9, 29, 8, 6], [19, 29, 8, 6]], boot: [[8, 34, 9, 4], [19, 34, 9, 4]], LH: [4, 31], RH: [31, 31] };
  return { head: [12, 3, 12, 13], torso: [11, 16, 14, 12], arm: [[7, 20, 5, 8], [24, 20, 5, 8]], sh: [[5, 15, 8, 7], [23, 15, 8, 7]], leg: [[12, 28, 5, 7], [19, 28, 5, 7]], boot: [[11, 34, 6, 4], [19, 34, 6, 4]], LH: [9, 29], RH: [26, 29] };
}

function drawCape(p, C, build) {
  const top = build === 'short' ? 20 : 16, bot = 37;
  for (let y = top; y <= bot; y++) {
    const hw = 7.5 + (y - top) * 0.22;
    const x0 = Math.round(18 - hw), x1 = Math.round(17 + hw);
    p.rect(x0, y, x1 - x0 + 1, 1, C[1]);
    p.rect(x0, y, 2, 1, C[2]);
    p.rect(x1 - 1, y, 2, 1, C[0]);
    for (const fx of [x0 + 4, x1 - 5]) p.set(fx, y, C[0]); // 주름
    if (y === bot) for (let x = x0; x <= x1; x += 3) clear(p, x, y);
  }
}

function drawLegs(p, D, F) {
  const A = D.armor || IRON;
  const pants = D.pants || D.cloth || BROWN;
  F.leg.forEach(([x, y, w, h]) => {
    if (D.build === 'plate' || D.build === 'short') {
      block(p, x, y, w, h, A, { r: 0 });
      p.rect(x, y + 2, w, 1, A[0]); p.rect(x + 1, y + 3, w - 2, 1, (D.trim || A)[2]); // 무릎받이
    } else block(p, x, y, w, h, D.build === 'big' ? D.skin : pants, { r: 0, hi: false });
  });
  F.boot.forEach(([x, y, w, h], i) => {
    const B = D.build === 'plate' || D.build === 'short' ? A : D.build === 'big' ? LEATH : LEATH;
    block(p, x, y, w, h, B, { r: 0, hi: false });
    p.rect(x, y, w, 1, B[2]);
    if (D.trim && (D.build === 'plate' || D.build === 'short')) p.rect(x + (i ? 1 : 0), y, w - 1, 1, D.trim[2]);
    p.rect(x, y + h - 1, w, 1, B[0]);
  });
}

function drawTorso(p, D, F) {
  const [x, y, w, h] = F.torso;
  const A = D.armor || IRON, Cl = D.cloth || BROWN;
  if (D.build === 'plate' || D.build === 'short') {
    // 허리 아래 판금 치마
    block(p, x, y + h - 3, w, 4, A, { r: 0, hi: false });
    p.rect(x + Math.floor(w / 2) - 1, y + h - 1, 2, 2, A[0]);
    // 가슴판
    block(p, x, y, w, h - 2, A, { r: 1 });
    const cx = x + Math.floor(w / 2);
    p.rect(cx - 1, y + 1, 1, h - 5, A[3]); p.rect(cx, y + 1, 1, h - 5, A[2]); // 가운데 능선
    p.rect(x + 1, y + Math.floor(h / 2), w - 2, 1, A[0]); // 배판 이음
    if (D.tabard) { block(p, cx - 3, y + 2, 6, h, D.tabard, { r: 0, hi: false }); p.rect(cx - 1, y + 4, 2, 4, GOLD[2]); p.rect(cx - 2, y + 5, 4, 1, GOLD[2]); }
    // 허리띠
    p.rect(x, y + h - 3, w, 2, LEATH[1]); p.rect(x, y + h - 3, w, 1, LEATH[2]);
    p.rect(cx - 2, y + h - 3, 4, 2, GOLD[2]); p.set(cx - 2, y + h - 3, GOLD[3]); p.rect(cx - 1, y + h - 2, 2, 1, GOLD[0]);
  } else if (D.build === 'light') {
    block(p, x, y + 2, w, h + 1, Cl, { r: 0, hi: false });
    block(p, x + 1, y, w - 2, h - 3, A, { r: 1 });
    p.rect(x + Math.floor(w / 2) - 1, y + 1, 1, h - 5, A[3]);
    p.rect(x, y + h - 2, w, 2, LEATH[1]); p.rect(x + Math.floor(w / 2) - 1, y + h - 2, 2, 2, BRASS[2]);
  } else if (D.build === 'cloth') {
    block(p, x, y, w, h + 2, Cl, { r: 1, hi: false });
    p.rect(x + Math.floor(w / 2), y + 1, 1, h - 3, Cl[0]); // 여밈
    p.rect(x, y + h - 4, w, 2, LEATH[1]); p.rect(x, y + h - 4, w, 1, LEATH[2]); p.rect(x + Math.floor(w / 2) - 1, y + h - 4, 2, 2, BRASS[2]);
    if (D.trim) { p.rect(x, y + h + 1, w, 1, D.trim[2]); }
  } else if (D.build === 'big') {
    block(p, x, y, w, h, D.skin, { r: 2 });
    // 가슴 근육 그림자
    p.rect(x + 4, y + 6, 5, 1, D.skin[0]); p.rect(x + w - 9, y + 6, 5, 1, D.skin[0]);
    p.rect(x + Math.floor(w / 2), y + 3, 1, 4, D.skin[0]);
    for (let i = 0; i < 3; i++) { p.rect(x + 7, y + 9 + i * 2, 3, 1, D.skin[0]); p.rect(x + w - 10, y + 9 + i * 2, 3, 1, D.skin[0]); }
    // 허리 천·띠
    block(p, x + 1, y + h - 4, w - 2, 7, Cl, { r: 0, hi: false });
    p.rect(x + 1, y + h - 4, w - 2, 2, LEATH[0]); p.rect(x + Math.floor(w / 2) - 2, y + h - 4, 4, 2, (D.armor || BRASS)[2]);
    if (D.armor) { block(p, x + 2, y + 1, 7, 5, D.armor, { r: 1 }); p.line(x + 8, y + 2, x + w - 6, y + h - 6, LEATH[1]); p.line(x + 9, y + 2, x + w - 5, y + h - 6, LEATH[2]); }
  } else if (D.build === 'robe') {
    trap(p, 18, y, 38 - y, w - 2, w + 8, Cl);
    const cx = 18;
    p.rect(cx - 1, y + 2, 2, 38 - y - 2, D.trim ? D.trim[1] : Cl[0]);
    p.rect(cx - 1, y + 2, 1, 38 - y - 2, D.trim ? D.trim[2] : Cl[2]);
    if (D.trim) p.rect(Math.round(18 - (w + 8) / 2), 36, w + 8, 1, D.trim[2]);
    p.rect(x + 1, y + 8, w - 2, 2, LEATH[1]); p.rect(x + 1, y + 8, w - 2, 1, LEATH[2]); p.rect(cx - 1, y + 8, 2, 2, GOLD[2]);
  }
}

function drawArms(p, D, F) {
  const A = D.armor || IRON;
  F.arm.forEach(([x, y, w, h], i) => {
    if (D.build === 'plate' || D.build === 'short') { block(p, x, y, w, h - 2, A, { r: 0 }); p.rect(x, y + 3, w, 1, A[0]); block(p, x - (i ? 0 : 0), y + h - 3, w, 3, A === BLACKP ? BLACKP : IRON, { r: 1, hi: false }); }
    else if (D.build === 'big') { block(p, x, y, w, h - 3, D.skin, { r: 1 }); block(p, x - 1, y + h - 4, w + 2, 4, D.skin, { r: 1, hi: false }); p.rect(x, y + 2, w, 1, LEATH[1]); }
    else if (D.build === 'robe') { trap(p, x + w / 2 + (i ? 1 : -1), y - 2, h + 1, w, w + 3, D.cloth); if (D.trim) p.rect(x - 1 + (i ? 1 : -1), y + h - 2, w + 3, 1, D.trim[2]); p.rect(x + 1 + (i ? 1 : -1), y + h - 1, 3, 2, D.skin ? D.skin[2] : SKIN[2]); }
    else { block(p, x, y, w, h - 2, D.cloth, { r: 0, hi: false }); block(p, x, y + h - 2, w, 2, D.skin || SKIN, { r: 0, hi: false }); }
  });
}

function drawShoulders(p, D, F) {
  if (D.build === 'cloth') {
    if (D.cape) { const C = D.cape; p.rect(9, 15, 18, 3, C[1]); p.rect(9, 15, 18, 1, C[2]); p.rect(16, 16, 4, 2, (D.trim || GOLD)[2]); }
    else if (D.scarf) { const S = D.scarf; p.rect(12, 15, 12, 3, S[1]); p.rect(12, 15, 12, 1, S[2]); p.rect(20, 17, 3, 3, S[0]); }
    return;
  }
  if (D.build === 'robe') { const T = D.trim || D.cloth; p.rect(11, 15, 14, 3, D.cloth[2]); p.rect(11, 17, 14, 1, T[2]); return; }
  const A = D.build === 'big' ? (D.armor || D.skin) : D.armor || IRON;
  if (D.build === 'big' && !D.armor) return;
  F.sh.forEach(([x, y, w, h], i) => {
    block(p, x, y, w, h, A, { r: 2, rb: true, hiH: 1 });
    p.rect(x + 1, y + h - 2, w - 2, 1, A[0]);
    if (D.trim) { p.rect(x + 1, y + h - 1, w - 2, 1, D.trim[2]); p.set(x + (i ? w - 2 : 1), y + h - 1, D.trim[1]); }
    else p.rect(x + 1, y + h - 1, w - 2, 1, A[2]);
  });
}

function drawHead(p, D, F) {
  const [x, y, w, h] = F.head;
  const A = D.hc || D.armor || IRON, T = D.trim;
  const S = D.skin || SKIN;
  const cx = x + w / 2;
  switch (D.head) {
    case 'great': {
      block(p, x, y + 1, w, h - 1, A, { r: 1, lw: 0.3, dw: 0.28, hiH: 3 });
      p.rect(x + 2, y, w - 4, 1, A[2]); p.set(x + w - 3, y, A[1]);
      // 얼굴 틀: 금(또는 쇠)으로 T자 테두리, 안은 검은 눈구멍
      const F2 = T || A;
      p.rect(x + 2, y + 5, w - 4, 7, F2[1]); p.rect(x + 2, y + 5, w - 4, 1, F2[2]); p.rect(x + 2, y + 5, 1, 7, F2[2]); p.rect(x + w - 3, y + 6, 1, 6, F2[0]);
      p.rect(Math.floor(cx) - 1, y + 1, 2, 4, F2[2]); p.set(Math.floor(cx) - 1, y + 1, F2[3]);
      p.rect(x + 3, y + 6, w - 6, 2, EYE); // 눈구멍
      p.rect(Math.floor(cx) - 1, y + 6, 2, 5, EYE); // 숨구멍 세로
      p.set(x + 3, y + 7, A[0]); p.set(x + w - 4, y + 7, A[0]);
      p.rect(x + w - 5, y + 9, 1, 2, A[0]); p.rect(x + w - 7 + 0, y + 9, 1, 2, A[0]);
      p.rect(x + 1, y + h - 1, w - 2, 1, A[0]);
      if (D.plume) { const P = D.plume; p.rect(x + w - 4, y - 3, 3, 3, P[1]); p.rect(x + w - 2, y - 3, 3, 2, P[1]); p.set(x + w - 4, y - 3, P[2]); p.rect(x + w, y - 1, 2, 3, P[0]); p.set(x + w - 3, y - 3, P[3]); }
      break;
    }
    case 'sallet': {
      block(p, x, y + 1, w, h - 1, A, { r: 3, hiH: 3 });
      p.rect(x + 3, y, w - 6, 1, A[2]);
      p.rect(x + 2, y + 6, w - 4, 1, EYE); // 눈구멍 한 줄
      p.rect(x + 2, y + 7, w - 4, 1, A[0]);
      p.rect(Math.floor(cx) - 1, y + 7, 1, 5, A[3]); p.rect(Math.floor(cx), y + 7, 1, 5, A[0]);
      for (const hx of [x + 3, x + 4, x + w - 5]) p.set(hx, y + 10, A[0]);
      // 둥글게 말린 깃
      const P = D.plume;
      p.rect(Math.floor(cx) - 1, y - 2, 2, 2, P[2]); p.rect(Math.floor(cx) - 3, y - 4, 3, 2, P[2]); p.rect(Math.floor(cx) - 4, y - 3, 1, 2, P[1]); p.rect(Math.floor(cx), y - 4, 2, 1, P[1]); p.set(Math.floor(cx) - 2, y - 4, P[3]);
      break;
    }
    case 'kettle': {
      face(p, x + 2, y + 4, w - 4, h - 5, S, { eyeY: 3, blush: true });
      block(p, x + 1, y, w - 2, 5, A, { r: 2, rb: false, hiH: 1 });
      block(p, x - 3, y + 4, w + 6, 2, A, { r: 0, hi: false, bottom: false });
      p.rect(x - 3, y + 4, w + 6, 1, A[2]); p.set(x - 3, y + 5, A[0]); p.set(x + w + 2, y + 5, A[0]);
      p.rect(x + 2, y + h - 3, w - 4, 2, LEATH[1]); // 턱끈
      break;
    }
    case 'barbute': {
      block(p, x, y + 1, w, h - 1, A, { r: 3, hiH: 4 });
      p.rect(x + 2, y, w - 4, 1, A[2]);
      // Y자 틈 안으로 그늘진 얼굴과 눈빛
      p.rect(x + 3, y + 5, w - 6, 2, EYE); p.rect(Math.floor(cx) - 1, y + 5, 2, 7, EYE);
      p.set(x + 4, y + 6, '#f2c75c'); p.set(x + w - 5, y + 6, '#f2c75c');
      p.rect(x + 1, y + h - 1, w - 2, 1, A[0]);
      break;
    }
    case 'open': {
      face(p, x + 1, y + 3, w - 2, h - 3, S, { eyeY: 4 });
      if (D.scar) { p.set(x + w - 4, y + 6, S[0]); p.set(x + w - 5, y + 7, S[0]); p.set(x + w - 4, y + 8, S[0]); }
      beard(p, cx, y + 9, w - 2, 6, D.beard);
      p.rect(Math.floor(cx) - 2, y + 10, 4, 1, D.beard[0]);
      block(p, x, y, w, 5, A, { r: 2, rb: false, hiH: 1 });
      p.rect(x, y + 4, w, 1, A[0]);
      p.rect(Math.floor(cx) - 1, y + 4, 2, 4, A[2]); // 코가리개
      break;
    }
    case 'cap': {
      face(p, x + 1, y + 3, w - 2, h - 3, S, { eyeY: 4, blush: true });
      block(p, x, y + 1, w, 4, A, { r: 2, rb: false, hiH: 1 });
      p.rect(x + 2, y, w - 4, 1, A[1]);
      p.rect(x - 1, y + 4, 3, 5, A[1]); p.rect(x + w - 2, y + 4, 3, 5, A[0]); // 귀덮개
      p.rect(x + 1, y + 4, w - 2, 1, A[0]);
      if (D.scarf === RED) { p.rect(x + 2, y + 5, 2, 1, '#6a3a20'); p.rect(x + w - 4, y + 5, 2, 1, '#6a3a20'); }
      break;
    }
    case 'hood': {
      trap(p, cx, y, h + 2, w - 4, w + 4, A);
      p.rect(Math.round(cx) - 1, y - 2, 2, 2, A[1]);
      face(p, x + 2, y + 4, w - 4, h - 6, D.hair ? S : SKIN, { eyeY: 2, glint: D.hair ? null : null });
      p.rect(x + 2, y + 4, w - 4, 1, A[0]); // 두건 그늘
      if (D.mask) { p.rect(x + 2, y + h - 4, w - 4, 3, A[1]); p.rect(x + 2, y + h - 4, w - 4, 1, A[2]); }
      if (D.hair) { p.rect(x + 2, y + 5, 1, 5, D.hair[2]); p.rect(x + w - 3, y + 5, 1, 5, D.hair[1]); }
      if (D.ears) { p.rect(x - 2, y + 6, 2, 1, S[2]); p.rect(x + w, y + 6, 2, 1, S[1]); }
      break;
    }
    case 'elf': {
      const Hh = D.hair;
      p.rect(x - 1, y + 3, 3, h + 4, Hh[2]); p.rect(x + w - 2, y + 3, 3, h + 4, Hh[1]); p.rect(x + w, y + 3, 1, h + 4, Hh[0]);
      face(p, x + 1, y + 3, w - 2, h - 3, S, { eyeY: 4, eye: '#1c5a3a' });
      block(p, x, y, w, 5, Hh, { r: 3, rb: false, hiH: 1 });
      p.rect(x + 1, y + 3, 3, 2, Hh[1]); p.rect(x + w - 5, y + 3, 4, 1, Hh[0]);
      p.rect(x + 1, y + 2, w - 2, 1, (D.trim || GOLD)[2]); p.set(Math.floor(cx), y + 2, '#6ae0a0'); // 머리띠
      p.rect(x - 3, y + 6, 3, 1, S[2]); p.set(x - 4, y + 5, S[2]); p.rect(x + w, y + 6, 3, 1, S[1]); p.set(x + w + 3, y + 5, S[1]); // 뾰족귀
      break;
    }
    case 'wizard': {
      face(p, x + 1, y + 5, w - 2, h - 5, S, { eyeY: 2 });
      beard(p, cx, y + 9, w - 1, 10, D.beard);
      p.rect(Math.floor(cx) - 3, y + 9, 2, 1, D.beard[2]); p.rect(Math.floor(cx) + 1, y + 9, 2, 1, D.beard[1]); // 콧수염
      const Hc = D.hc;
      p.rect(x - 4, y + 4, w + 8, 2, Hc[1]); p.rect(x - 4, y + 4, w + 8, 1, Hc[2]); p.rect(x + w + 2, y + 5, 2, 1, Hc[0]);
      trap(p, cx, y - 3, 7, 3, w - 1, Hc);
      p.rect(Math.round(cx) + 1, y - 5, 2, 2, Hc[1]); p.rect(Math.round(cx) + 3, y - 6, 2, 2, Hc[0]); // 꺾인 끝
      p.rect(x + 1, y + 2, w - 2, 2, (D.trim || GOLD)[1]); p.rect(x + 1, y + 2, w - 2, 1, (D.trim || GOLD)[2]);
      p.set(Math.floor(cx) - 2, y - 1, '#fff0a0'); p.set(Math.floor(cx) + 1, y + 0, '#fff0a0');
      break;
    }
    case 'horn': {
      face(p, x + 2, y + 4, w - 4, h - 5, S, { eyeY: 3 });
      beard(p, cx, y + 8, w - 1, 11, D.beard);
      p.rect(Math.floor(cx) - 4, y + 8, 3, 1, D.beard[2]); p.rect(Math.floor(cx) + 1, y + 8, 3, 1, D.beard[1]);
      block(p, x + 1, y, w - 2, 5, A, { r: 3, rb: false, hiH: 1 });
      p.rect(x + 1, y + 4, w - 2, 1, (D.trim || A)[2]); p.rect(Math.floor(cx) - 1, y + 4, 2, 3, A[2]);
      // 뿔
      const HN = ['#9c8a68', '#d8c8a0', '#f6ecd0', '#ffffff'];
      p.rect(x - 2, y, 3, 3, HN[2]); p.rect(x - 3, y - 3, 2, 3, HN[2]); p.set(x - 3, y - 4, HN[1]); p.rect(x - 1, y + 2, 2, 1, HN[1]);
      p.rect(x + w - 1, y, 3, 3, HN[1]); p.rect(x + w + 1, y - 3, 2, 3, HN[1]); p.set(x + w + 2, y - 4, HN[0]); p.rect(x + w - 1, y + 2, 2, 1, HN[0]);
      break;
    }
    case 'wing': {
      block(p, x, y + 1, w, h - 1, A, { r: 2, hiH: 3 });
      p.rect(x + 2, y, w - 4, 1, A[2]);
      p.rect(x + 2, y + 5, w - 4, 2, EYE); p.rect(Math.floor(cx) - 1, y + 5, 2, 6, EYE);
      p.rect(x + 1, y + 4, w - 2, 1, (T || A)[2]);
      for (const [sx, d] of [[x - 1, -1], [x + w, 1]]) for (let k = 0; k < 4; k++) {
        p.rect(sx + d * (k + 1) - (d < 0 ? 0 : 0), y + 2 - k + (k > 1 ? k - 1 : 0), 1, 6 - k, k % 2 ? FEATH[1] : FEATH[2]);
      }
      break;
    }
    case 'dragon': {
      block(p, x, y + 1, w, h - 1, A, { r: 2, hiH: 3 });
      p.rect(x + 2, y + 6, w - 4, 2, EYE); p.set(x + 4, y + 6, '#ffd040'); p.set(x + w - 5, y + 6, '#ffd040');
      p.rect(x + 2, y + 5, w - 4, 1, T[2]); p.rect(x + 3, y + 8, w - 6, 1, T[1]);
      p.rect(Math.floor(cx) - 1, y + 1, 2, 4, T[2]);
      for (let i = 0; i < 3; i++) { p.set(x + 2 + i * 3, y + h - 2, T[1]); }
      const HN = ['#5a4a3a', '#a89070', '#e8dcc0'];
      p.rect(x - 2, y + 1, 2, 2, HN[1]); p.rect(x - 4, y - 1, 2, 2, HN[1]); p.set(x - 5, y - 2, HN[2]);
      p.rect(x + w, y + 1, 2, 2, HN[0]); p.rect(x + w + 2, y - 1, 2, 2, HN[1]); p.set(x + w + 4, y - 2, HN[2]);
      p.rect(Math.floor(cx) - 1, y - 2, 2, 3, CRIMSON[2]); p.set(Math.floor(cx) - 1, y - 3, CRIMSON[3]);
      break;
    }
    case 'ogre': {
      block(p, x, y + 2, w, h - 2, S, { r: 2, hiH: 2 });
      p.rect(x + 1, y + 5, w - 2, 1, S[0]); // 굵은 눈썹
      p.set(x + 3, y + 6, '#f0582a'); p.set(x + w - 4, y + 6, '#f0582a'); p.set(x + 3, y + 7, EYE); p.set(x + w - 4, y + 7, EYE);
      p.rect(x + 3, y + h - 3, w - 6, 1, S[0]);
      p.rect(x + 3, y + h - 5, 1, 2, '#fff6e0'); p.rect(x + w - 4, y + h - 5, 1, 2, '#fff6e0'); // 엄니
      p.rect(Math.floor(cx) - 2, y, 4, 3, BLACKH[1]); p.set(Math.floor(cx) - 2, y, BLACKH[2]);
      p.rect(x - 2, y + 5, 2, 2, S[1]); p.rect(x + w, y + 5, 2, 2, S[0]); // 귀
      break;
    }
    case 'titan': {
      face(p, x + 1, y + 3, w - 2, h - 3, S, { eyeY: 3, glint: '#e8803a' });
      beard(p, cx, y + 8, w, 10, D.beard);
      p.rect(Math.floor(cx) - 3, y + 8, 2, 1, D.beard[2]);
      block(p, x, y, w, 4, BRASS, { r: 2, rb: false, hiH: 1 });
      p.rect(x, y + 3, w, 1, BRASS[0]);
      const HN = ['#9c8a68', '#d8c8a0', '#f6ecd0'];
      p.rect(x - 2, y - 1, 2, 3, HN[2]); p.set(x - 3, y - 2, HN[1]); p.rect(x + w, y - 1, 2, 3, HN[1]); p.set(x + w + 2, y - 2, HN[0]);
      break;
    }
    case 'royal': {
      const Hh = D.hair;
      if (D.long) { p.rect(x - 1, y + 3, 3, h + 3, Hh[2]); p.rect(x + w - 2, y + 3, 3, h + 3, Hh[1]); p.rect(x + w, y + 3, 1, h + 3, Hh[0]); }
      face(p, x + 1, y + 3, w - 2, h - 3, S, { eyeY: 4, eye: D.dark ? '#7a3ac0' : EYE, blush: !D.dark });
      block(p, x, y + 1, w, 4, Hh, { r: 1, rb: false, hiH: 1 });
      p.rect(x, y + 4, 2, 4, Hh[2]); p.rect(x + w - 2, y + 4, 2, 4, Hh[0]); p.rect(x + 3, y + 4, 3, 1, Hh[1]);
      if (D.beard) { beard(p, cx, y + 9, w - 2, 5, D.beard); p.rect(Math.floor(cx) - 2, y + 10, 4, 1, D.beard[0]); }
      if (D.mustache) { p.rect(Math.floor(cx) - 3, y + 9, 3, 1, Hh[1]); p.rect(Math.floor(cx) + 1, y + 9, 3, 1, Hh[1]); }
      // 왕관
      const C = D.dark ? ['#3c3a58', '#7a789a', '#b8b6d0', '#ffffff'] : GOLD;
      p.rect(x, y, w, 2, C[1]); p.rect(x, y, w, 1, C[2]); p.rect(x, y + 1, w, 1, C[0]);
      for (const k of [0, 5, w - 2]) { p.rect(x + k, y - 2, 2, 2, C[2]); p.set(x + k, y - 2, C[3]); p.set(x + k + 1, y - 1, C[0]); }
      p.set(x + 3, y, RED[3]); p.set(x + w - 4, y, RED[3]); p.rect(Math.floor(cx) - 1, y, 2, 1, D.dark ? ORB_V[2] : ORB_C[1]);
      if (D.horns) { p.rect(x - 2, y - 1, 2, 2, '#e8dcc0'); p.rect(x - 3, y - 4, 2, 3, '#e8dcc0'); p.rect(x + w, y - 1, 2, 2, '#a89070'); p.rect(x + w + 1, y - 4, 2, 3, '#a89070'); }
      break;
    }
    case 'straw': {
      face(p, x + 1, y + 4, w - 2, h - 4, S, { eyeY: 3, blush: true });
      p.rect(x + 1, y + 4, 2, 3, D.hair[1]); p.rect(x + w - 3, y + 4, 2, 3, D.hair[0]);
      block(p, x - 5, y + 4, w + 10, 2, A, { r: 0, hi: false, bottom: false }); p.rect(x - 5, y + 4, w + 10, 1, A[2]);
      for (let i = -4; i < w + 4; i += 3) p.set(x + i, y + 5, A[0]);
      block(p, x + 2, y, w - 4, 5, A, { r: 2, rb: false, hiH: 1 });
      p.rect(x + 2, y + 3, w - 4, 1, RED[1]);
      break;
    }
    case 'monk': {
      face(p, x + 1, y + 2, w - 2, h - 2, S, { eyeY: 5, blush: true });
      block(p, x, y + 1, w, 4, D.hair, { r: 2, rb: false, hi: false }); p.rect(x + 3, y + 1, w - 6, 2, S[2]); p.set(x + 4, y + 1, S[3]); // 정수리
      p.rect(x, y + 4, 2, 4, D.hair[1]); p.rect(x + w - 2, y + 4, 2, 4, D.hair[0]);
      break;
    }
    case 'merchant': {
      face(p, x + 1, y + 4, w - 2, h - 4, S, { eyeY: 3, blush: true });
      if (D.mustache) { p.rect(Math.floor(cx) - 4, y + 9, 3, 1, D.mustache); p.rect(Math.floor(cx) + 1, y + 9, 3, 1, D.mustache); }
      p.rect(x + 1, y + 4, 2, 4, D.hair[1]); p.rect(x + w - 3, y + 4, 2, 4, D.hair[0]);
      block(p, x - 4, y + 4, w + 8, 2, A, { r: 0, hi: false, bottom: false }); p.rect(x - 4, y + 4, w + 8, 1, A[2]);
      block(p, x + 1, y - 1, w - 2, 6, A, { r: 2, rb: false, hiH: 1 });
      p.rect(x + 1, y + 2, w - 2, 2, RED[1]); p.rect(x + 1, y + 2, w - 2, 1, RED[2]);
      p.rect(x + w - 3, y - 4, 2, 4, '#f2c75c'); p.set(x + w - 2, y - 5, '#fff0a0'); // 깃털
      break;
    }
    case 'turban': {
      face(p, x + 1, y + 4, w - 2, h - 4, S, { eyeY: 3 });
      beard(p, cx, y + 10, w - 3, 6, D.beard);
      block(p, x - 1, y - 1, w + 2, 6, A, { r: 3, rb: false, hiH: 2 });
      for (let i = 0; i < 3; i++) p.line(x + i * 3, y + 4, x + 4 + i * 3, y - 1, A[0]);
      p.rect(Math.floor(cx) - 1, y + 1, 3, 3, RED[2]); p.set(Math.floor(cx), y + 2, '#ffffff'); p.rect(Math.floor(cx), y - 3, 1, 3, '#f2c75c');
      break;
    }
    default: face(p, x, y, w, h, S);
  }
}

// 손에 든 것. side: 'back'(팔 뒤) 또는 'front'(팔 앞)
function drawWeapon(p, D, F, side) {
  const [lx, ly] = F.LH, [rx, ry] = F.RH;
  switch (D.weapon) {
    case 'sword': if (side === 'front') {
      // 참고 그림처럼 허리 앞으로 가로로 든 큰 칼
      p.rect(lx - 3, ly, 3, 2, GOLD[1]); p.set(lx - 3, ly, GOLD[2]); // 자루 끝
      p.rect(lx + 2, ly - 3, 2, 8, GOLD[1]); p.rect(lx + 2, ly - 3, 1, 8, GOLD[2]); // 코등이
      p.rect(lx + 4, ly - 1, 20, 4, BLADE[1]); p.rect(lx + 4, ly - 1, 20, 1, BLADE[2]); p.rect(lx + 4, ly + 2, 20, 1, BLADE[0]);
      p.rect(lx + 5, ly, 15, 1, BLADE[3]); p.rect(lx + 5, ly + 1, 15, 1, BLADE[2]);
      p.rect(lx + 24, ly, 2, 2, BLADE[1]); p.set(lx + 26, ly + 1, BLADE[0]); // 칼끝
    } break;
    case 'spear': case 'pike': if (side === 'back') {
      const top = D.weapon === 'pike' ? 0 : 3;
      p.rect(rx, top + 5, 2, 38 - top - 5, WOOD[1]); p.rect(rx, top + 5, 1, 38 - top - 5, WOOD[2]);
      p.rect(rx - 1, top + 1, 4, 4, BLADE[1]); p.rect(rx, top, 2, 1, BLADE[2]); p.rect(rx - 1, top + 1, 1, 4, BLADE[2]); p.set(rx, top + 1, BLADE[3]);
      p.rect(rx - 1, top + 5, 4, 1, D.weapon === 'pike' ? IRON[0] : RED[1]);
      if (D.weapon === 'spear') p.rect(rx - 1, top + 6, 1, 3, RED[2]);
    } break;
    case 'lance': if (side === 'back') {
      p.rect(rx, 1, 2, 22, BLADE[1]); p.rect(rx, 1, 1, 22, BLADE[2]); p.rect(rx - 1, 8, 4, 15, (D.trim || GOLD)[1]); p.rect(rx - 1, 8, 1, 15, (D.trim || GOLD)[2]);
      for (let k = 0; k < 4; k++) p.rect(rx - 1, 10 + k * 4, 4, 1, (D.trim || GOLD)[0]);
      p.rect(rx - 3, 22, 8, 3, IRON[1]); p.rect(rx - 3, 22, 8, 1, IRON[2]); // 손 가리개
      p.rect(rx, 25, 2, 13, WOOD[1]);
      p.rect(rx + 2, 9, 4, 3, (D.cape || RED)[1]); p.set(rx + 5, 11, (D.cape || RED)[0]); // 작은 깃발
    } break;
    case 'bow': case 'longbow': if (side === 'front') {
      const t = D.weapon === 'longbow' ? 6 : 12, b = D.weapon === 'longbow' ? 38 : 35, bx = lx - 4;
      for (let y = t; y <= b; y++) { const k = Math.sin(((y - t) / (b - t)) * Math.PI); p.rect(bx - Math.round(k * 3), y, 2, 1, y % 5 ? WOOD[1] : WOOD[2]); }
      p.rect(bx + 1, t, 1, b - t + 1, '#e8e0c8');
      p.rect(bx - 3, ly - 1, 2, 3, LEATH[2]);
    } break;
    case 'xbow': if (side === 'front') {
      p.rect(lx - 1, ly - 4, 20, 3, WOOD[1]); p.rect(lx - 1, ly - 4, 20, 1, WOOD[2]);
      for (let y = ly - 11; y <= ly + 4; y++) { const k = Math.sin(((y - ly + 11) / 15) * Math.PI); p.rect(rx - 2 + Math.round(k * 2), y, 2, 1, IRON[1]); }
      p.rect(rx - 3, ly - 11, 1, 16, '#e8e0c8'); p.rect(rx + 1, ly - 4, 3, 2, BLADE[2]);
    } break;
    case 'axe': if (side === 'back') {
      p.rect(rx, 8, 2, 30, WOOD[1]); p.rect(rx, 8, 1, 30, WOOD[2]);
      block(p, rx + 2, 6, 6, 8, BLADE, { r: 2 }); block(p, rx - 6, 6, 6, 8, BLADE, { r: 2 });
      p.rect(rx - 1, 7, 4, 6, IRON[0]); p.rect(rx, 4, 2, 3, BLADE[2]);
    } break;
    case 'pick': if (side === 'back') {
      p.rect(rx, 12, 2, 26, WOOD[1]); p.rect(rx, 12, 1, 26, WOOD[2]);
      p.rect(rx - 5, 11, 12, 2, IRON[2]); p.rect(rx - 5, 12, 12, 1, IRON[0]); p.set(rx - 6, 13, IRON[1]); p.set(rx + 7, 13, IRON[1]);
    } break;
    case 'staff': if (side === 'back') {
      p.rect(rx + 1, 8, 2, 30, WOOD[1]); p.rect(rx + 1, 8, 1, 30, WOOD[2]);
      p.rect(rx, 7, 4, 2, GOLD[2]); p.rect(rx - 1, 3, 1, 4, GOLD[1]); p.rect(rx + 4, 3, 1, 4, GOLD[0]);
      const O = D.orb; block(p, rx, 1, 4, 6, O, { r: 1, hiH: 2 });
    } break;
    case 'mace': if (side === 'back') {
      p.rect(rx, 15, 2, 20, WOOD[1]); p.rect(rx, 15, 1, 20, WOOD[2]);
      block(p, rx - 2, 8, 6, 8, IRON, { r: 1 });
      for (const [sx, sy] of [[rx - 4, 11], [rx + 4, 11], [rx, 6], [rx - 3, 8], [rx + 3, 8]]) p.rect(sx, sy, 2, 2, IRON[2]);
    } break;
    case 'club': if (side === 'back') {
      for (let y = 6; y < 34; y++) { const w = Math.round(2 + ((34 - y) / 28) * 4); p.rect(rx - Math.floor(w / 2), y, w, 1, WOOD[1]); p.rect(rx - Math.floor(w / 2), y, 1, 1, WOOD[2]); p.set(rx + Math.ceil(w / 2) - 1, y, WOOD[0]); }
      for (const [sx, sy] of [[rx - 4, 9], [rx + 3, 13], [rx - 3, 16], [rx + 2, 7]]) p.rect(sx, sy, 2, 1, IRON[2]);
    } break;
    case 'pitch': if (side === 'back') {
      p.rect(rx, 9, 2, 29, WOOD[1]); p.rect(rx, 9, 1, 29, WOOD[2]);
      p.rect(rx - 3, 8, 8, 2, IRON[1]); p.rect(rx - 3, 8, 8, 1, IRON[2]);
      for (const tx of [rx - 3, rx, rx + 4]) p.rect(tx, 2, 1, 6, IRON[2]);
    } break;
    case 'hoe': if (side === 'back') {
      p.rect(rx, 6, 2, 32, WOOD[1]); p.rect(rx, 6, 1, 32, WOOD[2]);
      p.rect(rx - 5, 5, 7, 3, IRON[1]); p.rect(rx - 5, 5, 7, 1, IRON[2]); p.rect(rx - 5, 8, 2, 1, IRON[0]);
    } break;
    case 'dagger': if (side === 'front') {
      p.rect(rx - 1, ry - 7, 2, 7, BLADE[2]); p.rect(rx, ry - 7, 1, 7, BLADE[1]); p.set(rx - 1, ry - 8, BLADE[3]); p.rect(rx - 2, ry, 4, 1, BRASS[2]);
    } break;
    case 'book': if (side === 'front') {
      block(p, rx - 4, ry - 3, 7, 8, RED, { r: 0, hi: false }); p.rect(rx - 3, ry - 2, 1, 6, GOLD[2]); p.rect(rx - 1, ry - 1, 3, 1, GOLD[2]); p.rect(rx, ry - 2, 1, 4, GOLD[2]);
    } break;
    case 'purse': if (side === 'front') {
      block(p, rx - 3, ry - 1, 7, 7, GOLD, { r: 2 }); p.rect(rx - 2, ry - 2, 5, 1, LEATH[1]); p.set(rx, ry + 2, '#fff0a0');
    } break;
    case 'lantern': if (side === 'front') {
      p.rect(rx, ry - 3, 1, 3, IRON[1]); block(p, rx - 2, ry, 5, 6, BRASS, { r: 0 }); p.rect(rx - 1, ry + 1, 3, 4, '#ffd860'); p.set(rx, ry + 2, '#ffffff');
    } break;
    default: break;
  }
}

function drawShield(p, D, F) {
  const team = D.team || BLUE;
  if (D.shield === 'kite') {
    // 강철 바탕 + 금테 + 나라 색 십자 (참고 그림의 연 모양 방패)
    const x = 22, y = 17, w = 11, h = 21, A = D.armor || IRON, R = D.trim || IRON;
    for (let j = 0; j < h; j++) {
      const ww = j < 11 ? w : Math.max(2, Math.round(w - ((j - 11) / (h - 11)) * (w - 1)));
      const xx = x + Math.round((w - ww) / 2);
      p.rect(xx, y + j, ww, 1, R[1]);
      if (ww > 2 && j > 0) { p.rect(xx + 1, y + j, ww - 2, 1, A[1]); p.rect(xx + 1, y + j, Math.max(1, Math.round(ww * 0.35)), 1, A[2]); p.set(xx + ww - 2, y + j, A[0]); }
    }
    p.rect(x, y, w, 1, R[2]); p.rect(x, y, 1, 11, R[2]);
    const cx = x + 5;
    p.rect(cx - 1, y + 3, 3, 13, team[1]); p.rect(cx - 4, y + 6, 9, 3, team[1]);
    p.rect(cx - 1, y + 3, 1, 13, team[2]); p.rect(cx - 4, y + 6, 9, 1, team[2]); p.rect(cx + 1, y + 9, 1, 7, team[0]);
    p.set(x + 2, y + 2, A[3]); p.set(x + 3, y + 2, A[3]); p.set(x + 2, y + 3, A[3]);
  } else if (D.shield === 'round') {
    const cx = 9, cy = 26;
    p.ell(cx, cy, 6, 6, IRON[1]); p.ell(cx, cy, 5, 5, WOOD[1]);
    p.ell(cx - 1, cy - 1, 3.6, 3.6, WOOD[2]); p.ell(cx, cy, 1.6, 1.6, IRON[2]); p.set(cx - 1, cy - 1, IRON[3]);
    p.ell(cx, cy, 5, 5, WOOD[1], true);
    for (let k = -4; k <= 4; k += 2) p.set(cx + k, cy - Math.round(Math.sqrt(25 - k * k)) + 1, team[2]);
    p.ell(cx - 1, cy - 1, 3, 3, team[1]); p.ell(cx - 1.6, cy - 1.6, 1.6, 1.6, team[2]); p.ell(cx, cy, 1.2, 1.2, IRON[2]);
  } else if (D.shield === 'tower') {
    const x = 22, y = 15, w = 12, h = 22;
    block(p, x, y, w, h, (D.trim || BRASS), { r: 2 });
    block(p, x + 1, y + 1, w - 2, h - 2, BLACKP, { r: 2, hiH: 3 });
    p.rect(x + 5, y + 3, 2, h - 6, team[1]); p.rect(x + 2, y + 8, w - 4, 2, team[1]); p.rect(x + 5, y + 3, 1, h - 6, team[2]);
    for (const [sx, sy] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]]) p.set(sx, sy, BRASS[3]);
  }
}

function drawBack(p, D) {
  if (D.quiver) { block(p, 22, 12, 4, 10, LEATH, { r: 0, hi: false }); for (const ax of [22, 24]) { p.rect(ax, 9, 1, 3, WOOD[2]); p.rect(ax, 8, 2, 1, '#e8e0c8'); } }
}

export function heroPix(id, team) {
  const D = { ...(HERO[id] || HERO.militia) };
  D.team = team || D.cape || D.tabard || D.scarf || BLUE;
  if (team && D.cape) D.cape = team;
  const F = frame(D.build);
  const p = new Pix(W, H);
  if (D.cape && D.build !== 'cloth') layer(p, (l) => drawCape(l, D.cape, D.build));
  if (D.cape && D.build === 'cloth') layer(p, (l) => drawCape(l, D.cape, D.build));
  layer(p, (l) => drawBack(l, D));
  layer(p, (l) => drawWeapon(l, D, F, 'back'));
  if (D.build !== 'robe') layer(p, (l) => drawLegs(l, D, F));
  layer(p, (l) => drawTorso(l, D, F));
  layer(p, (l) => drawArms(l, D, F));
  layer(p, (l) => drawShoulders(l, D, F));
  if (D.shield === 'round') layer(p, (l) => drawShield(l, D, F));
  layer(p, (l) => drawHead(l, D, F));
  if (D.shield && D.shield !== 'round') layer(p, (l) => drawShield(l, D, F));
  layer(p, (l) => drawWeapon(l, D, F, 'front'));
  // 무기를 쥔 손을 맨 위에 다시 (자루가 손 앞으로 지나가지 않게)
  if (['spear', 'pike', 'lance', 'axe', 'staff', 'mace', 'club', 'pitch', 'pick', 'hoe'].includes(D.weapon)) {
    const [rx, ry] = F.RH;
    layer(p, (l) => block(l, rx - 2, ry - 2, 5, 4, D.build === 'plate' || D.build === 'short' ? (D.armor === BLACKP ? BLACKP : IRON) : (D.skin || SKIN), { r: 1, hi: false }));
  }
  return p;
}

// ── 지도·전투용 작은 병사 ─────────────────────────────────────────
// 서 있는 병사 16×19, 거구 20×22, 탈것을 탄 용병 26×22. 발밑 가운데가 기준점.
const MOUNT = { cavalry: 'horse', knight: 'horse', griffin: 'griffin', dragon: 'dragon' };
function miniHead(p, D, x, y, team) {
  const A = D.hc || D.armor || IRON, T = D.trim, S = D.skin || SKIN;
  const w = 8, h = 7, cx = x + 4;
  const faceM = (fy = y + 2, fh = 4) => { p.rect(x + 1, fy, 6, fh, S[2]); p.rect(x + 6, fy, 1, fh, S[1]); p.set(x + 2, fy + 1, EYE); p.set(x + 5, fy + 1, EYE); };
  switch (D.head) {
    case 'great': case 'barbute': case 'wing': case 'dragon': case 'sallet': {
      block(p, x, y, w, h, A, { r: D.head === 'great' ? 1 : 2, hiH: 2 });
      p.rect(x + 1, y + 3, 6, 1, EYE); p.rect(cx - 1, y + 3, 1, 3, EYE);
      if (T) { p.rect(cx - 1, y + 1, 1, 2, T[2]); p.rect(x + 1, y + 2, 6, 1, T[1]); }
      if (D.head === 'dragon') { p.set(x + 2, y + 3, '#ffd040'); p.set(x + 5, y + 3, '#ffd040'); p.set(x - 1, y, '#d8c8a0'); p.set(x + w, y, '#a89070'); }
      if (D.head === 'wing') { p.rect(x - 2, y - 1, 2, 4, FEATH[2]); p.rect(x + w, y - 1, 2, 4, FEATH[1]); }
      if (D.head === 'sallet' || D.plume) { const P = D.plume || IRON; p.rect(cx, y - 2, 2, 2, P[2]); p.set(cx - 1, y - 2, P[1]); }
      break;
    }
    case 'kettle': faceM(y + 2, 5); block(p, x, y, w, 3, A, { r: 1, rb: false, hi: false }); p.rect(x - 2, y + 2, w + 4, 1, A[2]); break;
    case 'open': faceM(y + 2, 5); p.rect(x + 1, y + 5, 6, 2, D.beard[1]); block(p, x, y, w, 3, A, { r: 1, rb: false, hi: false }); p.rect(cx - 1, y + 2, 1, 2, A[2]); break;
    case 'cap': faceM(y + 2, 5); block(p, x, y, w, 3, A, { r: 1, rb: false, hi: false }); break;
    case 'hood': block(p, x - 1, y, w + 2, h + 1, A, { r: 2, hi: false }); faceM(y + 3, 3); break;
    case 'elf': p.rect(x - 1, y + 1, w + 2, h, D.hair[1]); faceM(y + 2, 5); block(p, x, y, w, 2, D.hair, { r: 1, rb: false, hi: false }); p.set(x - 2, y + 3, S[2]); p.set(x + w + 1, y + 3, S[1]); break;
    case 'wizard': faceM(y + 2, 5); p.rect(x + 1, y + 5, 6, 3, D.beard[2]); p.rect(x - 2, y + 1, w + 4, 1, A[1]); p.tri(cx, y - 4, 5, 1, 6, A[1]); p.set(cx + 1, y - 4, A[0]); p.set(cx - 1, y - 1, '#fff0a0'); break;
    case 'horn': faceM(y + 2, 5); p.rect(x, y + 5, w, 3, D.beard[1]); p.rect(x, y + 5, 2, 3, D.beard[2]); block(p, x, y, w, 3, A, { r: 1, rb: false, hi: false }); p.rect(x - 2, y - 2, 2, 3, '#e8dcc0'); p.rect(x + w, y - 2, 2, 3, '#c8b890'); break;
    case 'ogre': block(p, x, y + 1, w, h - 1, S, { r: 2, hi: false }); p.rect(x + 1, y + 3, 6, 1, S[0]); p.set(x + 2, y + 4, '#f0582a'); p.set(x + 5, y + 4, '#f0582a'); p.set(x + 2, y + 6, '#fff6e0'); p.set(x + 5, y + 6, '#fff6e0'); break;
    case 'titan': faceM(y + 2, 5); p.rect(x, y + 5, w, 3, D.beard[1]); block(p, x, y, w, 3, BRASS, { r: 1, rb: false, hi: false }); p.set(x - 1, y - 1, '#e8dcc0'); p.set(x + w, y - 1, '#c8b890'); break;
    default: faceM(); block(p, x, y, w, 2, A, { r: 1, rb: false, hi: false });
  }
}
function miniWeapon(p, D, rx, ry, side, top = 0) {
  switch (D.weapon) {
    case 'spear': case 'pike': case 'lance': case 'pitch': if (side === 'back') {
      p.rect(rx, top + 3, 1, ry - top, WOOD[2]);
      if (D.weapon === 'lance') { p.rect(rx - 1, top, 3, 7, (D.trim || GOLD)[1]); p.set(rx - 1, top, (D.trim || GOLD)[2]); p.rect(rx - 2, top + 7, 5, 1, IRON[2]); }
      else if (D.weapon === 'pitch') { p.rect(rx - 2, top + 2, 5, 1, IRON[1]); p.rect(rx - 2, top, 1, 2, IRON[2]); p.rect(rx, top, 1, 2, IRON[2]); p.rect(rx + 2, top, 1, 2, IRON[2]); }
      else { p.rect(rx - 1, top + 1, 3, 2, BLADE[2]); p.set(rx, top, BLADE[3]); }
    } break;
    case 'sword': if (side === 'front') { p.rect(rx, ry - 9, 2, 8, BLADE[2]); p.rect(rx + 1, ry - 9, 1, 8, BLADE[1]); p.set(rx, ry - 10, BLADE[3]); p.rect(rx - 1, ry - 1, 4, 1, GOLD[2]); p.rect(rx, ry, 2, 2, LEATH[1]); } break;
    case 'bow': case 'longbow': if (side === 'front') { for (let y = ry - 9; y <= ry + 3; y++) p.set(rx + Math.round(Math.sin(((y - ry + 9) / 12) * Math.PI) * 2), y, WOOD[1]); p.rect(rx, ry - 9, 1, 13, '#e8e0c8'); } break;
    case 'xbow': if (side === 'front') { p.rect(rx - 6, ry - 2, 8, 1, WOOD[1]); p.rect(rx, ry - 5, 1, 7, IRON[2]); } break;
    case 'axe': case 'pick': if (side === 'back') { p.rect(rx, top + 3, 1, ry - top, WOOD[2]); block(p, rx - 3, top + 1, 7, 4, BLADE, { r: 1, hi: false }); p.set(rx, top + 2, IRON[0]); } break;
    case 'staff': if (side === 'back') { p.rect(rx, top + 3, 1, ry - top, WOOD[2]); block(p, rx - 1, top, 3, 3, D.orb || ORB_V, { r: 0, hi: false }); p.set(rx - 1, top, (D.orb || ORB_V)[3]); } break;
    case 'mace': if (side === 'back') { p.rect(rx, top + 5, 1, ry - top - 3, WOOD[2]); block(p, rx - 1, top + 2, 3, 4, IRON, { r: 0, hi: false }); p.set(rx - 2, top + 3, IRON[2]); p.set(rx + 2, top + 3, IRON[2]); } break;
    case 'club': if (side === 'back') { for (let y = top; y < ry + 1; y++) { const w = y < top + 7 ? 3 : 2; p.rect(rx - 1, y, w, 1, WOOD[1]); p.set(rx - 1, y, WOOD[2]); } } break;
    default: break;
  }
}
function miniShield(p, D, x, y, team) {
  if (D.shield === 'kite' || D.shield === 'tower') {
    const A = D.shield === 'tower' ? BLACKP : D.armor || IRON, R = D.trim || IRON;
    const h = D.shield === 'tower' ? 9 : 8;
    for (let j = 0; j < h; j++) { const ww = j < 5 || D.shield === 'tower' ? 5 : 5 - (j - 4) * 2; if (ww < 1) continue; const xx = x + Math.round((5 - ww) / 2); p.rect(xx, y + j, ww, 1, R[1]); if (ww > 2) p.rect(xx + 1, y + j, ww - 2, 1, A[1]); }
    p.rect(x + 2, y + 1, 1, 5, team[2]); p.rect(x + 1, y + 2, 3, 1, team[2]);
  } else if (D.shield === 'round') { p.ell(x + 2, y + 3, 2.6, 2.6, WOOD[1]); p.ell(x + 2, y + 3, 1.4, 1.4, team[1]); p.set(x + 2, y + 3, IRON[2]); }
}
function miniFoot(D, team, big) {
  const Wd = big ? 20 : 16, Hd = big ? 22 : 19;
  const p = new Pix(Wd, Hd);
  const ox = big ? 2 : 0, oy = big ? 3 : 0, A = D.armor || IRON;
  const k = big ? 1.4 : 1;
  const plate = D.build === 'plate' || D.build === 'short';
  // 망토
  if (D.cape) layer(p, (l) => { for (let y = 8; y <= 16; y++) { const hw = 4 + (y - 8) * 0.25; l.rect(Math.round(8 - hw), y, Math.round(hw * 2), 1, team[1]); l.set(Math.round(8 - hw), y, team[2]); l.set(Math.round(8 + hw) - 1, y, team[0]); } });
  layer(p, (l) => miniWeapon(l, D, 13 + ox, 15 + oy, 'back', D.weapon === 'pike' ? 0 : 1));
  if (big) {
    layer(p, (l) => { block(l, 5, 17, 4, 4, D.skin, { r: 0, hi: false }); block(l, 11, 17, 4, 4, D.skin, { r: 0, hi: false }); });
    layer(p, (l) => { block(l, 3, 8, 14, 10, D.skin, { r: 2 }); l.rect(4, 14, 12, 3, team[1]); l.rect(4, 14, 12, 1, LEATH[0]); l.rect(4, 15, 12, 1, team[2]); if (D.armor) block(l, 4, 8, 4, 3, D.armor, { r: 1, hi: false }); });
    layer(p, (l) => { block(l, 0, 9, 3, 8, D.skin, { r: 1, hi: false }); block(l, 17, 9, 3, 8, D.skin, { r: 1, hi: false }); });
    layer(p, (l) => miniHead(l, D, 6, 2, team));
    return p;
  }
  const short = D.build === 'short';
  layer(p, (l) => {
    if (D.build === 'robe') { trap(l, 8, 8, 10, 6, 10, D.cloth); if (D.trim) l.rect(4, 17, 9, 1, D.trim[2]); l.rect(5, 8, 6, 2, team[1]); l.rect(5, 8, 6, 1, team[2]); return; }
    const L = plate ? A : D.pants || D.cloth || BROWN;
    block(l, 5, short ? 14 : 13, 3, short ? 3 : 4, L, { r: 0, hi: false }); block(l, 9, short ? 14 : 13, 3, short ? 3 : 4, L, { r: 0, hi: false });
    l.rect(4, 17, 4, 1, plate ? A[0] : LEATH[0]); l.rect(9, 17, 4, 1, plate ? A[0] : LEATH[0]);
  });
  layer(p, (l) => {
    if (D.build === 'robe') return;
    const T = plate || D.build === 'light' ? A : D.cloth;
    block(l, 4, short ? 9 : 8, 8, short ? 6 : 6, T, { r: 1, hiH: 2 });
    // 나라 색 겉옷 (지도에서 편을 알아보게)
    if (plate || D.build === 'light') { l.rect(6, short ? 10 : 9, 4, short ? 3 : 3, team[1]); l.rect(6, short ? 10 : 9, 1, 3, team[2]); l.rect(9, short ? 10 : 9, 1, 3, team[0]); }
    else { l.rect(4, 8, 8, 2, team[1]); l.rect(4, 8, 8, 1, team[2]); }
    l.rect(4, short ? 13 : 12, 8, 1, LEATH[1]); l.set(7, short ? 13 : 12, GOLD[2]); l.set(8, short ? 13 : 12, GOLD[2]);
  });
  layer(p, (l) => {
    if (plate) { const T = D.trim; block(l, 1, 7, 4, 3, A, { r: 1, hi: false }); block(l, 11, 7, 4, 3, A, { r: 1, hi: false }); if (T) { l.rect(1, 9, 4, 1, T[2]); l.rect(11, 9, 4, 1, T[2]); } l.rect(2, 10, 2, 3, A[1]); l.rect(12, 10, 2, 3, A[0]); }
    else { const C = D.cloth || BROWN; l.rect(2, 8, 2, 5, C[1]); l.rect(12, 8, 2, 5, C[0]); l.set(2, 13, (D.skin || SKIN)[2]); l.set(13, 13, (D.skin || SKIN)[1]); }
  });
  if (D.shield === 'round') layer(p, (l) => miniShield(l, D, 0, 8, team));
  layer(p, (l) => miniHead(l, D, 4, short ? 3 : 1, team));
  if (D.shield && D.shield !== 'round') layer(p, (l) => miniShield(l, D, 10, 8, team));
  layer(p, (l) => miniWeapon(l, D, D.weapon === 'sword' ? 1 : 1, 13, 'front'));
  return p;
}
// 탈것 (26×22): 말·그리폰·용. 기수는 위에 얹는다
function mountPix(kind, D, team) {
  const p = new Pix(26, 22);
  const HORSE = ['#3a2418', '#6a4028', '#9a643c', '#c8905c'];
  const GRIF = ['#6a4c1c', '#a87e34', '#dcb460', '#f8e0a0'];
  const DRAG = CRIMSON;
  const B = kind === 'horse' ? HORSE : kind === 'griffin' ? GRIF : DRAG;
  // 다리
  layer(p, (l) => { for (const lx of [5, 8, 16, 19]) { block(l, lx, 15, 2, 5, B, { r: 0, hi: false }); l.rect(lx, 19, 2, 1, kind === 'horse' ? '#2a1a14' : kind === 'griffin' ? '#e09030' : B[0]); } });
  if (kind === 'griffin') layer(p, (l) => { l.rect(1, 3, 6, 6, FEATH[2]); l.rect(0, 1, 3, 4, FEATH[2]); l.rect(1, 8, 6, 2, FEATH[1]); l.set(0, 0, FEATH[1]); });
  if (kind === 'dragon') layer(p, (l) => { l.rect(1, 2, 7, 7, DRAG[1]); l.rect(0, 0, 3, 3, DRAG[2]); for (let i = 0; i < 3; i++) l.rect(1 + i * 2, 8, 1, 2, DRAG[0]); });
  // 꼬리
  layer(p, (l) => { if (kind === 'horse') { l.rect(1, 9, 2, 6, '#2a1a14'); l.set(0, 14, '#2a1a14'); } else if (kind === 'dragon') { l.rect(0, 12, 4, 2, DRAG[1]); l.set(0, 11, DRAG[2]); } else { l.rect(0, 10, 3, 2, GRIF[1]); l.rect(0, 8, 1, 3, GRIF[0]); } });
  // 몸통 + 마갑
  layer(p, (l) => {
    block(l, 3, 9, 19, 7, B, { r: 2, hiH: 2 });
    if (kind === 'horse') { l.rect(5, 9, 15, 4, team[1]); l.rect(5, 9, 15, 1, team[2]); l.rect(5, 12, 15, 1, (D.trim || GOLD)[2]); for (let i = 0; i < 3; i++) l.set(7 + i * 5, 11, (D.trim || GOLD)[1]); }
    else l.rect(9, 9, 7, 2, team[1]);
  });
  // 목·머리
  layer(p, (l) => {
    if (kind === 'horse') { block(l, 19, 4, 4, 8, B, { r: 1, hiH: 2 }); block(l, 21, 3, 5, 4, B, { r: 1, hi: false }); l.set(24, 4, EYE); l.rect(19, 2, 2, 2, B[1]); l.rect(18, 4, 1, 6, '#2a1a14'); l.rect(19, 6, 3, 1, team[2]); }
    else if (kind === 'griffin') { block(l, 19, 3, 5, 7, FEATH, { r: 1, hiH: 2 }); l.rect(24, 5, 2, 2, '#f0a030'); l.set(25, 7, '#c06a10'); l.set(22, 4, EYE); l.rect(19, 1, 2, 2, FEATH[1]); }
    else { block(l, 19, 3, 4, 9, DRAG, { r: 1, hiH: 2 }); block(l, 20, 2, 6, 4, DRAG, { r: 1, hi: false }); l.set(23, 3, '#ffd040'); l.rect(19, 0, 2, 2, '#e8dcc0'); l.set(25, 5, '#ffb070'); }
  });
  return p;
}
export function miniPix(id, owner) {
  const D = { ...(HERO[id] || HERO.militia) };
  const team = teamRamp(owner);
  if (D.cape) D.cape = team;
  const m = MOUNT[id];
  if (!m) return miniFoot(D, team, D.build === 'big');
  const p = mountPix(m, D, team);
  // 기수: 상체만 (머리·몸통·무기)
  const r = new Pix(26, 22);
  layer(r, (l) => miniWeapon(l, D, 16, 11, 'back', 0));
  layer(r, (l) => { block(l, 8, 6, 7, 5, D.armor || IRON, { r: 1, hiH: 1 }); if (D.trim) l.rect(8, 6, 7, 1, D.trim[2]); l.rect(10, 7, 3, 3, team[1]); l.set(10, 7, team[2]); l.rect(14, 8, 2, 3, IRON[1]); });
  layer(r, (l) => miniHead(l, D, 8, 0, team));
  p.stamp(r, 0, 0);
  return p;
}

// ── 성안 백성 12×16 ───────────────────────────────────────────────
// frame 0 서기 · 1 걷기 · 2 팔 들기(춤·주먹). sick = 역병(초록빛 얼굴)
export function folkPix(job, frame = 0, sick = false) {
  const D = HERO[job] || HERO.farmer;
  const S = sick ? ['#3e5a34', '#6a8a52', '#9ab878', '#c4dca0'] : SKIN;
  const C = D.cloth, p = new Pix(12, 16);
  const robe = D.build === 'robe';
  layer(p, (l) => {
    if (robe) { trap(l, 6, 8, 7, 5, 8, C); if (D.trim) l.rect(2, 14, 8, 1, D.trim[2]); return; }
    const P = D.pants || BROWN;
    if (frame === 1) { l.rect(2, 12, 3, 2, P[1]); l.rect(7, 11, 3, 2, P[0]); l.rect(1, 14, 3, 1, LEATH[0]); l.rect(7, 13, 3, 1, LEATH[0]); }
    else { l.rect(3, 12, 2, 2, P[1]); l.rect(7, 12, 2, 2, P[0]); l.rect(3, 14, 2, 1, LEATH[0]); l.rect(7, 14, 2, 1, LEATH[0]); }
  });
  layer(p, (l) => {
    if (!robe) { block(l, 3, 8, 6, 5, C, { r: 1, hi: false }); l.rect(3, 11, 6, 1, LEATH[1]); }
    else if (D.trim) l.rect(5, 9, 2, 6, D.trim[1]);
    if (frame === 2) { l.rect(1, 4, 2, 5, C[1]); l.rect(9, 4, 2, 5, C[0]); l.rect(1, 3, 2, 1, S[2]); l.rect(9, 3, 2, 1, S[1]); }
    else { l.rect(1, 8, 2, 4, C[1]); l.rect(9, 8, 2, 4, C[0]); l.set(1, 12, S[2]); l.set(10, 12, S[1]); }
  });
  layer(p, (l) => {
    const x = 2, y = 1;
    if (job === 'spy') { block(l, x, y, 8, 8, D.hc, { r: 2, hi: false }); l.rect(x + 2, y + 3, 4, 3, S[2]); l.set(x + 2, y + 4, EYE); l.set(x + 5, y + 4, EYE); l.rect(x + 2, y + 6, 4, 1, D.hc[1]); return; }
    l.rect(x + 1, y + 2, 6, 5, S[2]); l.rect(x + 6, y + 2, 1, 5, S[1]); l.set(x + 2, y + 4, EYE); l.set(x + 5, y + 4, EYE);
    if (job === 'farmer') { const H = D.hc; l.rect(x - 2, y + 2, 12, 1, H[2]); l.rect(x + 1, y, 6, 2, H[1]); l.rect(x + 1, y, 2, 1, H[3]); l.rect(x + 1, y + 1, 6, 1, RED[1]); }
    else { l.rect(x, y + 1, 8, 2, D.hair[1]); l.rect(x + 2, y + 1, 4, 1, S[2]); l.rect(x, y + 3, 1, 2, D.hair[1]); l.rect(x + 7, y + 3, 1, 2, D.hair[0]); }
  });
  return p;
}
