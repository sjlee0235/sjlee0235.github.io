import { BANDS, bandOf, DUSK } from './deep.js';
export { BANDS, bandOf };
// 게임 규칙과 수치. 화면과 무관해서 모의 대전(test/sim.mjs)에서도 그대로 쓴다.
export const PARTS = {
  // 기본 팔 6종: atk 피해, time 최대 장전 시간(초)
  fist:   { slot: 'arm', name: '맨주먹',   atk: 10,   time: .72, tip: '평범하지만 다루기 쉽다' },
  hammer: { slot: 'arm', name: '망치',     atk: 18,   time: 1.18, tip: '느리지만 한 방이 크다' },
  claw:   { slot: 'arm', name: '집게',     atk: 12.5, time: .88, tip: '맞은 상대의 다음 공격을 늦춘다', delay: .45 },
  saw:    { slot: 'arm', name: '톱날',     atk: 10.5, time: .92, tip: '맞은 뒤에도 피해가 이어진다', bleed: 6 },
  piston: { slot: 'arm', name: '피스톤',   atk: 9.5,  time: .50, tip: '아주 빠르게 연타한다' },
  shock:  { slot: 'arm', name: '충격기',   atk: 20,   time: .90, tip: '강하지만 나도 조금 다친다', self: 2 },
  // 새 구역에서만 나오는 팔 3종
  drill:  { slot: 'arm', name: '드릴',     atk: 13,   time: .84, tip: '팔과 머리를 잘 부순다 (피해 +45%)', drill: .45 },
  flame:  { slot: 'arm', name: '화염포',   atk: 8.5,  time: .78, tip: '맞은 상대가 크게 불탄다', bleed: 8 },
  hook:   { slot: 'arm', name: '작살',     atk: 15,   time: 1.0, tip: '공격하려는 상대를 때리면 크게 아프다', cnt: .55 },
  // 끝없는 지하에서만 나오는 팔 6종
  gatling:{ slot: 'arm', name: '기관포',   atk: 9.5,  time: .44, tip: '쉴 새 없이 쏜다. 폭주 게이지가 두 배로 찬다', fever: 1 },
  crusher:{ slot: 'arm', name: '분쇄기',   atk: 25,   time: 1.12, tip: '팔과 머리를 으스러뜨린다 (피해 +80%)', drill: .8 },
  blade:  { slot: 'arm', name: '불꽃칼',   atk: 17,   time: .80, tip: '강타를 넣으면 깊게 벤다 (강타 +30%)', sharp: .3, bleed: 5 },
  leech:  { slot: 'arm', name: '흡혈침',   atk: 13,   time: .74, tip: '준 피해의 일부만큼 내구도를 되찾는다', leech: 1 },
  magnet: { slot: 'arm', name: '자력포',   atk: 18,   time: .92, tip: '상대를 붙잡아 다음 공격을 크게 늦춘다', delay: .9 },
  rail:   { slot: 'arm', name: '레일건',   atk: 33,   time: 1.3, tip: '느리지만 장갑도 껍질도 상성도 뚫는다', pierce: 1 },
  // 머리 3종
  visor:  { slot: 'head', name: '감시창',  tip: '기본 머리' },
  dome:   { slot: 'head', name: '감지기',  tip: '상대 공격을 더 일찍 알아챈다', warn: .22 },
  cage:   { slot: 'head', name: '조준경',  tip: '강타 구간이 넓어진다', zone: .09 },
  tri:    { slot: 'head', name: '세눈',     tip: '공격을 일찍 알아채고 강타 구간도 넓다', warn: .17, zone: .065 },
  mask:   { slot: 'head', name: '철가면',   tip: '특수 공격을 덜 아프게 맞는다', guard: .3 },
  core:   { slot: 'head', name: '과충전 뇌', tip: '폭주 게이지가 빨리 찬다', fever: .4 },
  // 몸통 3종
  plate:  { slot: 'body', name: '철판',    hp: 0,  tip: '기본 몸통' },
  armor:  { slot: 'body', name: '장갑판',  hp: 34, tip: '내구도가 크게 오른다' },
  cooler: { slot: 'body', name: '냉각통',  hp: 10, tip: '과열될 때까지 더 버틴다', cool: .34 },
  spike:  { slot: 'body', name: '가시 갑옷', hp: 26, tip: '맞을 때마다 상대도 다친다', thorn: .5 },
  nano:   { slot: 'body', name: '재생 장갑', hp: 22, tip: '싸우는 동안 조금씩 저절로 고쳐진다', regen: .006 },
  titan:  { slot: 'body', name: '거신 장갑', hp: 58, tip: '가장 두껍고 무거운 몸통' },
};
// 무기 종류와 몸통 상성: [약한 종류, 강한 종류]. 피스톤 하나로 다 통하지 않게 한다
export const TYPE = { fist: 'hit', hammer: 'hit', piston: 'hit', claw: 'cut', saw: 'cut', drill: 'cut', hook: 'cut', shock: 'heat', flame: 'heat', gatling: 'hit', crusher: 'hit', blade: 'cut', leech: 'cut', magnet: 'heat', rail: 'heat' };
export const TYPE_NAME = { hit: '타격', cut: '절단', heat: '열·전기' };
const WEAK = { '': ['heat', 'cut'], barrel: ['hit', 'heat'], wedge: ['cut', 'hit'], plow: ['heat', 'hit'], ribs: ['hit', 'cut'], orb: ['cut', 'heat'] }, WEAR = { '': '상자형', barrel: '보일러형', wedge: '날렵형', plow: '불도저형', ribs: '갈비뼈형', orb: '핵융합형' };
export const weakOf = b => WEAK[b.parts.body.look || ''], frameOf = p => WEAR[p.look || ''];
export const GRADES = [{ n: '일반', m: 1, c: '#c9ced2' }, { n: '희귀', m: 1.28, c: '#ff8a3c' }, { n: '영웅', m: 1.62, c: '#ffd24a' }, { n: '전설', m: 2.1, c: '#7fe9ff' }, { n: '신화', m: 2.7, c: '#ff7ad8' }];
export const SLOTS = ['armR', 'armL', 'head', 'body'];
export const SLOT_NAME = { armR: '오른팔', armL: '왼팔', head: '머리', body: '몸통' };
export const part = (id, g = 0, lv = 1, color) => ({ id, g, lv, color });
export const mult = p => GRADES[p.g].m * (1 + .1 * (p.lv - 1));
export const atkOf = p => PARTS[p.id].atk * mult(p);
export const POT = [1, 1.5, 2.5, 4, 7], KEEP = .3, BASE_PRIZE = 300;

export const FOES = [
  { name: '깡통',   no: '1', color: '#77736a', eye: '#ffd08a', bulk: .95, hp: 150, dmg: 15, gap: 1.35, wind: 0.90, parts: { armR: 'fist', armL: 'piston', head: 'visor', body: 'plate' }, line: '동네 고물상 출신' },
  { name: '집게발', no: '2', color: '#3f6076', eye: '#8fe0ff', bulk: 1.0, hp: 262, dmg: 23, gap: 1.10, wind: 0.80, parts: { armR: 'claw', armL: 'fist', head: 'cage', body: 'cooler' }, line: '한번 잡으면 놓지 않는다' },
  { name: '톱날',   no: '3', color: '#a3a8ad', eye: '#ff2a1c', bulk: 1.12, hp: 405, dmg: 33, gap: 0.95, wind: 0.72, parts: { armR: 'claw', armL: 'saw', head: 'dome', body: 'armor' }, line: '벌목장에서 쫓겨났다' },
  { name: '공성추', no: '4', color: '#b98a1e', eye: '#ffb347', bulk: 1.2, hp: 580, dmg: 45, gap: 0.86, wind: 0.66, parts: { armR: 'hammer', armL: 'shock', head: 'cage', body: 'armor' }, line: '문이든 로봇이든 부순다' },
  { name: '용광로', no: 'X', color: '#7a1712', eye: '#ffe08a', bulk: 1.3, hp: 800, dmg: 58, gap: 0.74, wind: 0.58, parts: { armR: 'saw', armL: 'hammer', head: 'dome', body: 'cooler' }, line: '지하 주차장의 주인' },
];
// 구역. 체력과 공격력은 위 FOES의 같은 순번을 따르고, 여기서는 생김새와 버릇만 정한다
const Z = (name, color, eye, bulk, armR, armL, head, body, traits, line) => ({ name, color, eye, bulk, parts: { armR, armL, head, body }, traits, line });
export const ZONES = [
  { name: '지하 주차장', tip: '모든 것이 시작된 곳', foes: FOES.map(f => ({ ...f, traits: [] })) },
  { name: '폐차장', tip: '막을 수 없는 한 방을 때려서 끊어야 한다', foes: [
    Z('고철쥐', '#6d6a58', '#ffe08a', .9, 'piston', 'piston', 'visor', 'plate', ['hurry'], '작고 빠르고 성가시다'),
    Z('집게탑', '#9a6a1c', '#ffb347', 1.1, 'claw', 'claw', 'cage', 'armor', ['heavy'], '차를 들어 옮기던 놈'),
    Z('쌍톱', '#8d3a1a', '#ff5a2a', 1.05, 'saw', 'saw', 'dome', 'plate', ['twice'], '톱날 두 개가 동시에 돈다'),
    Z('불도저', '#c8901a', '#fff0b0', 1.25, 'hammer', 'drill', 'cage', 'armor', ['plate'], '앞에 있는 것은 다 민다'),
    Z('압착기', '#54606a', '#ff2a1c', 1.34, 'drill', 'hammer', 'dome', 'armor', ['heavy', 'plate'], '자동차를 종이처럼 접는다')] },
  { name: '제철소', tip: '달아오른 껍질은 강타로만 뚫린다', foes: [
    Z('불씨', '#a8431a', '#ffd24a', .95, 'flame', 'piston', 'visor', 'cooler', ['hurry'], '닿기만 해도 뜨겁다'),
    Z('망치손', '#5a5f66', '#ff9a4a', 1.15, 'hammer', 'hammer', 'cage', 'plate', ['shell'], '하루에 철판 천 장을 편다'),
    Z('굴뚝', '#3a3634', '#ff6a2a', 1.12, 'flame', 'claw', 'dome', 'cooler', ['repair'], '연기 속에서 스스로를 고친다'),
    Z('쇳물', '#c4521a', '#fff0c0', 1.2, 'flame', 'shock', 'cage', 'armor', ['shell', 'twice'], '온몸이 끓고 있다'),
    Z('고로', '#7a1f12', '#ffe08a', 1.36, 'flame', 'hammer', 'dome', 'cooler', ['shell', 'rage'], '제철소의 심장')] },
  { name: '부두', tip: '때리는 척하고 멈춘다. 끝까지 봐라', foes: [
    Z('갈고리', '#2f5f73', '#9fe8ff', 1.0, 'hook', 'claw', 'visor', 'plate', ['feint'], '한번 걸리면 끌려간다'),
    Z('따개비', '#56786a', '#c8ffb0', 1.1, 'fist', 'saw', 'dome', 'armor', ['shell', 'plate'], '껍질이 겹겹이 붙었다'),
    Z('번개뱀장어', '#28406a', '#7fd4ff', 1.0, 'shock', 'shock', 'cage', 'cooler', ['feint', 'hurry'], '물 밑에서 충전을 마쳤다'),
    Z('닻', '#3d4650', '#ffb347', 1.24, 'hammer', 'hook', 'cage', 'armor', ['heavy', 'repair'], '한번 내려앉으면 꿈쩍 않는다'),
    Z('크레인', '#b5541c', '#ff3a2a', 1.38, 'hook', 'claw', 'dome', 'armor', ['feint', 'heavy'], '부두를 통째로 들어 올린다')] },
  { name: '마천루 옥상', tip: '돈으로 만든 놈들이 기다린다', foes: [
    Z('사냥개', '#d8d2c4', '#ff2a1c', .96, 'piston', 'drill', 'cage', 'cooler', ['hurry', 'feint'], '주인이 부르면 문다'),
    Z('도금', '#c79a2e', '#fff0b0', 1.1, 'fist', 'shock', 'dome', 'armor', ['shell', 'repair'], '긁힌 자국 하나 없다'),
    Z('벼락', '#3b4a8a', '#9fc8ff', 1.08, 'shock', 'hook', 'cage', 'cooler', ['twice', 'feint'], '보이면 이미 맞았다'),
    Z('처형자', '#1f2226', '#ff2a1c', 1.26, 'hammer', 'saw', 'dome', 'armor', ['heavy', 'rage'], '여기까지 온 놈은 없었다'),
    Z('백야', '#e6e2d8', '#7fe9ff', 1.36, 'drill', 'flame', 'dome', 'armor', ['heavy', 'shell', 'feint'], '도시에서 가장 비싼 로봇')] },
];
// 생김새: 다리, 몸통, 얼굴, 어깨, 등, 보조색. 뜯은 부품에도 그대로 남는다
const LOOKS = [
  [['biped', 'barrel', 'lamp', '', '', '#c8b98a'], ['quad', '', 'shark', 'dome', '', '#c9ced2'], ['boots', 'wedge', 'hawk', 'fin', 'saw', '#a32a1a'], ['tread', 'plow', 'horn', 'dome', '', '#2a2d31'], ['boots', 'barrel', 'skull', 'stack', 'tanks', '#d9862a']],
  [['wheel', 'wedge', 'gas', '', 'tanks', '#a8431a'], ['tread', '', 'lamp', 'tire', 'crane', '#2f3a40'], ['boots', 'barrel', 'hawk', 'spike', 'saw', '#d8d2c4'], ['tread', 'plow', 'horn', 'stack', '', '#23262a'], ['quad', 'plow', 'tv', 'pod', 'crane', '#c8901a']],
  [['wheel', 'barrel', 'lamp', 'stack', '', '#ffd24a'], ['boots', 'plow', 'samurai', 'dome', '', '#a8431a'], ['tread', 'barrel', 'gas', 'stack', 'tanks', '#a8431a'], ['biped', 'wedge', 'skull', 'spike', 'tanks', '#2a1a14'], ['quad', 'barrel', 'horn', 'stack', 'tanks', '#c8901a']],
  [['biped', 'wedge', 'shark', 'fin', 'crane', '#c8901a'], ['quad', 'barrel', 'gas', 'dome', '', '#c0b48c'], ['wheel', 'wedge', 'tv', 'fin', 'tanks', '#d8d23a'], ['boots', 'plow', 'skull', 'tire', '', '#8a3a18'], ['tread', '', 'lamp', 'pod', 'crane', '#e6e2d8']],
  [['quad', 'wedge', 'shark', 'spike', '', '#7a1712'], ['boots', 'barrel', 'samurai', 'dome', 'flag', '#7a1712'], ['wheel', 'wedge', 'horn', 'fin', 'wings', '#d8d23a'], ['boots', 'plow', 'skull', 'spike', 'saw', '#7a1712'], ['biped', 'wedge', 'samurai', 'pod', 'wings', '#c79a2e']],
].map(z => z.map(([legs, torso, face, shoulder, back, sub]) => ({ legs, torso, face, shoulder, back, sub })));
// 몸집: [전체 크기, 팔 크기, 머리 크기]
const SIZE = [[[.94, .92, 1.25], [.96, 1.12, 1.1], [1, 1, 1.05], [1.02, 1.12, 1], [1.08, 1.1, 1.15]], [[.8, .85, 1.45], [1.04, 1.1, 1], [.98, 1.08, 1.05], [1.04, 1.18, .95], [1.1, 1.05, 1.2]], [[.82, .92, 1.35], [1, 1.32, .92], [1.05, .95, 1.1], [1.03, 1.05, 1.2], [1.12, 1.12, 1.1]], [[.96, 1.05, 1.3], [.98, .92, 1.05], [.92, 1.05, 1.35], [1.08, 1.2, 1.1], [1.12, 1.15, .95]], [[.86, .95, 1.45], [1.02, 1.08, 1.1], [.98, 1, 1.1], [1.1, 1.22, 1.05], [1.14, 1.05, 1.1]]];
ZONES.forEach((z, i) => z.foes.forEach((f, j) => { f.look = { ...LOOKS[i][j], size: SIZE[i][j] }; }));
const any = (a, r) => a[r() * a.length | 0];
// 끝없는 지하의 떠돌이 로봇: 이름과 생김새를 그때그때 조합한다
const WHO = ['녹슨', '굶주린', '달궈진', '도망친', '눈먼', '겁 없는', '한밤의', '벼락 맞은', '두들겨 맞은', '잠 못 드는', '버려진', '성난', '기름 먹은', '이 빠진'], WHAT = ['들개', '압력솥', '자판기', '승강기', '경운기', '세탁기', '굴착기', '지게차', '보일러', '변압기', '환풍기', '오토바이', '정수기', '냉장고', '쇄빙선', '제설차'];
const HUES = ['#7a1712', '#3f6076', '#b98a1e', '#56786a', '#28406a', '#a8431a', '#3a3634', '#d8d2c4', '#54606a', '#2f5f73'];
const drifter = (f, r) => { const color = any(HUES, r); return { ...f, name: `${any(WHO, r)} ${any(WHAT, r)}`, color, line: '어디서 왔는지 아무도 모른다', parts: { armR: any(ARMS, r), armL: any(ARMS, r), head: f.parts.head, body: f.parts.body }, look: { legs: any(['biped', 'boots', 'tread', 'quad', 'wheel'], r), torso: any(['', 'barrel', 'wedge', 'plow'], r), face: any(['skull', 'tv', 'horn', 'samurai', 'lamp', 'shark', 'gas', 'hawk'], r), shoulder: any(['', 'spike', 'dome', 'pod', 'tire', 'fin', 'stack'], r), size: [.84 + r() * .28, .88 + r() * .4, .95 + r() * .45], back: any(['', '', 'wings', 'saw', 'crane', 'tanks', 'flag'], r), sub: any(HUES.filter(c => c != color), r) } }; };
const ARMS = ['fist', 'hammer', 'claw', 'saw', 'piston', 'shock', 'drill', 'flame', 'hook'], NEW = ['gatling', 'crusher', 'blade', 'leech', 'magnet', 'rail'];
// 다섯 구역을 다 돌면 위험도가 오르며 같은 구역이 더 사납게 다시 열린다
export const zoneOf = h => ZONES[h % 5], foeName = g => zoneOf(g.z || 0).foes[g.i].name;
const pick = (r, w) => { let x = r() * w.reduce((a, b) => a + b); return w.findIndex(v => (x -= v) < 0); };
const mix = (a, n, r) => { a = [...a]; const rest = Object.keys(TRAITS).filter(k => !a.includes(k) && k != 'drain' && k != 'second'); while (a.length < n) a.push(rest.splice(r() * rest.length | 0, 1)[0]); return a; };
const build = (f, i, o, r) => { const parts = {}; for (const s of SLOTS) { parts[s] = part(f.parts[s], Math.max(0, pick(r, o.w)), o.lv, f.color); const L = f.look, k = L && (s == 'head' ? L.face : s == 'body' ? L.torso : L.shoulder); if (k) parts[s].look = k; if (s == 'body' && L?.legs) parts[s].legs = L.legs; if (o.x) enchant(parts[s], r); } return { ...f, i, soft: o.soft, no: f.no || (i == 4 ? 'X' : String(i + 1)), parts, traits: o.traits, wind: o.wind, gap: o.gap * (o.traits.includes('hurry') ? .72 : 1), hp: Math.round(o.hp), dmg: o.dmg, power: Math.round(o.hp * 2.2 + o.dmg * 14) }; };
export function makeFoe(i, heat = 0, r = Math.random) {
  const b = FOES[i], f = zoneOf(heat).foes[i], k = [1, 1, 1, 1.2, 1.32][heat % 5];
  return build(f, i, { w: [Math.max(5, 70 - i * 13 - heat * 14), 28 + i * 7, 3 + i * 5 + heat * 9, heat > 1 && i > 2 ? 2 + heat * 2 : 0], lv: 1 + Math.min(heat, 9), traits: mix(f.traits, f.traits.length + (heat > 4 ? 1 : 0), r), wind: b.wind, gap: b.gap, soft: heat < 1, hp: b.hp * (1 + heat * HARD.hp) * k, dmg: b.dmg * (1 + heat * HARD.dmg) * k }, r);
}
export const HARD = { hp: .44, dmg: .3 };
// 끝없는 지하: 열 층마다 구간이 바뀐다. 5층은 문지기, 10층은 주인. 6~8층에는 1~3층 로봇이 검게 칠하고 더 세져서 돌아온다
export const bossFloor = n => n % 5 == 0, deepName = n => { const k = (n - 1) % 10, b = BANDS[bandOf(n)]; return k == 4 ? b.foes[3].name : k == 9 ? b.foes[4].name : ''; };
// 층에 어울리는 등급 확률: 일반, 희귀, 영웅, 전설, 신화. 다섯 구역을 제패한 뒤에 내려오므로 1층부터 희귀가 흔하다
export const deepGrades = n => [Math.max(0, 14 - n), Math.max(6, 56 - n * .6), 26 + n * .35, 4 + n * .5, Math.max(0, n - 40) * .4];
export function deepFoe(n, r = Math.random) {
  const B = BANDS[bandOf(n)], k = (n - 1) % 10, top = k == 9, mid = k == 4, boss = top || mid; let f = top ? B.foes[4] : mid ? B.foes[3] : k == 3 || k == 8 ? drifter(B.foes[k == 3 ? 0 : 1], r) : B.foes[k > 4 ? k - 5 : k];
  if (k > 4 && k < 8) f = { ...f, name: '검은 ' + f.name, color: DUSK, eye: '#ff2a1c', line: '검게 칠하고 다시 나타났다', look: { ...f.look, sub: f.color } }; if (k == 3 || k == 8) { const A = n > 60 ? NEW : n > 20 ? [...ARMS, ...NEW] : ARMS; f.parts.armR = any(A, r); f.parts.armL = any(A, r); }
  const w = deepGrades(n); if (top) { w[0] = 0; if (n > 30) w[1] = 0; if (n > 60) w[2] = 0; if (n == 100) w[3] = 0; }
  return build(f, boss ? 4 : 0, { w, x: 1, lv: 3 + Math.min(7, n / 13 | 0), traits: mix(f.traits, Math.min(4, f.traits.length + (k > 4 && !boss ? 1 : 0)), r), wind: Math.max(.6, .8 - n * .002), gap: Math.max(.78, 1.05 - n * .0027), hp: deepHp(n), dmg: deepDmg(n) }, r);
}
const curve = pts => n => { let i = 1; while (i < pts.length - 1 && n > pts[i][0]) i++; const [a, x] = pts[i - 1], [b, y] = pts[i]; return x * Math.pow(y / x, (n - a) / (b - a)); };
// 다섯 층이 한 묶음이다. 묶음 안에서 점점 세지다 보스가 가장 세고, 다음 묶음 첫 층은 앞 묶음 첫 층보다 세지만 앞 보스보다는 약하다
const STEP = { hp: [.8, .88, .96, 1.04, 1.5], dmg: [.84, .9, .96, 1.02, 1.3] }, tier = (n, c, k) => c(((n - 1) / 5 | 0) * 5 + 3) * STEP[k][(n - 1) % 5], HP = curve([[3, 1050], [13, 1750], [23, 2700], [48, 4700], [73, 7000], [98, 10300]]), DMG = curve([[3, 100], [13, 145], [23, 195], [48, 270], [73, 330], [98, 400]]);
export const deepHp = n => tier(n, HP, 'hp'), deepDmg = n => tier(n, DMG, 'dmg');
export const deepCards = f => 2 + Math.floor(f / 8);
export const deepPay = n => Math.round((220 + 60 * n) / 10) * 10;
// 오늘의 특별 경기: 날짜가 같으면 모두 같은 상대와 규칙을 만난다
export const RULES = {
  glass: { name: '유리 몸', tip: '서로 주는 피해가 두 배다', m: { atk: 1, def: 1 } },
  haste: { name: '속전속결', tip: '나도 상대도 훨씬 빨라진다', m: { fast: .6 }, foe: f => { f.gap *= .7; f.wind *= .86; } },
  party: { name: '폭주 파티', tip: '폭주 게이지가 세 배 빨리 찬다', m: { rage: 2 }, foe: f => { f.hp *= 1.35; } },
  scrap: { name: '해체 쇼', tip: '팔과 머리 피해 +150%, 몸통은 단단하다', m: { part: 1.5 }, foe: f => { if (!f.traits.includes('plate')) f.traits = [f.traits[0], 'plate'].filter(Boolean); } },
  read:  { name: '눈치 싸움', tip: '카운터는 세 배, 나머지는 피해 -40%', m: { cnt: 3.3, atk: -.4 } },
  chain: { name: '박자 맞추기', tip: '강타를 이어 갈수록 피해가 폭발한다', m: { chain: .16, atk: -.25 } },
};
export const seeded = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export function dayBout(day, heat) {
  const r = seeded(day), k = Object.keys(RULES), rule = k[r() * k.length | 0], z = r() * 5 | 0, i = 2 + (r() * 3 | 0), b = FOES[3], h = Math.min(heat, 8), f = ZONES[z].foes[i];
  const foe = build(f, i, { w: [0, 40, 50, 12], lv: 1 + h, traits: f.traits.slice(0, 2), wind: b.wind, gap: b.gap, hp: b.hp * (1 + h * HARD.hp), dmg: b.dmg * .8 * (1 + h * HARD.dmg) }, r); RULES[rule].foe?.(foe); foe.hp = Math.round(foe.hp); return { rule, foe, z, pay: Math.round(500 * (1 + h * .6) / 10) * 10 };
}
// 각성: 훈장으로 사는 영구 능력
export const PERKS = {
  bone:   { name: '두꺼운 뼈대', tip: '내구도 +6%', max: 5, cost: 1 },
  engine: { name: '뜨거운 엔진', tip: '폭주 게이지 15%를 채우고 시작', max: 3, cost: 1 },
  eat:    { name: '고철 먹기',   tip: '이길 때마다 내구도 5% 회복', max: 3, cost: 2 },
  sense:  { name: '예리한 감각', tip: '받아치기 여유 +0.05초', max: 3, cost: 2 },
  long:   { name: '긴 폭주',     tip: '폭주 시간 +0.4초', max: 3, cost: 2 },
  hand:   { name: '넓은 손',     tip: '개조 카드가 한 장 더 나온다', max: 1, cost: 4 },
  ready:  { name: '준비된 밤',   tip: '개조 카드 한 장을 들고 시작', max: 2, cost: 4 },
  heart:  { name: '두 번째 심장', tip: '하룻밤에 한 번, 쓰러져도 일어난다', max: 1, cost: 6 },
};
export const newPlayer = () => ({ color: '#b9481a', no: '7', eye: '#ffc46b', bulk: 1, parts: { armR: part('fist', 0, 1, '#b9481a'), armL: part('fist', 0, 1, '#b9481a'), head: part('visor', 0, 1, '#b9481a'), body: part('plate', 0, 1, '#b9481a') } });
export const maxHp = (p, garage = 0) => Math.round((96 + PARTS[p.parts.body.id].hp * mult(p.parts.body) + 7 * (p.parts.body.lv - 1) + (GRADES[p.parts.body.g].m - 1) * 30) * (1 + garage * .06));
export const power = (p, garage = 0) => Math.round(maxHp(p, garage) * 2.2 + (atkOf(p.parts.armR) / PARTS[p.parts.armR.id].time + atkOf(p.parts.armL) / PARTS[p.parts.armL.id].time) * 9);
export const upCost = p => Math.round(90 * Math.pow(1.62, p.lv - 1) * (1 + p.g * .5) / 10) * 10;

// 개조 카드: "한 판 더"를 고를 때마다 한 장. 그날 밤 동안만 쌓인다
export const CARDS = {
  vamp:   { name: '흡혈 볼트',   tip: '강타를 넣을 때마다 내구도 +3', m: { vamp: 3 } },
  glass:  { name: '유리 대포',   tip: '주는 피해 +35%, 받는 피해 +20%', m: { atk: .35, def: .2 } },
  bone:   { name: '통뼈 프레임', tip: '받는 피해 -18%', m: { def: -.18 } },
  quick:  { name: '급속 장전',   tip: '장전이 18% 빨라진다', m: { fast: .18 } },
  dice:   { name: '도박꾼 회로', tip: '다섯 번에 한 번꼴로 피해 2배', m: { crit: .2 } },
  chain:  { name: '연쇄 볼트',   tip: '강타를 이어 갈수록 피해가 크게 쌓인다', m: { chain: .05 } },
  payback:{ name: '되갚기',      tip: '받아치면 상대가 크게 다친다', m: { pay: 1.6 } },
  finish: { name: '숨통 끊기',   tip: '상대 내구도 30% 아래에서 피해 +50%', m: { exec: .5 } },
  rage:   { name: '성난 엔진',   tip: '폭주 게이지가 50% 빨리 찬다', m: { rage: .5 } },
  scrap:  { name: '해체 전문',   tip: '팔과 머리에 주는 피해 +60%', m: { part: .6 } },
  volt:   { name: '합선',        tip: '강타 세 번마다 번개가 친다', m: { volt: 1.2 } },
  gold:   { name: '큰손의 내기', tip: '오늘 상금 +25%', m: { gold: .25 } },
  edge:   { name: '배수진',      tip: '내 내구도 30% 아래에서 피해 +60%', m: { edge: .6 } },
};
export const mods = (cards = [], atk = 0, ...more) => { const o = { atk, def: 0, fast: 0, crit: 0, chain: 0, pay: 0, exec: 0, rage: 0, part: 0, volt: 0, gold: 0, edge: 0, vamp: 0, cnt: 0, parry: 0, rage0: 0, long: 0, revive: 0 }; for (const m of [...cards.map(c => CARDS[c].m), ...more]) for (const k in m) o[k] += m[k]; return o; };
export const deal = (n = 3, r = Math.random) => { const a = Object.keys(CARDS), o = []; while (o.length < n) o.push(a.splice(r() * a.length | 0, 1)[0]); return o; };
// 위험도가 오르면 상대에게 붙는 특성
export const TRAITS = { hurry: { name: '성급함', tip: '쉬지 않고 때린다' }, plate: { name: '두꺼운 장갑', tip: '몸통이 단단하다. 팔이나 머리를 노려라' }, twice: { name: '연속 공격', tip: '한 번 막아도 끝이 아니다' },
  heavy: { name: '막을 수 없는 한 방', tip: '빨간 원이 뜨면 때려서 끊어라' }, shell: { name: '달아오른 껍질', tip: '강타가 아니면 절반만 들어간다' }, feint: { name: '속임수', tip: '때리다 말고 한 번 멈춘다' }, repair: { name: '자가 수리', tip: '쉬지 말고 때려라. 가만두면 고친다' }, rage: { name: '광분', tip: '내구도 40% 아래에서 두 배로 날뛴다' }, drain: { name: '흡수', tip: '맞으면 상대가 회복한다. 막아라' }, second: { name: '다시 일어남', tip: '한 번 쓰러뜨려도 끝이 아니다' } };
// 의뢰
export const JOBS = {
  perfect: { t: '강타 넣기', n: 12, pay: 160 }, counter: { t: '카운터 넣기', n: 4, pay: 180 }, parry: { t: '받아치기', n: 4, pay: 200 }, break: { t: '팔이나 머리 부수기', n: 2, pay: 170 },
  win: { t: '경기에서 이기기', n: 3, pay: 180 }, fever: { t: '폭주하기', n: 3, pay: 190 }, bank: { t: '3연승 넘기고 상금 챙기기', n: 1, pay: 320 }, rip: { t: '부품 뜯기', n: 3, pay: 160 },
  merge: { t: '부품 합치기', n: 2, pay: 200 }, war: { t: '군단전에서 이기기', n: 2, pay: 300 },
};
export const newJob = (have = [], r = Math.random) => { const a = Object.keys(JOBS).filter(k => !have.includes(k)); return { id: a[r() * a.length | 0], n: 0 }; };
export const jobPay = (id, heat, done) => Math.round(JOBS[id].pay * (1 + heat * .5) * (1 + Math.min(done, 20) * .06) / 10) * 10;
// 특수 능력: 영웅 등급부터 부품에 하나씩 붙는다. army는 군단전, m은 지하에서 주인공에게 듣는 효과
export const EXTRA = {
  light: { name: '경량', tip: '출격 비용 -1', m: { fast: .05 } }, quick: { name: '급속', tip: '공격 속도 +12%', m: { fast: .08 } }, sharp: { name: '예리', tip: '12% 확률로 두 배 피해', m: { crit: .08 } }, vamp: { name: '흡혈', tip: '준 피해의 12% 회복', m: { vamp: 3 } }, thick: { name: '두꺼움', tip: '내구도 +14%', m: { def: -.06 } },
  burst: { name: '자폭', tip: '쓰러질 때 폭발', m: { exec: .2 } }, over: { name: '과충전', tip: '필살기 +25% 빨리', m: { rage: .15 } }, hunter: { name: '사냥꾼', tip: '약점 피해 +40%', m: { atk: .05 } }, rush: { name: '돌격', tip: '이동 +25%, 첫 타 두 배', m: { edge: .2 } }, siege: { name: '공성', tip: '핵에 주는 피해 +60%', m: { part: .15 } },
};
export const enchant = (p, r = Math.random) => { if (p.g > 1 && !p.x) p.x = Object.keys(EXTRA)[r() * 10 | 0]; return p; };
export const rerollOf = p => 250 * p.g * p.g;
export const extras = b => SLOTS.map(s => EXTRA[b.parts[s].x]?.m).filter(Boolean);
// 창고: 뜯은 부품을 모으고, 같은 부품 셋을 합쳐 등급을 올리고, 로봇을 조립한다
export const STORE = 60, CREW = 12, BASIC = { armR: 'fist', armL: 'fist', head: 'visor', body: 'plate' }, BASE_COST = 60;
export const slotOf = p => PARTS[p.id].slot, sameAs = p => p.id + p.g, sellOf = p => Math.round(25 * Math.pow(2.2, p.g) * (1 + (p.lv - 1) * .5) / 5) * 5;
export const triples = store => { const m = {}; for (const p of store) if (p.g < 4 && p.id != 'visor' && p.id != 'plate') (m[sameAs(p)] ||= []).push(p); return Object.values(m).filter(a => a.length >= 3); };
export function merge(store, group) { const a = group.slice().sort((x, y) => y.lv - x.lv).slice(0, 3), n = { ...a[0], g: a[0].g + 1, x: a.find(p => p.x)?.x }; enchant(n); for (const p of a) store.splice(store.indexOf(p), 1); store.push(n); return n; }
// 새 로봇과 부품 상자
const WHO2 = ['녹슨', '덜컹', '무쇠', '고철', '번개', '불도장', '깡다구', '외눈', '막가파', '삐걱', '쇳물', '한밤'], WHAT2 = ['망치', '깡통', '곰', '황소', '두꺼비', '반장', '이빨', '턱', '주먹', '들개'];
export const nick = (r = Math.random) => `${any(WHO2, r)} ${any(WHAT2, r)}`;
export const junk = p => !p.g && p.lv < 2 && !p.look && !p.legs && ['fist', 'visor', 'plate'].includes(p.id);
// 구역 상대의 부품 하나를 꺼낸다. up이 클수록 좋은 등급이 잘 나온다
export function crate(z, up, lv = 1, r = Math.random) { const f = ZONES[z].foes[r() * 5 | 0], s = any(SLOTS, r), L = f.look, g = pick(r, [Math.max(8, 70 - up * 3), 26 + up, 4 + up * 1.4, up > 9 ? up * .35 : 0]), p = part(f.parts[s], g, lv, f.color), k = s == 'head' ? L.face : s == 'body' ? L.torso : L.shoulder; if (k) p.look = k; if (s == 'body' && L.legs) p.legs = L.legs; return enchant(p, r); }
export const rate = p => slotOf(p) == 'arm' ? atkOf(p) / (PARTS[p.id].time + .3) * 10 : (p.id == 'visor' || p.id == 'plate' ? 10 : 20) * mult(p);
// 도감: 부품 12종 x 등급 3개. 한 칸마다 공격 +1%
export const BOOK = Object.keys(PARTS).length * GRADES.length;
export const revenge = (i, heat) => Math.round(200 * (i + 1) * (1 + heat * .6) / 10) * 10;

// 투기장 경영
export const ROOMS = {
  seats:  { name: '관중석', base: 260, k: 1.7, info: l => `관중 ${60 + l * 45}명 · 상금 +${l * 8}%` },
  bar:    { name: '술집',   base: 200, k: 1.65, info: l => `분당 +${barIncome(l)}` },
  garage: { name: '정비실', base: 320, k: 1.75, info: l => `내구도 +${l * 6}%` },
};
export const barIncome = l => l ? Math.round(14 * l * Math.pow(1.22, l - 1)) : 0;
export const roomCost = (id, l) => Math.round(ROOMS[id].base * Math.pow(ROOMS[id].k, l) / 10) * 10;
export const prize = (wins, seats, heat) => wins ? Math.round(BASE_PRIZE * POT[wins - 1] * (1 + seats * .08) * (1 + heat * .6) / 10) * 10 : 0;

// 특수 공격: 기를 모으는 동안 때려도 끊기지 않는다. 막거나 받아쳐야 한다
export const SPECIALS = { laser: { name: '눈 레이저' }, missile: { name: '미사일' }, flame: { name: '화염 방사' }, stomp: { name: '지면 강타' } };
export const specialsOf = f => { const L = f.look || {}, o = ['laser']; if (L.shoulder == 'pod' || L.shoulder == 'stack' || L.back == 'cannon') o.push('missile'); if (L.back == 'tanks' || f.parts?.armR.id == 'flame' || f.parts?.armL.id == 'flame') o.push('flame'); if (['boots', 'tread', 'quad', 'spider'].includes(L.legs)) o.push('stomp'); return o; };
const TAP = .19; // 이보다 짧게 눌렀다 떼면 톡 친 것으로 본다
/* 한 판. 입력은 press/release/aim, 결과는 on(이벤트)로 알린다.
   끌면 장전, 강타 구간에서 놓으면 강타, 제자리에서 두 번 치면 막기. 예고 중인 상대를 때리면 끊긴다. */
export class Fight {
  constructor(me, foe, hp, garage, on, m, rnd = Math.random) {
    this.m = m || mods(); this.rage = this.m.rage0; this.fever = 0; this.feverLen = 2.5 + this.m.long; this.moved = false; this.dbl = false; this.winds = 0; this.heavy = false; this.feint = 0; this.mad = false; this.hitAt = 0; this.special = null; this.spIn = 3; this.kinds = specialsOf(foe); this.weak = foe.plain ? [] : foe.soft ? [weakOf(foe)[0]] : weakOf(foe); this.fired = false; this.zaps = 0; this.short = false; this.tapAt = -9;
    this.me = me; this.foe = foe; this.on = on || (() => {}); this.rnd = rnd;
    this.maxHp = maxHp(me, garage); this.hp = hp; this.foeMax = foe.hp; this.foeHp = foe.hp;
    const h = foe.hp; this.sub = { armR: h * .34, armL: h * .34, head: h * .26 }; this.subMax = { ...this.sub };
    this.side = 'armR'; this.aimAt = 'body'; this.held = false; this.t = 0; this.charge = 0; this.lock = 0; this.guard = 0; this.guardAge = 9; this.stun = 0;
    this.foeT = 1.6; this.foeState = 'wait'; this.foeSide = 'armR'; this.foeStun = 0; this.bleed = 0; this.over = null; this.combo = 0;
    const H = PARTS[me.parts.head.id]; const Bd = PARTS[me.parts.body.id]; this.regen = Bd.regen || 0; this.thorn = Bd.thorn || 0; this.tough = Math.min(.7, (H.guard || 0) * mult(me.parts.head)); this.m.rage += (H.fever || 0) * mult(me.parts.head); this.lives = foe.traits?.includes('second') ? 1 : 0;
    this.zone0 = .74 - (H.zone || 0) * mult(me.parts.head); this.warn = (H.warn || 0) * mult(me.parts.head);
    this.hot = 1.22 + (PARTS[me.parts.body.id].cool || 0) * mult(me.parts.body);
  }
  get arm() { return this.me.parts[this.side]; }
  broken(s) { return s !== 'body' && this.sub[s] <= 0; }
  has(k) { return !!this.foe.traits?.includes(k); }
  // now는 실제 시각(초). 화면이 느린 기기에서도 손가락 속도 그대로 판정하려고 받는다
  press(now = this.t, auto = false) {
    if (this.over) return; if (this.fever > 0) return this.flurry(); if (this.stun > 0) return;
    this.dbl = now - this.tapAt < .34; this.tapAt = -9; this.held = true; this.moved = false; this.auto = auto; this.heldT = 0; this.charge = 0; this.aimAt = 'body';
  }
  // 끌어야만 장전된다. 제자리에서 누르고만 있으면 때리지 않는다 (auto는 스페이스 바용: 꾹 누르면 끈 것으로 친다)
  drag() { if (this.held) { this.moved = true; this.dbl = false; } }
  // 두 번째 톡을 누르고 있는 짧은 순간. 막을지 때릴지는 손을 뗄 때 정해지지만, 그 사이에 맞으면 막은 것으로 친다
  get maybe() { return this.held && this.dbl && this.heldT < TAP; }
  block(age = 0) { if (this.over || this.stun > 0 || this.fever > 0) return; this.tapAt = -9; this.held = this.dbl = false; this.charge = 0; this.guard = .55 - age; this.guardAge = age; this.on('guard'); }
  aim(s) { if (this.held) this.aimAt = this.broken(s) ? 'body' : s; }
  release(now = this.t, real = 0) {
    if (!this.held) return; const h = Math.max(this.heldT, real), dbl = this.dbl; if (h < TAP && !this.moved && dbl) return this.block(Math.min(h, this.heldT));
    this.held = this.dbl = false; if (this.over || this.stun > 0) return;
    if (!this.moved) { this.charge = 0; if (h < TAP) this.tapAt = now; return; }
    if (this.lock > 0) { this.charge = 0; return; }
    this.strike();
  }
  // 폭주: 게이지가 차면 잠깐 동안 누르는 대로 때린다. 상대는 그동안 움직이지 못한다
  heat(v) { if (this.fever > 0 || this.over) return; this.rage = Math.min(1, this.rage + v * (1 + this.m.rage)); if (this.rage >= 1) { this.rage = 0; this.fever = this.feverLen; this.feverAge = 0; this.taps = 0; this.held = false; this.charge = 0; this.stun = 0; this.foeState = 'wait'; this.special = null; this.foeT = this.foe.gap; this.on('fever'); } }
  flurry() {
    if (this.feverAge < .35 || this.t - (this.lastTap || 0) < .06) return; this.lastTap = this.t; const p = this.arm, side = this.side, ty = TYPE[p.id]; this.side = side === 'armR' ? 'armL' : 'armR'; this.taps++;
    const dmg = atkOf(p) * PARTS[p.id].time * .36 * (1 + this.m.atk) * (.9 + this.rnd() * .2) * (ty === this.weak[0] ? 1.3 : ty === this.weak[1] ? .72 : 1); this.foeHp -= dmg; this.on('flurry', { dmg, side, weapon: p.id, n: this.taps }); if (this.foeHp <= 0) this.end('win');
  }
  get charging() { return this.foeState === 'wind' && !!this.special; }
  strike() {
    const c = this.charge, p = this.arm, d = PARTS[p.id], perfect = c >= this.zone0 && c <= 1.04, counter = this.foeState === 'wind' && c > .45 && !this.charging, side = this.side, at = this.broken(this.aimAt) ? 'body' : this.aimAt;
    let dmg = atkOf(p) * (.3 + .7 * Math.pow(Math.min(c, 1), 1.6)) * (perfect ? 1.3 : 1) * (counter ? 1.35 + this.m.cnt + (d.cnt || 0) : 1) * (this.foeStun > 0 ? 1.35 : 1) * (.94 + this.rnd() * .12);
    this.combo = perfect ? this.combo + 1 : 0; const m = this.m, crit = c > .45 && this.rnd() < m.crit; dmg *= (1 + Math.min(this.combo, 6) * (.03 + m.chain)) * (1 + m.atk) * (crit ? 2 : 1) * (this.foeHp < this.foeMax * .3 ? 1 + m.exec : 1) * (this.hp < this.maxHp * .3 ? 1 + m.edge : 1);
    if (at !== 'body') dmg *= 1 + m.part + (d.drill || 0); else if (this.has('plate') && !d.pierce) dmg *= .68; if (perfect && d.sharp) dmg *= 1 + d.sharp;
    const ty = TYPE[p.id], good = ty === this.weak[0] ? 1 : ty === this.weak[1] && !d.pierce ? -1 : 0; dmg *= good > 0 ? 1.3 : good < 0 ? .72 : 1;
    const dull = this.has('shell') && !d.pierce && !perfect && !counter; if (dull) dmg *= .5; this.hitAt = this.t;
    let zap = 0; if (perfect) { if (m.vamp) this.hp = Math.min(this.maxHp, this.hp + m.vamp); if (m.volt && ++this.zaps % 3 === 0) { zap = atkOf(p) * m.volt; this.foeHp -= zap; } }
    this.charge = 0; this.lock = .30; this.side = side === 'armR' ? 'armL' : 'armR';
    const whole = at === 'body' ? dmg : dmg * .82; this.foeHp -= whole;
    if (counter) { this.foeState = 'wait'; this.foeT = this.foe.gap * .6; this.foeStun = .3; }
    if (d.delay && this.foeState === 'wait') this.foeT += d.delay;
    if (d.bleed) this.bleed += d.bleed * mult(p) * (.4 + .6 * c);
    if (d.self && this.hp > d.self) this.hp -= d.self; if (d.leech) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * .022 * (.4 + .6 * c));
    let broke = null; if (at !== 'body') { this.sub[at] -= dmg * 1.25; if (this.sub[at] <= 0) { this.sub[at] = 0; broke = at; if (!this.charging) this.foeStun = Math.max(this.foeStun, .9); if (this.foeState === 'wind' && !this.special) { this.foeState = 'wait'; this.foeT = this.foe.gap; } } }
    this.on('hit', { dmg: whole, perfect, counter, side, at, c, weapon: p.id, combo: this.combo, broke, crit, zap, dull, good, stub: this.charging && c > .45 });
    if (this.foeHp <= 0) return this.end('win'); this.heat((perfect ? .15 : .03) + (counter ? .13 : 0) + (d.fever ? .035 : 0));
  }
  end(r) { if (this.over) return; if (r === 'win' && this.lives > 0) { this.lives--; this.foeHp = this.foeMax * .35; this.bleed = 0; this.foeStun = 1.5; this.special = null; this.foeState = 'wait'; this.foeT = 1.6; this.spIn = 1; this.on('rise'); return; } this.over = r; this.held = false; this.on(r); }
  step(dt) {
    if (this.over) return; this.t += dt; this.guardAge += dt;
    for (const k of ['lock', 'guard', 'stun', 'foeStun']) this[k] = Math.max(0, this[k] - dt);
    if (this.held) { this.heldT += dt; if (!this.moved && this.heldT >= TAP) { if (this.auto) this.drag(); else if (this.dbl) this.block(TAP); } if (this.lock <= 0 && this.moved) this.charge += dt / PARTS[this.arm.id].time * (1 + this.m.fast);
      if (this.charge > this.hot) { this.held = false; this.charge = 0; this.stun = 1.25; this.combo = 0; this.on('overheat'); } }
    if (this.regen && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.regen * dt);
    if (this.bleed > 0) { const b = Math.min(this.bleed, dt * 4.5); this.bleed -= b; this.foeHp -= b; if (this.foeHp <= 0) return this.end('win'); }
    if (this.fever > 0) { this.fever -= dt; this.feverAge += dt; if (this.fever <= 0) { this.foeT = this.foe.gap * .8; this.on('cool', { n: this.taps }); } return; }
    if (this.foeStun > 0) return;
    if (this.has('repair') && this.t - this.hitAt > 2.6 && this.foeHp < this.foeMax) { this.foeHp = Math.min(this.foeMax, this.foeHp + this.foeMax * .035 * dt); if (!this.fixing) this.on('repair'); this.fixing = true; } else this.fixing = false;
    if (this.has('rage') && !this.mad && this.foeHp < this.foeMax * .4) { this.mad = true; this.on('mad'); }
    // 속임수: 때리다 말고 잠깐 멈춘다
    if (this.foeState === 'wind' && this.feint > 0 && this.foeT < this.windT * .5) { this.feint -= dt; return; }
    this.foeT -= dt;
    if (this.foeState === 'wait' && this.foeT <= 0) {
      const ok = ['armR', 'armL'].filter(s => !this.broken(s)); this.foeSide = ok.length ? ok[this.rnd() * ok.length | 0] : 'head';
      this.windT = (this.foe.wind + this.warn + (this.broken('head') ? .28 : 0)) * (.92 + this.rnd() * .22); if (this.short) this.windT = Math.max(.46, this.windT * .62); this.special = !this.short && --this.spIn <= 0 ? this.kinds[this.rnd() * this.kinds.length | 0] : null; this.fired = false; if (this.special) { this.spIn = (this.foe.i === 4 ? 3 : 4) + (this.rnd() * 2 | 0); this.windT = Math.max(1.25, this.windT * 1.7); }
      this.heavy = this.has('heavy') && !this.special && !this.short && ++this.winds % 3 === 0; if (this.heavy) this.windT = Math.max(.95, this.windT * 1.5); this.feint = this.has('feint') && !this.heavy && !this.special && this.rnd() < .5 ? .25 + this.rnd() * .3 : 0;
      this.foeState = 'wind'; this.foeT = this.windT; this.on('wind', { side: this.foeSide, t: this.windT, heavy: this.heavy, special: this.special });
    } else if (this.foeState === 'wind' && this.special === 'missile' && !this.fired && this.foeT < .3 && this.foeT > 0) { this.fired = true; this.on('launch');
    } else if (this.foeState === 'wind' && this.foeT <= 0) {
      this.foeState = 'wait'; this.short = !this.short && !!this.has('twice') && !this.heavy && this.rnd() < .5; this.foeT = this.short ? .1 : this.foe.gap * (.75 + this.rnd() * .5) * (this.mad ? .55 : 1);
      if (this.maybe) this.block(this.heldT);
      let d = this.foe.dmg * (.9 + this.rnd() * .2) * (this.foeSide === 'head' ? .55 : 1) * (1 - .14 * (this.broken('armR') + this.broken('armL')));
      const block = this.guard > 0 && !this.heavy, parry = block && this.guardAge < .3 + this.m.parry; const sp = this.special; if (this.heavy) d *= 1.3; d *= .9; if (sp) d *= 1.7 * (this.foeSide === 'head' ? 1.6 : 1);
      d *= Math.max(.3, 1 + this.m.def) * (sp ? 1 - this.tough : 1); if (parry) { d = 0; this.foeStun = sp ? 1.3 : .95; if (sp) this.foeHp -= this.foeMax * .06; this.short = false; if (this.m.pay) this.foeHp -= atkOf(this.arm) * this.m.pay; } else if (block) d *= sp ? .15 : .3;
      if (!parry && this.thorn) this.foeHp -= atkOf(this.arm) * this.thorn; if (d > 0 && !block && this.has('drain')) this.foeHp = Math.min(this.foeMax, this.foeHp + this.foeMax * .05);
      this.hp -= d; if (!block) { this.charge = 0; this.held = false; this.combo = 0; this.stun = Math.max(this.stun, .22); }
      this.on('hurt', { dmg: d, block, parry, side: this.foeSide, heavy: this.heavy, special: sp }); this.special = null; if (this.hp <= 0 && this.m.revive > 0) { this.m.revive--; this.hp = this.maxHp * .35; this.foeStun = 1.3; this.stun = 0; this.on('revive'); } if (this.hp <= 0) { this.hp = 0; return this.end('lose'); } if (this.foeHp <= 0) return this.end('win'); this.heat(parry ? .2 : block ? .04 : .08);
    }
  }
}
