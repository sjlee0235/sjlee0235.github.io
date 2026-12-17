// 군주의 장부 — 게임 규칙 엔진. 화면과 분리되어 있고, 같은 시드면 같은 결과(결정적).
// 상태(st)는 순수 JSON이라 그대로 저장·불러오기 할 수 있다.
import {
  LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, LINKS, ITEMS, ITEM, GOODS, SPECIALS,
  EVENTS, EVENT, CALM_RUMORS, RUMOR_GRADES, RUMOR_TOPICS, ENEMY_FEEL, MERC_CLASSES, MERC, MERC_NAMES, MERCHANTS, SKILLS, skillOf,
} from './data.js';

export const SAVE_VERSION = 3;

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
export function newGame(seed = Date.now(), diff = 'normal') {
  const d = DIFFICULTY[diff] || DIFFICULTY.normal;
  const st = {
    v: SAVE_VERSION, seed: seed >>> 0, rng: seed >>> 0, diff, turn: 0, phase: 'trade', result: null,
    gold: RULES.startGold,
    terr: TERRITORIES.map((t) => ({ id: t.id, owner: t.owner, level: t.level })),
    mercs: [], ai: {}, prices: {}, prevPrices: {}, inv: {}, market: null, next: null,
    pending: [], lastEvents: [], lastMerchant: null, report: null, marketNews: null, notebook: [],
    intel: { turn: 0, g: {}, plans: [] }, history: [], nextId: 1,
    stats: { conquered: 0, lostTerr: 0, tradePL: 0, mercsLost: 0, rumors: 0, rumorGold: 0, lootSold: 0, spentMercs: 0 },
  };
  st.hist = {};
  for (const it of ITEMS) { st.prices[it.id] = it.base * (0.9 + rnd(st) * 0.2); st.hist[it.id] = [st.prices[it.id]]; }
  for (let i = 0; i < 6; i++) updatePrices(st); // 지난 시세 기록 (그래프용)
  st.prevPrices = { ...st.prices };
  for (const k of RIVALS) {
    const cap = KINGDOMS[k].capital;
    const ai = { gold: Math.round(120 * d.aiStart), alive: true, units: [], plan: [] };
    for (const [cls, p] of [['sword', 22], ['sword', 16], ['spear', 12]]) ai.units.push({ id: st.nextId++, cls, power: Math.round(p * d.aiStart), at: cap, atk: null, from: cap });
    const second = st.terr.find((t) => t.owner === k && t.id !== cap);
    if (second) ai.units.push({ id: st.nextId++, cls: 'spear', power: Math.round(10 * d.aiStart), at: second.id, atk: null, from: second.id });
    st.ai[k] = ai;
  }
  st.mercs.push(makeMerc(st, 'militia', 6, PLAYER_CAPITAL));
  st.mercs.push(makeMerc(st, 'spear', 9, 1));
  startTurn(st);
  st.history.push({ turn: 0, worth: netWorth(st), terr: ownedBy(st, 'P').length, power: armyPower(st) });
  return st;
}

function makeMerc(st, cls, power, at) {
  return { id: st.nextId++, cls, name: pick(st, MERC_NAMES), power, at, atk: null, dest: null, wins: 0 };
}

// ── 조회 ─────────────────────────────────────────────────────────
export const ownedBy = (st, k) => st.terr.filter((t) => t.owner === k);
export const armyPower = (st) => sum(st.mercs, (m) => m.power);
export const income = (st, k = 'P') => sum(ownedBy(st, k), (t) => LEVELS[t.level].income);
export const buyPrice = (st, id) => Math.max(1, Math.round(st.prices[id] * (1 + RULES.spread)));
export const sellPrice = (st, id) => Math.max(1, Math.floor(st.prices[id] * (1 - RULES.spread)));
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
export function battleNumbers(st, att, T, units) {
  const src = attackOrigin(st, att, units);
  const base = src >= 0 ? LEVELS[st.terr[src].level].atk : 0;
  const wall = maxFx(units, 'wall'), fear = maxFx(units, 'fear');
  const defs = defenders(st, T);
  const gar = defensePowerSum(defs) * (1 - fear);
  return { src: src >= 0 ? src : unitPlace(att, units[0]), base, wall, fear, defs, a: base + attackPowerSum(units), gar, d: baseDefense(st, T) * (1 - wall) + gar };
}
export const defensePower = (st, tid) => baseDefense(st, tid) + garrison(st, tid);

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
  const a = units.length ? base + attackPowerSum(units) : 0;
  const wall = maxFx(units, 'wall'), fear = maxFx(units, 'fear');
  const k = knownDefense(st, target);
  const dOf = (v) => k.base * (1 - wall) + (v - k.base) * (1 - fear);
  const lo = dOf(k.lo), hi = k.hi == null ? null : dOf(k.hi);
  return { src, base, units, raw, a, wall, fear, def: k, dLo: lo, dHi: hi, pBest: winProb(a, lo), pWorst: hi == null ? null : winProb(a, hi) };
}

// ── 턴 시작: 사건 뽑기 → 적국 준비 → 상인 도착 ─────────────────────
export function startTurn(st) {
  st.turn += 1;
  st.phase = 'trade';
  st.pending = drawEvents(st);
  for (const k of RIVALS) if (st.ai[k].alive) aiPrepare(st, k);
  st.market = makeMarket(st);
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

// 다음 턴 상인과 용병은 미리 정해 둔다 (용병 소식 찌라시가 진짜 정보를 말할 수 있도록)
function planNext(st, turn) {
  const mer = pick(st, MERCHANTS.filter((m) => m.id !== st.lastMerchant));
  const mercs = [];
  for (let i = 0; i < RULES.mercOffers; i++) mercs.push(makeOffer(st, mer, turn));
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
  // 이번 턴 찌라시 등급
  let r = rnd(st), grade = RUMOR_GRADES[0];
  for (const g of RUMOR_GRADES) { r -= g.weight; if (r < 0) { grade = g; break; } }
  const rumor = { grade: grade.id, price: Math.round(grade.base + grade.grow * (st.turn - 1)), bought: null, lines: null, truth: null };
  return { merchant: mer.id, stock, lots, rumor, hired: 0, mercs: plan.mercs.map((o) => ({ ...o, sold: false })) };
}

function offerOf(st, cls, turn) {
  const power = Math.round(ri(st, cls.min, cls.max) * (1 + RULES.mercGrow * (turn - 1)));
  const mult = Math.min(1.75, Math.max(0.55, Math.exp(gauss(st) * 0.3)));
  const price = Math.max(5, Math.round(power * RULES.mercPPP * mult * (cls.special ? RULES.specialPrice : 1)));
  return { cls: cls.id, name: pick(st, MERC_NAMES), power, price, special: !!cls.special, legend: !!cls.legend };
}
// 매물 한 명: 20% 확률로 특수 용병 (전설은 그 자리에 5턴부터 가끔)
function makeOffer(st, mer, turn) {
  const special = rnd(st) < RULES.specialChance;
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
const fail = (msg) => ({ ok: false, msg });
function addInv(st, id, qty, cost) {
  const h = st.inv[id] || (st.inv[id] = { qty: 0, cost: 0 });
  h.qty += qty; h.cost += cost;
}

export function buyGood(st, id, qty) {
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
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
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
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
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
  const h = st.inv[id];
  qty = Math.floor(qty);
  if (!h || qty <= 0 || qty > h.qty) return fail('가진 수량이 모자랍니다');
  const revenue = sellPrice(st, id) * qty;
  const basis = (h.cost * qty) / h.qty;
  h.qty -= qty; h.cost -= basis;
  if (h.qty <= 0) delete st.inv[id];
  st.gold += revenue;
  st.stats.tradePL += revenue - basis;
  if (ITEM[id].loot) st.stats.lootSold += revenue;
  if (!ITEM[id].loot && st.market.stock[id] != null) st.market.stock[id] += qty; // 판 물건은 상인 재고로
  return { ok: true, revenue, pl: revenue - basis };
}

// 찌라시: 한 턴에 하나. topic = market | enemy | merc
export function buyRumor(st, topic) {
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
  const R = st.market.rumor;
  if (R.bought) return fail('찌라시는 한 턴에 하나만 살 수 있습니다');
  if (!RUMOR_TOPICS.some((t) => t.id === topic)) return fail('없는 찌라시입니다');
  if (R.price > st.gold) return fail('금화가 모자랍니다');
  st.gold -= R.price;
  st.stats.rumors += 1; st.stats.rumorGold += R.price;
  const g = gradeOf(R.grade);
  const out = topic === 'market' ? rumorMarket(st, g) : topic === 'enemy' ? rumorEnemy(st, g) : rumorMerc(st, g);
  R.bought = topic; R.lines = out.lines; R.truth = out.truth;
  st.notebook.push({ turn: st.turn, grade: g.id, topic, lines: out.lines, result: topic === 'market' ? null : out.truth });
  return { ok: true, lines: out.lines };
}

function rumorMarket(st, g) {
  const truth = rnd(st) < g.trust;
  const lines = [];
  if (truth) {
    if (!st.pending.length) lines.push(g.id === 'top' ? '다음 턴 시장엔 큰일이 없다. 장담하지.' : pick(st, CALM_RUMORS));
    else {
      const n = g.id === 'top' ? st.pending.length : g.id === 'high' ? Math.min(2, st.pending.length) : 1;
      for (const id of shuffle(st, [...st.pending]).slice(0, n)) lines.push(pick(st, EVENT[id].rumors));
    }
  } else if (st.pending.length && rnd(st) < 0.2) lines.push(pick(st, CALM_RUMORS));
  else lines.push(pick(st, EVENT[pick(st, EVENTS.filter((e) => !st.pending.includes(e.id))).id].rumors));
  return { lines, truth };
}

function feelOf(g, base) { return g < base * 0.4 ? 0 : g < base * 1.2 ? 1 : 2; }
function rumorEnemy(st, g) {
  const rivals = st.terr.filter((t) => RIVALS.includes(t.owner));
  if (!rivals.length) return { lines: ['적국이 남아 있지 않다.'], truth: true };
  const front = shuffle(st, rivals.filter((t) => ADJ[t.id].some((n) => st.terr[n].owner === 'P')));
  const rest = shuffle(st, rivals.filter((t) => !front.includes(t)));
  const order = [...front, ...rest];
  const lines = [];
  let truth = true;
  if (st.intel.turn !== st.turn) st.intel = { turn: st.turn, g: {}, plans: [] };
  const name = (id) => TERRITORIES[id].name;
  const real = (id) => garrison(st, id);
  if (g.id === 'low') {
    const t = order[0];
    const f = feelOf(real(t.id), LEVELS[t.level].def);
    truth = rnd(st) < 0.7;
    const shown = truth ? f : (f + 1 + ri(st, 0, 1)) % 3;
    lines.push(pick(st, ENEMY_FEEL[shown].lines).replace('{T}', name(t.id)));
    st.intel.g[t.id] = { kind: 'feel', label: ENEMY_FEEL[shown].label };
  } else if (g.id === 'mid') {
    for (const t of order.slice(0, 2)) {
      const v = real(t.id);
      const lo = Math.max(0, Math.floor((v * 0.75) / 5) * 5), hi = Math.ceil((v * 1.25 + 1) / 5) * 5;
      lines.push(`${name(t.id)} 주둔 병력은 대략 ${lo}~${hi}라더군.`);
      st.intel.g[t.id] = { kind: 'range', lo, hi };
    }
  } else {
    const list = g.id === 'top' ? order : order.slice(0, 3);
    for (const t of list) {
      const v = real(t.id);
      lines.push(`${name(t.id)}(${KINGDOMS[t.owner].short}): 주둔 병력 ${v}`);
      st.intel.g[t.id] = { kind: 'exact', lo: v };
    }
    const plans = [];
    for (const k of RIVALS) for (const p of st.ai[k].plan) plans.push({ k, target: p.target });
    const shownPlans = g.id === 'top' ? plans : plans.filter((p) => st.terr[p.target].owner === 'P').slice(0, 1);
    for (const p of shownPlans) {
      lines.push(`${josa(KINGDOMS[p.k].short, '이', '가')} 이번 턴 ${josa(name(p.target), '을', '를')} 치려고 병력을 모은다.`);
      st.intel.plans.push(p);
    }
    if (!shownPlans.length) lines.push(g.id === 'top' ? '이번 턴엔 어느 나라도 진군하지 않는다.' : '우리 땅을 노리는 움직임은 들리지 않는다.');
  }
  return { lines, truth };
}

function rumorMerc(st, g) {
  const offers = st.next.mercs;
  const specials = offers.filter((o) => o.special).sort((a, b) => b.power - a.power);
  const C = (o) => MERC[o.cls].name;
  const lines = [];
  let truth = true;
  if (g.id === 'low') {
    truth = rnd(st) < 0.65;
    const say = truth ? specials.length > 0 : specials.length === 0;
    lines.push(say ? '다음 상인 수레에 범상치 않은 녀석이 탄다더군. 금화를 아껴 두라고.' : '다음 상인은 평범한 풋내기들만 데려온다나.');
  } else if (!specials.length) {
    lines.push(g.id === 'top' ? '다음 상인이 데려올 용병 명단을 통째로 빼 왔지:' : '다음 턴엔 특수 용병이 하나도 없다더군. 평범한 녀석들뿐이래.');
    if (g.id === 'top') for (const o of offers) lines.push(`${C(o)} ${o.name} — 전투력 ${o.power}, ${o.price}골드`);
  } else if (g.id === 'mid') {
    const legend = specials.some((o) => o.legend);
    lines.push(`다음 턴엔 ${specials.map(C).join(', ')}${josa(C(specials[specials.length - 1]), '이', '가')} 온다더군.${legend ? ' 전설로만 듣던 그 사람 말이야!' : ''}`);
  } else if (g.id === 'high') {
    for (const o of specials) {
      const approx = Math.round((o.price * (0.88 + rnd(st) * 0.24)) / 10) * 10;
      lines.push(`${C(o)}, 전투력 ${o.power}. 몸값은 ${approx}골드쯤 부른다더군.`);
    }
  } else {
    lines.push('다음 상인이 데려올 용병 명단을 통째로 빼 왔지:');
    for (const o of offers) lines.push(`${o.special ? '★ ' : ''}${C(o)} ${o.name} — 전투력 ${o.power}, ${o.price}골드`);
  }
  return { lines, truth };
}

export function buyMerc(st, idx) {
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
  const o = st.market.mercs[idx];
  if (!o || o.sold) return fail('이미 고용된 용병입니다');
  if (st.market.hired >= RULES.mercLimit) return fail(`한 턴에 용병은 ${RULES.mercLimit}명까지만 고용할 수 있습니다`);
  if (o.price > st.gold) return fail('금화가 모자랍니다');
  st.gold -= o.price; o.sold = true; st.stats.spentMercs += o.price; st.market.hired += 1;
  const m = makeMerc(st, o.cls, o.power, PLAYER_CAPITAL);
  m.name = o.name; m.fresh = true;
  st.mercs.push(m);
  return { ok: true, merc: m };
}

export function endTrade(st) {
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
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
  if (!m || st.phase !== 'deploy') return fail('배치 턴이 아닙니다');
  if (tid === m.at) { m.atk = null; m.dest = null; return { ok: true, kind: 'stay' }; }
  if (!canReach(st, m, tid)) return fail(st.terr[tid].owner === 'P' ? '한 턴에 한 칸(맞닿은 군집)만 움직일 수 있습니다' : '맞닿은 군집만 정벌할 수 있습니다');
  const path = [m.at, tid];
  if (st.terr[tid].owner === 'P') { m.dest = tid; m.atk = null; return { ok: true, kind: 'move', path }; }
  m.atk = tid; m.dest = null;
  return { ok: true, kind: 'atk', path };
}
export function cancelOrder(st, mercId) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('배치 턴이 아닙니다');
  const had = m.atk != null || m.dest != null;
  m.atk = null; m.dest = null;
  return { ok: true, had };
}
export function orderPath(st, m) {
  if (m.atk != null) return [m.at, m.atk];
  if (m.dest != null) return [m.at, m.dest];
  return null;
}
// 시뮬레이션·이전 화면 호환용
export const station = (st, id, tid) => order(st, id, tid);
export const orderAttack = (st, id, tid) => (tid == null ? order(st, id, st.mercs.find((x) => x.id === id)?.at) : order(st, id, tid));

// ── 턴 종료: 적국도 같은 규칙으로 움직인 뒤 전투 → 세금 → 시세 ─────────
export function endDeploy(st) {
  if (st.phase !== 'deploy') return fail('배치 턴이 아닙니다');
  const rep = { turn: st.turn, battles: [], marches: [], income: 0, destroyed: [], lostMercs: 0, before: st.terr.map((t) => t.owner) };
  const worthBefore = netWorth(st);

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
  // 3) 정리
  for (const m of st.mercs) { m.atk = null; m.dest = null; m.fresh = false; if (st.terr[m.at].owner !== 'P') m.at = PLAYER_CAPITAL; }
  for (const k of RIVALS) {
    const ai = st.ai[k];
    ai.plan = [];
    for (const u of ai.units) { u.atk = null; u.fresh = false; if (st.terr[u.at].owner !== k) u.at = KINGDOMS[k].capital; u.from = u.at; }
  }
  // 4) 세금
  if (!st.result) {
    rep.income = income(st, 'P');
    st.gold += rep.income;
    const d = diffOf(st);
    for (const k of RIVALS) if (st.ai[k].alive) st.ai[k].gold += Math.round(income(st, k) * d.aiIncome) + 10;
  }
  // 5) 시세 변동
  const before = { ...st.prices };
  const holdBefore = invValue(st);
  updatePrices(st);
  const R = st.market.rumor;
  for (const n of st.notebook) if (n.turn === st.turn && n.topic === 'market' && n.result == null) n.result = R.truth;
  st.marketNews = {
    turn: st.turn, events: [...st.pending], before, after: { ...st.prices },
    holdBefore, holdAfter: invValue(st), rumor: R.bought ? { ...R } : null,
  };
  st.lastEvents = [...st.pending];
  // 6) 승패
  if (!st.result && RIVALS.every((k) => !st.ai[k].alive)) st.result = 'win';
  rep.worthBefore = worthBefore;
  rep.worthAfter = netWorth(st);
  st.report = rep;
  st.history.push({ turn: st.turn, worth: netWorth(st), terr: ownedBy(st, 'P').length, power: armyPower(st) });
  st.phase = st.result ? 'over' : 'report';
  return { ok: true, report: rep };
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
    attCls: units.map((u) => u.cls), defCls: N.defs.map((u) => u.cls),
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
    t.owner = att;
    // 정벌대는 그 군집에 그대로 머문다 (다음 턴 그곳에서 시작)
    for (const u of units) { u.at = T; u.atk = null; if (att !== 'P') u.from = T; if (att === 'P') u.wins = (u.wins || 0) + 1; }
    if (att === 'P') {
      st.stats.conquered += 1;
      b.loot = genLoot(st, t, def);
      for (const l of b.loot) addInv(st, l.id, l.qty, 0);
    }
    if (RIVALS.includes(def) && KINGDOMS[def].capital === T) destroy(st, def, rep);
    if (def === 'P' && T === PLAYER_CAPITAL) st.result = 'lose';
  } else {
    // 정벌 실패: 정벌대 전원 전사, 단 '살아남는' 기술이 있으면 출발한 곳으로 돌아온다
    const saved = units.filter(survives), dead = units.filter((u) => !survives(u));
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
  let total = lv.loot * (0.8 + rnd(st) * 0.4);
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
    ai.units.push({ id: st.nextId++, cls: o.cls, power: o.power, at: K.capital, atk: null, from: K.capital, fresh: true });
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
export { ITEM, MERC, EVENT, RUMOR_GRADES, RUMOR_TOPICS };
