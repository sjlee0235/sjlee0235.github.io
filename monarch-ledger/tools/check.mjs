// 엔진 점검: node monarch-ledger/tools/check.mjs
// 무작위 행동으로 수백 판을 돌려 규칙이 깨지지 않는지(금화 음수, 소유 불일치, 저장 후 재현 등) 확인한다.
import * as E from '../js/engine.js';
import { TERRITORIES, RIVALS, KINGDOMS, ITEM, GOODS, EVENTS, MERC_CLASSES, MERC, RULES, BUILDINGS, JOB, TALENT, SPY_TABLE } from '../js/data.js';

import { LORDS, EDICTS, EDICT, VISITS, VISIT, QUESTS, TACTICS, FATES, FX_KEYS, RANKS, LEGACY, DEEDS } from '../js/content.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; if (fails < 20) console.log('실패:', msg); } };

// 데이터 점검
ok(E.ADJ.every((a, i) => a.length > 0 && a.every((b) => E.ADJ[b].includes(i))), '지도 연결이 양방향이어야 한다');
for (const ev of EVENTS) {
  ok(ev.rumors.length >= 2, `${ev.id}: 찌라시 문구 2개 이상`);
  for (const k of Object.keys(ev.fx)) ok(k.startsWith('cat:') || ITEM[k], `${ev.id}: 없는 품목 ${k}`);
}
for (const t of TERRITORIES) for (const l of t.loot) ok(ITEM[l]?.loot, `${t.name}: 전리품 ${l}`);
// 모든 군집이 수도에서 닿는가
const seen = new Set([0]); const q = [0];
while (q.length) for (const n of E.ADJ[q.shift()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
ok(seen.size === TERRITORIES.length, '모든 군집이 이어져 있어야 한다');

// 칙령·군주·알현·과제 자료 점검
for (const x of [...LORDS, ...EDICTS, ...FATES]) for (const k of Object.keys(x.fx)) ok(FX_KEYS.includes(k), `${x.id}: 모르는 효과 ${k}`);
for (const l of LEGACY) l.cost.forEach((_, i) => { for (const k of Object.keys(l.fx?.(i + 1) || {})) ok(FX_KEYS.includes(k), `${l.id}: 모르는 효과 ${k}`); });
for (const l of LORDS) if (l.unlock) ok(DEEDS.some((d) => d.id === l.unlock), `${l.id}: 여는 업적이 없다`);
const OUT = ['p', 'say', 'gold', 'food', 'mood', 'fame', 'steam', 'merc', 'person', 'item', 'train', 'best', 'truce', 'reveal'];
for (const v of VISITS) {
  ok(v.o.length >= 2 && v.o.some((o) => !o.cost && !o.out.some((x) => x.person)), `${v.id}: 언제나 고를 수 있는 선택이 있어야 한다`);
  for (const o of v.o) {
    ok(Math.abs(o.out.reduce((a, x) => a + x.p, 0) - 1) < 1e-9, `${v.id}/${o.t}: 확률 합 1`);
    for (const x of o.out) { ok(Object.keys(x).every((k) => OUT.includes(k)), `${v.id}/${o.t}: 모르는 결과`); if (x.item) ok(ITEM[x.item[0]], `${v.id}: 없는 품목 ${x.item[0]}`); }
  }
}

function randomPlay(seed) {
  let r = seed;
  const rand = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  const st = E.newGame(seed, ['easy', 'normal', 'hard', 'blood'][seed % 4], { lord: LORDS[seed % 5].id, fate: seed % 7 === 0 ? FATES[seed % FATES.length].id : null, legacy: seed % 3 ? {} : { vault: 2, blade: 3, oracle: 1, charter: 1, heralds: 2, guard: 1 } });
  const actions = [];
  for (let t = 0; t < 40 && !st.result; t++) {
    const tier = SPY_TABLE.find((r) => E.spyPower(st) >= r.min);
    ok(st.reports.length === tier.n || st.reports.length === Math.min(tier.n, st.turn + 1 >= RULES.plagueFrom ? 4 : 3), `밀정 보고 개수 (${st.reports.length} / ${tier.n})`);
    ok(st.reports.every((r) => r.grade === tier.grade), '밀정 보고 등급');
    const threat = RIVALS.some((k) => st.ai[k].plan.some((p) => st.terr[p.target].owner === 'P'));
    if (threat && E.spyCount(st) >= 1) ok(st.reports[0].topic === 'enemy', '침범 계획이 있으면 첫 보고는 적국 침범');
    // 칙령 · 알현 · 과제
    ok(st.quests.length <= 3 && new Set(st.quests.map((q) => q.id)).size === st.quests.length, '과제는 겹치지 않게 세 개까지');
    if (st.turn === 1 && st.legacy.charter) ok(st.draft?.length === 3, '왕가의 칙서로 칙령을 고르고 시작');
    let guard = 0;
    while (st.draft && guard++ < 20) {
      ok(new Set(st.draft).size === st.draft.length && st.draft.every((id) => st.edicts.filter((x) => x === id).length < EDICT[id].max), '칙령 후보');
      if (rand() < 0.3) E.redrawEdicts(st);
      const n = st.edicts.length; ok(E.pickEdict(st, Math.floor(rand() * st.draft.length)).ok && st.edicts.length === n + 1, '칙령 고르기');
    }
    ok(guard < 20 && !st.drafts, '칙령을 모두 골라야 한다');
    if (st.visit) {
      ok(VISIT[st.visit.id].o.some((_, i) => !E.visitBlock(st, i)), `${st.visit.id}: 고를 수 있는 선택이 있어야 한다`);
      const n = VISIT[st.visit.id].o.length;
      for (let i = Math.floor(rand() * n), k = 0; k < n; k++, i = (i + 1) % n) if (E.answerVisit(st, i).ok) break;
      ok(st.visit.done && !E.answerVisit(st, 0).ok, '알현은 한 번만 답한다');
      ok(st.gold >= 0 && st.food >= 0 && st.mood >= 0 && st.mood <= 100, `알현 뒤 자원 (${st.visit.id})`);
    }
    for (let i = st.quests.length - 1; i >= 0; i--) { const p = E.questProgress(st, st.quests[i]); ok(E.claimQuest(st, i).ok === p.done, '과제 상 받기'); }
    if (rand() < 0.3) { const g = st.gold, c = E.callCost(st), r = E.callMercs(st); ok(r.ok ? st.gold === g - c : st.gold === g, '지원자 다시 부르기 값'); }
    for (const m of st.mercs) ok(m.power === Math.round(m.base * RANKS[m.rank].mul) && m.wins >= RANKS[m.rank].wins, `계급 전투력 (${m.name})`);
    // 거래
    for (let i = 0; i < 6; i++) {
      const k = Math.floor(rand() * 5);
      if (k === 0) { const g = GOODS[Math.floor(rand() * GOODS.length)]; E.buyGood(st, g.id, 1 + Math.floor(rand() * 20)); }
      if (k === 1) { const ids = Object.keys(st.inv); if (ids.length) { const id = ids[Math.floor(rand() * ids.length)]; E.sell(st, id, 1 + Math.floor(rand() * st.inv[id].qty)); } }
      if (k === 2) { const r = rand(); if (r < 0.5) E.hirePerson(st, Math.floor(rand() * 3)); else if (r < 0.75) E.upgrade(st, BUILDINGS[Math.floor(rand() * 5)].id); else if (r < 0.9) E.buyFood(st, 1 + Math.floor(rand() * 30)); else E.sellFood(st, 1 + Math.floor(rand() * 10)); }
      if (k === 3) E.buyMerc(st, Math.floor(rand() * 5));
      if (k === 4 && st.market.lots.length) E.buyLot(st, 0, 1);
      ok(st.gold >= 0, `금화 음수 (턴 ${st.turn})`);
    }
    ok(Object.values(st.market.stock).every((v) => v >= 0), '재고 음수');
    ok(st.market.mercs.every((o) => MERC[o.cls]), '용병 종류');
    ok(st.next && st.next.turn === st.turn + 1, '다음 턴 용병 예고');
    // 성안 살림
    ok(st.market.mercs.length === 5 && st.market.people.length === 3, '지원자 8명 (용병 5 · 백성 3)');
    ok(st.market.people.every((o) => JOB[o.job] && (!o.talent || TALENT[o.talent].job === o.job)), '백성 지원자 직업·특기');
    ok(st.people.length <= E.houseCap(st), '민가 상한');
    for (const B of BUILDINGS) if (B.job) ok(E.jobCount(st, B.job) <= E.capOf(st, B.id), `${B.name} 자리`);
    ok(st.food >= 0 && st.food <= RULES.foodMax && Number.isInteger(st.food), `식량 범위 ${st.food}`);
    ok(st.mood >= 0 && st.mood <= 100, '민심 범위');
    { const u1 = E.upgrade(st, 'house'), u2 = E.upgrade(st, 'farm'); ok(!(u1.ok && u2.ok), '건물은 하루 하나'); }
    for (let i = 0; i < 5; i++) E.buyMerc(st, i);
    ok(st.market.hired <= 3 && st.market.mercs.filter((o) => o.sold).length === st.market.hired, '한 턴 고용 3명까지');
    E.endTrade(st);
    // 배치: 맞닿은 곳으로만
    for (const m of st.mercs) {
      const r = rand();
      if (r < 0.6) { const n = E.ADJ[m.at][Math.floor(rand() * E.ADJ[m.at].length)]; ok(E.order(st, m.id, n).ok, '맞닿은 곳 명령'); }
      if (r > 0.9) E.cancelOrder(st, m.id);
      const far = st.terr.find((x) => x.id !== m.at && !E.ADJ[m.at].includes(x.id));
      if (far && !m.fresh) ok(!E.order({ ...st, mercs: st.mercs.map((x) => ({ ...x })) }, m.id, far.id).ok, '두 칸 이상은 못 간다');
    }
    for (const T of new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))) E.setTactic(st, T, TACTICS[Math.floor(rand() * 3)].id);
    E.setDrum(st, Math.floor(rand() * 3));
    const popBefore = E.population(st);
    const posBefore = new Map(st.mercs.map((m) => [m.id, m.at]));
    const freshIds = new Set(st.mercs.filter((m) => m.fresh).map((m) => m.id));
    const before = JSON.stringify(st);
    const res = E.endDeploy(st);
    ok(res.ok, 'endDeploy 실패');
    // 저장해 둔 상태에서 다시 돌려도 같은 결과여야 한다 (결정적)
    const replay = JSON.parse(before);
    E.endDeploy(replay);
    ok(JSON.stringify(replay) === JSON.stringify(st), `재현 불일치 (턴 ${st.turn})`);
    // 불변 조건
    for (const b of st.report.battles) if (b.att === 'P') {
      if (b.win) ok(b.dead.length <= (b.tactic === 'charge' ? 1 : 0), '이기면 돌격 때만 한 명까지 전사');
      else { ok(b.dead.length + b.saved.length === b.nAtt, '실패한 출정대의 생사'); if (b.tactic === 'careful') ok(b.dead.length <= Math.floor(b.nAtt / 2), '신중한 작전은 절반이 산다'); }
    }
    ok(st.streak >= 0 && st.streak <= 5, '기세 0~5');
    if (st.report.battles.some((b) => b.att === 'P' && !b.win)) ok(st.streak === 0, '출정 실패면 기세 0');
    if (st.report.home) {
      const h = st.report.home;
      ok(h.deaths.length <= Math.max(1, Math.floor(popBefore * RULES.deathCap)) || h.deaths.length === 0, `하루 사망 25% 이하 (${h.deaths.length}/${popBefore})`);
      ok(h.foodAfter === st.food, '식량 기록');
      ok(!h.starved || h.foodAfter === 0, '굶주리면 식량 0');
    }
    for (const m of st.mercs) {
      ok(st.result === 'lose' || (st.terr[m.at].owner === 'P' && m.atk == null), `용병은 내 군집에 있어야 한다 (${st.result} ${m.cls} at ${m.at} owner ${st.terr[m.at].owner} atk ${m.atk})`);
      const b = posBefore.get(m.id);
      ok(b == null || b === m.at || E.ADJ[b].includes(m.at) || m.at === 0 || freshIds.has(m.id), '한 턴에 한 칸');
    }
    for (const k of RIVALS) {
      const ai = st.ai[k];
      if (!ai.alive) ok(ai.units.length === 0 && E.ownedBy(st, k).length === 0, `${k} 멸망 뒤 정리`);
      else for (const u of ai.units) ok(st.terr[u.at].owner === k, `${k} 병력 위치`);
      if (ai.alive) ok(st.terr[KINGDOMS[k].capital].owner === k, `${k} 수도를 잃으면 멸망`);
    }
    for (const id of Object.keys(st.prices)) ok(st.prices[id] > 0 && Number.isFinite(st.prices[id]), '시세 이상');
    for (const h of Object.values(st.inv)) ok(h.qty > 0 && h.cost >= -1e-6, '창고 이상');
    if (st.result === 'lose') ok(st.terr[0].owner !== 'P', '패배면 수도를 잃었어야 한다');
    if (st.phase === 'report') {
      const aiBefore = Object.fromEntries(RIVALS.map((k) => [k, new Set(st.ai[k].units.map((u) => u.id))]));
      E.nextTurn(st);
      for (const k of RIVALS) {
        const ai = st.ai[k];
        if (!ai.alive) continue;
        ok(ai.units.filter((u) => !aiBefore[k].has(u.id)).length <= 3, `${k} 한 턴 고용 3명까지`);
        for (const u of ai.units) {
          ok(u.fresh || u.at === u.from || E.ADJ[u.from].includes(u.at), `${k} 한 턴에 한 칸`);
          if (u.atk != null) ok(E.ADJ[u.at].includes(u.atk), `${k} 맞닿은 곳만 정벌`);
          ok(MERC[u.cls], `${k} 병력 종류`);
        }
      }
    }
    actions.push(st.turn);
  }
  return st;
}

let wins = 0, loses = 0;
for (let s = 1; s <= 300; s++) {
  const st = randomPlay(s);
  if (st.result === 'win') wins++;
  if (st.result === 'lose') loses++;
}
ok(MERC_CLASSES.length >= 8, '용병 종류');
for (let i = 1; i <= 40; i++) { const g = E.newGame(i, 'normal'); const n = [...g.mercs, ...g.market.mercs].map((m) => m.name); ok(new Set(n).size === n.length, '용병·지원자 이름 겹침 없음'); g.gold = 999; ok(E.callMercs(g).ok, '새 지원자'); const k = [...g.mercs, ...g.market.mercs].map((m) => m.name); ok(new Set(k).size === k.length, '새 지원자 이름 겹침 없음'); }
// 예전 저장(v4) 옮기기
{
  const old = E.newGame(5, 'normal');
  for (const k of ['m', 'level', 'fame', 'edicts', 'drafts', 'draft', 'redraws', 'streak', 'tactic', 'drum', 'visit', 'calls', 'quests', 'deeds', 'lord', 'legacy', 'fate', 'day']) delete old[k];
  for (const m of old.mercs) { delete m.base; delete m.rank; }
  old.v = 4;
  const s = E.migrate(old);
  ok(s && s.v === E.SAVE_VERSION && s.quests.length === 3, '예전 저장 옮기기');
  E.endTrade(s); ok(E.endDeploy(s).ok && E.nextTurn(s).ok, '옮긴 저장으로 하루 진행');
}
const sc = E.score(E.newGame(1, 'normal')); ok(sc.crowns >= 0 && Number.isFinite(sc.total), '점수 계산');
{ const g = E.newGame(3, 'normal'); g.turn = 5; ok(E.score(g).crowns >= 1, '닷새를 버티면 조각 하나는 받는다'); g.phase = 'trade'; g.gift = { gold: 10, at: 0 }; const was = g.gold; ok(E.takeGift(g).ok && g.gold === was + 10 && !E.takeGift(g).ok, '금화 주머니는 한 번만'); }
console.log(`무작위 300판 (승 ${wins}, 패 ${loses}) — ${fails ? `실패 ${fails}건` : '모든 점검 통과'}`);
process.exit(fails ? 1 : 0);
