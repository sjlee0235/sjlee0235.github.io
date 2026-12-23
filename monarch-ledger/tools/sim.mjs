// 밸런스 시뮬레이션: node monarch-ledger/tools/sim.mjs [판 수] [난이도]
// 봇 전략 3가지(투자 안 함 / 무작위 투자 / 밀정 보고로 투자)로 승률·걸린 날·투자 손익·성안 살림을 잰다.
import * as E from '../js/engine.js';
import { DIFFICULTY, LEVELS, KINGDOMS, RIVALS, EVENT, EVENTS, ITEM, GOODS } from '../js/data.js';
import { LORDS, VISIT, EDICT } from '../js/content.js';
const evOfLine = (line) => EVENTS.find((e) => e.rumors.includes(line))?.id;

const N = +(process.argv[2] || 200);
const DIFFS = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
const CAP = 70;
// 난이도 값 시험: TUNE='{"aiIncome":0.8}'
if (process.env.TUNE) for (const d of DIFFS) Object.assign(DIFFICULTY[d], JSON.parse(process.env.TUNE));
const [KEEP, CAPKEEP, EST, THR, SPIES] = (process.env.BOT || '0.35,0.15,1,0.7,3').split(',').map(Number);

// 성안 살림 봇: 식량이 모자라지 않게 농부를 두고, 밀정 2명·사제 1명을 갖추고, 꽉 찬 건물을 올린다
function home(st) {
  const fullJob = (job) => E.jobCount(st, job) >= E.slotCap(st, job);
  const houseFull = () => st.people.length >= E.houseCap(st);
  const wantFarmer = () => E.foodNet(st) < 4 || st.food < 12;
  const wantSpy = () => E.spyCount(st) < (st.turn > 10 ? SPIES : 2);
  const wantPriest = () => E.jobCount(st, 'priest') < (st.mood < 55 || st.plague.P > 0 || st.reports.some((r) => r.topic === 'omen' && r.warn) ? 2 : 1);
  // 건물 하나 올리기
  const up = (id) => E.upgradeCost(st, id) != null && E.upgradeCost(st, id) <= st.gold * 0.6 && E.upgrade(st, id).ok;
  if (houseFull()) up('house');
  else if (wantFarmer() && fullJob('farmer')) up('farm');
  else if (st.mercs.length >= E.barracksCap(st) - 2) up('barracks');
  else if (st.turn > 10 && fullJob('spy') && E.spyCount(st) < SPIES) up('attic');
  else if (st.mood < 50 && fullJob('priest')) up('chapel');
  // 백성 모집 (특기 먼저)
  const order = st.market.people.map((o, i) => ({ o, i })).sort((x, y) => (y.o.talent ? 1 : 0) - (x.o.talent ? 1 : 0));
  for (const { o, i } of order) {
    if (o.sold || E.canHirePerson(st, o)) continue;
    if ((o.job === 'farmer' && wantFarmer()) || (o.job === 'spy' && wantSpy()) || (o.job === 'priest' && wantPriest())) E.hirePerson(st, i);
  }
}
function feed(st) {
  const after = st.food + E.foodNet(st);
  if (after < 0) E.buyFood(st, -after + 2);
}

// 칙령·알현·과제: 칙령은 희귀한 것 먼저, 알현은 고를 수 있는 것 중 아무거나, 과제 상은 바로 받는다
const LORD = process.env.LORD || null, NOVEL = process.env.NOVEL !== '0', LEG = process.env.LEGACY ? JSON.parse(process.env.LEGACY) : {};
function court(st) {
  while (st.draft) { const o = { l: 3, r: 2, c: 1 }; const i = st.draft.map((id, k) => [o[EDICT[id].tier] + Math.random(), k]).sort((a, b) => b[0] - a[0])[0][1]; E.pickEdict(st, i); }
  if (st.visit && !st.visit.done) {
    const ok = VISIT[st.visit.id].o.map((_, i) => i).filter((i) => !E.visitBlock(st, i));
    E.answerVisit(st, ok[Math.floor(Math.random() * ok.length)]);
  }
  for (let i = st.quests.length - 1; i >= 0; i--) E.claimQuest(st, i);
  if (st.draft) court(st);
}

function trade(st, mode) {
  if (NOVEL) court(st);
  // 지난 턴 물건 정리 (전리품 포함 전부 판다)
  for (const id of Object.keys(st.inv)) E.sell(st, id, st.inv[id].qty);
  home(st);
  if (mode === 'report') reportInvest(st);
  const val = (o) => o.price / (o.power * (o.special ? 1.35 : 1));
  const offers = st.market.mercs.map((o, i) => ({ o, i })).sort((a, b) => val(a.o) - val(b.o));
  // 용병은 먹일 수 있을 만큼만
  for (const { o, i } of offers) if (val(o) <= 5.4 && o.price <= st.gold && E.foodNet(st) + st.food / 6 >= 1) E.buyMerc(st, i);
  if (mode === 'random') {
    const g = GOODS[Math.floor(Math.random() * GOODS.length)];
    const qty = Math.min(st.market.stock[g.id], Math.floor((st.gold * 0.5) / E.buyPrice(st, g.id)));
    if (qty > 0) E.buyGood(st, g.id, qty);
  }
  feed(st);
  E.endTrade(st);
}

// 밀정의 시세 보고를 믿고 투자하는 봇 (등급이 높을수록 크게)
function reportInvest(st) {
  if (st.gold < 160) return;
  const score = {};
  for (const r of st.reports.filter((x) => x.topic === 'market')) {
    const w = r.sure ? 1 : { low: 0.3, mid: 0.6, high: 0.9, top: 1 }[r.grade];
    for (const line of r.lines) {
      const ev = evOfLine(line); if (!ev) continue;
      for (const [k, v] of Object.entries(EVENT[ev].fx)) {
        const ids = k.startsWith('cat:') ? [] : [k];
        for (const id of ids) score[id] = (score[id] || 0) + v * w;
      }
    }
  }
  const budget = st.gold * 0.5;
  for (const [id, s] of Object.entries(score).sort((a, b) => b[1] - a[1])) {
    if (s < 0.15) continue;
    const qty = Math.min(st.market.stock[id], Math.floor((budget * Math.min(1, s)) / E.buyPrice(st, id)));
    if (qty > 0) E.buyGood(st, id, qty);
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
    // 밀정이 침범을 알려 주면 그 영지를 더 지킨다
    for (const p of st.intel.turn === st.turn ? st.intel.plans : []) if (p.target === id) w = Math.max(w, (p.hi ?? E.armyPower(st) * 0.35) - LEVELS[st.terr[id].level].def * 0.6);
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
  if (NOVEL && st.mercs.some((m) => m.atk != null)) E.setDrum(st, Math.random() < 0.2 ? 0 : Math.random() < 0.6 ? 1 : 2);
  E.endDeploy(st);
}

function play(seed, diff, mode) {
  const st = E.newGame(seed, diff, { lord: LORD || LORDS[seed % LORDS.length].id, legacy: LEG });
  while (!st.result && st.turn < CAP) {
    trade(st, mode);
    deploy(st);
    if (st.phase === 'report') E.nextTurn(st);
  }
  return st;
}

for (const diff of DIFFS) {
  for (const mode of (process.env.MODES || 'none,random,report').split(',')) {
    let lv = 0, ed = 0, loseTurns = [], win = 0, lose = 0, turns = 0, pl = 0, lostMercs = 0, aiDead = 0, t10 = 0, starved = 0, plagued = 0, ppl = 0, mood = 0;
    const rows = [];
    for (let s = 1; s <= N; s++) {
      const st = play(s * 7919, diff, mode);
      if (st.result === 'win') { win++; turns += st.turn; }
      if (st.result === 'lose') { lose++; loseTurns.push(st.turn); }
      lv += st.level; ed += st.stats.quests;
      pl += st.stats.tradePL - st.stats.lootSold;
      starved += st.stats.starved; plagued += st.stats.plagued;
      const h20 = st.history.find((h) => h.turn === 20) || st.history[st.history.length - 1];
      ppl += h20.people || 0; mood += h20.mood || 0;
      lostMercs += st.stats.mercsLost;
      aiDead += RIVALS.filter((k) => !st.ai[k].alive).length;
      const h10 = st.history.find((h) => h.turn === 10);
      if (h10) t10 += h10.terr;
      rows.push(st.turn);
    }
    rows.sort((a, b) => a - b);
    console.log(`${diff.padEnd(6)} ${mode.padEnd(6)} 승 ${(win / N * 100).toFixed(0)}% 패 ${(lose / N * 100).toFixed(0)}% ` +
      `평균승리일 ${(turns / Math.max(1, win)).toFixed(1)} 중앙일 ${rows[N >> 1]} 투자순익 ${(pl / N).toFixed(0)} ` +
      `용병사망 ${(lostMercs / N).toFixed(1)} 굶주림 ${(starved / N).toFixed(1)} 역병 ${(plagued / N).toFixed(1)} 20일백성 ${(ppl / N).toFixed(1)} 20일민심 ${(mood / N).toFixed(0)} ` +
      `군주레벨 ${(lv / N).toFixed(1)} 과제 ${(ed / N).toFixed(1)} 멸망적국 ${(aiDead / N).toFixed(2)} 10일영토 ${(t10 / N).toFixed(1)} 패배일중앙 ${loseTurns.sort((a,b)=>a-b)[loseTurns.length>>1]}`);
  }
}
