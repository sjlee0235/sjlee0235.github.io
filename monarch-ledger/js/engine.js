// 군주의 장부 — 게임 규칙 엔진. 화면과 분리되어 있고, 같은 시드면 같은 결과(결정적).
// 상태(st)는 순수 JSON이라 그대로 저장·불러오기 할 수 있다.
import {
  LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, LINKS, ITEMS, ITEM, GOODS, SPECIALS,
  EVENTS, EVENT, CALM_RUMORS, RUMOR_GRADES, ENEMY_FEEL, MERC_CLASSES, MERC, MERC_NAMES, MERCHANTS, SKILLS, skillOf,
  MOOD_TAX, MOOD_FX, BUILDINGS, BUILDING, JOBS, JOB, JOB_RANDOM, TALENTS, TALENT, PEOPLE_NAMES, SPY_TABLE, REPORT_TOPICS,
} from './data.js';
import { LORD, LORDS, EDICTS, EDICT, TIER_WEIGHT, FAME, fameNeed, VISITS, VISIT, VISIT_CHANCE, QUESTS, QUEST, QUEST_SLOTS,
  TACTIC, DRUM, STEAM_MAX, STEAM_POW, RANKS, LEGACY, FATE } from './content.js';

export const SAVE_VERSION = 5;

// ── 난수 (mulberry32, 상태를 st.rng에 보관) ─────────────────────────
export function rnd(st) {
  let t = (st.rng = (st.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (st, a, b) => a + Math.floor(rnd(st) * (b - a + 1));
const pick = (st, arr) => arr[Math.floor(rnd(st) * arr.length)];
function gauss(st) {
  const u = Math.max(rnd(st), 1e-9), v = rnd(st);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function shuffle(st, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(st) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 > 0 ? a : b); };

// ── 지도 ─────────────────────────────────────────────────────────
export const ADJ = TERRITORIES.map(() => []);
for (const [a, b] of LINKS) { ADJ[a].push(b); ADJ[b].push(a); }

export const PLAYER_CAPITAL = KINGDOMS.P.capital;
export const diffOf = (st) => DIFFICULTY[st.diff] || DIFFICULTY.normal;
export const neutralMult = (turn) => RULES.neutralBase + RULES.neutralGrow * turn;
export const winProb = (a, d) => (a <= 0 ? 0 : d <= 0 ? 1 : a ** RULES.battleExp / (a ** RULES.battleExp + d ** RULES.battleExp));
export const isCapitalOf = (tid) => Object.keys(KINGDOMS).find((k) => KINGDOMS[k].capital === tid) || null;
export const gradeOf = (id) => RUMOR_GRADES.find((g) => g.id === id);

// 경로: from에서 owner의 군집만 지나 to까지 (to가 남의 땅이면 마지막 한 걸음만 넘어간다)
export function findPath(st, owner, from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, -1]]);
  const q = [from];
  while (q.length) {
    const c = q.shift();
    for (const n of ADJ[c]) {
      if (prev.has(n)) continue;
      if (n === to) {
        const path = [to];
        for (let p = c; p !== -1; p = prev.get(p)) path.unshift(p);
        return path;
      }
      if (st.terr[n].owner !== owner) continue;
      prev.set(n, c); q.push(n);
    }
  }
  return null;
}

// ── 새 게임 ──────────────────────────────────────────────────────
// opts: lord 군주 · legacy 왕조 유산 { id: 레벨 } · fate 오늘의 왕국 규칙 · day 오늘의 왕국 날짜
export function newGame(seed = Date.now(), diff = 'normal', opts = {}) {
  const d = DIFFICULTY[diff] || DIFFICULTY.normal;
  const st = {
    v: SAVE_VERSION, seed: seed >>> 0, rng: seed >>> 0, diff, lord: LORD[opts.lord] ? opts.lord : 'lion', legacy: { ...(opts.legacy || {}) }, fate: opts.fate || null, day: opts.day || null, turn: 0, phase: 'trade', result: null,
    gold: RULES.startGold,
    terr: TERRITORIES.map((t) => ({ id: t.id, owner: t.owner, level: t.level })),
    mercs: [], ai: {}, prices: {}, prevPrices: {}, inv: {}, market: null, next: null,
    pending: [], lastEvents: [], lastMerchant: null, report: null, marketNews: null, notebook: [],
    intel: { turn: 0, g: {}, plans: [] }, history: [], nextId: 1,
    // 성안 살림
    food: RULES.startFood, mood: RULES.startMood, people: [],
    build: Object.fromEntries(BUILDINGS.map((b) => [b.id, 1])), builtDay: 0,
    plague: { P: 0, A: 0, B: 0, C: 0 }, famine: 0, omen: { plague: [], famine: false },
    graves: [], reports: [], home: null,
    stats: { conquered: 0, lostTerr: 0, tradePL: 0, mercsLost: 0, reports: 0, lootSold: 0, spentMercs: 0, spentPeople: 0, starved: 0, plagued: 0,
      defended: 0, hired: 0, specials: 0, upgraded: 0, tradeGain: 0, visits: 0, quests: 0, rankups: 0, drums: 0, miracles: 0, bestStreak: 0 },
    ...freshRule(),
  };
  remod(st);
  st.hist = {};
  for (const it of ITEMS) { st.prices[it.id] = it.base * (0.9 + rnd(st) * 0.2); st.hist[it.id] = [st.prices[it.id]]; }
  for (let i = 0; i < 6; i++) updatePrices(st); // 지난 시세 기록 (그래프용)
  st.prevPrices = { ...st.prices };
  for (const k of RIVALS) {
    const cap = KINGDOMS[k].capital;
    const ai = { gold: Math.round(120 * d.aiStart), alive: true, units: [], plan: [] };
    for (const [cls, p] of [['sword', 22], ['sword', 16], ['spear', 12]]) ai.units.push({ id: st.nextId++, cls, power: Math.round(p * d.aiStart), base: Math.round(p * d.aiStart), wins: 0, rank: 0, at: cap, atk: null, from: cap });
    const second = st.terr.find((t) => t.owner === k && t.id !== cap);
    if (second) ai.units.push({ id: st.nextId++, cls: 'spear', power: Math.round(10 * d.aiStart), base: Math.round(10 * d.aiStart), wins: 0, rank: 0, at: second.id, atk: null, from: second.id });
    st.ai[k] = ai;
  }
  st.mercs.push(makeMerc(st, 'militia', 6, PLAYER_CAPITAL));
  st.mercs.push(makeMerc(st, 'spear', 9, 1));
  for (const job of ['farmer', 'farmer', 'farmer', 'spy']) st.people.push(makePerson(st, job, null));
  // 군주와 왕조 유산의 시작 선물
  const gifts = [LORD[st.lord].start, ...LEGACY.filter((l) => l.start && st.legacy[l.id]).map((l) => l.start(st.legacy[l.id]))];
  for (const g of gifts) {
    st.gold += g.gold || 0; st.food += g.food || 0;
    if (g.merc) st.mercs.push(makeMerc(st, g.merc[0], g.merc[1], PLAYER_CAPITAL));
    for (let i = 0; i < (g.guards || 0); i++) st.mercs.push(makeMerc(st, 'sword', 12, PLAYER_CAPITAL));
    if (g.person) st.people.push(makePerson(st, g.person, null));
    st.drafts += g.draft || 0;
  }
  startTurn(st);
  st.history.push({ turn: 0, worth: netWorth(st), terr: ownedBy(st, 'P').length, power: armyPower(st) });
  return st;
}

// 군주 레벨·칙령·기세·알현·과제의 첫 상태
const freshRule = () => ({ m: {}, level: 1, fame: 0, edicts: [], drafts: 0, draft: null, redraws: 0, streak: 0, tactic: {}, drum: 0,
  visit: null, gift: null, calls: 0, quests: [], deeds: [] });
// 예전 저장(v4)을 지금 규칙으로 옮긴다
export function migrate(s) {
  if (!s || s.v === SAVE_VERSION) return s;
  if (s.v !== 4) return null;
  s.stats = { defended: 0, hired: 0, specials: 0, upgraded: 0, tradeGain: 0, visits: 0, quests: 0, rankups: 0, drums: 0, miracles: 0, bestStreak: 0, ...s.stats };
  Object.assign(s, { ...freshRule(), lord: 'lion', legacy: {}, fate: null, day: null, v: SAVE_VERSION });
  for (const u of [...s.mercs, ...RIVALS.flatMap((k) => s.ai[k].units)]) { u.base = u.power; u.wins = u.wins || 0; u.rank = 0; }
  remod(s);
  fillQuests(s);
  return s;
}

// 효과 합계 st.m = 군주 + 칙령 + 왕조 유산 + 오늘의 규칙. 바뀔 때마다 다시 센다
function remod(st) {
  const m = {};
  const add = (fx) => { for (const [k, v] of Object.entries(fx || {})) m[k] = (m[k] || 0) + v; };
  add(LORD[st.lord].fx);
  for (const id of st.edicts) add(EDICT[id].fx);
  for (const l of LEGACY) if (l.fx && st.legacy[l.id]) add(l.fx(st.legacy[l.id]));
  if (st.fate) add(FATE[st.fate].fx);
  for (const k of Object.keys(m)) m[k] = +m[k].toFixed(4);
  st.m = m;
}
const mod = (st, k) => st.m[k] || 0;

// 지금 거느린 용병과 겹치지 않는 이름 (난수는 늘 한 번만 쓴다)
function freeName(st, names) {
  const at = names.indexOf(pick(st, names)), used = new Set((st.mercs || []).map((m) => m.name));
  for (let i = 0; i < names.length; i++) { const n = names[(at + i) % names.length]; if (!used.has(n)) return n; }
  return names[at];
}
// 같은 날 지원자끼리도 이름이 겹치지 않게
function distinct(st, offers) {
  const used = new Set((st.mercs || []).map((m) => m.name));
  for (const o of offers) { if (!o.sold && used.has(o.name)) o.name = MERC_NAMES.find((n) => !used.has(n)) || o.name; used.add(o.name); }
}
function makePerson(st, job, talent, name) {
  return { id: st.nextId++, job, talent, name: name || pick(st, PEOPLE_NAMES), day: st.turn };
}

function makeMerc(st, cls, power, at) {
  return { id: st.nextId++, cls, name: freeName(st, MERC_NAMES), power, base: power, at, atk: null, dest: null, wins: 0, rank: 0 };
}

// ── 조회 ─────────────────────────────────────────────────────────
export const ownedBy = (st, k) => st.terr.filter((t) => t.owner === k);
export const armyPower = (st) => sum(st.mercs, (m) => m.power);
export const landIncome = (st, k = 'P') => sum(ownedBy(st, k), (t) => LEVELS[t.level].income);
// 하루 세금 = (영지 세금 + 백성 수 × 2) × 민심 배율. 적국은 영지 세금만
export const moodTier = (mood) => MOOD_TAX.find((r) => mood >= r.min);
export const income = (st, k = 'P') => (k === 'P' ? Math.round((landIncome(st, 'P') + st.people.length * RULES.peopleTax) * moodTier(st.mood).mult * (1 + mod(st, 'income'))) : landIncome(st, k));

// ── 성안 살림 조회 ───────────────────────────────────────────────
export const jobCount = (st, job) => st.people.filter((p) => p.job === job).length;
export const hasTalent = (st, id) => st.people.some((p) => p.talent === id);
export const capOf = (st, id) => BUILDING[id].cap[st.build[id] - 1];
export const houseCap = (st) => capOf(st, 'house') + mod(st, 'house');
export const barracksCap = (st) => mod(st, 'barracks') + capOf(st, 'barracks') + RULES.barracksPerLand * ownedBy(st, 'P').length;
export const slotCap = (st, job) => capOf(st, JOB[job].building);
export const spyCount = (st) => jobCount(st, 'spy');
export const spyPower = (st) => spyCount(st) + mod(st, 'spies'); // 칙령·군주의 덤까지 친 밀정 수
export const spyTier = (st) => SPY_TABLE.find((r) => spyPower(st) >= r.min);
export const population = (st) => st.people.length + st.mercs.length;
export function foodMade(st) {
  const farmers = st.people.filter((p) => p.job === 'farmer');
  const water = farmers.some((p) => p.talent === 'irrigate');
  let n = 0;
  for (const f of farmers) n += (f.talent === 'bounty' ? 8 : JOB.farmer.food) + (water && f.talent !== 'irrigate' ? 1 : 0);
  return (st.famine > 0 ? Math.floor(n / 2) : n) + mod(st, 'food');
}
export const foodEaten = (st) => population(st) * RULES.eat;
export const foodNet = (st) => foodMade(st) - foodEaten(st);
export function priestMood(st) {
  return Math.min(RULES.priestMoodMax, sum(st.people.filter((p) => p.job === 'priest'), (p) => (p.talent === 'preacher' ? 3 : 1)));
}
export function plagueRisk(st) {
  const r = Math.max(RULES.plagueMin, RULES.plagueDeath - RULES.priestCure * jobCount(st, 'priest'));
  return (hasTalent(st, 'healer') ? r / 2 : r) * (1 - Math.min(0.8, mod(st, 'plague')));
}
// 식량 사고팔기: 밀 시세를 따른다 (밀 한 자루 = 식량 5)
export const foodBuyPrice = (st) => buyPrice(st, 'wheat') / RULES.foodPerWheat;
export const foodSellPrice = (st) => sellPrice(st, 'wheat') / RULES.foodPerWheat;
export const spreadOf = (st) => RULES.spread * Math.max(0.25, 1 - mod(st, 'spread'));
export const buyPrice = (st, id) => Math.max(1, Math.round(st.prices[id] * (1 + spreadOf(st))));
export const sellPrice = (st, id) => Math.max(1, Math.floor(st.prices[id] * (1 - spreadOf(st))));
export const invValue = (st) => sum(Object.entries(st.inv), ([id, h]) => h.qty * sellPrice(st, id));
export const netWorth = (st) => st.gold + invValue(st);
export const placeOf = (m) => (m.dest != null ? m.dest : m.at); // 이번 턴 이동 뒤 머물 곳

// 공격 출발지: 목표와 맞닿은 내 군집 중 레벨이 가장 높은 곳 (그 군집의 기본 공격력이 더해진다)
export function attackSource(st, owner, target) {
  let best = -1;
  for (const n of ADJ[target]) {
    const t = st.terr[n];
    if (t.owner === owner && (best < 0 || t.level > st.terr[best].level)) best = n;
  }
  return best;
}

export function baseDefense(st, tid) {
  const t = st.terr[tid];
  return LEVELS[t.level].def * (t.owner === 'N' ? neutralMult(st.turn) : 1);
}

// ── 기술 계산 ────────────────────────────────────────────────────
export const fxOf = (u) => skillOf(u.cls)?.fx || {};
const maxFx = (units, key) => units.reduce((m, u) => Math.max(m, fxOf(u)[key] || 0), 0);
// 정벌대 한 명의 실제 공격력 (자기 기술 + 함께 가는 동료의 지휘)
export function attackPowerOf(u, units) {
  const f = fxOf(u);
  let mul = 1 + (f.selfAtk || 0);
  if (f.squad && units.length >= f.squad[0]) mul += f.squad[1];
  let lead = 0;
  for (const v of units) if (v !== u) lead = Math.max(lead, fxOf(v).lead || 0);
  return u.power * (mul + lead);
}
export const attackPowerSum = (units) => sum(units, (u) => attackPowerOf(u, units));
export function defensePowerOf(u, units) {
  return u.power * (1 + (fxOf(u).selfDef || 0) + maxFx(units, 'aura'));
}
export const defensePowerSum = (units) => sum(units, (u) => defensePowerOf(u, units));
export const survives = (u) => !!fxOf(u).survive;

// 군집을 지키는 병력 (정벌 나가는 병력 제외, 이번 턴 이동해 오는 병력 포함)
export function defenders(st, tid) {
  const t = st.terr[tid];
  if (t.owner === 'P') return st.mercs.filter((m) => placeOf(m) === tid && m.atk == null);
  if (st.ai[t.owner]) return st.ai[t.owner].units.filter((u) => u.at === tid && u.atk == null);
  return [];
}
// 주둔 병력 = 방어 기술까지 더한 실제 방어력. 적국 것은 화면에 그대로 보여 주지 않는다.
export const garrison = (st, tid) => Math.round(defensePowerSum(defenders(st, tid)));

// 정벌대가 출발하는 곳: 정벌대가 서 있는 내 군집 중 레벨이 가장 높은 곳 (그 군집의 기본 공격력이 더해진다)
const unitPlace = (owner, u) => (owner === 'P' ? u.at : u.from ?? u.at);
export function attackOrigin(st, owner, units) {
  let best = -1;
  for (const u of units) {
    const at = unitPlace(owner, u);
    if (st.terr[at].owner !== owner) continue;
    if (best < 0 || st.terr[at].level > st.terr[best].level) best = at;
  }
  return best;
}
// 전투 수치: 공격력·방어력 (기술 포함)
// 내 출정에만 붙는 배율: 칙령·기세·작전·북. 적국 영지와 자유 부족은 따로 더 붙을 수 있다
export const steamPower = (st) => Math.min(STEAM_MAX, st.streak) * (STEAM_POW + mod(st, 'steam'));
export const tacticOf = (st, T) => TACTIC[st.tactic[T]] || TACTIC.front;
export function attackMods(st, T) {
  const foe = st.terr[T].owner;
  const t = tacticOf(st, T);
  const parts = [['칙령', mod(st, 'atk') + (foe === 'N' ? mod(st, 'neutral') : mod(st, 'siege'))], ['기세', steamPower(st)],
    ['작전', t.id === 'careful' && mod(st, 'careful') ? 0 : t.mul - 1], ['북', DRUM[st.drum] || 0]].filter(([, v]) => Math.abs(v) > 1e-9);
  return { parts, mul: parts.reduce((m, [, v]) => m * (1 + v), 1) };
}
export const defenseMul = (st, tid) => (st.terr[tid].owner === 'P' ? 1 + mod(st, 'def') : 1);
export function battleNumbers(st, att, T, units) {
  const src = attackOrigin(st, att, units);
  const base = src >= 0 ? LEVELS[st.terr[src].level].atk : 0;
  const wall = maxFx(units, 'wall'), fear = maxFx(units, 'fear');
  const defs = defenders(st, T);
  const gar = defensePowerSum(defs) * (1 - fear);
  return { src: src >= 0 ? src : unitPlace(att, units[0]), base, wall, fear, defs, a: (base + attackPowerSum(units)) * (att === 'P' ? attackMods(st, T).mul : 1), gar, d: (baseDefense(st, T) * (1 - wall) + gar) * defenseMul(st, T) };
}
export const defensePower = (st, tid) => (baseDefense(st, tid) + garrison(st, tid)) * defenseMul(st, tid);

// 플레이어가 아는 만큼의 방어력: known(정확) / range(범위) / feel(느낌) / hidden(모름)
export function knownDefense(st, tid) {
  const t = st.terr[tid];
  const base = baseDefense(st, tid);
  if (t.owner === 'P' || t.owner === 'N') return { kind: 'known', base, lo: base + garrison(st, tid), hi: base + garrison(st, tid) };
  const g = st.intel.turn === st.turn ? st.intel.g[tid] : null;
  if (!g) return { kind: 'hidden', base, lo: base, hi: null };
  if (g.kind === 'exact') return { kind: 'known', base, lo: base + g.lo, hi: base + g.lo };
  if (g.kind === 'range') return { kind: 'range', base, lo: base + g.lo, hi: base + g.hi };
  return { kind: 'feel', base, lo: base, hi: null, label: g.label };
}

export function attackPreview(st, target) {
  const units = st.mercs.filter((m) => m.atk === target);
  const src = units.length ? attackOrigin(st, 'P', units) : attackSource(st, 'P', target);
  const base = src >= 0 ? LEVELS[st.terr[src].level].atk : 0;
  const raw = sum(units, (m) => m.power);
  const mods = attackMods(st, target);
  const plain = units.length ? base + attackPowerSum(units) : 0;
  const a = plain * mods.mul;
  const wall = maxFx(units, 'wall'), fear = maxFx(units, 'fear');
  const k = knownDefense(st, target);
  const dOf = (v) => k.base * (1 - wall) + (v - k.base) * (1 - fear);
  const lo = dOf(k.lo), hi = k.hi == null ? null : dOf(k.hi);
  return { src, base, units, raw, a, plain, mods, tactic: tacticOf(st, target).id, wall, fear, def: k, dLo: lo, dHi: hi, pBest: winProb(a, lo), pWorst: hi == null ? null : winProb(a, hi) };
}

// ── 턴 시작: 사건 뽑기 → 적국 준비 → 상인 도착 ─────────────────────
export function startTurn(st) {
  st.turn += 1;
  st.phase = 'trade';
  st.builtToday = false;
  // 어제 밀정이 말한 조짐이 오늘 닥친다
  for (const k of st.omen.plague) if (k === 'P' || st.ai[k]?.alive) st.plague[k] = RULES.plagueDays;
  if (st.omen.famine) st.famine = RULES.famineDays;
  st.omen = rollOmen(st, st.turn + 1);
  st.pending = drawEvents(st);
  for (const k of RIVALS) if (st.ai[k].alive) aiPrepare(st, k);
  st.market = makeMarket(st);
  st.reports = makeReports(st);
  st.market.people = makePeopleOffers(st); // 오늘 밀정 보고(역병 조짐 등)를 보고 찾아온다
  st.calls = 0; st.drum = 0; st.tactic = {};
  fillQuests(st);
  st.visit = drawVisit(st);
  // 성안 어딘가에 떨어진 금화 주머니 (이틀에 하루쯤, 누르면 줍는다)
  st.gift = st.turn > 1 && rnd(st) < 0.55 ? { gold: round5(8 * visitScale(st)), at: ri(st, 0, 7) } : null;
  if (!st.draft && st.drafts > 0) drawDraft(st);
}

// ── 명성과 칙령 ──────────────────────────────────────────────────
export function gainFame(st, n) {
  if (n <= 0) return 0;
  st.fame += n;
  let up = 0;
  while (st.fame >= fameNeed(st.level)) { st.fame -= fameNeed(st.level); st.level += 1; st.drafts += 1; up++; }
  if (up && !st.draft) drawDraft(st);
  return up;
}
const edictCount = (st, id) => st.edicts.filter((x) => x === id).length;
function drawDraft(st) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const pool = EDICTS.filter((e) => edictCount(st, e.id) < e.max && !out.includes(e.id));
    if (!pool.length) break;
    const w = (e) => TIER_WEIGHT[e.tier] / EDICTS.filter((x) => x.tier === e.tier).length * (e.tier === 'l' ? 1 + st.level * 0.12 : 1);
    let r = rnd(st) * sum(pool, w), c = pool[pool.length - 1];
    for (const e of pool) { r -= w(e); if (r < 0) { c = e; break; } }
    out.push(c.id);
  }
  st.draft = out.length ? out : null;
  st.redraws = mod(st, 'redraw');
  if (!st.draft) st.drafts = 0;
}
export function redrawEdicts(st) {
  if (!st.draft || st.redraws < 1) return fail('다시 뽑을 수 없습니다');
  const left = st.redraws - 1;
  drawDraft(st); st.redraws = left;
  return { ok: true };
}
export function pickEdict(st, i) {
  const id = st.draft?.[i];
  if (!id) return fail('고를 칙령이 없습니다');
  st.edicts.push(id); st.draft = null; st.drafts = Math.max(0, st.drafts - 1);
  remod(st);
  const res = { ok: true, id };
  if (EDICT[id].now?.merc) res.merc = giveMerc(st, EDICT[id].now.merc);
  if (st.drafts > 0) drawDraft(st);
  return res;
}
// 알현·칙령으로 얻는 용병은 병영이 꽉 차 있어도 합류한다
function giveMerc(st, kind) {
  const pool = MERC_CLASSES.filter((c) => !c.legend && !!c.special === (kind === 'special') && c.unlock <= st.turn + 1);
  const o = offerOf(st, kind === 'special' ? pick(st, pool) : pool[Math.max(0, pool.length - 1 - Math.floor(rnd(st) * 3))], st.turn);
  const m = makeMerc(st, o.cls, Math.round(o.power * (1 + mod(st, 'recruit'))), PLAYER_CAPITAL);
  m.fresh = true;
  st.mercs.push(m);
  return m;
}

// ── 알현 ─────────────────────────────────────────────────────────
export const visitScale = (st) => 1 + 0.05 * (st.turn - 1);
const round5 = (v) => Math.sign(v) * Math.max(5, Math.round(Math.abs(v) / 5) * 5);
export const visitGold = (st, g) => round5(g * visitScale(st));
function drawVisit(st) {
  if (st.turn < 2 || rnd(st) >= VISIT_CHANCE) return null;
  const seen = st.lastVisits || [];
  const alive = RIVALS.filter((k) => st.ai[k].alive);
  const pool = VISITS.filter((v) => !seen.includes(v.id) && (!v.foe || (alive.length && st.turn > 3)));
  if (!pool.length) return null;
  const v = pick(st, pool);
  st.lastVisits = [...seen, v.id].slice(-7);
  // 사절은 오늘 밤 나를 노리는 나라에서 온다 (없으면 아무 나라)
  const plotting = alive.filter((k) => st.ai[k].plan.some((p) => st.terr[p.target].owner === 'P'));
  return { id: v.id, foe: v.foe ? pick(st, plotting.length ? plotting : alive) : null, done: false, pick: -1, say: null, gain: null };
}
// 고를 수 없는 까닭 (고를 수 있으면 null)
export function visitBlock(st, i) {
  const o = VISIT[st.visit?.id]?.o[i];
  if (!o) return '없는 선택입니다';
  if (o.cost?.gold && visitGold(st, o.cost.gold) > st.gold) return '금화가 모자랍니다';
  if (o.cost?.food && o.cost.food > st.food) return '식량이 모자랍니다';
  if (o.out.some((x) => x.person)) {
    const job = o.out.find((x) => x.person).person;
    if (st.people.length >= houseCap(st)) return '민가에 빈자리가 없습니다';
    if (jobCount(st, job) >= slotCap(st, job)) return `${BUILDING[JOB[job].building].name}에 빈자리가 없습니다`;
  }
  return null;
}
export function answerVisit(st, i) {
  const V = st.visit;
  if (!V || V.done || st.phase !== 'trade') return fail('기다리는 손님이 없습니다');
  const why = visitBlock(st, i);
  if (why) return fail(why);
  const o = VISIT[V.id].o[i];
  if (o.cost?.gold) st.gold -= visitGold(st, o.cost.gold);
  if (o.cost?.food) st.food -= o.cost.food;
  let r = rnd(st), out = o.out[o.out.length - 1];
  for (const x of o.out) { r -= x.p; if (r < 0) { out = x; break; } }
  const gain = [];
  if (out.gold) { const g = visitGold(st, out.gold), d = g < 0 ? -Math.min(st.gold, -g) : g; st.gold += d; gain.push(['gold', d]); }
  if (out.food) { const f = Math.max(-st.food, Math.min(RULES.foodMax - st.food, out.food)); st.food += f; gain.push(['food', f]); }
  if (out.mood) { const a = st.mood; st.mood = Math.max(0, Math.min(100, st.mood + out.mood)); gain.push(['mood', st.mood - a]); }
  if (out.steam) { st.streak = Math.min(STEAM_MAX, st.streak + out.steam); gain.push(['steam', out.steam]); }
  if (out.person) { const p = makePerson(st, out.person, null); st.people.push(p); gain.push(['person', p.name, p.job]); }
  if (out.merc) { const m = giveMerc(st, out.merc); gain.push(['merc', m.name, m.cls, m.power]); }
  if (out.item) { addInv(st, out.item[0], out.item[1], 0); gain.push(['item', out.item[0], out.item[1]]); }
  if (out.best) {
    const m = [...st.mercs].sort((a, b) => b.power - a.power)[0];
    if (m) { m.base = Math.round((m.base ?? m.power) * (1 + out.best)); m.power = Math.round(m.base * RANKS[m.rank || 0].mul); gain.push(['best', m.name, m.power]); }
  }
  if (out.train) { for (const m of st.mercs) addWins(st, m, out.train); gain.push(['train', st.mercs.length]); }
  if (out.truce) { const ai = st.ai[V.foe]; for (const u of ai.units) u.atk = null; ai.plan = []; st.intel.plans = st.intel.plans.filter((p) => p.k !== V.foe); gain.push(['truce', V.foe]); }
  if (out.reveal) { let n = 0; for (const t of st.terr) if (RIVALS.includes(t.owner) && ADJ[t.id].some((x) => st.terr[x].owner === 'P')) { st.intel.g[t.id] = { kind: 'exact', lo: garrison(st, t.id) }; n++; } gain.push(['reveal', n]); }
  const fame = (out.fame || 0) + FAME.visit;
  gain.push(['fame', fame]);
  V.done = true; V.pick = i; V.say = out.say; V.gain = gain;
  st.stats.visits += 1;
  const up = gainFame(st, fame);
  return { ok: true, say: out.say, gain, up };
}

export function takeGift(st) {
  if (st.phase !== 'trade' || !st.gift) return fail('주울 것이 없습니다');
  const g = st.gift.gold; st.gold += g; st.gift = null;
  return { ok: true, gold: g };
}

// ── 왕실 과제 ────────────────────────────────────────────────────
const E_VIEW = { ownedBy: (st, k) => ownedBy(st, k), armyPower: (st) => armyPower(st) };
export function questProgress(st, q) {
  const Q = QUEST[q.id];
  const v = Q.kind === 'count' ? st.stats[Q.stat] - q.from : Q.val(st, E_VIEW);
  return { now: Math.max(0, Math.min(q.goal, Math.floor(v))), goal: q.goal, done: v >= q.goal };
}
function newQuest(st) {
  const busy = new Set([...st.quests.map((q) => q.id), ...(st.lastQuests || [])]);
  const pool = QUESTS.filter((Q) => !busy.has(Q.id) && (!Q.from || st.turn >= Q.from) && (!Q.ok || Q.ok(st)) && !(Q.kind === 'have' && Q.max && Q.val(st, E_VIEW) >= Q.max));
  if (!pool.length) return null;
  const Q = pick(st, pool);
  const cur = Q.kind === 'have' ? Q.val(st, E_VIEW) : 0;
  let goal = Q.goal(st.turn, cur);
  if (Q.max) goal = Math.min(Q.max, goal);
  return { id: Q.id, goal, from: Q.kind === 'count' ? st.stats[Q.stat] : 0, gold: round5(Q.gold * (1 + 0.04 * (st.turn - 1))), fame: Q.fame };
}
function fillQuests(st) {
  while (st.quests.length < QUEST_SLOTS) { const q = newQuest(st); if (!q) break; st.quests.push(q); }
}
export function claimQuest(st, i) {
  const q = st.quests[i];
  if (!q || !questProgress(st, q).done) return fail('아직 이루지 못한 과제입니다');
  st.quests.splice(i, 1);
  st.lastQuests = [...(st.lastQuests || []), q.id].slice(-4);
  st.gold += q.gold; st.stats.quests += 1;
  const up = gainFame(st, q.fame);
  return { ok: true, q, up };
}

// ── 지원자 다시 부르기 (용병 자리만, 부를 때마다 비싸진다) ────────────
export const callCost = (st) => Math.max(5, Math.round((12 * (1 + 0.06 * (st.turn - 1)) * 1.7 ** st.calls * (1 - Math.min(0.8, mod(st, 'reroll')))) / 1));
export function callMercs(st) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  if (st.market.hired >= RULES.mercLimit) return fail('오늘은 더 모집할 수 없습니다');
  const cost = callCost(st);
  if (cost > st.gold) return fail('금화가 모자랍니다');
  st.gold -= cost; st.calls += 1;
  const mer = MERCHANTS.find((m) => m.id === st.market.merchant);
  st.market.mercs = st.market.mercs.map((o) => (o.sold ? o : { ...tuneOffer(st, makeOffer(st, mer, st.turn, mod(st, 'star'))), sold: false }));
  distinct(st, st.market.mercs);
  return { ok: true, cost, star: st.market.mercs.some((o) => o.special && !o.sold) };
}
// 칙령·군주 효과를 지원자에게 입힌다 (다음 날 명단을 정할 때가 아니라 오늘 찾아왔을 때)
function tuneOffer(st, o) {
  return { ...o, power: Math.round(o.power * (1 + mod(st, 'recruit'))), price: Math.max(5, Math.round(o.price * Math.max(0.4, 1 - mod(st, 'hire')))) };
}

// ── 계급: 이긴 싸움이 쌓이면 전투력이 오른다 ─────────────────────────
function addWins(st, u, n, rep) {
  u.wins = (u.wins || 0) + n;
  if (u.base == null) u.base = u.power;
  let r = u.rank || 0;
  while (r + 1 < RANKS.length && u.wins >= RANKS[r + 1].wins) r++;
  if (r === (u.rank || 0)) return;
  u.rank = r;
  const before = u.power;
  u.power = Math.round(u.base * RANKS[r].mul);
  if (st.mercs.includes(u)) { st.stats.rankups += 1; if (rep) rep.ranks.push({ name: u.name, cls: u.cls, rank: r, from: before, to: u.power }); }
}

// 내일의 역병·흉년을 하루 앞서 정해 둔다 (밀정 보고 '나라 조짐'이 미리 알려 줄 수 있도록)
function rollOmen(st, day) {
  const o = { plague: [], famine: false };
  if (day < RULES.plagueFrom) return o;
  for (const k of ['P', ...RIVALS]) {
    if (k !== 'P' && !st.ai[k].alive) continue;
    if (st.plague[k] > 1) continue; // 이미 앓는 중이면 새로 들지 않는다
    if (rnd(st) < RULES.plagueChance) o.plague.push(k);
  }
  if (st.famine <= 1 && rnd(st) < RULES.famineChance) o.famine = true;
  return o;
}

function drawEvents(st) {
  const r = rnd(st);
  const n = r < 0.08 ? 0 : r < 0.55 ? 1 : 2;
  const last = new Set(st.lastEvents || []);
  const chosen = [];
  let guard = 0;
  while (chosen.length < n && guard++ < 50) {
    const ev = pick(st, EVENTS);
    if (last.has(ev.id) || chosen.includes(ev.id)) continue;
    const clash = chosen.some((c) => Object.keys(EVENT[c].fx).some((k) => k in ev.fx && Math.sign(ev.fx[k]) !== Math.sign(EVENT[c].fx[k])));
    if (!clash) chosen.push(ev.id);
  }
  return chosen;
}

// 다음 날 상인과 용병은 미리 정해 둔다 (특수 용병 소문 보고가 진짜 정보를 말할 수 있도록)
function planNext(st, turn) {
  const mer = pick(st, MERCHANTS.filter((m) => m.id !== st.lastMerchant));
  const mercs = [];
  for (let i = 0; i < RULES.mercOffers; i++) mercs.push(makeOffer(st, mer, turn, mod(st, 'star')));
  distinct(st, mercs);
  mercs.sort((a, b) => a.power - b.power);
  return { turn, merchant: mer.id, mercs };
}

function makeMarket(st) {
  const plan = st.next && st.next.turn === st.turn ? st.next : planNext(st, st.turn);
  const mer = MERCHANTS.find((m) => m.id === plan.merchant);
  st.lastMerchant = mer.id;
  st.next = planNext(st, st.turn + 1);
  const stock = {};
  for (const g of GOODS) {
    stock[g.id] = Math.max(3, Math.round(g.stock * (1 + RULES.stockGrow * (st.turn - 1)) * (0.8 + rnd(st) * 0.4) * (mer.stockBonus || 1)));
  }
  const lots = [];
  const lotTries = rnd(st) < 0.18 ? 2 : 1;
  for (let i = 0; i < lotTries; i++) {
    if (rnd(st) >= RULES.lotChance * mer.lot) continue;
    const pool = mer.bias && rnd(st) < 0.65 ? SPECIALS.filter((s) => s.cat === mer.bias) : SPECIALS;
    const it = pick(st, pool);
    if (lots.some((l) => l.id === it.id)) continue;
    lots.push({ id: it.id, qty: ri(st, 1, 3), price: Math.round(st.prices[it.id] * (0.86 + rnd(st) * 0.26)) });
  }
  return { merchant: mer.id, stock, lots, hired: 0, mercs: plan.mercs.map((o) => ({ ...tuneOffer(st, o), sold: false })), people: [] };
}

function offerOf(st, cls, turn) {
  const power = Math.round(ri(st, cls.min, cls.max) * (1 + RULES.mercGrow * (turn - 1)));
  const mult = Math.min(1.75, Math.max(0.55, Math.exp(gauss(st) * 0.3)));
  const price = Math.max(5, Math.round(power * RULES.mercPPP * mult * (cls.special ? RULES.specialPrice : 1)));
  return { cls: cls.id, name: freeName(st, MERC_NAMES), power, price, special: !!cls.special, legend: !!cls.legend };
}
// 매물 한 명: 20% 확률로 특수 용병 (전설은 그 자리에 5턴부터 가끔)
function makeOffer(st, mer, turn, star = 0) {
  const special = rnd(st) < RULES.specialChance + star;
  if (special && turn >= 5 && rnd(st) < RULES.legendChance) return offerOf(st, pick(st, MERC_CLASSES.filter((c) => c.legend)), turn);
  const open = MERC_CLASSES.filter((c) => !c.legend && !!c.special === special && c.unlock <= turn);
  let cls;
  if (special && mer.mercBias && MERC[mer.mercBias].unlock <= turn && rnd(st) < 0.5) cls = MERC[mer.mercBias];
  else {
    const weights = open.map((c, i) => (i >= open.length - 3 ? 2 : 1));
    let r = rnd(st) * sum(weights, (w) => w);
    cls = open[open.length - 1];
    for (let i = 0; i < open.length; i++) { r -= weights[i]; if (r < 0) { cls = open[i]; break; } }
  }
  return offerOf(st, cls, turn);
}

// ── 거래 단계 행동 ────────────────────────────────────────────────
// ── 백성 지원자: 첫 자리는 성의 형편을 보고, 나머지는 무작위 ─────────
export function neededJob(st) {
  if (st.food < foodEaten(st) * 3 || foodNet(st) < 0) return { job: 'farmer', why: '식량이 모자라 찾아왔습니다' };
  const plagueNews = st.plague.P > 0 || (st.reports || []).some((r) => r.topic === 'omen' && r.warn);
  if (plagueNews || st.mood < 40) return { job: 'priest', why: plagueNews ? '역병 소식을 듣고 찾아왔습니다' : '민심이 흉흉해 찾아왔습니다' };
  if (!spyCount(st)) return { job: 'spy', why: '밀정이 없다는 말을 듣고 찾아왔습니다' };
  return null;
}
function randomJob(st) {
  let r = rnd(st);
  for (const [job, w] of JOB_RANDOM) { r -= w; if (r < 0) return job; }
  return 'farmer';
}
function makePeopleOffers(st) {
  const out = [];
  const need = neededJob(st);
  for (let i = 0; i < RULES.peopleOffers; i++) {
    const job = i === 0 && need ? need.job : randomJob(st);
    const talent = rnd(st) < RULES.talentChance ? pick(st, TALENTS.filter((t) => t.job === job)).id : null;
    const price = Math.round(JOB[job].price * (talent ? RULES.talentPrice : 1));
    out.push({ job, talent, name: pick(st, PEOPLE_NAMES), price, why: i === 0 && need ? need.why : null, sold: false });
  }
  return out;
}

const fail = (msg) => ({ ok: false, msg });
function addInv(st, id, qty, cost) {
  const h = st.inv[id] || (st.inv[id] = { qty: 0, cost: 0 });
  h.qty += qty; h.cost += cost;
}

export function buyGood(st, id, qty) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  qty = Math.floor(qty);
  const left = st.market.stock[id] ?? 0;
  if (qty <= 0) return fail('수량을 정하세요');
  if (qty > left) return fail('상인 재고가 모자랍니다');
  const cost = buyPrice(st, id) * qty;
  if (cost > st.gold) return fail('금화가 모자랍니다');
  st.gold -= cost; st.market.stock[id] = left - qty;
  addInv(st, id, qty, cost);
  return { ok: true, cost };
}

export function buyLot(st, idx, qty) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  const lot = st.market.lots[idx];
  qty = Math.floor(qty);
  if (!lot || qty <= 0 || qty > lot.qty) return fail('남은 매물이 없습니다');
  const cost = lot.price * qty;
  if (cost > st.gold) return fail('금화가 모자랍니다');
  st.gold -= cost; lot.qty -= qty;
  addInv(st, lot.id, qty, cost);
  return { ok: true, cost };
}

export function sell(st, id, qty) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  const h = st.inv[id];
  qty = Math.floor(qty);
  if (!h || qty <= 0 || qty > h.qty) return fail('가진 수량이 모자랍니다');
  const revenue = sellPrice(st, id) * qty;
  const basis = (h.cost * qty) / h.qty;
  h.qty -= qty; h.cost -= basis;
  if (h.qty <= 0) delete st.inv[id];
  st.gold += revenue;
  st.stats.tradePL += revenue - basis;
  if (!ITEM[id].loot) st.stats.tradeGain += Math.max(0, revenue - basis);
  if (ITEM[id].loot) st.stats.lootSold += revenue;
  if (!ITEM[id].loot && st.market.stock[id] != null) st.market.stock[id] += qty; // 판 물건은 상인 재고로
  return { ok: true, revenue, pl: revenue - basis };
}

// 백성 모집: 민가에 빈자리가 있고, 그 직업의 건물에 자리가 있어야 한다
export function canHirePerson(st, o) {
  if (!o || o.sold) return '이미 모집한 지원자입니다';
  if (st.people.length >= houseCap(st)) return `민가가 꽉 찼습니다 (백성 ${houseCap(st)}명). 민가를 올리세요`;
  if (jobCount(st, o.job) >= slotCap(st, o.job)) return `${BUILDING[JOB[o.job].building].name}에 빈자리가 없습니다. 건물을 올리세요`;
  if (o.price > st.gold) return '금화가 모자랍니다';
  return null;
}
export function hirePerson(st, idx) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  const o = st.market.people[idx];
  const why = canHirePerson(st, o);
  if (why) return fail(why);
  st.gold -= o.price; o.sold = true; st.stats.spentPeople += o.price;
  const p = makePerson(st, o.job, o.talent, o.name);
  st.people.push(p);
  return { ok: true, person: p };
}

// 건물 올리기: 하루에 하나만
export function upgradeCost(st, id) { const lv = st.build[id]; return lv >= 3 ? null : Math.round(BUILDING[id].cost[lv] * (1 - mod(st, 'build'))); }
export function upgrade(st, id) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  if (!BUILDING[id]) return fail('없는 건물입니다');
  if (st.builtToday) return fail('건물은 하루에 하나만 올릴 수 있습니다');
  const cost = upgradeCost(st, id);
  if (cost == null) return fail('이미 가장 높은 레벨입니다');
  if (cost > st.gold) return fail('금화가 모자랍니다');
  st.gold -= cost; st.build[id] += 1; st.builtToday = true; st.stats.upgraded += 1;
  return { ok: true, level: st.build[id] };
}

// 식량 사고팔기
export function buyFood(st, qty) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  qty = Math.min(qty, RULES.foodMax - st.food);
  if (qty < 1) return fail('식량 창고가 가득 찼습니다');
  const cost = Math.ceil(qty * foodBuyPrice(st));
  if (cost > st.gold) return fail('금화가 모자랍니다');
  st.gold -= cost; st.food += qty;
  return { ok: true, cost, qty };
}
export function sellFood(st, qty) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  qty = Math.min(qty, st.food);
  if (qty < 1) return fail('팔 식량이 없습니다');
  const revenue = Math.floor(qty * foodSellPrice(st));
  st.gold += revenue; st.food -= qty;
  return { ok: true, revenue, qty };
}

// ── 밀정 보고: 낮이 밝을 때 밀정 수만큼 소식이 온다 ──────────────────
function makeReports(st) {
  const tier = spyTier(st);
  const g = gradeOf(tier.grade);
  const spies = spyCount(st);
  const keen = hasTalent(st, 'keen'), shadow = hasTalent(st, 'shadow');
  st.intel = { turn: st.turn, g: {}, plans: [] };
  const threats = [];
  for (const k of RIVALS) for (const p of st.ai[k].plan) if (st.terr[p.target].owner === 'P') threats.push({ k, target: p.target });
  const topics = [];
  if (spies >= 1 && threats.length) topics.push('enemy');
  const rest = shuffle(st, REPORT_TOPICS.map((t) => t.id).filter((id) => !topics.includes(id) && (id !== 'omen' || st.turn + 1 >= RULES.plagueFrom)));
  while (topics.length < tier.n && rest.length) topics.push(rest.shift());
  const out = topics.map((topic, i) => {
    const sure = keen && i === 0;
    const gg = sure ? { ...g, trust: 1 } : g;
    const r = topic === 'market' ? rumorMarket(st, gg) : topic === 'enemy' ? reportEnemy(st, gg, threats, shadow) : topic === 'merc' ? rumorMerc(st, gg) : reportOmen(st, gg);
    return { topic, grade: g.id, sure, lines: r.lines, truth: r.truth, warn: !!r.warn, result: null };
  });
  st.stats.reports += out.length;
  for (const r of out) st.notebook.push({ turn: st.turn, grade: r.grade, topic: r.topic, lines: r.lines, result: r.topic === 'market' || r.topic === 'omen' ? null : r.truth, truth: r.truth });
  if (st.notebook.length > 40) st.notebook.splice(0, st.notebook.length - 40);
  return out;
}

function reportOmen(st, g) {
  const truth = rnd(st) < g.trust;
  const mine = st.omen.plague.includes('P'), famine = st.omen.famine;
  const rivals = st.omen.plague.filter((k) => k !== 'P');
  let plague = mine, fam = famine;
  if (!truth) { if (mine || famine) { plague = false; fam = false; } else if (rnd(st) < 0.5) plague = true; else fam = true; }
  const lines = [];
  if (plague) lines.push('성 밖 마을에 열병 앓는 이가 늘었다 합니다. 내일 역병이 성안까지 번질 듯합니다.');
  if (fam) lines.push('들쥐 떼가 밭으로 몰려온다는 소식입니다. 내일부터 흉년이 들겠습니다.');
  if (!plague && !fam) lines.push('나라 안은 조용합니다. 내일 역병이나 흉년 소식은 없습니다.');
  if (g.id !== 'low' && truth && rivals.length) lines.push(`${rivals.map((k) => KINGDOMS[k].short).join(', ')} 쪽에 역병 기운이 돈다 합니다.`);
  return { lines, truth, warn: plague || fam };
}

function reportEnemy(st, g, threats, shadow) {
  const name = (id) => TERRITORIES[id].name;
  const lines = [];
  const truth = rnd(st) < g.trust;
  const mine = ownedBy(st, 'P');
  if (threats.length) {
    const list = g.id === 'top' ? threats : g.id === 'high' ? threats.slice(0, 2) : threats.slice(0, 1);
    for (const p of list) {
      let target = p.target;
      if (!truth && mine.length > 1) target = pick(st, mine.filter((t) => t.id !== p.target)).id; // 헛짚은 보고
      const pw = sum(st.ai[p.k].units.filter((u) => u.atk === p.target), (u) => attackPowerOf(u, st.ai[p.k].units.filter((x) => x.atk === p.target)));
      let tail = '';
      if (g.id === 'high' || g.id === 'top' || shadow) {
        const lo = Math.max(0, Math.floor((pw * 0.8) / 5) * 5), hi = Math.ceil((pw * 1.2 + 1) / 5) * 5;
        tail = ` 출정대 전투력은 ${lo}~${hi}쯤입니다.`;
        if (truth) p.lo = lo, p.hi = hi;
      }
      lines.push(`${josa(KINGDOMS[p.k].short, '이', '가')} 오늘 밤 ${josa(name(target), '을', '를')} 노립니다.${tail}`);
      st.intel.plans.push({ k: p.k, target, lo: p.lo, hi: p.hi });
    }
    return { lines, truth, warn: true };
  }
  // 나를 노리는 적이 없을 때: 맞다면 '조용하다' + 국경 적 영지 정찰, 틀리면 헛경보
  if (!truth && mine.length) {
    const k = pick(st, RIVALS.filter((x) => st.ai[x].alive)) || 'A';
    const target = pick(st, mine).id;
    lines.push(`${josa(KINGDOMS[k].short, '이', '가')} 오늘 밤 ${josa(name(target), '을', '를')} 노린다는 말이 돕니다.`);
    st.intel.plans.push({ k, target });
    return { lines, truth, warn: true };
  }
  lines.push('오늘 밤 우리 영지를 노리는 움직임은 없습니다.');
  const rivals = st.terr.filter((t) => RIVALS.includes(t.owner));
  const front = shuffle(st, rivals.filter((t) => ADJ[t.id].some((n) => st.terr[n].owner === 'P')));
  const t = front[0] || rivals[0];
  if (t) {
    const v = garrison(st, t.id);
    if (g.id === 'low') {
      const f = feelOf(v, LEVELS[t.level].def);
      lines.push(pick(st, ENEMY_FEEL[f].lines).replace('{T}', name(t.id)));
      st.intel.g[t.id] = { kind: 'feel', label: ENEMY_FEEL[f].label };
    } else if (g.id === 'mid') {
      const lo = Math.max(0, Math.floor((v * 0.75) / 5) * 5), hi = Math.ceil((v * 1.25 + 1) / 5) * 5;
      lines.push(`${name(t.id)} 수비대는 대략 ${lo}~${hi}입니다.`);
      st.intel.g[t.id] = { kind: 'range', lo, hi };
    } else {
      for (const x of (g.id === 'top' ? front : front.slice(0, 2))) {
        const xv = garrison(st, x.id);
        lines.push(`${name(x.id)}(${KINGDOMS[x.owner].short}) 수비대 ${xv}.`);
        st.intel.g[x.id] = { kind: 'exact', lo: xv };
      }
    }
  }
  return { lines, truth, warn: false };
}

function rumorMarket(st, g) {
  const truth = rnd(st) < g.trust;
  const lines = [];
  if (truth) {
    if (!st.pending.length) lines.push(g.id === 'top' ? '내일 시장엔 큰일이 없다. 장담하지.' : pick(st, CALM_RUMORS));
    else {
      const n = g.id === 'top' ? st.pending.length : g.id === 'high' ? Math.min(2, st.pending.length) : 1;
      for (const id of shuffle(st, [...st.pending]).slice(0, n)) lines.push(pick(st, EVENT[id].rumors));
    }
  } else if (st.pending.length && rnd(st) < 0.2) lines.push(pick(st, CALM_RUMORS));
  else lines.push(pick(st, EVENT[pick(st, EVENTS.filter((e) => !st.pending.includes(e.id))).id].rumors));
  return { lines, truth };
}

function feelOf(g, base) { return g < base * 0.4 ? 0 : g < base * 1.2 ? 1 : 2; }
function rumorMerc(st, g) {
  const offers = st.next.mercs.map((o) => tuneOffer(st, o));
  const specials = offers.filter((o) => o.special).sort((a, b) => b.power - a.power);
  const C = (o) => MERC[o.cls].name;
  const lines = [];
  let truth = true;
  if (g.id === 'low') {
    truth = rnd(st) < 0.65;
    const say = truth ? specials.length > 0 : specials.length === 0;
    lines.push(say ? '내일 모집방에 범상치 않은 용병이 온다 합니다. 금화를 아껴 두십시오.' : '내일 오는 용병들은 평범한 풋내기뿐이랍니다.');
  } else if (!specials.length) {
    lines.push(g.id === 'top' ? '내일 모집방에 올 용병 명단을 통째로 구해 왔습니다:' : '내일은 특수 용병이 하나도 없다 합니다. 평범한 이들뿐입니다.');
    if (g.id === 'top') for (const o of offers) lines.push(`${C(o)} ${o.name} — 전투력 ${o.power}, ${o.price}골드`);
  } else if (g.id === 'mid') {
    const legend = specials.some((o) => o.legend);
    lines.push(`내일 모집방에 ${specials.map(C).join(', ')}${josa(C(specials[specials.length - 1]), '이', '가')} 온다 합니다.${legend ? ' 전설로만 듣던 그 사람입니다!' : ''}`);
  } else if (g.id === 'high') {
    for (const o of specials) {
      const approx = Math.round((o.price * (0.88 + rnd(st) * 0.24)) / 10) * 10;
      lines.push(`${C(o)}, 전투력 ${o.power}. 모집비는 ${approx}골드쯤 부른답니다.`);
    }
  } else {
    lines.push('내일 모집방에 올 용병 명단을 통째로 구해 왔습니다:');
    for (const o of offers) lines.push(`${o.special ? '★ ' : ''}${C(o)} ${o.name} — 전투력 ${o.power}, ${o.price}골드`);
  }
  return { lines, truth };
}

export function buyMerc(st, idx) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  const o = st.market.mercs[idx];
  if (!o || o.sold) return fail('이미 모집한 용병입니다');
  if (st.market.hired >= RULES.mercLimit) return fail(`용병은 하루에 ${RULES.mercLimit}명까지만 모집할 수 있습니다`);
  if (st.mercs.length >= barracksCap(st)) return fail(`병영이 꽉 찼습니다 (용병 ${barracksCap(st)}명). 병영을 올리세요`);
  if (o.price > st.gold) return fail('금화가 모자랍니다');
  st.gold -= o.price; o.sold = true; st.stats.spentMercs += o.price; st.market.hired += 1;
  st.stats.hired += 1; if (MERC[o.cls].special) st.stats.specials += 1;
  const m = makeMerc(st, o.cls, o.power, PLAYER_CAPITAL);
  m.name = o.name; m.fresh = true;
  st.mercs.push(m);
  return { ok: true, merc: m };
}

export function endTrade(st) {
  if (st.phase !== 'trade') return fail('낮이 아닙니다');
  st.phase = 'deploy';
  return { ok: true };
}

// ── 배치 단계: 용병을 고르고 군집을 누르면 이번 턴 그 경로로 움직인다 ──
// 내 군집 → 이동(주둔), 남의 군집 → 정벌, 지금 있는 곳 → 명령 취소
// 한 턴에 한 칸: 용병이 서 있는 군집과 맞닿은 곳으로만 이동·정벌할 수 있다
// 신병은 상인이 데려다주므로 첫 배치 때 내 군집 어디로든 갈 수 있다 (정벌은 맞닿은 곳만)
export const canReach = (st, m, tid) => ADJ[m.at].includes(tid) || (!!m.fresh && st.terr[tid].owner === 'P');
export function order(st, mercId, tid) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('밤이 아닙니다');
  if (tid === m.at) { m.atk = null; m.dest = null; return { ok: true, kind: 'stay' }; }
  if (!canReach(st, m, tid)) return fail(st.terr[tid].owner === 'P' ? '하루에 한 칸(맞닿은 영지)만 움직일 수 있습니다' : '맞닿은 영지에만 출정할 수 있습니다');
  const path = [m.at, tid];
  if (st.terr[tid].owner === 'P') { m.dest = tid; m.atk = null; return { ok: true, kind: 'move', path }; }
  m.atk = tid; m.dest = null;
  return { ok: true, kind: 'atk', path };
}
export function cancelOrder(st, mercId) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('밤이 아닙니다');
  const had = m.atk != null || m.dest != null;
  m.atk = null; m.dest = null;
  return { ok: true, had };
}
export function orderPath(st, m) {
  if (m.atk != null) return [m.at, m.atk];
  if (m.dest != null) return [m.at, m.dest];
  return null;
}
export function setTactic(st, T, id) {
  if (st.phase !== 'deploy' || !TACTIC[id]) return fail('밤이 아닙니다');
  st.tactic[T] = id;
  return { ok: true };
}
// 북: 0 놓침 · 1 좋음 · 2 딱 맞음. 전투 직전에 화면이 알려 준다
export function setDrum(st, n) { if (st.phase !== 'deploy') return fail('밤이 아닙니다'); st.drum = Math.max(0, Math.min(2, n | 0)); if (st.drum === 2) st.stats.drums += 1; return { ok: true }; }
// 시뮬레이션·이전 화면 호환용
export const station = (st, id, tid) => order(st, id, tid);
export const orderAttack = (st, id, tid) => (tid == null ? order(st, id, st.mercs.find((x) => x.id === id)?.at) : order(st, id, tid));

// ── 턴 종료: 적국도 같은 규칙으로 움직인 뒤 전투 → 세금 → 시세 ─────────
export function endDeploy(st) {
  if (st.phase !== 'deploy') return fail('밤이 아닙니다');
  const rep = { turn: st.turn, battles: [], marches: [], income: 0, destroyed: [], lostMercs: 0, before: st.terr.map((t) => t.owner), moodFx: [], ranks: [], fame: [], streakBefore: st.streak, drum: st.drum };
  const worthBefore = netWorth(st);
  const lost0 = st.stats.lostTerr;
  const levelBefore = st.level;

  // 0) 행군 기록 (화면 애니메이션용) + 이동 적용
  const groups = new Map();
  for (const m of st.mercs) {
    const path = orderPath(st, m);
    if (!path) continue;
    const key = path.join('-') + (m.atk != null ? 'a' : 'm');
    const g = groups.get(key) || { owner: 'P', kind: m.atk != null ? 'atk' : 'move', path, n: 0, power: 0, cls: [] };
    g.n++; g.power += m.power; g.cls.push(m.cls); groups.set(key, g);
  }
  rep.marches.push(...groups.values());
  for (const m of st.mercs) if (m.dest != null) { m.at = m.dest; m.dest = null; }
  for (const k of RIVALS) {
    if (!st.ai[k].alive) continue;
    for (const p of st.ai[k].plan) {
      const by = new Map();
      for (const u of st.ai[k].units.filter((x) => x.atk === p.target)) {
        const g = by.get(u.from) || { owner: k, kind: 'atk', path: [u.from, p.target], n: 0, power: 0, cls: [] };
        g.n++; g.power += u.power; g.cls.push(u.cls); by.set(u.from, g);
      }
      rep.marches.push(...by.values());
    }
  }

  // 1) 내 정벌
  const targets = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  for (const T of targets) {
    const units = st.mercs.filter((m) => m.atk === T);
    if (st.terr[T].owner === 'P') { units.forEach((m) => (m.atk = null)); continue; }
    battle(st, 'P', T, units, rep, 0);
    if (st.result) break;
  }
  // 2) 적국 침공 (순서는 무작위)
  const plans = [];
  for (const k of RIVALS) if (st.ai[k].alive) for (const p of st.ai[k].plan) plans.push({ k, ...p });
  shuffle(st, plans);
  for (const p of plans) {
    if (st.result) break;
    const ai = st.ai[p.k];
    if (!ai.alive || st.terr[p.target].owner === p.k) continue;
    const units = ai.units.filter((u) => u.atk === p.target);
    if (!units.length) continue;
    battle(st, p.k, p.target, units, rep, 1);
  }
  // 기세: 하루에 한 곳이라도 빼앗고 지지 않았으면 +1, 출정에 실패하거나 영지를 잃으면 0
  const mine = rep.battles.filter((b) => b.att === 'P');
  if (mine.some((b) => !b.win) || st.stats.lostTerr > lost0) st.streak = 0;
  else if (mine.length) st.streak = Math.min(STEAM_MAX, st.streak + 1);
  rep.streak = st.streak;
  st.stats.bestStreak = Math.max(st.stats.bestStreak, st.streak);
  // 3) 정리
  for (const m of st.mercs) { m.atk = null; m.dest = null; m.fresh = false; if (st.terr[m.at].owner !== 'P') m.at = PLAYER_CAPITAL; }
  for (const k of RIVALS) {
    const ai = st.ai[k];
    ai.plan = [];
    for (const u of ai.units) { u.atk = null; u.fresh = false; if (st.terr[u.at].owner !== k) u.at = KINGDOMS[k].capital; u.from = u.at; }
  }
  // 4) 세금 (민심은 낮에 보이던 값으로 매긴다) → 성안 살림 (식량·역병·민심)
  if (!st.result) {
    rep.landTax = landIncome(st, 'P');
    rep.peopleTax = st.people.length * RULES.peopleTax;
    rep.moodMult = moodTier(st.mood).mult;
    rep.income = income(st, 'P');
    st.gold += rep.income;
    const d = diffOf(st);
    for (const k of RIVALS) {
      const ai = st.ai[k];
      if (!ai.alive) continue;
      ai.gold += Math.round(income(st, k) * d.aiIncome) + 10;
      ai.gold = Math.max(0, ai.gold - ai.units.length * RULES.aiUpkeep); // 적국은 용병을 금화로 먹인다
      if (st.plague[k] > 0) { // 적국에도 역병이 돈다
        const cap = Math.max(1, Math.floor(ai.units.length * RULES.deathCap));
        let n = 0;
        ai.units = ai.units.filter((u) => { if (n >= cap || rnd(st) >= RULES.plagueDeath * (MERC[u.cls]?.special ? RULES.precious : 1)) return true; n++; return false; });
        rep.moodFx.push(['foePlague', 0, k, n]);
      }
    }
    rep.home = homeDay(st, rep);
  }
  for (const k of RIVALS) if (st.plague[k] > 0) st.plague[k] -= 1;
  // 5) 시세 변동
  const before = { ...st.prices };
  const holdBefore = invValue(st);
  updatePrices(st);
  for (const n of st.notebook) if (n.turn === st.turn && n.result == null && n.topic === 'market') n.result = n.truth;
  for (const n of st.notebook) if (n.turn === st.turn && n.result == null && n.topic === 'omen') n.result = n.truth;
  const mk = (st.reports || []).find((r) => r.topic === 'market');
  st.marketNews = {
    turn: st.turn, events: [...st.pending], before, after: { ...st.prices },
    holdBefore, holdAfter: invValue(st), rumor: mk ? { lines: mk.lines, truth: mk.truth } : null,
  };
  st.lastEvents = [...st.pending];
  // 6) 승패
  if (!st.result && RIVALS.every((k) => !st.ai[k].alive)) st.result = 'win';
  rep.fame.push(['하루를 넘김', FAME.day]);
  rep.fameGain = sum(rep.fame, (x) => x[1]);
  if (!st.result) gainFame(st, rep.fameGain);
  rep.levelUp = st.level - levelBefore;
  rep.worthBefore = worthBefore;
  rep.worthAfter = netWorth(st);
  st.report = rep;
  st.history.push({ turn: st.turn, worth: netWorth(st), terr: ownedBy(st, 'P').length, power: armyPower(st), people: st.people.length, food: st.food, mood: st.mood });
  st.phase = st.result ? 'over' : 'report';
  return { ok: true, report: rep };
}

// ── 성안 살림 하루치: 식량 → 역병 → 굶주림 → 민심 ─────────────────
function homeDay(st, rep) {
  const h = { foodBefore: st.food, made: foodMade(st), eaten: foodEaten(st), famine: st.famine > 0, plague: st.plague.P > 0,
    deaths: [], moodBefore: st.mood, moodFx: [], starved: false };
  const total0 = population(st);
  const cap = Math.max(1, Math.floor(total0 * RULES.deathCap));
  const kill = (cause) => {
    if (h.deaths.length >= cap) return false;
    const pool = [...st.people.map((p) => ({ kind: 'p', u: p, w: p.talent ? RULES.precious : 1 })), ...st.mercs.map((m) => ({ kind: 'm', u: m, w: MERC[m.cls]?.special ? RULES.precious : 1 }))];
    if (!pool.length) return false;
    let r = rnd(st) * sum(pool, (x) => x.w), v = pool[pool.length - 1];
    for (const x of pool) { r -= x.w; if (r < 0) { v = x; break; } }
    if (v.kind === 'p') st.people = st.people.filter((p) => p !== v.u);
    else { st.mercs = st.mercs.filter((m) => m !== v.u); st.stats.mercsLost += 1; }
    h.deaths.push({ name: v.u.name, kind: v.kind, job: v.kind === 'p' ? v.u.job : v.u.cls, talent: v.kind === 'p' ? v.u.talent : null, cause });
    if (cause === 'plague') st.stats.plagued += 1; else st.stats.starved += 1;
    return true;
  };
  // 식량
  st.food += h.made - h.eaten;
  if (st.food < 0) {
    const n = Math.ceil(-st.food / 3);
    h.starved = true; h.short = -st.food;
    for (let i = 0; i < n; i++) if (!kill('starve')) break;
    st.food = 0;
  }
  st.food = Math.min(RULES.foodMax, st.food);
  // 역병: 한 사람마다 사망 확률
  if (h.plague) {
    const risk = plagueRisk(st);
    h.risk = risk;
    const n = sum([...st.people, ...st.mercs], () => (rnd(st) < risk ? 1 : 0));
    for (let i = 0; i < n; i++) if (!kill('plague')) break;
    st.plague.P -= 1;
  }
  if (st.famine > 0) st.famine -= 1;
  // 민심
  const fx = h.moodFx;
  const toHome = Math.sign(RULES.moodHome - st.mood) * Math.min(RULES.moodDrift, Math.abs(RULES.moodHome - st.mood));
  if (toHome) fx.push(['drift', toHome]);
  const pm = priestMood(st);
  if (pm) fx.push(['priest', pm]);
  if (mod(st, 'mood')) fx.push(['edict', mod(st, 'mood')]);
  if (h.starved) fx.push(['starve', MOOD_FX.starve]);
  if (h.deaths.length) fx.push(['death', MOOD_FX.death * h.deaths.length]);
  if (h.plague) fx.push(['plague', MOOD_FX.plague]);
  for (const [k, v] of rep.moodFx) if (v) fx.push([k, v]);
  st.mood = Math.max(0, Math.min(100, Math.round(st.mood + sum(fx, (x) => x[1]))));
  h.moodAfter = st.mood;
  h.foodAfter = st.food;
  // 무덤: 다음 날 하루 동안 성안에 남는다
  st.graves = h.deaths.map((d, i) => ({ name: d.name, seed: (st.turn * 7 + i * 13) % 97 }));
  return h;
}

export function nextTurn(st) {
  if (st.phase !== 'report') return fail('결과 단계가 아닙니다');
  startTurn(st);
  return { ok: true };
}

function battle(st, att, T, units, rep, wave) {
  const t = st.terr[T];
  const def = t.owner;
  const N = battleNumbers(st, att, T, units);
  const p = winProb(N.a, N.d);
  const win = rnd(st) < p;
  const skills = (list) => [...new Set(list.map((u) => MERC[u.cls]?.skill).filter(Boolean))];
  const b = {
    att, def, target: T, src: N.src, a: Math.round(N.a), d: Math.round(N.d), gar: Math.round(N.gar), p, win, wave,
    nAtt: units.length, nDef: N.defs.length, dead: [], saved: [], loot: [], atkSkills: skills(units), defSkills: skills(N.defs),
    attCls: units.map((u) => u.cls), defCls: N.defs.map((u) => u.cls), tactic: att === 'P' ? tacticOf(st, T).id : null,
  };
  const info = (u) => ({ name: u.name || MERC[u.cls]?.name || '병사', cls: u.cls, power: u.power });
  if (win) {
    // 수비대 패배: 전원 전사, 단 '살아남는' 기술이 있으면 수도로 물러난다
    const losers = N.defs;
    const saved = losers.filter(survives), dead = losers.filter((u) => !survives(u));
    if (def === 'P') {
      b.dead = dead.map(info); b.saved = saved.map(info);
      st.mercs = st.mercs.filter((m) => !dead.includes(m));
      for (const m of saved) { m.at = PLAYER_CAPITAL; m.dest = null; }
      st.stats.mercsLost += dead.length; rep.lostMercs += dead.length;
      st.stats.lostTerr += 1;
    } else if (st.ai[def]) {
      st.ai[def].units = st.ai[def].units.filter((u) => !dead.includes(u));
      for (const u of saved) u.at = KINGDOMS[def].capital;
    }
    if (att === 'P') {
      rep.moodFx.push(['conquer', MOOD_FX.conquer]);
      rep.fame.push([`${TERRITORIES[T].name} 점령`, FAME.conquer + FAME.perLevel * t.level]);
      if (RIVALS.includes(def) && KINGDOMS[def].capital === T) rep.fame.push([`${KINGDOMS[def].short} 본성 함락`, FAME.capital]);
      if (p < 0.4) st.stats.miracles += 1;
      if (mod(st, 'bounty')) { st.gold += mod(st, 'bounty'); b.bounty = mod(st, 'bounty'); }
      // 돌격: 이겨도 가장 약한 한 명은 쓰러진다 (살아남는 기술이 있는 용병은 빼고 고른다)
      if (b.tactic === 'charge' && units.length > 1) {
        const v = units.filter((u) => !survives(u)).sort((x, y) => x.power - y.power)[0];
        if (v) { b.dead.push(info(v)); st.mercs = st.mercs.filter((m) => m !== v); units = units.filter((u) => u !== v); st.stats.mercsLost += 1; rep.lostMercs += 1; }
      }
    }
    if (def === 'P') rep.moodFx.push(['lost', MOOD_FX.lost]);
    if (att === 'P' && RIVALS.includes(def) && KINGDOMS[def].capital === T) rep.moodFx.push(['capital', MOOD_FX.capital]);
    t.owner = att;
    // 출정대는 그 영지에 그대로 머문다 (다음 날 그곳에서 시작)
    for (const u of units) { u.at = T; u.atk = null; if (att !== 'P') u.from = T; addWins(st, u, 1 + (att === 'P' ? mod(st, 'xp') : 0), rep); }
    if (att === 'P') {
      st.stats.conquered += 1;
      b.loot = genLoot(st, t, def);
      for (const l of b.loot) addInv(st, l.id, l.qty, 0);
    }
    if (RIVALS.includes(def) && KINGDOMS[def].capital === T) destroy(st, def, rep);
    if (def === 'P' && T === PLAYER_CAPITAL) st.result = 'lose';
  } else {
    if (def === 'P') { rep.moodFx.push(['defend', MOOD_FX.defend]); rep.fame.push([`${TERRITORIES[T].name} 수비`, FAME.defend]); st.stats.defended += 1; }
    for (const u of N.defs) addWins(st, u, 1 + (def === 'P' ? mod(st, 'xp') : 0), rep);
    // 출정 실패: 출정대 전원 전사. 단 '살아남는' 기술, 신중한 작전(절반), 퇴각 칙령(확률)이 있으면 출발한 곳으로 돌아온다
    let saved = units.filter(survives);
    if (att === 'P') {
      const rest = shuffle(st, units.filter((u) => !survives(u)));
      const half = b.tactic === 'careful' ? Math.ceil(rest.length / 2) : 0;
      const ch = Math.min(0.9, mod(st, 'survive'));
      rest.forEach((u, i) => { if (i < half || (ch > 0 && rnd(st) < ch)) saved.push(u); });
    }
    const dead = units.filter((u) => !saved.includes(u));
    for (const u of saved) u.atk = null;
    if (att === 'P') {
      b.dead = dead.map(info); b.saved = saved.map(info);
      st.mercs = st.mercs.filter((m) => !dead.includes(m));
      st.stats.mercsLost += dead.length; rep.lostMercs += dead.length;
    } else {
      st.ai[att].units = st.ai[att].units.filter((u) => !dead.includes(u));
    }
  }
  rep.battles.push(b);
}

function destroy(st, k, rep) {
  const ai = st.ai[k];
  ai.alive = false; ai.units = []; ai.plan = []; ai.gold = 0;
  for (const t of st.terr) if (t.owner === k) t.owner = 'N';
  rep.destroyed.push(k);
}

function genLoot(st, t, prevOwner) {
  const lv = LEVELS[t.level];
  let total = lv.loot * (0.8 + rnd(st) * 0.4) * (1 + mod(st, 'loot'));
  const out = [];
  if (RIVALS.includes(prevOwner) && KINGDOMS[prevOwner].capital === t.id) {
    out.push({ id: 'crown', qty: 1 });
    total -= ITEM.crown.base;
  }
  const table = TERRITORIES[t.id].loot.filter((id) => id !== 'crown');
  const kinds = shuffle(st, [...table]).slice(0, total > 120 ? 2 : 1);
  kinds.forEach((id, i) => {
    const share = kinds.length === 1 ? total : i === 0 ? total * 0.6 : total * 0.4;
    out.push({ id, qty: Math.max(1, Math.round(share / ITEM[id].base)) });
  });
  return out;
}

function updatePrices(st) {
  st.prevPrices = { ...st.prices };
  const fx = {};
  for (const id of st.pending) {
    for (const [k, v] of Object.entries(EVENT[id].fx)) {
      if (k.startsWith('cat:')) { for (const it of ITEMS) if (it.cat === k.slice(4)) fx[it.id] = (fx[it.id] || 0) + v * RULES.eventPower; }
      else fx[k] = (fx[k] || 0) + v * RULES.eventPower;
    }
  }
  for (const it of ITEMS) {
    const lp = Math.log(st.prices[it.id]);
    const lb = Math.log(it.base);
    const next = lp + RULES.revert * (lb - lp) + gauss(st) * it.vol + (fx[it.id] || 0);
    st.prices[it.id] = Math.min(it.base * 3.5, Math.max(it.base * 0.3, Math.exp(next)));
    const h = st.hist[it.id] || (st.hist[it.id] = []);
    h.push(st.prices[it.id]);
    if (h.length > 16) h.shift();
  }
}

// ── 적국 인공지능: 나와 같은 규칙 (상대 배치는 지난 턴 모습으로 어림짐작) ──
const AI_MERCHANT = { mercBias: null };
const ownerArmy = (st, k) => (k === 'P' ? armyPower(st) : sum(st.ai[k].units, (u) => u.power));
function aiPrepare(st, k) {
  const ai = st.ai[k];
  const K = KINGDOMS[k];
  const d = diffOf(st);
  // 1) 고용: 플레이어처럼 상인이 데려온 5명 중 한 턴 최대 3명. 전투력 1당 값이 싼 순서로
  const spend = Math.floor(ai.gold * (1 - K.bank));
  const offers = [];
  for (let i = 0; i < RULES.mercOffers; i++) offers.push(makeOffer(st, AI_MERCHANT, st.turn));
  const worth = (o) => o.power * (o.special ? 1.35 : 1);
  offers.sort((a, b) => a.price / worth(a) - b.price / worth(b));
  let left = spend, hired = 0;
  for (const o of offers) {
    if (hired >= RULES.mercLimit) break;
    if (o.price > left) continue;
    left -= o.price; hired++;
    ai.units.push({ id: st.nextId++, cls: o.cls, power: o.power, base: o.power, wins: 0, rank: 0, at: K.capital, atk: null, from: K.capital, fresh: true });
  }
  ai.gold -= spend - left;

  ai.plan = [];
  for (const u of ai.units) { u.atk = null; u.from = u.at; }
  const own = new Set(ownedBy(st, k).map((t) => t.id));
  if (!own.size) return;
  const total = sum(ai.units, (u) => u.power);
  let budget = total * K.atkShare;
  const thrMul = (d.aiThreshold / (1 - d.aiThreshold)) ** (1 / RULES.battleExp);
  // 수도는 병력의 40%를 남긴다
  const capLoad = sum(ai.units.filter((u) => u.at === K.capital), (u) => u.power);
  let capFree = capLoad * 0.6;

  // 2) 정벌 계획: 정벌대와 맞닿은 군집만 (한 턴에 한 칸)
  const cands = [];
  for (const t of st.terr) {
    if (t.owner === k) continue;
    if (t.owner === 'P' && st.turn <= d.grace) continue;
    const origins = ADJ[t.id].filter((n) => own.has(n));
    if (!origins.length) continue;
    const base = Math.max(...origins.map((n) => LEVELS[st.terr[n].level].atk));
    // 남의 병력 배치는 플레이어처럼 모른다: 그 나라 전체 병력을 군집 수로 나눈 평균을 어림한다 (자유 부족은 수비대가 없다)
    const guess = t.owner === 'N' ? 0 : (ownerArmy(st, t.owner) / Math.max(1, ownedBy(st, t.owner).length)) * (0.6 + rnd(st) * 0.8);
    const def = baseDefense(st, t.id) + guess;
    const need = Math.max(4, def * thrMul - base);
    let value = LEVELS[t.level].income * 3 + LEVELS[t.level].loot * 0.3;
    if (t.owner === 'P') value *= K.aggro;
    if (isCapitalOf(t.id) && t.owner !== 'N') value *= 1.8;
    cands.push({ T: t.id, origins, need, score: value / Math.max(need, 12) });
  }
  cands.sort((a, b) => b.score - a.score);
  for (const c of cands) {
    if (ai.plan.length >= d.aiAttacks) break;
    const avail = ai.units.filter((u) => u.atk == null && c.origins.includes(u.at)).sort((a, b) => b.power - a.power);
    const usable = sum(avail, (u) => (u.at === K.capital ? 0 : u.power)) + capFree;
    if (c.need * 1.1 > Math.min(budget, usable)) continue;
    const squad = [];
    let got = 0, capUsed = 0;
    for (const u of avail) {
      if (got >= c.need * 1.15) break;
      if (u.at === K.capital && capUsed + u.power > capFree) continue;
      squad.push(u);
      got = attackPowerSum(squad);
      if (u.at === K.capital) capUsed += u.power;
    }
    if (got < c.need * 1.1) continue;
    for (const u of squad) u.atk = c.T;
    capFree -= capUsed;
    budget -= got;
    ai.plan.push({ target: c.T });
  }

  // 3) 남은 병력은 한 칸씩 필요한 곳(국경·수도)으로 옮긴다
  const ids = [...own];
  const want = {};
  for (const id of ids) {
    const t = st.terr[id];
    const enemies = ADJ[id].filter((n) => st.terr[n].owner !== k);
    const nearP = enemies.some((n) => st.terr[n].owner === 'P');
    want[id] = id === K.capital ? 3 : enemies.length ? 1 + 0.3 * t.level + (nearP ? 0.5 : 0) : 0.2;
  }
  const W = sum(ids, (id) => want[id]);
  const stay = ai.units.filter((u) => u.atk == null).sort((a, b) => b.power - a.power);
  const pool = sum(stay, (u) => u.power);
  const load = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const u of stay) if (u.at in load) load[u.at] += u.power;
  const desired = Object.fromEntries(ids.map((id) => [id, (want[id] / W) * pool]));
  // 모자란 군집까지의 거리 (내 땅 안에서만)
  const dist = {};
  const q = ids.filter((id) => desired[id] - load[id] > 0);
  for (const id of q) dist[id] = 0;
  while (q.length) {
    const c = q.shift();
    for (const n of ADJ[c]) if (own.has(n) && !(n in dist)) { dist[n] = dist[c] + 1; q.push(n); }
  }
  for (const u of stay) {
    const x = u.at;
    if (!own.has(x)) continue;
    if (load[x] - u.power < desired[x] * 0.9) continue;
    if (u.fresh) {
      let best = null;
      for (const id of ids) if (best == null || desired[id] - load[id] > desired[best] - load[best]) best = id;
      if (best != null && best !== x && desired[best] - load[best] > u.power * 0.4) { u.at = best; load[x] -= u.power; load[best] += u.power; }
      continue;
    }
    let best = null;
    for (const n of ADJ[x]) {
      if (!own.has(n) || !(n in dist)) continue;
      if (dist[n] < (dist[x] ?? Infinity) || (dist[n] === 0 && desired[n] - load[n] > u.power * 0.4)) {
        if (!best || dist[n] < dist[best] || (dist[n] === dist[best] && desired[n] - load[n] > desired[best] - load[best])) best = n;
      }
    }
    if (best == null) continue;
    u.at = best; load[x] -= u.power; load[best] += u.power;
  }
}

// ── 화면용 ───────────────────────────────────────────────────────
export function aiPower(st, k) { return sum(st.ai[k].units, (u) => u.power); }
export function kingdomAlive(st, k) { return k === 'P' ? st.result !== 'lose' : st.ai[k].alive; }
export { ITEM, MERC, EVENT, RUMOR_GRADES, REPORT_TOPICS };
export { LORDS, EDICTS, fameNeed };

// 스스로 왕위를 내려놓는다 (그때까지의 점수로 끝난다)
export function abdicate(st) { if (st.result) return fail('이미 끝난 판입니다'); st.result = 'quit'; st.phase = 'over'; return { ok: true }; }

// 판이 끝났을 때 점수와 왕관 조각
export function score(st) {
  const s = st.stats;
  const fallen = RIVALS.filter((k) => !st.ai[k].alive).length;
  const rows = [
    ['빼앗은 영지', s.conquered * 20], ['막아 낸 침범', s.defended * 25], ['무너뜨린 적국', fallen * 150],
    ['군주 레벨', (st.level - 1) * 20], ['이룬 과제', s.quests * 10], ['버틴 날', Math.min(50, st.turn) * 3],
  ];
  if (st.result === 'win') rows.push(['대륙 통일', 400], ['빠른 통일', Math.max(0, 50 - st.turn) * 12]);
  const mult = diffOf(st).score;
  const total = Math.round(sum(rows, (r) => r[1]) * mult);
  return { rows, mult, total, crowns: Math.max(st.turn >= 5 ? 1 : 0, Math.round(total / 220)) };
}
