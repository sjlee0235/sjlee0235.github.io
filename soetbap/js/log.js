// 플레이 기록. 동의한 사람 것만, 이름 없이 무작위 번호로 보낸다.
import { LOG } from './config.js';
const K = 'soetbap-log', get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } }, set = v => { try { localStorage.setItem(K, JSON.stringify(v)); } catch { } };
let S = get(), q = [], timer = 0, sid = '', base = {};
const uid = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
export const ready = () => /^phc_/.test(LOG.key);
export const answer = () => S.ok; // undefined 아직 묻지 않음, true 허락, false 거절
export function choose(ok) { S = ok ? { ok, id: S.id || uid() } : { ok: false }; set(S); if (!ok) { q = []; sid = ''; } else opened(); } // 거절하면 무작위 번호도 지운다
export function opened(info) { if (info) base = info; if (!ready() || !S.ok || sid) return; sid = uid(); const day = new Date().toLocaleDateString('sv'), first = !S.first; if (first) S.first = day; log('open', { first, days: Math.round((Date.parse(day) - Date.parse(S.first)) / 864e5) }); set(S); }
export function log(event, p = {}) {
  if (!ready() || !S.ok || !sid) return; q.push({ event, distinct_id: S.id, timestamp: new Date().toISOString(), properties: { ...base, ...p, build: LOG.build, session: sid, $process_person_profile: false, $geoip_disable: true } });
  if (q.length >= 25) flush(); else if (!timer) timer = setTimeout(flush, 12000);
}
export function flush() {
  clearTimeout(timer); timer = 0; if (!q.length) return; const batch = q.splice(0, 50);
  fetch(LOG.host + '/batch/', { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: LOG.key, batch: batch.map(({ again, ...b }) => b) }) }).then(r => { if (r.status >= 500) throw 0; }).catch(() => { if (q.length < 100) q.unshift(...batch.filter(b => !b.again).map(b => ({ ...b, again: 1 }))); });
}
addEventListener('visibilitychange', () => document.hidden && flush()); addEventListener('pagehide', flush);
