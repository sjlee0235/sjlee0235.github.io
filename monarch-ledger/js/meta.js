// 군주의 장부 — 왕조: 판이 끝나도 남는 것 (왕관 조각 · 유산 · 업적 · 군주 해금 · 최고 기록 · 오늘의 왕국).
// 게임 규칙(engine.js)과 저장을 따로 두고, 이 기기(localStorage)에만 남는다.
import * as E from './engine.js';
import { DEEDS, DEED, LEGACY_BY, LORDS, FATES } from './content.js';

const KEY = 'monarch-ledger-dynasty-v1';
const blank = () => ({ crowns: 0, earned: 0, legacy: {}, deeds: {}, runs: 0, wins: 0, best: {}, log: [], daily: {} });
let D = blank();
try { D = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 무시 */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* 저장 불가 */ } };

export const dynasty = () => D;
export const lordOpen = (l) => !l.unlock || !!D.deeds[l.unlock];
export const bloodOpen = () => !!D.deeds.tyrant;
export const legacyCost = (id) => LEGACY_BY[id].cost[D.legacy[id] || 0] ?? null;
export function buyLegacy(id) {
  const c = legacyCost(id);
  if (c == null) return { ok: false, msg: '이미 끝까지 올렸습니다' };
  if (c > D.crowns) return { ok: false, msg: '왕관 조각이 모자랍니다' };
  D.crowns -= c; D.legacy[id] = (D.legacy[id] || 0) + 1; keep();
  return { ok: true };
}
// 지금 막 이룬 업적 (처음 한 번만). 이룬 순간 바로 저장한다
export function checkDeeds(st) {
  const got = [];
  for (const d of DEEDS) {
    if (D.deeds[d.id] || !d.test(st, E)) continue;
    D.deeds[d.id] = Date.now(); D.crowns += d.crowns; D.earned += d.crowns; got.push(d);
    if (!st.deeds.includes(d.id)) st.deeds.push(d.id);
  }
  if (got.length) keep();
  return got;
}
// 판을 끝맺는다: 점수를 적고 왕관 조각을 준다. 같은 판은 한 번만
export function settle(st) {
  const s = E.score(st);
  if (st.settled) return { ...s, ...st.settled };
  const bk = st.day ? null : st.diff;
  const old = st.day ? D.daily[st.day]?.score || 0 : D.best[bk]?.score || 0;
  const rec = { score: s.total, turn: st.turn, win: st.result === 'win', lord: st.lord, diff: st.diff, day: st.day, terr: E.ownedBy(st, 'P').length };
  if (s.total > old) { if (st.day) D.daily[st.day] = rec; else D.best[bk] = rec; }
  D.runs += 1; if (rec.win) D.wins += 1;
  D.crowns += s.crowns; D.earned += s.crowns;
  D.log = [rec, ...D.log].slice(0, 8);
  const days = Object.keys(D.daily).sort(); while (days.length > 14) delete D.daily[days.shift()];
  st.settled = { record: s.total > old, old };
  keep();
  return { ...s, ...st.settled };
}
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
// 오늘의 왕국: 날짜로 시드·군주·규칙이 정해진다
export function dailyPlan(day = today()) {
  let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { day, seed: h, lord: LORDS[(h >>> 3) % LORDS.length].id, fate: FATES[(h >>> 9) % FATES.length].id };
}
export { DEEDS, DEED };
