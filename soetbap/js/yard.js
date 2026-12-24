// 정비소의 군단, 창고 탭. 부품을 합치고, 특성을 고르고, 새 로봇을 설계한다
import * as R from './rules.js';
import * as G from './view.js';
import { roleOf, kindOf, legsOf, LEGS, ROLE, HEAD_TIP, BODY_TIP, statOf, costOf, COMBO, comboOf } from './army.js';
import { play, wake } from './sound.js';
import * as T from './log.js';
const { PARTS, GRADES, SLOTS, SLOT_NAME, EXTRA } = R, $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const NONE = { armR: null, armL: null, head: null, body: null };
export function yard(c) {
  const { num, dock, on, wipe, face, esc, toast, save, ask, vib, tabs, wireTabs, job, nav, ui } = c;
  let draft = { ...NONE }, slot = 'body', kind = 'all', pick = null, edit = null;
  const D = () => c.D, grade = p => `<b style="color:${GRADES[p.g].c}">${GRADES[p.g].n}</b>`, lv = p => p.lv > 1 ? ` Lv.${p.lv}` : '', sideOf = p => R.slotOf(p) == 'arm' ? 'armR' : R.slotOf(p);
  // 로봇 얼굴 사진은 무거우니 자리를 먼저 잡고 한 장씩 채운다
  const mug = b => { const u = G.hasPortrait(b); return `<img class="mug" alt="" draggable="false" ${u ? `src="${u}"` : `data-mug="${b.uid}"`}>`; };
  function mugs(find = id => D().bots.find(b => b.uid == id)) { const next = () => { const i = $('[data-mug]'); if (!i) return; const b = find(i.dataset.mug); i.removeAttribute('data-mug'); try { if (b) i.src = G.portrait(b); } catch { } setTimeout(next, 16); }; setTimeout(next, 30); }
  const armyTip = p => { const s = R.slotOf(p); return s == 'arm' ? `${R.TYPE_NAME[R.TYPE[p.id]]}. ${ROLE[p.id].tip}` : s == 'head' ? HEAD_TIP[p.id] : `${BODY_TIP[p.id]}. ${LEGS[p.legs || p.look && '' || ''] ? LEGS[p.legs || ''].name : ''}`; };
  const partCard = (p, attr = '') => `<button ${attr} class="pcard" style="--g:${GRADES[p.g].c}">${face(sideOf(p), p)}<b>${PARTS[p.id].name}</b><i>${GRADES[p.g].n}${lv(p)}</i><small>${armyTip(p)}</small>${p.x ? `<em>${EXTRA[p.x].name}</em><small>${EXTRA[p.x].tip}</small>` : ''}</button>`;
  // 부품을 창고에 넣는다. 기본 부품은 고철값으로 바꾸고, 꽉 차면 가장 싼 것을 판다
  function stow(p, quiet) {
    if (R.junk(p)) { D().money += 25; return 'junk'; } D().store.push({ ...p });
    if (D().store.length > R.STORE) { const s = D().store, w = s.reduce((a, q) => R.sellOf(q) < R.sellOf(a) ? q : a), v = R.sellOf(w); s.splice(s.indexOf(w), 1); D().money += v; if (!quiet) toast(`창고가 꽉 차 ${PARTS[w.id].name}을 팔았다 +${v}`); }
  }
  const same = p => D().store.filter(q => R.sameAs(q) == R.sameAs(p)).length;
  const known = p => { const k = p.id + p.g; if (D().book[k]) return false; D().book[k] = 1; return true; };
  const forSlot = (s, not = []) => D().store.filter(p => R.slotOf(p) == (s[0] == 'a' ? 'arm' : s) && !not.includes(p)).sort((a, b) => R.rate(b) - R.rate(a));
  const chip = (p, s) => `<button data-p="${D().store.indexOf(p)}" style="--g:${GRADES[p.g].c}">${face(s, p)}<small>${PARTS[p.id].name}</small>${p.x ? `<em>${EXTRA[p.x].name}</em>` : ''}</button>`;
  const shelf = (s, not) => { const l = forSlot(s, not); return l.length ? `<div class="shelf">${l.slice(0, 30).map(p => chip(p, s)).join('')}</div>` : ''; };
  const make = d => { const parts = {}; for (const s of SLOTS) parts[s] = d[s] ? { ...d[s] } : R.part(R.BASIC[s], 0, 1); const color = d.body?.color || d.armR?.color || '#77736a'; for (const s of SLOTS) parts[s].color ||= color; return { color, no: String(D().bots.length + 1).slice(-1), eye: '#ffc46b', bulk: 1, parts, style: {} }; };
  const add = (b, name) => { b.uid = ++D().uid; b.name = name || R.nick(); D().bots.push(b); return b; };
  const spec = b => `${R.TYPE_NAME[kindOf(b)]} · ${roleOf(b)} · ${LEGS[legsOf(b)].name}`;
  // 설계도 숫자: 비용, 내구도, 초당 피해. 바꾸면 얼마나 달라지는지 옆에 보여 준다
  const sheetOf = (b, old) => { const s = statOf(b), o = old && statOf(old), d = (a, z, inv) => !o || Math.round(a) == Math.round(z) ? '' : `<i class="${(a > z) != !!inv ? 'gn' : 'rd'}">${a > z ? '▲' : '▼'}${num(Math.abs(Math.round(a) - Math.round(z)))}</i>`; return `<div class="spec"><div><small>비용</small><b class="or">${s.cost}</b>${d(s.cost, o?.cost, 1)}</div><div><small>내구도</small><b>${num(s.hp)}</b>${d(s.hp, o?.hp)}</div><div><small>초당 피해</small><b>${num(s.dps)}</b>${d(s.dps, o?.dps)}</div></div>`; };
  const comboLine = b => { const k = comboOf(b); return k ? D().combo[k] ? `<p class="or"><b>${COMBO[k].name}</b> ${COMBO[k].tip}</p>` : '<p class="or"><b>???</b> 새 조합이다. 만들면 밝혀진다</p>' : ''; };
  function combos() { ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box wide"><div class="row sp shead"><h2>무기 조합 ${Object.keys(D().combo).length} / ${Object.keys(COMBO).length}</h2><button id="shut" aria-label="닫기">✕</button></div><p class="dim">두 팔에 짝이 맞는 무기를 달면 숨은 힘이 나옵니다.</p>${Object.entries(COMBO).map(([k, o]) => { const f = D().combo[k]; return `<div class="cmb ${f ? '' : 'no'}">${face('armR', { id: o.a[0], g: 0, lv: 1, color: '#77736a' }, f ? '' : 'dk')}${face('armL', { id: o.a[1], g: 0, lv: 1, color: '#77736a' }, f ? '' : k.length % 2 ? 'dk' : '')}<div><b>${f ? o.name : '???'}</b><p>${f ? o.tip : `${R.TYPE_NAME[R.TYPE[o.a[0]]]} + ${R.TYPE_NAME[R.TYPE[o.a[1]]]}`}</p></div></div>`; }).join('')}</div></div>`); on('#shut', () => $('.ask').remove()); }

  function bots() {
    const d = D(), full = d.bots.length > R.CREW; if (!d.cur && d.bots.length > 1) { d.cur = 1; } const me = d.me; G.setMe(me, 'shop');
    dock(`${tabs('bots')}<div class="crew">${d.bots.map((b, i) => i ? `<button data-b2="${i}" class="${i == d.cur ? 'sel' : ''}">${mug(b)}<em>${costOf(b)}</em>${d.army.includes(b.uid) ? '<u>출전</u>' : ''}</button>` : '').join('')}${full ? '' : '<button id="new" class="plus">+<small>새 로봇</small></button>'}</div>
    ${d.cur ? `<div class="box"><div class="row sp"><h3>${esc(me.name)}</h3><span class="tiny">${spec(me)}</span></div>${sheetOf(me)}${comboLine(me)}</div><div class="row"><button id="scrapb">분해</button><button id="edit" class="go" style="flex:1.6">부품 바꾸기</button></div>` : '<div class="box"><p>아직 군단전에 나갈 로봇이 없습니다. 창고의 부품으로 만들어 보세요.</p></div>'}<button class="link" id="cmbs">무기 조합 ${Object.keys(d.combo).length} / ${Object.keys(COMBO).length} 보기</button>${nav('shop')}`);
    wireTabs(); mugs(); $$('[data-b2]').forEach(b => b.onclick = () => { wake(); play.click(); d.cur = +b.dataset.b2; save(); const y = $('.crew').scrollTop; bots(); $('.crew').scrollTop = y; }); on('#cmbs', combos);
    on('#new', () => { draft = { ...NONE }; edit = null; slot = 'body'; build(); }); on('#edit', () => { edit = me; draft = {}; for (const s of SLOTS) draft[s] = R.junk(me.parts[s]) ? null : me.parts[s]; slot = 'armR'; build(); });
    on('#scrapb', () => ask(`${esc(me.name)}을 분해할까요?`, '부품 네 개는 창고로 들어갑니다. 꾸민 것은 사라집니다.', '분해한다', () => { const [b] = d.bots.splice(d.cur, 1); d.cur = Math.max(0, d.cur - 1); d.army = d.army.filter(u => u && u != b.uid); for (const s of SLOTS) stow(b.parts[s]); play.rip(); vib(60); save(); bots(); }));
  }
  let before = null;
  function build() {
    const used = Object.values(draft).filter(Boolean), b = make(draft); if (edit) { b.color = edit.color; b.style = edit.style; b.no = edit.no; b.eye = edit.eye; } const empty = SLOTS.filter(s => !draft[s] && !(edit && R.junk(edit.parts[s]))).length, cost = empty * R.BASE_COST, p = draft[slot], y = G.S.me.J.root.rotation.y; G.setMe(b, 'shop'); G.S.me.J.root.rotation.y = y;
    dock(`<div class="row sp"><h2>${edit ? esc(edit.name) : '새 로봇'}</h2><span class="tiny">${spec(b)}</span></div>${sheetOf(b, before)}${comboLine(b)}
    <div class="slots">${SLOTS.map(k => `<button data-s="${k}" class="${k == slot ? 'sel' : ''}">${face(k, b.parts[k])}<small>${SLOT_NAME[k]}</small></button>`).join('')}</div>
    <div class="box pick"><p>${p ? `<b>${PARTS[p.id].name}</b> ${grade(p)}${lv(p)}<br>${armyTip(p)}${p.x ? ` <b class="or">${EXTRA[p.x].name}</b> ${EXTRA[p.x].tip}` : ''}` : `<span class="dim">${SLOT_NAME[slot]} 부품을 고르세요. 비워 두면 기본 부품이 달립니다.</span>`}</p>${p && p.lv < 10 && p.id != 'visor' ? `<button id="lvup" class="mini" ${D().money < R.upCost(p) ? 'disabled' : ''}>강화 Lv.${p.lv + 1} · ${num(R.upCost(p))}</button>` : ''}${shelf(slot, used) || '<p class="dim">맞는 부품이 창고에 없습니다. 지하에서 뜯어 오세요.</p>'}</div>
    <div class="row"><button id="back">그만두기</button>${p ? '<button id="off">빼기</button>' : ''}<button id="make" class="go" style="flex:1.6" ${D().money < cost ? 'disabled' : ''}>${edit ? '이대로 바꾸기' : '조립하기'}${cost ? `<small>기본 부품 ${empty}개 ${num(cost)}</small>` : ''}</button></div>`);
    before = b; $$('[data-s]').forEach(q => q.onclick = () => { wake(); play.click(); slot = q.dataset.s; build(); }); $$('[data-p]').forEach(q => q.onclick = () => { wake(); play.guard(); vib(12); draft[slot] = D().store[+q.dataset.p]; const x = $('.shelf').scrollLeft; build(); const s = $('.shelf'); if (s) s.scrollLeft = x; });
    on('#lvup', () => { D().money -= R.upCost(p); p.lv++; T.log('upgrade', { what: 'army_' + p.id, level: p.lv }); play.up(); play.hit(.5); vib(20); save(); build(); });
    on('#off', () => { draft[slot] = null; build(); }); on('#back', () => { before = null; bots(); });
    on('#make', () => {
      const d = D(), k = comboOf(b), news = k && !d.combo[k]; d.money -= cost; for (const q of used) { const i = d.store.indexOf(q); if (i >= 0) d.store.splice(i, 1); } if (edit) { for (const s of SLOTS) if (!R.junk(edit.parts[s]) && !used.includes(edit.parts[s])) stow(edit.parts[s]); edit.parts = b.parts; } else { add(b); d.cur = d.bots.length - 1; if (d.army.filter(Boolean).length < 6) d.army = [...d.army.filter(Boolean), b.uid]; }
      T.log('build', { n: d.bots.length, armR: b.parts.armR.id, armL: b.parts.armL.id, body: b.parts.body.id, edit: !!edit }); if (news) d.combo[k] = 1; draft = { ...NONE }; edit = before = null; save(); bots(); G.S.me.set('win', 1.4, 'stand'); play.fever(); play.cheer(1); vib([40, 30, 80]); if (news) { play.up(); ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box fin"><p>새 무기 조합</p><h2 class="or">${COMBO[k].name}</h2><p>${COMBO[k].tip}</p><button id="okc" class="go">좋다</button></div></div>`); on('#okc', () => $('.ask').remove()); } else toast('완성');
    });
  }
  function store() {
    const d = D(), all = {}; for (const p of d.store) if (kind == 'all' || R.slotOf(p) == kind) (all[R.sameAs(p)] ||= []).push(p); const list = Object.values(all).sort((a, b) => b[0].g - a[0].g || b.length - a.length), tri = R.triples(d.store), low = tri.filter(t => t[0].g < 1); if (!all[pick]) pick = list[0] && R.sameAs(list[0][0]); const g = all[pick], p = g && g.slice().sort((a, b) => a.lv - b.lv)[0], can = g && g.length >= 3 && tri.some(t => R.sameAs(t[0]) == pick), re = p?.x ? R.rerollOf(p) : 0;
    dock(`${tabs('store')}<div class="cats">${[['all', `전체 ${d.store.length}/${R.STORE}`], ['arm', '팔'], ['head', '머리'], ['body', '몸통']].map(([k, n]) => `<button data-k2="${k}" class="${k == kind ? 'sel' : ''}">${n}</button>`).join('')}</div>
    ${list.length ? `<div class="stock">${list.map(l => { const q = l[0]; return `<button data-g="${R.sameAs(q)}" class="${R.sameAs(q) == pick ? 'sel' : ''} ${l.length > 2 && tri.some(t => R.sameAs(t[0]) == R.sameAs(q)) ? 'up' : ''}" style="--g:${GRADES[q.g].c}">${face(sideOf(q), q)}<i>${l.length}</i></button>`; }).join('')}</div>
    <div class="box"><div class="row sp"><h3>${PARTS[p.id].name} ${grade(p)}</h3><button id="sell" class="mini">팔기 ${num(R.sellOf(p))}</button></div><p>${armyTip(p)}</p>${p.x ? `<div class="row sp"><p><b class="or">${EXTRA[p.x].name}</b> ${EXTRA[p.x].tip}</p><button id="reroll" class="mini" ${d.money < re ? 'disabled' : ''}>다시 뽑기 ${num(re)}</button></div>` : p.g < 2 ? '<p class="dim">영웅 등급부터 특성이 붙습니다</p>' : ''}</div>` : '<div class="box"><p>아직 비어 있습니다. 지하에서 뜯은 부품과 군단전 전리품이 여기에 쌓입니다.</p></div>'}
    <div class="row">${low.length && !(can && p.g < 1 && low.length < 2) ? `<button id="all">일반 모두 합치기<small>${low.length}묶음</small></button>` : ''}<button id="mrg" class="go" style="flex:1.5" ${can ? '' : 'disabled'}>합치기<small>${can ? `${GRADES[p.g + 1].n} ${PARTS[p.id].name}${p.g ? ' · 특성 고르기' : ''}` : p && (p.g > 3 || ['visor', 'plate'].includes(p.id)) ? '끝까지 합친 부품' : `같은 부품 3개 필요${g ? ` · 지금 ${g.length}개` : ''}`}</small></button></div>${nav('shop')}`);
    wireTabs(); $$('[data-k2]').forEach(b => b.onclick = () => { wake(); play.click(); kind = b.dataset.k2; pick = null; store(); }); $$('[data-g]').forEach(b => b.onclick = () => { wake(); play.click(); const y = $('.stock').scrollTop; pick = b.dataset.g; store(); $('.stock').scrollTop = y; });
    const fuse = l => { const n = R.merge(d.store, l), fresh = known(n); job('merge'); T.log('merge', { id: n.id, grade: n.g }); return [n, fresh]; }, boom = (n, f) => { play.up(); play.hit(.6, true); play.zap(); vib([30, 20, 70]); toast(`${GRADES[n.g].n} ${PARTS[n.id].name} 완성${f ? ' · 도감 등록' : ''}`); };
    on('#sell', () => { d.store.splice(d.store.indexOf(p), 1); d.money += R.sellOf(p); play.cash(); save(); store(); });
    on('#all', () => { let n, f = 0; for (let t; t = R.triples(d.store).filter(t => t[0].g < 1)[0];) { const o = fuse(t); n = o[0]; f += o[1]; } pick = R.sameAs(n); boom(n, f); save(); store(); });
    on('#mrg', () => { const [n, f] = fuse(g); pick = R.sameAs(n); boom(n, f); save(); store(); if (n.g > 1) choose(n); }); on('#reroll', () => { d.money -= re; play.cash(); save(); choose(p, p.x); });
  }
  // 특성 셋 중 하나 고르기
  function choose(p, old) { const k = Object.keys(EXTRA).filter(x => x != old).sort(() => Math.random() - .5).slice(0, old ? 2 : 3); if (old) k.unshift(old); ui.insertAdjacentHTML('beforeend', `<div class="ask tac"><div><h2>특성 하나</h2><p>${GRADES[p.g].n} ${PARTS[p.id].name}에 새깁니다.</p><div class="cards">${k.map((x, i) => `<button data-x="${x}" style="animation-delay:${i * .07}s"><b>${EXTRA[x].name}</b><small>${EXTRA[x].tip}${x == old ? ' (지금 특성)' : ''}</small></button>`).join('')}</div></div></div>`); play.card(); $$('[data-x]').forEach(q => q.onclick = () => { wake(); p.x = q.dataset.x; play.up(); play.zap(); vib(40); save(); $('.ask').remove(); store(); }); }
  // 군단전을 처음 열 때 주는 로봇 세 대와 부품 몇 개
  function kit() { const d = D(); for (const [a, b, h] of [['hook', 'fist', 'dome'], ['hammer', 'fist', 'visor'], ['saw', 'claw', 'cage']]) if (d.bots.length < 4) add(make({ armR: R.part(a, 0, 1), armL: R.part(b, 0, 1), head: R.part(h, 0, 1), body: { ...R.crate(0, 0), id: h == 'dome' ? 'cooler' : h == 'cage' ? 'plate' : 'armor', g: 0, x: undefined, look: { dome: 'barrel', cage: '' }[h] ?? 'wedge', legs: { dome: 'quad', cage: 'wheel' }[h] || 'tread' } })); for (let i = 0; i < 8; i++) stow(R.crate(i % 3, 0), 1); d.army = d.bots.slice(1, 7).map(b => b.uid); }
  return { bots, store, stow, same, known, forSlot, shelf, mug, mugs, spec, add, make, kit, partCard };
}
