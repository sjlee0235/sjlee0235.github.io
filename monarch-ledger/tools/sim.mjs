// 밸런스 시뮬레이션: node monarch-ledger/tools/sim.mjs [판 수] [난이도]
// 봇 전략 3가지(투자 안 함 / 무작위 투자 / 찌라시 투자)로 승률·걸린 턴·투자 손익을 잰다.
import * as E from '../js/engine.js';
import { LEVELS, KINGDOMS, RIVALS, EVENT, ITEM, GOODS } from '../js/data.js';

const N = +(process.argv[2] || 200);
const DIFFS = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
const CAP = 70;

function trade(st, mode) {
  // 지난 턴 물건 정리 (전리품 포함 전부 판다)
  for (const id of Object.keys(st.inv)) E.sell(st, id, st.inv[id].qty);
  if (mode === 'trader') traderInvest(st);
  const offers = st.market.mercs.map((o, i) => ({ o, i })).sort((a, b) => a.o.price / a.o.power - b.o.price / b.o.power);
  for (const { o, i } of offers) if (o.price / o.power <= 5.2 && o.price <= st.gold) E.buyMerc(st, i);
  if (mode === 'rumor' && st.gold > 120) {
    st.market.rumors.forEach((r, i) => { if (r.price < st.gold * 0.25) E.buyRumor(st, i); });
    const score = {};
    for (const r of st.market.rumors) {
      if (!r.bought || r.kind !== 'market' || !r.eventId) continue;
      const w = r.src === 'maid' ? 1 : r.src === 'bard' ? 0.6 : 0.25;
      for (const [k, v] of Object.entries(EVENT[r.eventId].fx)) {
        const ids = k.startsWith('cat:') ? [] : [k];
        for (const id of ids) score[id] = (score[id] || 0) + v * w;
      }
    }
    const budget = st.gold * 0.9;
    for (const [id, s] of Object.entries(score).sort((a, b) => b[1] - a[1])) {
      if (s < 0.15) continue;
      const qty = Math.min(st.market.stock[id], Math.floor((budget * Math.min(1, s)) / E.buyPrice(st, id)));
      if (qty > 0) E.buyGood(st, id, qty);
    }
  }
  if (mode === 'random') {
    const g = GOODS[Math.floor(Math.random() * GOODS.length)];
    const qty = Math.min(st.market.stock[g.id], Math.floor((st.gold * 0.9) / E.buyPrice(st, g.id)));
    if (qty > 0) E.buyGood(st, g.id, qty);
  }
  E.endTrade(st);
}

// 투자 중시 봇: 믿을 만한 찌라시만 사고, 신호가 강하면 용병보다 먼저 돈의 절반 이상을 넣는다
function traderInvest(st) {
  if (st.gold < 160) return;
  st.market.rumors.forEach((r, i) => { if (r.src === 'maid' && r.price < st.gold * 0.2) E.buyRumor(st, i); });
  const score = {};
  for (const r of st.market.rumors) {
    if (!r.bought || r.kind !== 'market' || !r.eventId) continue;
    const w = r.src === 'maid' ? 1 : 0.7;
    for (const [k, v] of Object.entries(EVENT[r.eventId].fx)) {
      const ids = k.startsWith('cat:') ? Object.values(ITEM).filter((it) => it.cat === k.slice(4)).map((it) => it.id) : [k];
      for (const id of ids) score[id] = (score[id] || 0) + v * w;
    }
  }
  let budget = st.gold * 0.6;
  for (const [id, s] of Object.entries(score).sort((a, b) => b[1] - a[1])) {
    if (s < 0.18 || budget < 20) continue;
    if (ITEM[id].special) {
      const li = st.market.lots.findIndex((l) => l.id === id && l.qty > 0);
      if (li >= 0) { const l = st.market.lots[li]; const q = Math.min(l.qty, Math.floor(budget / l.price)); if (q > 0 && E.buyLot(st, li, q).ok) budget -= q * l.price; }
      continue;
    }
    if (ITEM[id].loot) continue;
    const qty = Math.min(st.market.stock[id], Math.floor(budget / E.buyPrice(st, id)));
    if (qty > 0 && E.buyGood(st, id, qty).ok) budget -= qty * E.buyPrice(st, id);
  }
}

function deploy(st) {
  const total = E.armyPower(st);
  const mine = E.ownedBy(st, 'P');
  const threatened = new Set();
  for (const r of st.market.rumors) if (r.bought && r.kind === 'war') threatened.add(r.target);
  // 방어 필요량: 적국과 맞닿은 군집
  const need = {};
  for (const t of mine) {
    const enemyNear = E.ADJ[t.id].filter((n) => RIVALS.includes(st.terr[n].owner));
    let w = 0;
    if (enemyNear.length) w = Math.max(...enemyNear.map((n) => E.garrison(st, n))) * 0.7 - LEVELS[t.level].def * 0.5;
    if (t.id === 0) w = Math.max(w, total * 0.25);
    if (threatened.has(t.id)) w *= 1.5;
    need[t.id] = Math.max(0, w);
  }
  const free = [...st.mercs].sort((a, b) => b.power - a.power);
  for (const m of free) m.atk = null;
  // 공격 후보
  const cands = st.terr.filter((t) => t.owner !== 'P' && E.attackSource(st, 'P', t.id) >= 0)
    .map((t) => {
      const src = E.attackSource(st, 'P', t.id);
      const d = E.defensePower(st, t.id);
      const req = d * (0.85 / 0.15) ** 0.25 - LEVELS[st.terr[src].level].atk;
      const cap = E.isCapitalOf(t.id) && t.owner !== 'N' ? 3 : 1;
      return { t, req, score: (LEVELS[t.level].income * cap) / Math.max(req, 10) };
    })
    .sort((a, b) => b.score - a.score);
  const defPool = Object.values(need).reduce((s, x) => s + x, 0);
  let atkBudget = total - defPool;
  const used = new Set();
  for (const c of cands) {
    if (c.req > atkBudget) continue;
    let got = 0;
    for (const m of free.slice().reverse()) {
      if (used.has(m.id) || got >= c.req * 1.05) continue;
      used.add(m.id); E.orderAttack(st, m.id, c.t.id); got += m.power;
    }
    atkBudget -= got;
  }
  // 남은 병력 방어 배치
  const rest = free.filter((m) => !used.has(m.id));
  const ids = Object.keys(need).map(Number).sort((a, b) => need[b] - need[a]);
  for (const m of rest) {
    const tgt = ids.find((id) => need[id] > 0) ?? 0;
    E.station(st, m.id, tgt);
    need[tgt] -= m.power;
  }
  E.endDeploy(st);
}

function play(seed, diff, mode) {
  const st = E.newGame(seed, diff);
  while (!st.result && st.turn < CAP) {
    trade(st, mode);
    deploy(st);
    if (st.phase === 'report') E.nextTurn(st);
  }
  return st;
}

for (const diff of DIFFS) {
  for (const mode of ['none', 'random', 'rumor', 'trader']) {
    let loseTurns = [], win = 0, lose = 0, turns = 0, pl = 0, lostMercs = 0, aiDead = 0, t10 = 0;
    const rows = [];
    for (let s = 1; s <= N; s++) {
      const st = play(s * 7919, diff, mode);
      if (st.result === 'win') { win++; turns += st.turn; }
      if (st.result === 'lose') { lose++; loseTurns.push(st.turn); }
      pl += st.stats.tradePL - st.stats.lootSold - (st.stats.rumorGold || 0);
      lostMercs += st.stats.mercsLost;
      aiDead += RIVALS.filter((k) => !st.ai[k].alive).length;
      const h10 = st.history.find((h) => h.turn === 10);
      if (h10) t10 += h10.terr;
      rows.push(st.turn);
    }
    rows.sort((a, b) => a - b);
    console.log(`${diff.padEnd(6)} ${mode.padEnd(6)} 승 ${(win / N * 100).toFixed(0)}% 패 ${(lose / N * 100).toFixed(0)}% ` +
      `평균승리턴 ${(turns / Math.max(1, win)).toFixed(1)} 중앙턴 ${rows[N >> 1]} 투자순익(찌라시값 뺌) ${(pl / N).toFixed(0)} ` +
      `용병사망 ${(lostMercs / N).toFixed(1)} 멸망적국 ${(aiDead / N).toFixed(2)} 10턴영토 ${(t10 / N).toFixed(1)} 패배턴중앙 ${loseTurns.sort((a,b)=>a-b)[loseTurns.length>>1]}`);
  }
}
