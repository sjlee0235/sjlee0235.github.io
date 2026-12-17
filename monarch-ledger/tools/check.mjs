// 엔진 점검: node monarch-ledger/tools/check.mjs
// 무작위 행동으로 수백 판을 돌려 규칙이 깨지지 않는지(금화 음수, 소유 불일치, 저장 후 재현 등) 확인한다.
import * as E from '../js/engine.js';
import { TERRITORIES, RIVALS, KINGDOMS, ITEM, GOODS, EVENTS, MERC_CLASSES, MERC } from '../js/data.js';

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

function randomPlay(seed) {
  let r = seed;
  const rand = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  const st = E.newGame(seed, ['easy', 'normal', 'hard'][seed % 3]);
  const actions = [];
  for (let t = 0; t < 40 && !st.result; t++) {
    // 거래
    for (let i = 0; i < 6; i++) {
      const k = Math.floor(rand() * 5);
      if (k === 0) { const g = GOODS[Math.floor(rand() * GOODS.length)]; E.buyGood(st, g.id, 1 + Math.floor(rand() * 20)); }
      if (k === 1) { const ids = Object.keys(st.inv); if (ids.length) { const id = ids[Math.floor(rand() * ids.length)]; E.sell(st, id, 1 + Math.floor(rand() * st.inv[id].qty)); } }
      if (k === 2) E.buyRumor(st, ['market', 'enemy', 'merc'][Math.floor(rand() * 3)]);
      if (k === 3) E.buyMerc(st, Math.floor(rand() * 5));
      if (k === 4 && st.market.lots.length) E.buyLot(st, 0, 1);
      ok(st.gold >= 0, `금화 음수 (턴 ${st.turn})`);
    }
    ok(Object.values(st.market.stock).every((v) => v >= 0), '재고 음수');
    ok(st.market.mercs.every((o) => MERC[o.cls]), '용병 종류');
    ok(st.next && st.next.turn === st.turn + 1, '다음 턴 용병 예고');
    ok(E.buyRumor(st, 'merc').ok === false || st.market.rumor.bought, '찌라시 한 턴 한 번');
    E.endTrade(st);
    // 배치
    const mine = E.ownedBy(st, 'P');
    for (const m of st.mercs) {
      if (rand() < 0.4) {
        const cands = st.terr.filter((x) => x.owner !== 'P' && E.attackSource(st, 'P', x.id) >= 0);
        if (cands.length) E.orderAttack(st, m.id, cands[Math.floor(rand() * cands.length)].id);
      } else E.station(st, m.id, mine[Math.floor(rand() * mine.length)].id);
    }
    const before = JSON.stringify(st);
    const res = E.endDeploy(st);
    ok(res.ok, 'endDeploy 실패');
    // 저장해 둔 상태에서 다시 돌려도 같은 결과여야 한다 (결정적)
    const replay = JSON.parse(before);
    E.endDeploy(replay);
    ok(JSON.stringify(replay) === JSON.stringify(st), `재현 불일치 (턴 ${st.turn})`);
    // 불변 조건
    for (const m of st.mercs) ok(st.terr[m.at].owner === 'P' && m.atk == null, '용병은 내 군집에 있어야 한다');
    for (const k of RIVALS) {
      const ai = st.ai[k];
      if (!ai.alive) ok(ai.units.length === 0 && E.ownedBy(st, k).length === 0, `${k} 멸망 뒤 정리`);
      else for (const u of ai.units) ok(st.terr[u.at].owner === k, `${k} 병력 위치`);
      if (ai.alive) ok(st.terr[KINGDOMS[k].capital].owner === k, `${k} 수도를 잃으면 멸망`);
    }
    for (const id of Object.keys(st.prices)) ok(st.prices[id] > 0 && Number.isFinite(st.prices[id]), '시세 이상');
    for (const h of Object.values(st.inv)) ok(h.qty > 0 && h.cost >= -1e-6, '창고 이상');
    if (st.result === 'lose') ok(st.terr[0].owner !== 'P', '패배면 수도를 잃었어야 한다');
    if (st.phase === 'report') E.nextTurn(st);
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
console.log(`무작위 300판 (승 ${wins}, 패 ${loses}) — ${fails ? `실패 ${fails}건` : '모든 점검 통과'}`);
process.exit(fails ? 1 : 0);
