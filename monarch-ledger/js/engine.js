// 군주의 장부 — 게임 규칙 엔진. 화면과 분리되어 있고, 같은 시드면 같은 결과(결정적).
// 상태(st)는 순수 JSON이라 그대로 저장·불러오기 할 수 있다.
import {
  LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, LINKS, ITEMS, ITEM, GOODS, SPECIALS,
  EVENTS, EVENT, CALM_RUMORS, SOURCES, WAR_RUMORS, MERC_CLASSES, MERC, MERC_NAMES, MERCHANTS,
} from './data.js';

export const SAVE_VERSION = 1;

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

// ── 지도 ─────────────────────────────────────────────────────────
export const ADJ = TERRITORIES.map(() => []);
for (const [a, b] of LINKS) { ADJ[a].push(b); ADJ[b].push(a); }

export const PLAYER_CAPITAL = KINGDOMS.P.capital;
export const diffOf = (st) => DIFFICULTY[st.diff] || DIFFICULTY.normal;
export const neutralMult = (turn) => RULES.neutralBase + RULES.neutralGrow * turn;
export const winProb = (a, d) => (a <= 0 ? 0 : d <= 0 ? 1 : a ** RULES.battleExp / (a ** RULES.battleExp + d ** RULES.battleExp));
export const isCapitalOf = (tid) => Object.keys(KINGDOMS).find((k) => KINGDOMS[k].capital === tid) || null;

// ── 새 게임 ──────────────────────────────────────────────────────
export function newGame(seed = Date.now(), diff = 'normal') {
  const d = DIFFICULTY[diff] || DIFFICULTY.normal;
  const st = {
    v: SAVE_VERSION, seed: seed >>> 0, rng: seed >>> 0, diff, turn: 0, phase: 'trade', result: null,
    gold: RULES.startGold,
    terr: TERRITORIES.map((t) => ({ id: t.id, owner: t.owner, level: t.level })),
    mercs: [], ai: {}, prices: {}, prevPrices: {}, inv: {}, market: null,
    pending: [], lastMerchant: null, report: null, marketNews: null, notebook: [],
    history: [], nextId: 1,
    stats: { conquered: 0, lostTerr: 0, tradePL: 0, mercsLost: 0, rumors: 0, lootSold: 0, spentMercs: 0 },
  };
  st.hist = {};
  for (const it of ITEMS) { st.prices[it.id] = it.base * (0.9 + rnd(st) * 0.2); st.hist[it.id] = [st.prices[it.id]]; }
  for (let i = 0; i < 6; i++) updatePrices(st); // 지난 시세 기록 (그래프용)
  st.prevPrices = { ...st.prices };
  for (const k of RIVALS) {
    const cap = KINGDOMS[k].capital;
    const ai = { gold: Math.round(120 * d.aiStart), alive: true, units: [], plan: [] };
    for (const p of [22, 16, 12]) ai.units.push({ id: st.nextId++, power: Math.round(p * d.aiStart), at: cap, atk: null });
    const second = st.terr.find((t) => t.owner === k && t.id !== cap);
    if (second) ai.units.push({ id: st.nextId++, power: Math.round(10 * d.aiStart), at: second.id, atk: null });
    st.ai[k] = ai;
  }
  st.mercs.push(makeMerc(st, 'militia', 6, PLAYER_CAPITAL));
  st.mercs.push(makeMerc(st, 'spear', 9, 1));
  startTurn(st);
  st.history.push({ turn: 0, worth: netWorth(st), terr: ownedBy(st, 'P').length, power: armyPower(st) });
  return st;
}

function makeMerc(st, cls, power, at) {
  return { id: st.nextId++, cls, name: pick(st, MERC_NAMES), power, at, atk: null, wins: 0 };
}

// ── 조회 ─────────────────────────────────────────────────────────
export const ownedBy = (st, k) => st.terr.filter((t) => t.owner === k);
export const armyPower = (st) => sum(st.mercs, (m) => m.power);
export const income = (st, k = 'P') => sum(ownedBy(st, k), (t) => LEVELS[t.level].income);
export const buyPrice = (st, id) => Math.max(1, Math.round(st.prices[id] * (1 + RULES.spread)));
export const sellPrice = (st, id) => Math.max(1, Math.floor(st.prices[id] * (1 - RULES.spread)));
export const invValue = (st) => sum(Object.entries(st.inv), ([id, h]) => h.qty * sellPrice(st, id));
export const netWorth = (st) => st.gold + invValue(st);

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

// 군집 방어력 = 레벨 기본 방어력 + 주둔 용병(공격 나가는 용병 제외)
export function garrison(st, tid) {
  const t = st.terr[tid];
  if (t.owner === 'P') return sum(st.mercs.filter((m) => m.at === tid && m.atk == null), (m) => m.power);
  if (st.ai[t.owner]) return sum(st.ai[t.owner].units.filter((u) => u.at === tid), (u) => u.power);
  return 0;
}
export const defensePower = (st, tid) => baseDefense(st, tid) + garrison(st, tid);

export function attackPreview(st, target) {
  const src = attackSource(st, 'P', target);
  const units = st.mercs.filter((m) => m.atk === target);
  const base = src >= 0 ? LEVELS[st.terr[src].level].atk : 0;
  const a = src >= 0 ? base + sum(units, (m) => m.power) : 0;
  const d = defensePower(st, target);
  return { src, base, units, a, d, p: winProb(a, d) };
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

function makeMarket(st) {
  const merchants = MERCHANTS.filter((m) => m.id !== st.lastMerchant);
  const mer = pick(st, merchants);
  st.lastMerchant = mer.id;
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
  const rumors = SOURCES.map((src) => makeRumor(st, src));
  const mercs = [];
  for (let i = 0; i < RULES.mercOffers; i++) mercs.push(makeOffer(st, mer));
  mercs.sort((a, b) => a.power - b.power);
  return { merchant: mer.id, stock, lots, rumors, mercs };
}

function makeRumor(st, src) {
  const price = Math.round(src.base + src.grow * (st.turn - 1));
  const truth = rnd(st) < src.trust;
  const wars = [];
  for (const k of RIVALS) for (const p of st.ai[k].plan) if (st.terr[p.target].owner === 'P') wars.push({ k, t: p.target });
  const mine = ownedBy(st, 'P');
  if (wars.length && rnd(st) < 0.35) {
    let k, t;
    if (truth) ({ k, t } = pick(st, wars));
    else {
      k = pick(st, RIVALS.filter((r) => st.ai[r].alive));
      const others = mine.filter((m) => !wars.some((w) => w.t === m.id));
      t = (others.length ? pick(st, others) : pick(st, mine)).id;
    }
    const text = pick(st, WAR_RUMORS).replace('{K}', KINGDOMS[k].short).replace('{T}', TERRITORIES[t].name);
    return { src: src.id, price, kind: 'war', truth, target: t, text, bought: false };
  }
  let text, eventId = null;
  if (truth) {
    if (st.pending.length) { eventId = pick(st, st.pending); text = pick(st, EVENT[eventId].rumors); }
    else text = pick(st, CALM_RUMORS);
  } else if (st.pending.length && rnd(st) < 0.2) {
    text = pick(st, CALM_RUMORS);
  } else {
    const fake = EVENTS.filter((e) => !st.pending.includes(e.id));
    const ev = pick(st, fake);
    eventId = ev.id; text = pick(st, ev.rumors);
  }
  return { src: src.id, price, kind: 'market', truth, eventId, text, bought: false };
}

function makeOffer(st, mer) {
  const open = MERC_CLASSES.filter((c) => c.unlock <= st.turn);
  const weights = open.map((c, i) => (i >= open.length - 4 ? 2 : 1));
  let cls;
  if (mer.mercBias && rnd(st) < 0.3) cls = MERC[mer.mercBias];
  else {
    let r = rnd(st) * sum(weights, (w) => w);
    cls = open[open.length - 1];
    for (let i = 0; i < open.length; i++) { r -= weights[i]; if (r < 0) { cls = open[i]; break; } }
  }
  const power = Math.round(ri(st, cls.min, cls.max) * (1 + RULES.mercGrow * (st.turn - 1)));
  const mult = Math.min(1.75, Math.max(0.55, Math.exp(gauss(st) * 0.3)));
  const price = Math.max(5, Math.round(power * RULES.mercPPP * mult));
  return { cls: cls.id, name: pick(st, MERC_NAMES), power, price, sold: false };
}

// ── 거래 단계 행동 ────────────────────────────────────────────────
const fail = (msg) => ({ ok: false, msg });
function addInv(st, id, qty, cost) {
  const h = st.inv[id] || (st.inv[id] = { qty: 0, cost: 0 });
  h.qty += qty; h.cost += cost;
}

export function buyGood(st, id, qty) {
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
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
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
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
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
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

export function buyRumor(st, idx) {
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
  const r = st.market.rumors[idx];
  if (!r || r.bought) return fail('이미 산 찌라시입니다');
  if (r.price > st.gold) return fail('금화가 모자랍니다');
  st.gold -= r.price; r.bought = true; st.stats.rumors += 1; st.stats.rumorGold = (st.stats.rumorGold || 0) + r.price;
  st.notebook.push({ turn: st.turn, src: r.src, text: r.text, kind: r.kind, result: null, idx });
  return { ok: true };
}

export function buyMerc(st, idx) {
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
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
  if (st.phase !== 'trade') return fail('거래 단계가 아닙니다');
  st.phase = 'deploy';
  return { ok: true };
}

// ── 배치 단계 행동 ────────────────────────────────────────────────
export function station(st, mercId, tid) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('배치 단계가 아닙니다');
  if (st.terr[tid].owner !== 'P') return fail('내 군집에만 주둔할 수 있습니다');
  m.at = tid; m.atk = null;
  return { ok: true };
}
export function orderAttack(st, mercId, target) {
  const m = st.mercs.find((x) => x.id === mercId);
  if (!m || st.phase !== 'deploy') return fail('배치 단계가 아닙니다');
  if (target == null) { m.atk = null; return { ok: true }; }
  if (st.terr[target].owner === 'P') return fail('내 군집은 공격할 수 없습니다');
  if (attackSource(st, 'P', target) < 0) return fail('맞닿은 내 군집이 있어야 정벌할 수 있습니다');
  m.atk = target;
  return { ok: true };
}

// ── 배치 끝: 전투 → 세금 → 시세 변동 ───────────────────────────────
export function endDeploy(st) {
  if (st.phase !== 'deploy') return fail('배치 단계가 아닙니다');
  const rep = { turn: st.turn, battles: [], income: 0, destroyed: [], lostMercs: 0 };
  const worthBefore = netWorth(st);

  // 1) 내 정벌
  const targets = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  for (const T of targets) {
    const units = st.mercs.filter((m) => m.atk === T);
    if (st.terr[T].owner === 'P' || attackSource(st, 'P', T) < 0) { units.forEach((m) => (m.atk = null)); continue; }
    battle(st, 'P', T, units, rep);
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
    battle(st, p.k, p.target, units, rep);
  }
  // 3) 정리: 명령 초기화, 잃은 땅에 있던 병력은 수도로 후퇴
  for (const m of st.mercs) { m.atk = null; if (st.terr[m.at].owner !== 'P') m.at = PLAYER_CAPITAL; }
  for (const k of RIVALS) {
    const ai = st.ai[k];
    ai.plan = [];
    for (const u of ai.units) { u.atk = null; if (st.terr[u.at].owner !== k) u.at = KINGDOMS[k].capital; }
  }
  // 4) 세금
  if (!st.result) {
    rep.income = income(st, 'P');
    st.gold += rep.income;
    const d = diffOf(st);
    for (const k of RIVALS) if (st.ai[k].alive) st.ai[k].gold += Math.round(income(st, k) * d.aiIncome) + 10;
  }
  // 5) 시세 변동 (투자 결과는 다음 턴 시작에 보여 준다)
  const before = { ...st.prices };
  const holdBefore = invValue(st);
  updatePrices(st);
  const rumorsBought = st.market.rumors.filter((r) => r.bought).map((r) => ({ ...r }));
  for (const n of st.notebook) if (n.turn === st.turn && n.result == null) n.result = st.market.rumors[n.idx].truth;
  st.marketNews = {
    turn: st.turn, events: [...st.pending], before, after: { ...st.prices },
    holdBefore, holdAfter: invValue(st), rumors: rumorsBought,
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

function battle(st, att, T, units, rep) {
  const t = st.terr[T];
  const def = t.owner;
  const src = attackSource(st, att, T);
  const a = LEVELS[st.terr[src].level].atk + sum(units, (u) => u.power);
  const d = defensePower(st, T);
  const p = winProb(a, d);
  const win = rnd(st) < p;
  const b = { att, def, target: T, src, a: Math.round(a), d: Math.round(d), p, win, dead: [], loot: [] };
  if (win) {
    // 방어하던 병력 전멸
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
  } else {
    if (att === 'P') {
      b.dead = units.map((m) => ({ name: m.name, cls: m.cls, power: m.power }));
      st.mercs = st.mercs.filter((m) => !units.includes(m));
      st.stats.mercsLost += units.length; rep.lostMercs += units.length;
    } else {
      st.ai[att].units = st.ai[att].units.filter((u) => !units.includes(u));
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

// ── 적국 인공지능 ─────────────────────────────────────────────────
function aiPrepare(st, k) {
  const ai = st.ai[k];
  const K = KINGDOMS[k];
  const d = diffOf(st);
  // 용병 고용
  const spend = Math.floor(ai.gold * (1 - K.bank));
  if (spend >= 20) {
    let power = spend / (RULES.mercPPP * (0.9 + rnd(st) * 0.25));
    ai.gold -= spend;
    const chunk = 8 + st.turn * 1.2;
    while (power > 2) {
      const p = Math.min(power, Math.round(chunk * (0.7 + rnd(st) * 0.6)));
      ai.units.push({ id: st.nextId++, power: Math.round(p), at: K.capital, atk: null });
      power -= p;
    }
  }
  // 침공 계획
  ai.plan = [];
  for (const u of ai.units) u.atk = null;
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
    const def = defensePower(st, t.id);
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
  // 남은 병력은 방어 배치: 수도 > 국경 > 안쪽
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
export { ITEM, MERC, EVENT, SOURCES };
