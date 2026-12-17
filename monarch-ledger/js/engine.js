// 군주의 장부 — 게임 규칙 엔진. 화면과 분리되어 있고, 같은 시드면 같은 결과(결정적).
// 상태(st)는 순수 JSON이라 그대로 저장·불러오기 할 수 있다.
import {
  LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, LINKS, ITEMS, ITEM, GOODS, SPECIALS,
  EVENTS, EVENT, CALM_RUMORS, RUMOR_GRADES, RUMOR_TOPICS, ENEMY_FEEL, MERC_CLASSES, MERC, MERC_NAMES, MERCHANTS,
} from './data.js';

export const SAVE_VERSION = 2;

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
    for (const p of [22, 16, 12]) ai.units.push({ id: st.nextId++, power: Math.round(p * d.aiStart), at: cap, atk: null, from: cap });
    const second = st.terr.find((t) => t.owner === k && t.id !== cap);
    if (second) ai.units.push({ id: st.nextId++, power: Math.round(10 * d.aiStart), at: second.id, atk: null, from: second.id });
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

// 주둔 병력 (정벌 나가는 병력 제외, 이번 턴 이동해 오는 병력 포함). 적국 것은 화면에 그대로 보여 주지 않는다.
export function garrison(st, tid) {
  const t = st.terr[tid];
  if (t.owner === 'P') return sum(st.mercs.filter((m) => placeOf(m) === tid && m.atk == null), (m) => m.power);
  if (st.ai[t.owner]) return sum(st.ai[t.owner].units.filter((u) => u.at === tid), (u) => u.power);
  return 0;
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
  const src = attackSource(st, 'P', target);
  const units = st.mercs.filter((m) => m.atk === target);
  const base = src >= 0 ? LEVELS[st.terr[src].level].atk : 0;
  const a = src >= 0 ? base + sum(units, (m) => m.power) : 0;
  const k = knownDefense(st, target);
  return { src, base, units, a, def: k, pBest: winProb(a, k.lo), pWorst: k.hi == null ? null : winProb(a, k.hi) };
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
  if (turn >= 5 && rnd(st) < RULES.legendChance) {
    const L = pick(st, MERC_CLASSES.filter((c) => c.legend));
    mercs[0] = offerOf(st, L, turn);
  }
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
  return { merchant: mer.id, stock, lots, rumor, mercs: plan.mercs.map((o) => ({ ...o, sold: false })) };
}

function offerOf(st, cls, turn) {
  const power = Math.round(ri(st, cls.min, cls.max) * (1 + RULES.mercGrow * (turn - 1)));
  const mult = Math.min(1.75, Math.max(0.55, Math.exp(gauss(st) * 0.3)));
  const price = Math.max(5, Math.round(power * RULES.mercPPP * mult));
  return { cls: cls.id, name: pick(st, MERC_NAMES), power, price, legend: !!cls.legend };
}
function makeOffer(st, mer, turn) {
  const open = MERC_CLASSES.filter((c) => !c.legend && c.unlock <= turn);
  const weights = open.map((c, i) => (i >= open.length - 4 ? 2 : 1));
  let cls;
  if (mer.mercBias && rnd(st) < 0.3) cls = MERC[mer.mercBias];
  else {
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
  const best = offers.reduce((a, b) => (b.power > a.power ? b : a));
  const C = (o) => MERC[o.cls].name;
  const lines = [];
  let truth = true;
  if (g.id === 'low') {
    const strong = best.legend || best.power >= 30 * (1 + RULES.mercGrow * st.turn);
    truth = rnd(st) < 0.65;
    const say = truth ? strong : !strong;
    lines.push(say ? '다음 상인 수레에 굉장한 녀석이 탄다더군. 금화를 아껴 두라고.' : '다음 상인은 별 볼 일 없는 풋내기들만 데려온다나.');
  } else if (g.id === 'mid') {
    lines.push(`다음 턴엔 ${josa(C(best), '이', '가')} 온다더군.${best.legend ? ' 전설로만 듣던 그 사람 말이야!' : ''}`);
  } else if (g.id === 'high') {
    const approx = Math.round((best.price * (0.88 + rnd(st) * 0.24)) / 10) * 10;
    lines.push(`다음 턴 가장 센 용병은 ${C(best)}, 전투력 ${best.power}. 몸값은 ${approx}골드쯤 부른다더군.`);
  } else {
    lines.push('다음 상인이 데려올 용병 명단을 통째로 빼 왔지:');
    for (const o of offers) lines.push(`${C(o)} ${o.name} — 전투력 ${o.power}, ${o.price}골드`);
  }
  return { lines, truth };
}

export function buyMerc(st, idx) {
  if (st.phase !== 'trade') return fail('거래 턴이 아닙니다');
  const o = st.market.mercs[idx];
  if (!o || o.sold) return fail('이미 고용된 용병입니다');
  if (o.price > st.gold) return fail('금화가 모자랍니다');
  st.gold -= o.price; o.sold = true; st.stats.spentMercs += o.price;
  const m = makeMerc(st, o.cls, o.power, PLAYER_CAPITAL);
  m.name = o.name;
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
export function order(st, mercId, tid) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('배치 턴이 아닙니다');
  if (tid === m.at) { m.atk = null; m.dest = null; return { ok: true, kind: 'stay' }; }
  const path = findPath(st, 'P', m.at, tid);
  if (!path) return fail(st.terr[tid].owner === 'P' ? '이어진 길이 없습니다' : '맞닿은 내 군집을 거쳐야 정벌할 수 있습니다');
  if (st.terr[tid].owner === 'P') { m.dest = tid; m.atk = null; return { ok: true, kind: 'move', path }; }
  m.atk = tid; m.dest = null;
  return { ok: true, kind: 'atk', path };
}
export function orderPath(st, m) {
  if (m.atk != null) return findPath(st, 'P', m.at, m.atk);
  if (m.dest != null) return findPath(st, 'P', m.at, m.dest);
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
    const g = groups.get(key) || { owner: 'P', kind: m.atk != null ? 'atk' : 'move', path, n: 0, power: 0 };
    g.n++; g.power += m.power; groups.set(key, g);
  }
  rep.marches.push(...groups.values());
  for (const m of st.mercs) if (m.dest != null) { m.at = m.dest; m.dest = null; }
  for (const k of RIVALS) {
    if (!st.ai[k].alive) continue;
    for (const p of st.ai[k].plan) {
      const units = st.ai[k].units.filter((u) => u.atk === p.target);
      if (!units.length) continue;
      const src = attackSource(st, k, p.target);
      if (src < 0) continue;
      rep.marches.push({ owner: k, kind: 'atk', path: [src, p.target], n: units.length, power: sum(units, (u) => u.power) });
    }
  }

  // 1) 내 정벌
  const targets = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  for (const T of targets) {
    const units = st.mercs.filter((m) => m.atk === T);
    if (st.terr[T].owner === 'P' || attackSource(st, 'P', T) < 0) { units.forEach((m) => (m.atk = null)); continue; }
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
    if (!units.length || attackSource(st, p.k, p.target) < 0) continue;
    battle(st, p.k, p.target, units, rep, 1);
  }
  // 3) 정리
  for (const m of st.mercs) { m.atk = null; m.dest = null; if (st.terr[m.at].owner !== 'P') m.at = PLAYER_CAPITAL; }
  for (const k of RIVALS) {
    const ai = st.ai[k];
    ai.plan = [];
    for (const u of ai.units) { u.atk = null; if (st.terr[u.at].owner !== k) u.at = KINGDOMS[k].capital; u.from = u.at; }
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
  const src = attackSource(st, att, T);
  const a = LEVELS[st.terr[src].level].atk + sum(units, (u) => u.power);
  const gar = garrison(st, T);
  const d = baseDefense(st, T) + gar;
  const p = winProb(a, d);
  const win = rnd(st) < p;
  const b = { att, def, target: T, src, a: Math.round(a), d: Math.round(d), gar: Math.round(gar), p, win, wave, nAtt: units.length, dead: [], loot: [] };
  if (def === 'P') b.nDef = st.mercs.filter((m) => m.at === T && m.atk == null).length;
  else if (st.ai[def]) b.nDef = st.ai[def].units.filter((u) => u.at === T).length;
  else b.nDef = 0;
  if (win) {
    if (def === 'P') {
      const dead = st.mercs.filter((m) => m.at === T && m.atk == null);
      b.dead = dead.map((m) => ({ name: m.name, cls: m.cls, power: m.power }));
      st.mercs = st.mercs.filter((m) => !dead.includes(m));
      st.stats.mercsLost += dead.length; rep.lostMercs += dead.length;
      st.stats.lostTerr += 1;
    } else if (st.ai[def]) {
      st.ai[def].units = st.ai[def].units.filter((u) => u.at !== T);
    }
    t.owner = att;
    for (const u of units) { u.at = T; u.atk = null; if (att === 'P') u.wins = (u.wins || 0) + 1; }
    if (att === 'P') {
      st.stats.conquered += 1;
      b.loot = genLoot(st, t, def);
      for (const l of b.loot) addInv(st, l.id, l.qty, 0);
    }
    if (RIVALS.includes(def) && KINGDOMS[def].capital === T) destroy(st, def, rep);
    if (def === 'P' && T === PLAYER_CAPITAL) st.result = 'lose';
  } else if (att === 'P') {
    b.dead = units.map((m) => ({ name: m.name, cls: m.cls, power: m.power }));
    st.mercs = st.mercs.filter((m) => !units.includes(m));
    st.stats.mercsLost += units.length; rep.lostMercs += units.length;
  } else {
    st.ai[att].units = st.ai[att].units.filter((u) => !units.includes(u));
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
function aiPrepare(st, k) {
  const ai = st.ai[k];
  const K = KINGDOMS[k];
  const d = diffOf(st);
  const spend = Math.floor(ai.gold * (1 - K.bank));
  if (spend >= 20) {
    let power = spend / (RULES.mercPPP * (0.9 + rnd(st) * 0.25));
    ai.gold -= spend;
    const chunk = 8 + st.turn * 1.2;
    while (power > 2) {
      const p = Math.min(power, Math.round(chunk * (0.7 + rnd(st) * 0.6)));
      ai.units.push({ id: st.nextId++, power: Math.round(p), at: K.capital, atk: null, from: K.capital });
      power -= p;
    }
  }
  ai.plan = [];
  for (const u of ai.units) { u.atk = null; u.from = u.at; }
  const own = new Set(ownedBy(st, k).map((t) => t.id));
  if (!own.size) return;
  const total = sum(ai.units, (u) => u.power);
  let budget = total * K.atkShare;
  const thrMul = (d.aiThreshold / (1 - d.aiThreshold)) ** (1 / RULES.battleExp);
  const cands = [];
  for (const t of st.terr) {
    if (t.owner === k) continue;
    const src = attackSource(st, k, t.id);
    if (src < 0) continue;
    if (t.owner === 'P' && st.turn <= d.grace) continue;
    // 남의 병력은 정확히 모른다: 지난 턴 배치에 ±25% 어림
    const guess = garrison(st, t.id) * (0.75 + rnd(st) * 0.5);
    const def = baseDefense(st, t.id) + guess;
    const need = Math.max(4, def * thrMul - LEVELS[st.terr[src].level].atk);
    let value = LEVELS[t.level].income * 3 + LEVELS[t.level].loot * 0.3;
    if (t.owner === 'P') value *= K.aggro;
    if (isCapitalOf(t.id) && t.owner !== 'N') value *= 1.8;
    cands.push({ T: t.id, src, need, score: value / Math.max(need, 12) });
  }
  cands.sort((a, b) => b.score - a.score);
  const free = [...ai.units].sort((a, b) => b.power - a.power);
  for (const c of cands) {
    if (ai.plan.length >= d.aiAttacks) break;
    if (c.need * 1.1 > budget) continue;
    let got = 0;
    for (const u of free) {
      if (u.atk != null) continue;
      if (got >= c.need * 1.15) break;
      u.atk = c.T; u.at = c.src; got += u.power;
    }
    budget -= got;
    ai.plan.push({ target: c.T });
  }
  const terrs = [...own].map((id) => {
    const t = st.terr[id];
    const enemies = ADJ[id].filter((n) => st.terr[n].owner !== k);
    const nearP = enemies.some((n) => st.terr[n].owner === 'P');
    let w = id === K.capital ? 3 : enemies.length ? 1 + 0.3 * t.level : 0.3;
    if (nearP) w += 0.5;
    return { id, w, got: 0 };
  });
  const W = sum(terrs, (x) => x.w);
  const stay = ai.units.filter((u) => u.atk == null).sort((a, b) => b.power - a.power);
  const pool = sum(stay, (u) => u.power);
  for (const u of stay) {
    let best = terrs[0], gap = -Infinity;
    for (const x of terrs) {
      const g = (x.w / W) * pool - x.got;
      if (g > gap) { gap = g; best = x; }
    }
    u.at = best.id; best.got += u.power;
  }
}

// ── 화면용 ───────────────────────────────────────────────────────
export function aiPower(st, k) { return sum(st.ai[k].units, (u) => u.power); }
export function kingdomAlive(st, k) { return k === 'P' ? st.result !== 'lose' : st.ai[k].alive; }
export { ITEM, MERC, EVENT, RUMOR_GRADES, RUMOR_TOPICS };
