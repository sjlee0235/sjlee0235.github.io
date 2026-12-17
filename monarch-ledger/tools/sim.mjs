// 밸런스 시뮬레이션: node monarch-ledger/tools/sim.mjs [판 수] [난이도]
// 봇 전략 3가지(투자 안 함 / 무작위 투자 / 찌라시 투자)로 승률·걸린 턴·투자 손익을 잰다.
import * as E from '../js/engine.js';
import { LEVELS, KINGDOMS, RIVALS, EVENT, EVENTS, ITEM, GOODS } from '../js/data.js';
const evOfLine = (line) => EVENTS.find((e) => e.rumors.includes(line))?.id;

const N = +(process.argv[2] || 200);
const DIFFS = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
const CAP = 70;
const [KEEP, CAPKEEP, EST, THR] = (process.env.BOT || '0.35,0.15,1,0.7').split(',').map(Number);

function trade(st, mode) {
  // 지난 턴 물건 정리 (전리품 포함 전부 판다)
  for (const id of Object.keys(st.inv)) E.sell(st, id, st.inv[id].qty);
  if (mode === 'trader') traderInvest(st);
  // 전쟁 정보: 시장 찌라시를 사지 않는 봇은 쓸 만한 적국 동향을 산다
  if ((mode === 'none' || mode === 'random') && st.market.rumor.grade !== 'low' && st.market.rumor.price < st.gold * 0.2) E.buyRumor(st, 'enemy');
  const val = (o) => o.price / (o.power * (o.special ? 1.35 : 1));
  const offers = st.market.mercs.map((o, i) => ({ o, i })).sort((a, b) => val(a.o) - val(b.o));
  for (const { o, i } of offers) if (val(o) <= 5.4 && o.price <= st.gold) E.buyMerc(st, i);
  if (mode === 'rumor' && st.gold > 120) {
    const R = st.market.rumor;
    if (R.price < st.gold * 0.25) E.buyRumor(st, 'market');
    const score = {};
    for (const line of R.bought === 'market' ? R.lines : []) {
      const ev = evOfLine(line); if (!ev) continue;
      const w = { low: 0.3, mid: 0.6, high: 0.9, top: 1 }[R.grade];
      for (const [k, v] of Object.entries(EVENT[ev].fx)) {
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
  const R = st.market.rumor;
  if ((R.grade === 'high' || R.grade === 'top') && R.price < st.gold * 0.3) E.buyRumor(st, 'market');
  const score = {};
  for (const line of R.bought === 'market' ? R.lines : []) {
    const ev = evOfLine(line); if (!ev) continue;
    const w = 1;
    for (const [k, v] of Object.entries(EVENT[ev].fx)) {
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

// 한 턴 한 칸 규칙에 맞춘 단순 봇: 국경 방어 → 맞닿은 약한 군집 정벌 → 남은 병력은 국경 쪽으로 한 칸
function deploy(st) {
  const mine = new Set(E.ownedBy(st, 'P').map((t) => t.id));
  const front = (id) => E.ADJ[id].some((n) => st.terr[n].owner !== 'P');
  // 국경까지 거리
  const dist = {};
  const q = [...mine].filter(front);
  for (const id of q) dist[id] = 0;
  while (q.length) { const c = q.shift(); for (const n of E.ADJ[c]) if (mine.has(n) && !(n in dist)) { dist[n] = dist[c] + 1; q.push(n); } }
  // 군집별 방어 필요량
  const keep = {};
  for (const id of mine) {
    const rivalNear = E.ADJ[id].filter((n) => RIVALS.includes(st.terr[n].owner));
    // 적국 병력은 안 보이므로 '적도 나만큼 강하다'고 어림해 국경 군집에 나눠 둔다
    const fronts = [...mine].filter((x) => E.ADJ[x].some((n) => RIVALS.includes(st.terr[n].owner))).length || 1;
    let w = rivalNear.length ? (E.armyPower(st) * KEEP) / fronts - LEVELS[st.terr[id].level].def * 0.5 : 0;
    if (id === 0) w = Math.max(w, E.armyPower(st) * CAPKEEP);
    keep[id] = Math.max(0, w);
  }
  const used = new Set();
  // 정벌: 맞닿은 군집마다, 그 옆에 있는 용병으로 (방어 필요량을 넘는 몫만)
  const cands = st.terr.filter((t) => t.owner !== 'P' && E.ADJ[t.id].some((n) => mine.has(n)))
    .map((t) => {
      const cap = E.isCapitalOf(t.id) && t.owner !== 'N' ? 3 : 1;
      const k = E.knownDefense(st, t.id);
      // 모르면 '적도 나만큼 강하다'고 어림: 내 병력을 내 군집 수로 나눈 만큼 숨어 있다고 본다
      const d = k.hi ?? k.base + (t.owner === 'N' ? 0 : Math.min((E.armyPower(st) / Math.max(1, mine.size)) * EST, 25 + st.turn * 9));
      return { t, d, score: (LEVELS[t.level].income * cap) / Math.max(d, 10) };
    })
    .sort((a, b) => b.score - a.score);
  for (const c of cands) {
    const avail = st.mercs.filter((m) => !used.has(m.id) && E.ADJ[m.at].includes(c.t.id)).sort((a, b) => b.power - a.power);
    const spare = {};
    for (const m of st.mercs) spare[m.at] = (spare[m.at] || 0) + m.power;
    for (const id in spare) spare[id] -= keep[id] || 0;
    const squad = [];
    for (const m of avail) {
      if (spare[m.at] < m.power * 0.5) continue;
      squad.push(m); spare[m.at] -= m.power;
      const base = Math.max(...squad.map((x) => LEVELS[st.terr[x.at].level].atk));
      if (E.winProb(base + E.attackPowerSum(squad), c.d) >= THR + 0.05) break;
    }
    if (!squad.length) continue;
    const base = Math.max(...squad.map((x) => LEVELS[st.terr[x.at].level].atk));
    if (E.winProb(base + E.attackPowerSum(squad), c.d) < THR) continue;
    for (const m of squad) { used.add(m.id); E.order(st, m.id, c.t.id); }
  }
  // 남은 병력: 신병은 방어가 가장 모자란 국경으로, 나머지는 국경 쪽으로 한 칸
  const load = {};
  for (const m of st.mercs) if (!used.has(m.id)) load[m.at] = (load[m.at] || 0) + m.power;
  for (const m of st.mercs) {
    if (used.has(m.id) || !m.fresh) continue;
    let best = null;
    for (const id of mine) if (dist[id] === 0 && (best == null || (keep[id] || 0) - (load[id] || 0) > (keep[best] || 0) - (load[best] || 0))) best = id;
    if (best != null && best !== m.at && (keep[best] || 0) - (load[best] || 0) > 0 && (m.at !== 0 || (load[0] || 0) - m.power >= keep[0])) {
      E.order(st, m.id, best); load[m.at] -= m.power; load[best] = (load[best] || 0) + m.power; used.add(m.id);
    }
  }
  for (const m of st.mercs) {
    if (used.has(m.id) || !(m.at in dist) || dist[m.at] === 0) continue;
    if (m.at === 0 && E.garrison(st, 0) - m.power < keep[0]) continue;
    const n = E.ADJ[m.at].find((x) => mine.has(x) && dist[x] < dist[m.at]);
    if (n != null) E.order(st, m.id, n);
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
