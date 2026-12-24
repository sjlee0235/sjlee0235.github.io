// 정비소의 로봇, 창고 탭. 창고에 쌓인 부품을 합치고 팔고, 새 로봇으로 조립한다
import * as R from './rules.js';
import * as G from './view.js';
import { roleOf, kindOf, legsOf, LEGS } from './army.js';
import { play, wake } from './sound.js';
import * as T from './log.js';
const { PARTS, GRADES, SLOTS, SLOT_NAME } = R, $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const NONE = { armR: null, armL: null, head: null, body: null };
export function yard(c) {
  const { num, dock, on, wipe, face, esc, toast, save, ask, vib, home, tabs, wireTabs, job } = c;
  let draft = { ...NONE }, slot = 'armR', kind = 'all', pick = null;
  const D = () => c.D, grade = p => `<b style="color:${GRADES[p.g].c}">${GRADES[p.g].n}</b>`, lv = p => p.lv > 1 ? ` Lv.${p.lv}` : '';
  // 로봇 얼굴 사진은 무거우니 자리를 먼저 잡고 한 장씩 채운다
  const mug = b => { const u = G.hasPortrait(b); return `<img class="mug" alt="" ${u ? `src="${u}"` : `data-mug="${b.uid}"`}>`; };
  function mugs(find = id => D().bots.find(b => b.uid == id)) { const next = () => { const i = $('[data-mug]'); if (!i) return; const b = find(i.dataset.mug); i.removeAttribute('data-mug'); try { if (b) i.src = G.portrait(b); } catch { } setTimeout(next, 16); }; setTimeout(next, 30); }
  // 부품을 창고에 넣는다. 기본 부품은 고철값으로 바꾸고, 꽉 차면 가장 싼 것을 판다
  function stow(p, quiet) {
    if (R.junk(p)) { D().money += 25; return 'junk'; } D().store.push({ ...p });
    if (D().store.length > R.STORE) { const s = D().store, w = s.reduce((a, q) => R.sellOf(q) < R.sellOf(a) ? q : a), v = R.sellOf(w); s.splice(s.indexOf(w), 1); D().money += v; if (!quiet) toast(`창고가 꽉 차 ${PARTS[w.id].name}을 팔았다 +${v}`); }
  }
  const same = p => D().store.filter(q => R.sameAs(q) == R.sameAs(p)).length;
  const known = p => { const k = p.id + p.g; if (D().book[k]) return false; D().book[k] = 1; return true; };
  const forSlot = (s, not = []) => D().store.filter(p => R.slotOf(p) == (s[0] == 'a' ? 'arm' : s) && !not.includes(p)).sort((a, b) => R.rate(b) - R.rate(a));
  const chip = (p, s, extra = '') => `<button data-p="${D().store.indexOf(p)}" style="--g:${GRADES[p.g].c}" ${extra}>${face(s, p)}<small>${PARTS[p.id].name}${p.lv > 1 ? ' ' + p.lv : ''}</small></button>`;
  const shelf = (s, not) => { const l = forSlot(s, not); return l.length ? `<div class="shelf">${l.slice(0, 24).map(p => chip(p, s)).join('')}</div>` : ''; };
  const best = () => { const o = {}, used = []; for (const s of SLOTS) { const p = forSlot(s, used).find(q => R.rate(q) > 10); if (p) { o[s] = p; used.push(p); } else o[s] = null; } return o; };
  const make = d => { const parts = {}; for (const s of SLOTS) parts[s] = d[s] ? { ...d[s] } : R.part(R.BASIC[s], 0, 1); const color = d.body?.color || d.armR?.color || '#77736a'; for (const s of SLOTS) parts[s].color ||= color; return { color, no: String(D().bots.length + 1).slice(-1), eye: '#ffc46b', bulk: 1, parts, style: {} }; };
  const add = (b, name) => { b.uid = ++D().uid; b.name = name || R.nick(); D().bots.push(b); return b; };
  const spec = b => { const k = kindOf(b), l = legsOf(b), w = R.weakOf(b); return `${R.TYPE_NAME[k]} · ${roleOf(b)} · ${LEGS[l].name} <span class="dim">· 약점 ${R.TYPE_NAME[w[0]]}</span>`; };

  function bots() {
    const d = D(), me = d.me, left = R.triples(d.store).length;
    dock(`${tabs('bots')}<div class="row sp"><h2>군단 <span class="dim" style="font-size:18px">${d.bots.length - 1} / ${R.CREW}</span></h2><span class="money">${num(d.money)}</span></div>
    <div class="crew">${d.bots.map((b, i) => `<button data-b2="${i}" class="${i == d.cur ? 'sel' : ''}">${mug(b)}<b>${esc(b.name)}</b><small>${i ? num(c.power(b)) : '주인공'}</small></button>`).join('')}</div>
    <div class="box"><h3>${esc(me.name)} <span class="tiny or">${d.cur ? '군단전 로봇' : '지하 100층에 나갑니다'}</span></h3><p>${spec(me)}</p></div>
    <div class="row"><button id="back">나가기</button><button id="scrapb" ${d.cur ? '' : 'disabled'}>분해</button><button id="new" class="go" style="flex:1.5" ${d.bots.length > R.CREW ? 'disabled' : ''}>새로 조립<small>${d.bots.length > R.CREW ? '자리가 꽉 찼다' : `부품 ${d.store.length}개`}</small></button></div>`);
    wireTabs(); mugs(); $$('[data-b2]').forEach(b => b.onclick = () => { wake(); play.click(); d.cur = +b.dataset.b2; G.setMe(d.me, 'shop'); save(); bots(); });
    on('#back', () => wipe(() => home())); on('#new', () => { draft = best(); slot = 'armR'; build(); });
    on('#scrapb', () => ask(`${esc(me.name)}을 분해할까요?`, '부품 네 개는 창고로 들어갑니다. 꾸민 것은 사라집니다.', '분해한다', () => { const [b] = d.bots.splice(d.cur, 1); d.cur = Math.max(0, d.cur - 1); d.army = d.army.map(u => u == b.uid ? null : u); for (const s of SLOTS) stow(b.parts[s]); play.rip(); vib(60); save(); G.setMe(d.me, 'shop'); bots(); }));
  }
  function build() {
    const used = Object.values(draft).filter(Boolean), b = make(draft), empty = SLOTS.filter(s => !draft[s]).length, cost = empty * R.BASE_COST, p = draft[slot], y = G.S.me.J.root.rotation.y; G.setMe(b, 'shop'); G.S.me.J.root.rotation.y = y;
    dock(`<div class="row sp"><h2>로봇 조립</h2><span class="money">${num(D().money)}</span></div><p>전투력 <b class="or">${num(c.power(b))}</b> · ${spec(b)}</p>
    <div class="slots">${SLOTS.map(k => `<button data-s="${k}" class="${k == slot ? 'sel' : ''}">${face(k, b.parts[k])}<small>${SLOT_NAME[k]}</small>${draft[k] ? PARTS[draft[k].id].name : '기본'}</button>`).join('')}</div>
    <div class="box"><p>${p ? `${PARTS[p.id].name} ${grade(p)}${lv(p)} <span class="dim">${PARTS[p.id].tip}</span>` : `<span class="dim">창고에서 고르세요. 비워 두면 기본 부품을 ${R.BASE_COST}에 삽니다.</span>`}</p>${shelf(slot, used) || '<p class="dim">이 자리에 맞는 부품이 창고에 없습니다. 경기에서 뜯어 오세요.</p>'}</div>
    <div class="row"><button id="back">그만두기</button>${p ? '<button id="off">빼기</button>' : '<button id="auto">추천</button>'}<button id="make" class="go" style="flex:1.5" ${D().money < cost ? 'disabled' : ''}>조립하기${cost ? `<small>기본 부품 ${empty}개 ${num(cost)}</small>` : ''}</button></div>`);
    $$('[data-s]').forEach(q => q.onclick = () => { wake(); play.click(); slot = q.dataset.s; build(); }); $$('[data-p]').forEach(q => q.onclick = () => { wake(); play.guard(); vib(12); draft[slot] = D().store[+q.dataset.p]; const i = SLOTS.findIndex(s => !draft[s] && forSlot(s, Object.values(draft)).length); if (i >= 0) slot = SLOTS[i]; build(); });
    on('#off', () => { draft[slot] = null; build(); }); on('#auto', () => { draft = best(); build(); }); on('#back', () => { G.setMe(D().me, 'shop'); bots(); });
    on('#make', () => { const d = D(); d.money -= cost; for (const q of used) d.store.splice(d.store.indexOf(q), 1); add(b); d.cur = d.bots.length - 1; T.log('build', { n: d.bots.length, armR: b.parts.armR.id, armL: b.parts.armL.id }); draft = { ...NONE }; save(); G.setMe(d.me, 'shop'); G.S.me.set('win', 1.4, 'stand'); play.fever(); play.cheer(1); vib([40, 30, 80]); toast(`${b.name} 완성`); bots(); });
  }
  function store() {
    const d = D(), all = {}; for (const p of d.store) if (kind == 'all' || R.slotOf(p) == kind) (all[R.sameAs(p)] ||= []).push(p); const list = Object.values(all).sort((a, b) => b[0].g - a[0].g || b.length - a.length), tri = R.triples(d.store); if (!all[pick]) pick = list[0] && R.sameAs(list[0][0]); const g = all[pick], p = g && g.slice().sort((a, b) => a.lv - b.lv)[0], can = g && g.length >= 3 && tri.some(t => R.sameAs(t[0]) == pick);
    dock(`${tabs('store')}<div class="row sp"><h2>창고 <span class="dim" style="font-size:18px">${d.store.length} / ${R.STORE}</span></h2><span class="money">${num(d.money)}</span></div>
    <div class="cats">${[['all', '전체'], ['arm', '팔'], ['head', '머리'], ['body', '몸통']].map(([k, n]) => `<button data-k2="${k}" class="${k == kind ? 'sel' : ''}">${n}</button>`).join('')}</div>
    ${list.length ? `<div class="stock">${list.map(l => { const q = l[0], s = R.slotOf(q) == 'arm' ? 'armR' : R.slotOf(q); return `<button data-g="${R.sameAs(q)}" class="${R.sameAs(q) == pick ? 'sel' : ''} ${l.length > 2 && tri.some(t => t[0] === q || R.sameAs(t[0]) == R.sameAs(q)) ? 'up' : ''}" style="--g:${GRADES[q.g].c}">${face(s, q)}<i>${l.length}</i></button>`; }).join('')}</div>
    <div class="box"><div class="row sp"><h3>${PARTS[p.id].name}</h3>${grade(p)}</div><p>${PARTS[p.id].tip}</p><p class="dim">${p.g > 3 || ['visor', 'plate'].includes(p.id) ? '더 합칠 수 없는 부품' : `세 개를 합치면 ${GRADES[p.g + 1].n} 하나 · 지금 ${g.length}개`}</p></div>` : '<div class="box"><p>아직 비어 있습니다. 경기에서 이기고 뜯은 부품과 갈아 끼운 부품이 여기에 쌓입니다.</p></div>'}
    <div class="row"><button id="back">나가기</button><button id="sell" ${p ? '' : 'disabled'}>팔기${p ? `<small>${num(R.sellOf(p))}</small>` : ''}</button><button id="mrg" class="go" style="flex:1.5" ${can || tri.length ? '' : 'disabled'}>${can ? '3개 합치기' : tri.length ? '모두 합치기' : '합치기'}<small>${can ? `${GRADES[p.g + 1].n} ${PARTS[p.id].name}` : tri.length ? `${tri.length}묶음` : '같은 부품 3개 필요'}</small></button></div>`);
    wireTabs(); $$('[data-k2]').forEach(b => b.onclick = () => { wake(); play.click(); kind = b.dataset.k2; pick = null; store(); }); $$('[data-g]').forEach(b => b.onclick = () => { wake(); play.click(); const y = $('.stock').scrollTop; pick = b.dataset.g; store(); $('.stock').scrollTop = y; });
    const fuse = l => { const n = R.merge(d.store, l), fresh = known(n); job('merge'); T.log('merge', { id: n.id, grade: n.g }); return [n, fresh]; };
    on('#back', () => wipe(() => home())); on('#sell', () => { d.store.splice(d.store.indexOf(p), 1); d.money += R.sellOf(p); play.cash(); save(); store(); });
    on('#mrg', () => { let n, fresh = 0; if (can) { [n, fresh] = fuse(g); } else for (let t; t = R.triples(d.store)[0];) { const o = fuse(t); n = o[0]; fresh += o[1]; } pick = R.sameAs(n); play.up(); play.hit(.6, true); play.zap(); vib([30, 20, 70]); toast(`${GRADES[n.g].n} ${PARTS[n.id].name} 완성${fresh ? ' · 도감 등록' : ''}`); save(); store(); });
  }
  // 군단전을 처음 열 때 주는 로봇 두 대와 부품 몇 개
  function kit() { const d = D(); for (const [a, b, h] of [['hook', 'fist', 'dome'], ['hammer', 'fist', 'visor'], ['saw', 'claw', 'cage']]) if (d.bots.length < 4) add(make({ armR: R.part(a, 0, 1), armL: R.part(b, 0, 1), head: R.part(h, 0, 1), body: { ...R.crate(0, 0), id: h == 'dome' ? 'cooler' : 'armor', g: 0, look: { dome: 'barrel', cage: '' }[h] ?? 'wedge', legs: { dome: 'quad', cage: 'wheel' }[h] || 'tread' } })); for (let i = 0; i < 6; i++) stow(R.crate(i % 2, 0), 1); }
  return { bots, store, stow, same, known, forSlot, shelf, mug, mugs, spec, add, make, kit };
}
