// 진행 흐름과 화면 글자. 규칙은 rules.js, 3D는 view.js, 소리는 sound.js
import * as R from './rules.js';
import * as G from './view.js';
import { play, wake, music, mute } from './sound.js';
import { V } from './props.js';
import * as T from './log.js';
import { STYLE, priceOf, labelOf } from './style.js';
import { landIncome, landName } from './army.js';
import { yard } from './yard.js';
import { legion } from './legion.js';
const $ = s => document.querySelector(s), ui = $('#ui'), fx = $('#fx'), ring = $('#ring'), gl = $('#gl');
const { PARTS, GRADES, SLOTS, SLOT_NAME } = R, num = n => Math.floor(n).toLocaleString('ko-KR'), wait = ms => new Promise(r => setTimeout(r, ms));
const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- 저장 ---------- */
const KEY = 'soetbap-v1', fresh = () => ({ me: R.newPlayer(), money: 0, up: { seats: 0, bar: 0, garage: 0 }, heat: 0, nights: 0, best: 0, tut: 0, jobs: [], jobsDone: 0, book: { fist0: 1, visor0: 1, plate0: 1 }, grudge: null, pick: 0, medals: 0, perk: {}, deep: 0, day: { at: '', streak: 0 }, news: 0, own: {}, store: [], army: [null, null, null, null, null, null], land: 0, wars: 0, kit: 0, uid: 1, cur: 0, name: '7호 넝마', sel: 'armR', muted: false, at: Date.now() });
let D = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && (s.me || s.bots) && s.up) D = { ...D, ...s }; } catch { }
// 로봇은 여러 대다. me와 name은 지금 고른 로봇을 가리킨다. 예전 저장은 한 대짜리이므로 첫 로봇으로 옮긴다
function adopt(d) { const name = d.name; if (!d.bots?.length) d.bots = [{ ...d.me, uid: 1, name }]; d.cur = Math.min(d.cur || 0, d.bots.length - 1); for (const b of d.bots) b.style ||= {}; delete d.me; delete d.name; Object.defineProperties(d, { me: { get() { return this.bots[this.cur]; }, set(v) { this.bots[this.cur] = v; }, configurable: true }, name: { get() { return this.me.name; }, set(v) { this.me.name = v; }, configurable: true } }); return d; }
adopt(D);
const save = () => { D.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { } };
if (D.grudge && D.grudge.z === undefined) D.grudge.z = D.heat;
const owned = !D.news && D.heat > 0; if (owned) { D.medals += 3 * D.heat; D.pick = D.heat; } if (!D.news && D.heat) D.news = 1;
while (D.jobs.length < 3) D.jobs.push(R.newJob(D.jobs.map(j => j.id)));
const bookN = () => Object.keys(D.book).length, pk = k => D.perk[k] || 0, gar = () => D.up.garage + pk('bone'), hot = () => N && N.h !== undefined ? N.h : D.pick, today = () => new Date().toLocaleDateString('sv'), pw = () => Math.round(R.power(D.me, gar()) * (1 + bookN() * .006)), pot = w => Math.round(R.prize(w, D.up.seats, hot()) * (1 + R.mods(N ? N.cards : []).gold) / 10) * 10;
if (D.me.style.uni) { for (const s of R.SLOTS) D.me.parts[s].color = D.me.color; delete D.me.style.uni; }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), nm = () => esc(D.name);
const ready = j => j.n >= R.JOBS[j.id].n;
// 의뢰 진행. 채워지는 순간 알린다
const job = (id, n = 1) => { const j = D.jobs.find(j => j.id == id); if (!j || ready(j)) return; j.n += n; if (ready(j)) { toast(`의뢰 완료: ${R.JOBS[id].t}`); play.coin(); } };
const toast = t => { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; $('#top').after(e); setTimeout(() => e.remove(), 2600); };
const face = (s, p, cls = '') => { let u = ''; try { u = G.thumb(s, p, p.color || D.me.color); } catch { } return `<img class="face ${cls}" alt="" src="${u}">`; };
const maxHp = () => R.maxHp(D.me, gar()), away = Math.min(480, (Date.now() - D.at) / 6e4), income = () => R.barIncome(D.up.bar) + landIncome(D.land), earned = Math.floor(away * income()); if (away > 1) D.money += earned;

/* ---------- 화면 공통 ---------- */
let st = 'boot', F = null, N = null, ts = 1, stop = 0, ko = 0, dragging = null, busy = false;
const tall = () => innerWidth / innerHeight < .8;
const dock = html => { ui.innerHTML = `<section class="dock">${html}</section>`; const d = $('.dock'); G.setInset(tall() ? 0 : 390, tall() ? Math.min(d.scrollHeight, innerHeight * .66) - (st == 'home' ? 34 : 26) : 0); };
const on = (id, fn) => { const b = $(id); b && b.addEventListener('click', () => { if (busy) return; wake(); play.click(); fn(b); }); };
const wipe = async fn => { if (busy) return; busy = true; const w = $('#wipe'); w.className = 'on'; await wait(300); fx.innerHTML = ''; try { fn(); } finally { await wait(60); w.className = 'off'; setTimeout(() => { if (w.className == 'off') { w.style.transition = 'none'; w.className = ''; w.offsetWidth; w.style.transition = ''; } }, 330); busy = false; } };
const pop = (t, p, c = '') => { const e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; const [x, y] = Array.isArray(p) ? p : G.toScreen(p); e.style.left = Math.max(60, Math.min(innerWidth - 60, x)) + 'px'; e.style.top = y + 'px'; fx.append(e); setTimeout(() => e.remove(), 820); };
const setMode = (m, snap) => { document.body.dataset.m = m; st = m; G.mode(m, snap); };
const bar = (v, c) => `<div class="bar" style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%${c ? ';--c:' + c : ''}"></div>`;
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { } };

/* ---------- 투기장(건물) ---------- */
function home(msg) {
  G.setHomeBots(D.me, R.makeFoe(Math.min(4, Math.max(0, D.best)), D.pick), D.bots.length > 1 ? D.bots[(D.cur + 1) % D.bots.length] : null); G.homeLevels(D.up); setMode('home', true); music(false); play.crowd(.02); drawHome(msg); save();
}
function drawHome(msg) {
  if (tall()) return lobby(msg);
  dock(`${msg ? `<div class="box"><b class="or" style="font-size:19px">${msg}</b></div>` : ''}<div class="box row sp"><span class="money" id="money">${num(D.money)}</span><span class="dim">${D.heat ? `훈장 <b class="or">${D.medals}</b> · ` : ''}최고 ${D.best}연승</span></div>`
    + '<div class="rooms">' + Object.entries(R.ROOMS).map(([k, r]) => { const l = D.up[k], c = R.roomCost(k, l), max = l >= 10; return `<div class="box room"><h3>${r.name} <span class="or">Lv.${l}</span></h3><span>${max ? r.info(l) : `다음 ${r.info(l + 1)}`}</span><button id="u-${k}" ${max || D.money < c ? 'disabled' : ''}>${max ? '최대' : `증축<small>${num(c)}</small>`}</button></div>`; }).join('') + '</div>'
    + `${grudgeBox()}${TRI()}${START()}<button class="link" id="set">설정</button>`);
  ui.insertAdjacentHTML('beforeend', HEAD + ['bar', 'seats', 'garage'].map(k => `<div class="tag" data-r="${k}">${{ bar: 'B1 술집', seats: 'B2 투기장', garage: 'B3 정비실' }[k]}</div>`).join(''));
  wireHome();
}
const TRI = () => `<div class="row tri"><button id="toshop">정비소</button>${D.heat ? `<button id="todare" class="${D.day.at != today() || canPerk() ? 'hotb' : ''}">도전<small>${D.day.at != today() ? '오늘의 경기' : canPerk() ? '각성 가능' : `지하 ${D.deep}층`}</small></button>` : ''}<button id="tojobs" class="${D.jobs.some(ready) ? 'hotb' : ''}">의뢰<small>${D.jobs.some(ready) ? '보상 받기' : `${D.jobs.filter(ready).length} / 3`}</small></button><button id="tobook">도감<small>${bookN()} / ${R.BOOK}</small></button></div>`;
const START = () => D.tut < 2 ? '<button id="start" class="go big">경기 열기</button>' : `<div class="row"><button id="towar" class="big ${D.wars ? '' : 'hotb'}">군단전<small>${landName(D.land)}</small></button><button id="start" class="go big" style="flex:1.35">경기 열기<small>${D.bots.length > 1 ? nm() : zoneLabel(D.pick)}</small></button></div>`, zoneLabel = h => R.zoneOf(h).name + (h > 4 ? ` · 위험도 ${h}` : ''), canPerk = () => Object.entries(R.PERKS).some(([k, p]) => pk(k) < p.max && D.medals >= p.cost);
const HEAD = '<div class="head"><h1>쇳밥</h1><p>지하 주차장 투기장</p></div>', FLOOR = { bar: 'B1', seats: 'B2', garage: 'B3' };
const grudgeBox = () => D.grudge ? `<div class="box grudge"><b>${R.foeName(D.grudge)}</b> 복수전 현상금 <b class="or">${num(R.revenge(D.grudge.i, D.grudge.z))}</b></div>` : '';
const NOTE = '경기 결과, 고른 부품과 카드와 꾸미기, 화면 속도, 돌아온 날짜를 무작위 번호로 기록해 난이도와 재미를 고치는 데만 씁니다. 이름과 연락처는 받지 않습니다. 기록은 PostHog의 유럽 서버에 최대 1년 보관합니다.';
// 처음 한 번만 묻는다. 답하기 전에는 아무것도 보내지 않는다
function askLog() { if (!T.ready() || T.answer() !== undefined || $('.ask')) return; ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>플레이 기록을 보내 주실래요?</h2><p>${NOTE}</p><p class="dim">만 14세 미만이면 보내지 않기를 골라 주세요. 설정에서 언제든 바꿀 수 있습니다.</p><div class="row"><button id="logno">보내지 않기</button><button id="logyes">보내기</button></div></div></div>`); for (const [id, v] of [['#logno', false], ['#logyes', true]]) on(id, () => { T.choose(v); $('.ask').remove(); }); }
// 휴대폰 대기실: 건물이 화면을 가득 채우고, 증축 버튼은 각 층에 붙는다
function lobby(msg) {
  dock(`${msg ? `<div class="box"><b class="or" style="font-size:17px">${msg}</b></div>` : ''}${grudgeBox()}<div class="row sp wallet"><span class="money" id="money">${num(D.money)}</span><span>${D.heat ? `훈장 <b class="or">${D.medals}</b> · ` : ''}최고 ${D.best}연승</span><button class="link" id="set">설정</button></div>` + TRI() + START()); $('.dock').classList.add('lobby');
  ui.insertAdjacentHTML('beforeend', HEAD + Object.keys(FLOOR).map(k => { const l = D.up[k], c = R.roomCost(k, l), max = l >= 10; return `<div class="floor" data-r="${k}"><div><b>${FLOOR[k]} ${R.ROOMS[k].name} <span class="or">Lv.${l}</span></b><small>${max ? R.ROOMS[k].info(l) : `다음 ${R.ROOMS[k].info(l + 1)}`}</small></div><button id="u-${k}" ${max || D.money < c ? 'disabled' : ''}>${max ? '최대' : `증축<small>${num(c)}</small>`}</button></div>`; }).join('')); $('.head p').remove();
  wireHome();
}
function wireHome() {
  for (const k in R.ROOMS) on('#u-' + k, () => { const c = R.roomCost(k, D.up[k]); if (D.money < c) return; D.money -= c; D.up[k]++; T.log('upgrade', { what: k, level: D.up[k] }); G.homeLevels(D.up); play.up(); save(); drawHome(`${R.ROOMS[k].name} 증축 완료`); });
  on('#toshop', () => wipe(shop)); on('#towar', () => { if (!D.kit) welcome(() => LG.enter()); else LG.enter(); }); on('#todare', dare); on('#tojobs', jobs); on('#tobook', book); on('#start', startNight);
  on('#set', settings);
}
// 도전: 구역 고르기, 끝없는 지하, 오늘의 특별 경기, 각성
function dare() {
  const b = R.dayBout(today(), D.heat), done = D.day.at == today(), rule = R.RULES[b.rule], top = Math.max(4, D.heat), rows = [...Array(5).keys(), ...(D.heat > 4 ? [D.heat] : [])], streak = D.day.at == today() || D.day.at == yesterday() ? D.day.streak : 0;
  sheet(`<div class="row sp"><h2>도전</h2><b class="or">훈장 ${D.medals}</b></div>
  <div class="dare hot"><h3>오늘의 특별 경기</h3><p><b class="or">${rule.name}</b> ${rule.tip}</p><p class="dim">상대 ${b.foe.name} · ${num(b.pay)}${streak ? ` · ${streak}일 연속` : ''}</p><button id="goday" class="go" ${done ? 'disabled' : ''}>${done ? '내일 또' : '붙는다'}<small>${done ? '오늘은 이겼다' : '훈장 1'}</small></button></div>
  <div class="dare"><h3>끝없는 지하</h3><p>모두 100층. 지난번에 멈춘 층부터 이어서 내려갑니다. 다섯 층마다 보스가 훈장을 지킵니다.</p><p class="dim">${R.BANDS[R.bandOf(deepFrom())].name} · ${D.deep} / 100층 돌파</p><button id="godeep" class="go">${D.deep > 0 ? '이어서' : '내려간다'}<small>${deepFrom()}층부터</small></button></div><button id="tofloors">층 고르기<small>지나온 층에서 부품을 더 모은다</small></button>
  <button id="toperk" class="${canPerk() ? 'hotb' : ''}">각성<small>훈장으로 영구 능력을 산다</small></button>
  <h3>구역</h3>${rows.map(h => { const z = R.zoneOf(h), open = h <= D.heat, won = h < D.heat; return `<div class="dare ${open ? '' : 'shutd'}"><h3>${zoneLabel(h)} ${won ? '<span class="tiny or">제패</span>' : ''}</h3><p>${open ? z.tip : `${R.zoneOf(h - 1).name} 제패 후 열립니다`}</p><button data-z="${h}" class="${h == D.pick ? 'go' : ''}" ${open ? '' : 'disabled'}>${!open ? '잠김' : h == D.pick ? '선택됨' : '고르기'}${open && !won ? '<small>훈장 3</small>' : ''}</button></div>`; }).join('')}`);
  document.querySelectorAll('[data-z]').forEach(q => q.onclick = () => { if (busy) return; wake(); play.click(); D.pick = +q.dataset.z; save(); wipe(() => home()); });
  on('#goday', startDay); on('#godeep', () => startDeep()); on('#tofloors', floors); on('#toperk', perks);
}
// 지하 열 구간. 지나온 구간은 1층과 6층에서 다시 시작할 수 있다
function floors() {
  const top = deepFrom(); sheet(`<div class="row sp"><h2>끝없는 지하</h2><b class="or">${D.deep} / 100층</b></div>${R.BANDS.map((b, i) => { const a = i * 10 + 1, open = top >= a, k = D.deep >= a + 9, boss = b.foes[4]; return `<div class="dare band ${open ? '' : 'shutd'}"><div class="${k ? '' : 'shade'}">${YD.mug({ ...boss, uid: 'f' + i, style: {}, parts: Object.fromEntries(SLOTS.map(s => [s, { id: boss.parts[s], g: 0, look: s == 'head' ? boss.look.face : s == 'body' ? boss.look.torso : boss.look.shoulder }])) })}</div><div><h3>${b.name} <span class="tiny">${a}~${a + 9}층</span></h3><p>${open ? `${b.foes[3].name} · ${k ? boss.name : '???'}` : '미발견'}</p></div><div class="row">${[a, a + 5].map(f => `<button data-f="${f}" ${top >= f ? '' : 'disabled'}>${f}층</button>`).join('')}</div></div>`; }).join('')}`);
  YD.mugs(id => { const b = R.BANDS[+id.slice(1)].foes[4]; return { ...b, style: {}, parts: Object.fromEntries(SLOTS.map(s => [s, { id: b.parts[s], g: 0, look: s == 'head' ? b.look.face : s == 'body' ? b.look.torso : b.look.shoulder }])) }; });
  document.querySelectorAll('[data-f]').forEach(q => q.onclick = () => { if (busy) return; wake(); play.click(); startDeep(+q.dataset.f); });
}
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString('sv');
function perks() {
  sheet(`<div class="row sp"><h2>각성</h2><b class="or">훈장 ${D.medals}</b></div><p class="dim">훈장은 구역 첫 제패, 끝없는 지하 다섯 층마다, 오늘의 특별 경기에서 받습니다.</p>${Object.entries(R.PERKS).map(([k, p]) => { const l = pk(k), max = l >= p.max; return `<div class="dare"><h3>${p.name} <span class="or">${l} / ${p.max}</span></h3><p>${p.tip}</p><button data-p="${k}" class="${!max && D.medals >= p.cost ? 'go' : ''}" ${max || D.medals < p.cost ? 'disabled' : ''}>${max ? '완료' : `훈장 ${p.cost}`}</button></div>`; }).join('')}`);
  document.querySelectorAll('[data-p]').forEach(q => q.onclick = () => { const k = q.dataset.p, p = R.PERKS[k]; if (pk(k) >= p.max || D.medals < p.cost) return; D.medals -= p.cost; D.perk[k] = pk(k) + 1; T.log('upgrade', { what: 'perk_' + k, level: pk(k) }); play.up(); play.zap(); vib(40); save(); const y = $('.ask .box').scrollTop; perks(); $('.ask .box').scrollTop = y; });
}
function settings() {
  sheet(`<h2>설정</h2>${T.ready() ? `<div class="job"><h3>플레이 기록 보내기</h3><span class="tiny">${T.answer() ? '켜짐' : '꺼짐'}</span><p class="dim" style="grid-column:1/3;font-size:14px">${NOTE}</p><button id="rec">${T.answer() ? '끄기' : '켜기'}</button></div>` : ''}<button id="retut">튜토리얼 다시 보기</button><button id="reset">처음부터 다시</button>`);
  on('#retut', startTut);
  on('#rec', () => { T.choose(!T.answer()); settings(); });
  on('#reset', () => ask('처음부터 다시 할까요?', '돈, 부품, 증축 내용이 모두 지워집니다.', '지운다', () => { D = adopt({ ...fresh(), muted: D.muted }); while (D.jobs.length < 3) D.jobs.push(R.newJob(D.jobs.map(j => j.id))); save(); wipe(() => home()); }));
}
const sheet = html => { $('.ask')?.remove(); ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box wide">${html}<button id="shut">닫기</button></div></div>`); on('#shut', () => { $('.ask').remove(); drawHome(); }); };
function jobs() {
  sheet(`<h2>의뢰</h2>${D.jobs.map((j, i) => { const J = R.JOBS[j.id], ok = ready(j); return `<div class="job"><h3>${J.t}</h3><span class="tiny">${Math.min(j.n, J.n)} / ${J.n}</span>${bar(j.n / J.n)}<button id="j${i}" class="${ok ? 'go' : ''}" ${ok ? '' : 'disabled'}>${ok ? '받기' : '보상'}<small>${num(R.jobPay(j.id, D.heat, D.jobsDone))}</small></button></div>`; }).join('')}`);
  D.jobs.forEach((j, i) => on('#j' + i, () => { const got = R.jobPay(j.id, D.heat, D.jobsDone); D.money += got; D.jobsDone++; T.log('job_done', { id: j.id }); D.jobs[i] = R.newJob(D.jobs.map(k => k.id)); play.cash(); save(); toast(`+${num(got)}`); jobs(); }));
}
const COL = {  drill: '#c8901a', flame: '#a8431a', hook: '#2f5f73', fist: '#b9481a', hammer: '#b98a1e', claw: '#3f6076', saw: '#a3a8ad', piston: '#77736a', shock: '#b98a1e', visor: '#b9481a', dome: '#a3a8ad', cage: '#3f6076', plate: '#b9481a', armor: '#a3a8ad', cooler: '#3f6076' };
function book() {
  sheet(`<div class="row sp"><h2>부품 도감</h2><b class="or">공격 +${bookN()}%</b></div><p class="dim">처음 뜯은 부품마다 공격이 1%씩 영구히 오릅니다.</p><div class="book">${Object.keys(PARTS).map(id => `<div class="${GRADES.some((_, g) => D.book[id + g]) ? '' : 'no'}">${face(PARTS[id].slot, { id, g: 0, lv: 1, color: COL[id] })}<b>${PARTS[id].name}</b><span>${GRADES.map((g, i) => `<i style="--c:${g.c}" class="${D.book[id + i] ? 'on' : ''}" title="${g.n}"></i>`).join('')}</span></div>`).join('')}</div>`);
}
function ask(t, p, yes, fn) { ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>${t}</h2><p>${p}</p><div class="row"><button id="no">그만둔다</button><button id="yes" class="go">${yes}</button></div></div></div>`); on('#no', () => $('.ask').remove()); on('#yes', () => { $('.ask').remove(); fn(); }); }

/* ---------- 정비소 ---------- */
const val = (s, p) => s == 'head' ? (p.id == 'visor' ? '기본' : p.id == 'mask' ? `특수 피해 -${Math.round(Math.min(.7, PARTS.mask.guard * R.mult(p)) * 100)}%` : p.id == 'core' ? `폭주 +${Math.round(PARTS.core.fever * R.mult(p) * 100)}%` : p.id == 'tri' ? `감지 +${(PARTS.tri.warn * R.mult(p)).toFixed(2)}초 · 강타 +${Math.round(PARTS.tri.zone * R.mult(p) * 100)}%` : p.id == 'dome' ? `감지 +${Math.round(PARTS.dome.warn * R.mult(p) * 100) / 100}초` : `강타 구간 +${Math.round(PARTS.cage.zone * R.mult(p) * 100)}%`) : s == 'body' ? `내구도 ${R.maxHp({ parts: { ...D.me.parts, body: p } }, gar())}` : `공격 ${R.atkOf(p).toFixed(1)}`;
function shop(t) { try_ = null; G.setMe(D.me, 'shop'); setMode('shop', true); t == 'bots' ? YD.bots() : drawShop(); }
const TABS = t => `<div class="tabs">${[['fix', '강화'], ['bots', '로봇'], ['store', '창고'], ['paint', '꾸미기']].map(([k, n]) => `<button data-t="${k}" class="${k == t ? 'sel' : ''} ${k == 'store' && t != k && R.triples(D.store).length ? 'dot' : ''}">${n}</button>`).join('')}</div>`;
const wireTabs = () => document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { wake(); play.click(); if (try_ || G.S.me.face !== undefined) { try_ = null; G.setMe(D.me, 'shop'); } ({ fix: drawShop, bots: YD.bots, store: YD.store, paint: drawPaint })[b.dataset.t](); });
const YD = yard({ get D() { return D; }, num, dock: h => dock(h), on: (a, f) => on(a, f), wipe: f => wipe(f), face, esc, toast, save, ask: (...a) => ask(...a), vib: p => vib(p), home: () => home(), tabs: TABS, wireTabs, job, power: b => R.power(b, gar()) });
/* ---------- 꾸미기: 눌러서 입혀 보고, 마음에 들면 산다 ---------- */
let cat = 'color', try_ = null;
const wearing = (c, me = D.me) => c == 'color' ? me.color : c == 'eye' ? me.eye : me.style[c] || '', owns = (c, k) => !k || D.own[c + k] || !(priceOf(c, k).c || priceOf(c, k).m);
// 도색, 보조색, 무늬, 마감은 뜯어 온 부품까지 한꺼번에 칠한다. 칠한 뒤에 새로 뜯어 온 부품은 다시 칠하기 전까지 원래 색이다
const COAT = ['color', 'sub', 'pat', 'fin'], patchy = () => SLOTS.some(s => (D.me.parts[s].color || D.me.color) != D.me.color);
const dressed = (c, k) => { const me = { ...D.me, style: { ...D.me.style }, parts: { ...D.me.parts } }; if (c == 'color') me.color = k; else if (c == 'eye') me.eye = k; else me.style[c] = k; if (COAT.includes(c)) for (const s of SLOTS) me.parts[s] = { ...me.parts[s], color: me.color }; return me; };
const show = me => { const y = G.S.me.J.root.rotation.y; G.setMe(me, 'shop'); G.S.me.J.root.rotation.y = y; G.S.me.face = cat == 'back' ? 2.5 : undefined; };
function drawPaint() {
  const C = STYLE[cat], cur = try_ ? try_.k : wearing(cat), keys = [...(C.none ? [''] : []), ...Object.keys(C.items)].filter((k, i, a) => a.indexOf(k) == i), lock = try_ && !owns(cat, cur), p = priceOf(cat, cur), can = !lock || D.money >= p.c && D.medals >= p.m;
  const tag = k => owns(cat, k) ? '' : `<small>${priceOf(cat, k).m ? '훈장 ' + priceOf(cat, k).m : num(priceOf(cat, k).c)}</small>`;
  dock(`${TABS('paint')}<div class="row sp"><button class="link nameb" id="name">${nm()} <span class="or">이름 바꾸기</span></button><span class="money">${num(D.money)}</span></div>
  <div class="cats">${Object.entries(STYLE).map(([k, s]) => `<button data-c2="${k}" class="${k == cat ? 'sel' : ''}">${s.name}</button>`).join('')}</div>
  <div class="opts ${C.kind || ''}">${keys.map(k => `<button data-k="${k}" class="${k == cur ? 'sel' : ''}" ${C.kind && k ? `style="--c:${k}" aria-label="색 ${k}"` : ''}>${C.kind && k ? '<i></i>' : k == '' && C.none ? '없음' : labelOf(cat, k)}${tag(k)}</button>`).join('')}</div>
  <div class="row"><button id="back">나가기</button><button id="buy" class="go" style="flex:1.5" ${try_ && can ? '' : 'disabled'}>${!try_ ? '입어 볼 것을 고르세요' : try_.k == wearing(cat) ? '뜯은 부품도 칠하기' : lock ? `사서 입기<small>${p.m ? `훈장 ${p.m} (보유 ${D.medals})` : num(p.c)}</small>` : '이대로 입기'}</button></div>`);
  $('.dock').classList.add('paint'); const sc = $('.cats'), q = sc.querySelector('.sel'); sc.scrollLeft = q.offsetLeft - sc.offsetLeft - 60; wireTabs();
  document.querySelectorAll('[data-c2]').forEach(b => b.onclick = () => { wake(); play.click(); cat = b.dataset.c2; if (try_) try_ = null; show(D.me); drawPaint(); });
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { wake(); play.click(); const k = b.dataset.k; if (k == wearing(cat) && !(COAT.includes(cat) && patchy())) { try_ = null; show(D.me); } else { try_ = { k }; show(dressed(cat, k)); play.guard(); } drawPaint(); });
  on('#buy', () => { if (!try_ || !can) return; const k = try_.k; if (lock) { D.money -= p.c; D.medals -= p.m; D.own[cat + k] = 1; play.cash(); } else play.up(); T.log('style', { what: cat, pick: k, bought: !!lock }); D.me = dressed(cat, k); try_ = null; save(); G.S.me.set('win', 1.1, 'stand'); vib(30); drawPaint(); });
  on('#back', () => { try_ = null; wipe(() => home()); }); on('#name', rename);
}
function rename() {
  ui.insertAdjacentHTML('beforeend', `<div class="ask"><form class="box"><h2>로봇 이름</h2><input id="nin" maxlength="9" value="${nm()}" autocomplete="off" enterkeyhint="done"><p class="dim">9자까지. 이름은 이 기기에만 저장됩니다.</p><div class="row"><button type="button" id="no">그만둔다</button><button class="go">정하기</button></div></form></div>`);
  const f = $('.ask form'), i = $('#nin'); i.focus(); i.select(); on('#no', () => $('.ask').remove()); f.onsubmit = e => { e.preventDefault(); D.name = i.value.trim().slice(0, 9) || D.name; save(); play.up(); $('.ask').remove(); drawPaint(); };
}
function drawShop() {
  const s = D.sel, p = D.me.parts[s], c = R.upCost(p), max = p.lv >= 10, nx = { ...p, lv: p.lv + 1 }, simple = p.id == 'visor', a = D.me.parts;
  dock(`${TABS('fix')}<div class="box"><div class="row sp"><div class="who">${D.bots.length > 1 ? '<button id="pb" aria-label="이전 로봇">‹</button>' : ''}<h2>${nm()}</h2>${D.bots.length > 1 ? '<button id="nb" aria-label="다음 로봇">›</button>' : ''} <b class="or">${num(pw())}</b></div><span class="money">${num(D.money)}</span></div>
  <div class="stat"><span>오른팔</span>${bar(R.atkOf(a.armR) / 45)}<span>${R.atkOf(a.armR).toFixed(1)}</span><span>왼팔</span>${bar(R.atkOf(a.armL) / 45)}<span>${R.atkOf(a.armL).toFixed(1)}</span><span>내구도</span>${bar(maxHp() / 320, '#98a0a7')}<span>${maxHp()}</span></div></div>
  <div class="slots">${SLOTS.map(k => `<button data-s="${k}" class="${k == s ? 'sel' : ''}">${face(k, a[k])}<small>${SLOT_NAME[k]}</small>${PARTS[a[k].id].name}<small>Lv.${a[k].lv}</small></button>`).join('')}</div>
  <div class="box"><h3>${PARTS[p.id].name} <span style="color:${GRADES[p.g].c}">${GRADES[p.g].n}</span></h3><p>${PARTS[p.id].tip}</p><p class="dim">${val(s, p)}${max || simple ? '' : ` → <span class="or">${val(s, nx)}</span>`}</p></div>${YD.shelf(s) && `<div class="box swapb"><small class="dim">눌러서 바꿔 달기</small>${YD.shelf(s)}</div>`}
  <div class="row"><button id="back">나가기</button><button id="up" class="go" style="flex:1.5" ${max || simple || D.money < c ? 'disabled' : ''}>${simple ? '강화 불가' : max ? '최대 강화' : `강화<small>${num(c)}</small>`}</button></div>`);
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { wake(); play.click(); D.sel = b.dataset.s; drawShop(); });
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { wake(); play.rip(); vib(30); const q = D.store.splice(+b.dataset.p, 1)[0]; YD.stow(D.me.parts[s]); D.me.parts[s] = q; save(); G.setMe(D.me, 'shop'); drawShop(); });
  const turn = n => { D.cur = (D.cur + n + D.bots.length) % D.bots.length; save(); G.setMe(D.me, 'shop'); drawShop(); }; on('#pb', () => turn(-1)); on('#nb', () => turn(1));
  wireTabs(); on('#back', () => wipe(() => home())); on('#up', () => { if (D.money < c) return; D.money -= c; p.lv++; T.log('upgrade', { what: p.id, level: p.lv }); play.up(); play.hit(.5); save(); drawShop(); });
}

/* ---------- 하룻밤 ---------- */
let cnt = {}; const pct = () => Math.round(N.hp / maxHp() * 100);
const newNight = o => { N = { cards: [], i: 0, wins: 0, hp: maxHp(), hps: {}, swaps: 2, z: 0, h: D.pick, mode: 'zone', ...o }; for (let i = 0; i < pk('ready'); i++) N.cards.push(pool(1)[0]); D.nights++; save(); G.zone(N.z); wipe(() => { G.setMe(D.me); beginFight(); }); };
function startDay() { const b = R.dayBout(today(), D.heat); T.log('night_start', { mode: 'day', rule: b.rule, foe: b.foe.name }); newNight({ mode: 'day', day: b, z: b.z, h: Math.min(8, D.heat), foe: b.foe }); }
const deepFrom = () => Math.min(100, D.deep + 1);
function startDeep(f = deepFrom()) { const z = 5 + R.bandOf(f); T.log('night_start', { mode: 'deep', from: f, best: D.deep }); newNight({ mode: 'deep', f, from: f, bank: 0, z, foe: R.deepFoe(f) }); while (N.cards.length < R.deepCards(f) + pk('ready')) N.cards.push(pool(1)[0]); }
function startTut() { T.log('night_start', { mode: 'tut' }); const foe = R.makeFoe(0, 0); Object.assign(foe, { plain: 1, name: '연습용 깡통', line: '맞는 게 일이다', hp: Math.round(Math.max(260, R.atkOf(D.me.parts.armR) * 24, R.atkOf(D.me.parts.armL) * 24)), dmg: 7, wind: 1.25, gap: 1.1, traits: [] }); newNight({ mode: 'tut', foe, h: 0, z: 0 }); N.cards = []; }
function startNight() { if (D.tut < 2) return startTut(); T.log('night_start', { mode: 'zone', heat: D.pick, nights: D.nights, best: D.best, book: bookN() }); newNight({ z: D.pick % 5, foe: R.makeFoe(0, D.pick) }); }
function beginFight() {
  const foe = N.foe; G.setFoe(foe); G.fightStage(); G.S.me.J.root.visible = true; G.setInset(0, 0); setMode('fight', true); music(true); play.crowd(.04); play.bell(); play.cheer(1); G.hype(.35);
  cnt = {}; F = null; const P = foe.parts;
  ui.innerHTML = `<div class="fhud"><div class="box foe"><div class="row sp"><h3 style="font-size:23px">${foe.name}${foe.name.length < 5 ? ` <small class="tiny">No.${foe.no}</small>` : ''}</h3>${foe.plain ? '' : `<span class="tiny">약점 <b class="or">${R.TYPE_NAME[R.weakOf(foe)[0]]}</b></span>`}</div><div id="fb">${bar(1, '#e5341f')}</div></div><div class="box pot">${N.mode == 'tut' ? `<small>훈련</small><b class="or" id="tn"></b>` : N.mode == 'deep' ? `<small>끝없는 지하</small><b class="or">${N.f}층</b>` : N.mode == 'day' ? `<small>${R.RULES[N.day.rule].name}</small><b class="or">${num(N.day.pay)}</b>` : `<small>걸린 상금</small><b class="or">${num(pot(N.wins))}</b>`}</div></div>
  <div class="chips">${[['armR', PARTS[P.armR.id].name], ['head', '머리'], ['armL', PARTS[P.armL.id].name], ['body', '몸통']].map(([k, n]) => `<span data-c="${k}">${n}<em style="font-style:normal"></em></span>`).join('')}</div>
  <div class="mine">${N.cards.length ? `<div class="deck">${deck()}</div>` : ''}<div class="row sp"><b>${nm()}</b><span id="hpn"></span></div><div id="mb"></div><div id="rb"><i></i><span>폭주</span></div></div><div class="help" id="help"></div><div class="card"><p>${N.mode == 'tut' ? '첫판은 연습' : N.mode == 'deep' ? `${R.BANDS[R.bandOf(N.f)].name} ${N.f}층${N.f % 10 ? N.f % 5 ? '' : ' 문지기' : ' 주인'}` : N.mode == 'day' ? `오늘의 규칙: ${R.RULES[N.day.rule].tip}` : `${zoneLabel(N.h)} ${N.i + 1}번째 경기`}</p><h2>${foe.name}</h2><p>${revengeOn() ? '지난번에 나를 쓰러뜨린 놈이다' : foe.line}</p>${foe.traits.map(k => `<p class="or">${R.TRAITS[k].name}: ${R.TRAITS[k].tip}</p>`).join('')}</div>`;
  setTimeout(() => { if (st != 'fight') return; $('.card')?.remove(); F = new R.Fight(D.me, foe, N.hp, gar(), onFight, R.mods(N.cards, bookN() * .01, { parry: .05 * pk('sense'), rage0: .15 * pk('engine'), long: .4 * pk('long'), revive: N.used ? 0 : pk('heart') }, N.day ? R.RULES[N.day.rule].m : {})); tu = null; if (N.mode == 'tut') { F.foeT = 99; tuGo(0); } hud(); }, 1500);
}
const revengeOn = () => N.mode == 'zone' && D.grudge && D.grudge.i == N.i && D.grudge.z == N.h, deck = () => { const n = {}; for (const c of N.cards) n[c] = (n[c] || 0) + 1; const l = Object.entries(n).map(([c, k]) => `<span>${R.CARDS[c].name}${k > 1 ? ` ×${k}` : ''}</span>`); return l.length > 6 ? l.slice(0, 5).join('') + `<span>외 ${l.length - 5}종</span>` : l.join(''); };
let tu = null, warnEl = null, lastHp = 0;
// 첫판 튜토리얼. 단계를 넘길 때마다 상대 내구도가 줄고, 마지막에 직접 쓰러뜨린다
// atk 상대가 공격하는 단계, slow 맞기 직전에 시간을 늦추는 단계, ease 몇 번 해도 안 되면 대신 인정하는 조건
const TUT = [
  { t: '화면을 누른 채 아래로 끌었다 놓으세요', s: '끌면 주먹을 당기고, 놓으면 때립니다', n: 2, demo: 'drag', ok: e => e == 'hit' },
  { t: '주황색 구간에서 놓으면 강타', s: '빨간색까지 가면 과열되어 잠깐 멈춥니다', n: 2, demo: 'drag', ok: (e, d) => e == 'hit' && d.perfect, ease: e => e == 'hit' },
  { t: '위로 끌어서 머리를 때리세요', s: '왼쪽과 오른쪽으로 끌면 팔, 아래로 끌면 몸통을 노립니다', n: 1, demo: 'drag up', ok: (e, d) => e == 'hit' && d.at == 'head', ease: e => e == 'hit' },
  { t: '상대가 때리려 하면 제자리에서 톡톡', s: '끌지 말고 두 번 치면 막습니다', n: 2, demo: 'tap', atk: 1, slow: 1, ok: (e, d) => e == 'hurt' && d.block },
  { t: '두 원이 겹치기 직전에 톡톡', s: '딱 맞추면 받아치기가 나가 상대가 비틀거립니다', n: 1, demo: 'tap', atk: 1, slow: 1, ok: (e, d) => e == 'hurt' && d.parry, ease: (e, d) => e == 'hurt' && d.block },
  { t: '상대가 때리려는 순간 먼저 때리세요', s: '원이 나타나면 끌었다가 놓으세요. 공격이 끊깁니다', n: 1, demo: 'drag', atk: 1, ok: (e, d) => e == 'hit' && d.counter, ease: e => e == 'hit' },
  { t: '눈에 빛이 모이면 톡톡으로 막으세요', s: '특수 공격은 때려도 끊기지 않습니다', n: 1, demo: 'tap', atk: 1, slow: 1, laser: 1, ok: (e, d) => e == 'hurt' && d.special && d.block },
  { t: '폭주! 마구 두드리세요', s: '때리고 막다 보면 폭주 게이지가 찹니다', n: 1, demo: 'mash', fever: 1, ok: e => e == 'cool' },
  { t: '이제 쓰러뜨리세요', s: '쓰러뜨리면 바로 첫 경기가 시작됩니다', n: 1, demo: 'drag', end: 1, ok: () => false },
], tuFloor = i => TUT[i].end ? 0 : F.foeMax * (1 - .08 * (i + 1));
function tuGo(i) {
  tu = { i, k: 0, wait: 0, bad: 0 }; const s = TUT[i]; T.log('tutorial', { step: i + 1 }); F.hp = F.maxHp; F.stun = 0; for (const k in F.sub) F.sub[k] = Math.max(F.sub[k], F.subMax[k] * .7);
  if (s.end) F.foeHp = Math.min(F.foeHp, R.atkOf(F.arm) * 4); F.spIn = s.laser ? 1 : 99; F.special = null; F.kinds = ['laser']; F.foeState = 'wait'; F.foeT = s.atk ? 1.4 : s.end ? 3 : 99; clearWarn(); if (s.fever) { F.rage = .99; F.heat(.1); } else F.rage = 0; hint();
}
function tuOn(e, d) {
  if (!tu || F.over) return; const s = TUT[tu.i]; F.bleed = 0; F.hp = Math.max(F.hp, F.maxHp * .5); if (!s.end) { F.foeHp = Math.max(F.foeHp, tuFloor(tu.i)); if (!s.fever && F.rage > .8) F.rage = .5; } if (tu.wait) return;
  const ok = s.ok(e, d) || tu.bad >= 3 && s.ease && s.ease(e, d);
  if (ok) { tu.k++; hint(); if (tu.k >= s.n) { tu.wait = 1; F.foeHp = tuFloor(tu.i); play.coin(); pop('좋아!', [innerWidth / 2, innerHeight * .4], 'big'); const f = F; setTimeout(() => { if (F === f && !F.over) tuGo(tu.i + 1); }, 900); return; } } else if (e == 'hit' || e == 'hurt') tu.bad++;
  if (e == 'hurt' || e == 'hit') { if (s.laser && e == 'hurt') F.spIn = 1; if (s.atk) { if (F.foeState == 'wait') F.foeT = Math.min(Math.max(F.foeT, .9), 1.6); } else if (!s.end && !s.fever) { F.foeState = 'wait'; F.foeT = 99; } }
}
function hint() {
  const h = $('#help'); if (!h) return; if (!tu) { h.innerHTML = ''; return; } const s = TUT[tu.i]; h.className = 'help tut';
  h.innerHTML = `<b>${s.t}</b><small>${s.s}</small>${s.n > 1 ? `<span class="pips">${[...Array(s.n)].map((_, i) => `<i class="${i < tu.k ? 'on' : ''}"></i>`).join('')}</span>` : ''}<button class="link" id="skip">건너뛰기</button>`; put($('#tn'), `${tu.i + 1} / ${TUT.length}`);
  $('#demo')?.remove(); if (s.demo && !tu.wait) ui.insertAdjacentHTML('beforeend', `<div id="demo" class="${s.demo}"><i></i><b></b></div>`);
  on('#skip', () => { D.tut = 2; T.log('tutorial', { step: tu.i + 1, skipped: true }); tu = null; F = null; clearWarn(); G.fever(0); endInput(); save(); startNight(); });
}
const seenH = new WeakMap(), put = (e, h, k = 'innerHTML') => { if (e && seenH.get(e) !== h) { seenH.set(e, h); e[k] = h; } };
function hud() {
  if (!F || st != 'fight') return; put($('#fb'), bar(F.foeHp / F.foeMax, '#e5341f')); put($('#mb'), bar(F.hp / F.maxHp, F.hp / F.maxHp < .3 ? '#e5341f' : '#ff6b1f')); const rb = $('#rb'), rv = F.fever > 0 ? F.fever / F.feverLen : F.rage; rb.className = F.fever > 0 ? 'on' : rv > .75 ? 'near' : ''; rb.firstChild.style.scale = rv + ' 1'; put($('#hpn'), `내구도 ${Math.ceil(F.hp)} / ${F.maxHp}`);
  document.querySelectorAll('[data-c]').forEach(e => { const k = e.dataset.c, b = F.broken(k); e.className = b ? 'out' : F.held && F.moved && F.aimAt == k ? 'aim' : ''; put(e.lastChild, k == 'body' ? '' : b ? '파손' : Math.round(F.sub[k] / F.subMax[k] * 100) + '%', 'textContent'); });
}
const shakeK = calm ? .25 : 1;
function onFight(e, d) {
  const add = k => cnt[k] = (cnt[k] || 0) + 1; if (e == 'hit') { add('swing'); if (d.perfect) add('perfect'); if (d.counter) add('counter'); if (d.broke) add('broke'); } else if (e == 'hurt') add(d.parry ? 'parry' : d.block ? 'block' : 'hurt'); else if (e == 'guard' || e == 'overheat' || e == 'fever') add(e);
  if (e == 'win' || e == 'lose') { const q = G.quality(); T.log('fight_end', { mode: N.mode, zone: N.z, floor: N.f, name: N.foe.name, foe: N.i + 1, win: e == 'win', sec: Math.round(F.t), hp: Math.round(F.hp / F.maxHp * 100), foe_hp: Math.max(0, Math.round(F.foeHp / F.foeMax * 100)), heat: N.h, cards: N.cards, armR: D.me.parts.armR.id, armL: D.me.parts.armL.id, tutorial: !D.tut, ...cnt, frame_ms: Math.round(q.slow), quality: q.lv, plain: !!q.plain }); }
  const me = G.S.me, foe = G.S.foe;
  if (e == 'fever') { job('fever'); clearWarn(); endInput(); foe.set('stun', F.feverLen); foe.eyeI = 3; me.eyeI = 40; G.fever(1); play.fever(); play.cheer(1.4); G.hype(.4); G.kick(.3 * shakeK, 10); G.puff(G.partPos(me, 'body'), 8, 2, '#ff8a4a', .35); vib([30, 40, 60]); pop('폭주', [innerWidth / 2, innerHeight * .36], 'big'); if (!tu) $('#help').innerHTML = `<b class="mash">마구 연타하세요</b>`; stop = .16; }
  if (e == 'flurry') { const p = G.partPos(foe, d.n % 5 == 0 ? 'head' : 'body').add(V((Math.random() - .5) * .9, (Math.random() - .3) * .8, .7)); me.set({ ...G.swingPose(d.weapon, d.side, 1, true), k: 60 }, .1); foe.set({ ...foe.pose, b: [-.3 + Math.random() * .3, d.side == 'armR' ? .35 : -.35, 0], k: 30 }, .5, 'stun'); G.sparks(p, V(0, .5, .6), 34, 11); G.flash(p, 45); G.kick(.13 * shakeK, 2); play.jab(Math.min(20, d.n)); vib(12); pop(num(Math.max(1, d.dmg)), p, 'mid'); if (d.n % 6 == 0) G.chunks(p, 2, N.foe.color); }
  if (e == 'cool') { G.fever(0); me.eyeI = 8; pop(`${d.n}연타`, G.partPos(foe, 'body'), 'big'); hint(); }
  if (e == 'win' || e == 'lose') G.fever(0);
  if (e == 'guard') { me.set('guard', .36); play.guard(); }
  if (e == 'overheat') { needUp = true; me.set('stun', 1.2); play.heat(); G.puff(me.J.root.position.clone().add(V(0, 3.4, 0)), 9, 2, '#cfcac2', .4); pop('과열', G.partPos(me, 'head'), 'big'); vib(120); }
  if (e == 'wind' && d.special) { foe.set('roar'); foe.eyeI = 90; play.gather(d.t); vib([20, 60, 20, 60, 20]); pop(R.SPECIALS[d.special].name, [innerWidth / 2, innerHeight * .3], 'big'); warnEl?.remove(); warnEl = document.createElement('div'); warnEl.className = 'warn guardit'; warnEl.innerHTML = '<i></i><b></b>'; fx.append(warnEl); }
  else if (e == 'wind') { const s = d.side == 'head' ? 'armR' : d.side; foe.set({ ...G.swingPose(foeWeapon(s), s, 1), k: 10 }); foe.eyeI = 34; play.warn(); warnEl?.remove(); warnEl = document.createElement('div'); warnEl.className = 'warn' + (d.heavy ? ' heavy' : ''); if (d.heavy) { foe.eyeI = 70; play.heat(); vib(60); } warnEl.innerHTML = '<i></i><b></b>'; fx.append(warnEl); }
  if (e == 'repair') { pop('수리 중', G.partPos(foe, 'body'), 'mid'); G.puff(G.partPos(foe, 'body'), 4, 1.2, '#9fe8b0', .3); }
  if (e == 'mad') { pop('광분', G.partPos(foe, 'head'), 'big'); foe.eyeI = 60; play.heat(); G.kick(.3 * shakeK, 4); G.puff(G.partPos(foe, 'head'), 7, 1.8, '#ff5a2a', .35); vib([40, 30, 40]); }
  if (e == 'rise') { pop('다시 일어났다', [innerWidth / 2, innerHeight * .34], 'big'); foe.set('roar', 1.2); foe.eyeI = 90; play.fever(); play.cheer(1.5); clearWarn(); G.flash(G.partPos(foe, 'body'), 160, '#ff5a2a'); G.shock(foe.J.root.position.clone(), '#ff5a2a'); G.puff(G.partPos(foe, 'body'), 8, 2, '#ff5a2a', .35); G.kick(.6 * shakeK, 8); stop = .22; vib([80, 40, 160]); }
  if (e == 'revive') { N.used = 1; pop('두 번째 심장', [innerWidth / 2, innerHeight * .36], 'big'); play.fever(); play.cheer(1.6); me.set('win', .6); foe.set('stun', 1.2); G.flash(G.partPos(me, 'body'), 140, '#ffd0a0'); G.kick(.5 * shakeK, 8); stop = .2; vib([60, 40, 120]); }
  if (e == 'launch') { play.launch(); const s = ['armR', 'armL'].filter(k => !F.broken(k)).map(k => G.partPos(foe, k).add(V(0, 1.9, .2))); G.missiles(s.length ? s : [G.partPos(foe, 'body')], G.partPos(me, 'body')); }
  if (e == 'hurt' && d.special) special(d);
  if (e == 'hit') {
    const p = G.partPos(foe, d.at), W = d.weapon, big = d.perfect || d.counter; me.set(G.swingPose(W, d.side, 1, true), .2); foe.eyeI = 8; if (!F.over && !F.charging) foe.set('hit', .24); if (d.counter) clearWarn();
    p.z += .7; G.sparks(p, V(.1, .5, .6), big ? 120 : 45, big ? 12 : 8); G.puff(p, big ? 4 : 2, 1.3, '#ffb070', .28); if (big) { G.sparks(p, V(0, .7, .4), 30, 9, '#fff0d0'); G.chunks(p, 4, foe.J && N.foe.color); } if (W == 'shock') G.sparks(p, V(0, .4, .6), 60, 10, '#7fd4ff');
    G.flash(p, big ? 90 : 40, W == 'shock' ? '#7fc8ff' : '#ff9340'); G.kick((big ? .3 : .12) * shakeK, (big ? 5 : 1.5) * shakeK); stop = big ? .11 : .045; play.hit(d.perfect ? 1 : .45 + d.c * .4, big); vib(big ? 40 : 15);
    pop(num(Math.max(1, d.dmg)), p, ''); if (big) pop(d.counter ? '카운터' : d.combo > 2 ? `강타 ×${d.combo}` : '강타', G.partPos(foe, 'head').add(V(-1.4, .7, 0)), 'big'); if (big) { play.cheer(.7); G.hype(.22); }
    if (d.broke) { G.tear(foe, d.broke, true); pop(`${d.broke == 'head' ? '머리' : PARTS[N.foe.parts[d.broke].id].name + ' 팔'} 파손`, p.clone().add(V(0, 1.4, 0)), 'mid'); play.rip(); play.cheer(1); G.kick(.4 * shakeK, 6); if (!F.charging) clearWarn(); }
    if (d.perfect) job('perfect'); if (d.counter) job('counter'); if (d.broke) job('break'); if (d.good > 0 && !d.stub) pop('약점', p.clone().add(V(.8, .6, 0)), 'mid'); if (d.good < 0 && big) pop('잘 안 먹힌다', p.clone().add(V(.6, .8, 0)), 'mid'); if (d.stub) pop('안 끊긴다!', p.clone().add(V(-.8, .8, 0)), 'mid'); if (d.dull) pop('껍질에 막힘', p.clone().add(V(.6, .7, 0)), 'mid'); if (d.crit) pop('두 배', p.clone().add(V(.9, .5, 0)), 'mid'); if (d.zap) { play.zap(); G.sparks(p, V(0, .3, .5), 80, 13, '#7fd4ff'); G.flash(p, 110, '#7fc8ff'); pop('번개 ' + num(d.zap), p.clone().add(V(0, 1, 0)), 'mid'); }
  }
  if (e == 'hurt') {
    clearWarn(); foe.eyeI = 8; const s = d.side == 'head' ? 'armR' : d.side; foe.set(d.parry ? 'hit' : d.special ? 'blast' : G.swingPose(foeWeapon(s), s, 1, true), d.parry ? .5 : d.special ? .5 : .24); const p = G.partPos(me, 'body').add(V(.2, .6, -1.2));
    if (d.parry) { job('parry'); play.parry(); G.sparks(p, V(.3, .6, -.4), 90, 12, '#fff0d0'); G.flash(p, 90, '#fff0d8'); pop(d.special == 'laser' ? '되쏘기' : '받아치기', p, 'big'); G.kick(.16 * shakeK, 4); stop = .13; vib(30); play.cheer(.8); }
    else if (d.block) { play.block(); G.sparks(p, V(.2, .5, -.3), 30, 7); G.kick(.1 * shakeK); pop('막음 ' + num(d.dmg), p); }
    else { play.hurt(); me.set('hit', .3); G.sparks(p, V(-.2, .5, .5), 60, 9); G.kick(.34 * shakeK); stop = .08; pop(num(d.dmg), p, 'mid'); vib(80); $('#hurt').animate([{ opacity: .75 }, { opacity: 0 }], 420); }
  }
  tuOn(e, d || {});
  if (e == 'win') { if (tu) { tu = null; hint(); $('#demo')?.remove(); } job('win'); if (revengeOn()) { const g = R.revenge(N.i, N.h); D.money += g; D.grudge = null; toast(`복수 성공 +${num(g)}`); play.cash(); } clearWarn(); foe.eyeI = .4; foe.set('ko'); foe.spin = 0; me.next = 'idle'; ko = 1; play.ko(); play.cheer(1.6); G.hype(.5); G.kick(.6 * shakeK, 9); const p = G.partPos(foe, 'body'); G.sparks(p, V(0, .8, .5), 150, 13); G.chunks(p, 12, N.foe.color); G.puff(p, 9, 2.6, '#6b6660', .35); G.flash(p, 160); pop('KO', [innerWidth / 2, innerHeight * .34], 'big'); music(false); endInput(); N.hp = F.hp; N.hp = Math.min(F.maxHp, N.hp + F.maxHp * .05 * pk('eat')); N.wins++; if (N.mode == 'zone') { N.i++; D.best = Math.max(D.best, N.wins); } else if (N.mode == 'deep') deepWin(); setTimeout(loot, 2100); }
  if (e == 'lose') { if (N.mode == 'zone') D.grudge = { i: N.i, z: N.h }; clearWarn(); me.eyeI = .3; me.set('ko'); foe.set('win'); ko = 1; play.ko(); play.cheer(1.2); G.kick(.6 * shakeK, 7); music(false); endInput(); setTimeout(() => wipe(() => finish(false)), 2300); }
  hud();
}
// 특수 공격이 터지는 순간의 그림과 소리
const TINT = { laser: '#ff3a2a', missile: '#ffb24a', flame: '#ff7a1a', stomp: '#ffd9a0' };
function special(d) {
  const foe = G.S.foe, me = G.S.me, a = G.partPos(foe, F.broken('head') ? 'body' : 'head'), b = G.partPos(me, 'body').add(V(.1, .5, -.6)), c = TINT[d.special]; G.gather(a, 0); G.kick((d.block ? .3 : .6) * shakeK, 6); vib(d.block ? 50 : [90, 30, 90]);
  if (d.special == 'laser') { play.beam(); for (const x of [-.14, .14]) G.beam(a.clone().add(V(x, .1, .3)), b.clone().add(V(x, 0, 0)), c, .5, .15); if (d.parry) setTimeout(() => F && G.beam(b, G.partPos(foe, 'body'), '#9fe8ff', .4, .2), 90); }
  if (d.special == 'missile') { play.boom(); G.puff(b, 7, 2.2, '#8a7a6c', .4); G.sparks(b, V(0, .7, .2), 90, 12); G.flash(b, 160); }
  if (d.special == 'flame') { play.beam(); play.heat(); const v = b.clone().sub(a); for (let i = 0; i < 9; i++) { const q = a.clone().addScaledVector(v, i / 8); G.puff(q, 2, .7 + i * .2, i % 2 ? '#ff7a1a' : '#ffc04a', .6); G.sparks(q, v.clone().normalize(), 12, 11, '#ff9a3a'); } G.flash(b, 180, '#ff7a1a'); }
  if (d.special == 'stomp') { play.boom(); const g = foe.J.root.position.clone(); G.shock(g, c); setTimeout(() => G.shock(g, c), 90); G.chunks(g, 9, N.foe.color); G.puff(g, 8, 2, '#8a8178', .4); }
}
const foeWeapon = s => N.foe.parts[s].id, clearWarn = () => { warnEl?.remove(); warnEl = null; G.gather(null, 0); G.S.foe && (G.S.foe.gy = 0); }, endInput = () => { ring.className.baseVal = ''; play.charge(0); };

/* ---------- 뜯기 ---------- */
let L = null;
function loot() {
  setMode('loot'); G.S.me.J.root.visible = false; const foe = N.foe, broken = s => F.broken(s), can = SLOTS.filter(s => !broken(s)); fx.innerHTML = '';
  const worth = s => { const p = foe.parts[s], old = D.me.parts[s.startsWith('arm') ? weak() : s]; return s.startsWith('arm') ? R.atkOf(p) / R.atkOf(old) : s == 'body' ? .15 + R.maxHp({ parts: { ...D.me.parts, body: p } }) / R.maxHp(D.me) : p.id == 'visor' ? 0 : old.id == 'visor' ? 1.2 : R.mult(p) / R.mult(old); }, best = can.sort((a, b) => worth(b) - worth(a))[0]; L = { s: best, to: null, hold: 0, worth }; L.to = dest(best); drawLoot();
}
const weak = () => { const a = D.me.parts, v = p => R.atkOf(p) / (PARTS[p.id].time + .3); return v(a.armR) <= v(a.armL) ? 'armR' : 'armL'; };
// 더 좋은 부품이면 바로 달고, 아니면 창고로 보낸다. 사람이 바꿀 수 있다
const dest = s => N.mode == 'tut' || L.worth(s) > 1.02 ? s.startsWith('arm') ? weak() : s : 'store';
const COMBAT_VAL = (s, p) => val(s, p);
function drawLoot() {
  const foe = N.foe, s = L.s, p = foe.parts[s], arm = s.startsWith('arm'), keep = L.to == 'store', to = keep ? arm ? weak() : s : L.to, old = D.me.parts[to], n3 = YD.same(p) + 1, P = PARTS[p.id], heal = Math.min(maxHp() - N.hp, maxHp() * .22);
  dock(`<h2>하나만 뜯어 가세요</h2>${N.mode == 'tut' ? '<p class="or">로봇의 부위를 눌러 고르고, 아래 버튼을 꾹 누르면 뜯깁니다. 뜯은 부품은 내 로봇에 달립니다.</p>' : `<p class="dim">안 부순 부위에서 ${N.foe.i == 4 && N.mode == 'deep' ? '둘' : '하나'} 더 창고로 옵니다.</p>`}<div class="box">${D.book[p.id + p.g] ? '' : '<p class="newp">처음 보는 부품 · 도감 공격 +1%</p>'}<div class="cmp">${keep ? '' : `${face(to, old)}<i>→</i>`}${face(s, p)}</div><div class="row sp"><h3 style="font-size:23px">${P.name}</h3><b style="color:${GRADES[p.g].c}">${GRADES[p.g].n}</b></div><p>${P.tip}</p>
  ${keep ? `<p style="margin-top:6px"><b class="or" style="font-size:19px">창고에 보관</b> <span class="dim">${n3 >= 3 && p.g < 4 ? '세 개가 모여 합칠 수 있다' : `같은 부품 ${n3}개째 · 3개면 합성`}</span></p>` : `<p style="margin-top:6px"><span class="dim">${SLOT_NAME[to]} ${PARTS[old.id].name} ${COMBAT_VAL(to, old)}</span><br><b class="or" style="font-size:19px">→ ${P.name} ${COMBAT_VAL(to, p)}</b></p>`}${N.mode == 'tut' && !arm ? '' : `<div class="dest">${(arm ? [['armR', '오른팔'], ['armL', '왼팔']] : [[s, '바로 달기']]).concat(N.mode == 'tut' ? [] : [['store', '창고로']]).map(([k, n]) => `<button data-to="${k}" class="${k == L.to ? 'sel' : ''}">${n}</button>`).join('')}</div>`}</div>
  <button class="go rip" id="rip"><i></i><span>꾹 눌러 뜯기</span></button><button id="heal">뜯지 않고 고철로 때우기<small>${heal >= 1 ? `내구도 +${Math.round(heal)}` : '이미 멀쩡합니다'}</small></button>`);
  ui.insertAdjacentHTML('beforeend', SLOTS.map(k => `<button class="brk ${k == s ? 'sel' : ''}" data-b="${k}" ${F.broken(k) ? 'disabled' : ''}>${F.broken(k) ? '파손' : PARTS[foe.parts[k].id].name + (D.book[foe.parts[k].id + foe.parts[k].g] ? '' : '<u></u>')}</button>`).join(''));
  document.querySelectorAll('[data-b]').forEach(b => { b.onpointerdown = e => { e.preventDefault(); let best = b, bd = 1e9; document.querySelectorAll('[data-b]:not(:disabled)').forEach(o => { const q = o.getBoundingClientRect(), d = Math.hypot(q.x + q.width / 2 - e.clientX, q.y + q.height / 2 - e.clientY); if (d < bd) { bd = d; best = o; } }); choose(best.dataset.b); }; b.onclick = e => e.detail || choose(b.dataset.b); }); tags(); document.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { if (!L) return; wake(); play.click(); L.to = b.dataset.to; drawLoot(); });
  on('#heal', () => { T.log('loot', { foe: N.i, pick: 'heal', hp: pct() }); N.hp += heal; play.up(); L = null; next(); });
  const r = $('#rip'), down = e => { e.preventDefault(); if (L) L.on = 1; }, up = () => { if (L) L.on = 0; }; r.onpointerdown = e => { try { r.setPointerCapture(e.pointerId); } catch { } down(e); }; r.onpointerup = r.onpointercancel = up; r.onkeydown = e => (e.code == 'Space' || e.code == 'Enter') && down(e); r.onkeyup = r.onblur = up; r.oncontextmenu = e => e.preventDefault();
}
const choose = s => { wake(); if (!L || L.s == s) return; play.click(); vib(10); L.s = s; L.to = dest(s); L.hold = 0; L.on = 0; drawLoot(); };
// 이름표를 로봇 위에 붙이고, 겹치면 아래로 밀어 손가락으로 하나씩 고를 수 있게 한다
const tags = () => { const put = []; for (const s of ['head', 'body', 'armR', 'armL']) { const b = $(`[data-b=${s}]`); if (!b) continue; if (F.broken(s)) { b.style.display = 'none'; continue; } let [x, y] = G.toScreen(G.partPos(G.S.foe, s)); const w = b.offsetWidth / 2 + 4, h = b.offsetHeight + 6; y = Math.max(h, y); x = Math.max(w + 2, Math.min(innerWidth - w - 2 - (tall() ? 0 : 400), x)); for (const o of put) if (Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < h) y = o.y + h; put.push({ x, y, w }); b.style.left = x + 'px'; b.style.top = y + 'px'; } };
function ripDone() {
  const s = L.s, to = L.to, p = { ...N.foe.parts[s] }, m0 = maxHp(); T.log('loot', { foe: N.i, pick: p.id, grade: p.g, slot: to, is_new: !D.book[p.id + p.g], hp: pct(), left: SLOTS.filter(k => k != s && !F.broken(k)).map(k => N.foe.parts[k].id) }); L = null; G.tear(G.S.foe, s, true); play.rip(); play.cheer(1.3); G.hype(.4); G.kick(.45 * shakeK, 8); stop = .1; vib(90); pop(PARTS[p.id].name + ' 확보', [innerWidth * (tall() ? .5 : .32), innerHeight * .24], 'big'); if (to == 'store') YD.stow(p); else { YD.stow(D.me.parts[to]); D.me.parts[to] = p; } const rest = SLOTS.filter(k => k != s && !F.broken(k)).sort(() => Math.random() - .5).slice(0, N.mode == 'deep' && N.foe.i == 4 ? 2 : 1).map(k => ({ ...N.foe.parts[k] })); if (N.mode != 'tut') for (const q of rest) { const f = YD.known(q); if (YD.stow(q) != 'junk') toast(`덤: ${GRADES[q.g].n} ${PARTS[q.id].name} 창고로${f ? ' · 도감 +1%' : ''}`); } job('rip'); if (!D.book[p.id + p.g]) { D.book[p.id + p.g] = 1; toast(`도감 등록 ${bookN()} / ${R.BOOK} · 공격 +1%`); } N.hp = Math.min(maxHp(), N.hp + Math.max(0, maxHp() - m0)); save(); ui.innerHTML = ''; busy = true; setTimeout(() => { busy = false; next(); }, 1100);
}

/* ---------- 한 판 더 ---------- */
function deepWin() {
  const f = N.f, pay = Math.round(R.deepPay(f) * (1 + D.up.seats * .08)); N.bank += pay; N.f++; if (f <= D.deep) return;
  D.deep = f; N.rec = 1; if (f % 5 == 0) { D.medals++; N.got = (N.got || 0) + 1; toast(`${f}층 돌파 · 훈장 1`); play.cash(); }
}
// 연습용 로봇을 쓰러뜨리고 부품까지 뜯으면 대기실을 거치지 않고 첫 경기로 이어진다
function tutDone() { const first = D.tut < 2; D.tut = 2; if (first) { D.money += 200; play.cash(); } save(); startNight(); setTimeout(() => toast(first ? '훈련 끝 +200 · 이제 본판입니다' : '훈련 끝 · 이제 본판입니다'), 450); }
function next() { if (N.mode == 'tut') return tutDone(); if (N.mode == 'day') return wipe(() => finish(true)); if (N.mode == 'deep') return N.f > 100 ? wipe(() => finish(true, true)) : wipe(descend); if (N.wins >= 5) return wipe(() => finish(true, true)); wipe(greed); }
// 끝없는 지하의 층 사이: 다음 상대를 보여 주고 카드를 고르게 한다
function descend() { N.foe = R.deepFoe(N.f); const b = R.bandOf(N.f); N.z = 5 + b; G.zone(N.z); G.setMe(D.me); G.greedStage(N.foe); setMode('greed', true); play.crowd(.02); N.offer = null; cards(); if ((N.f - 1) % 10 == 0) toast(`${N.f}층 · ${R.BANDS[b].name}`); }
const weakTag = f => { const w = R.weakOf(f); return `<span class="dim">약점</span> <b class="or">${R.TYPE_NAME[w[0]]}</b>${f.soft ? '' : ` <span class="dim">· 단단함 ${R.TYPE_NAME[w[1]]}</span>`}`; }, SWAP = () => D.bots.length > 1 ? `<button id="swap" class="swap" ${N.swaps ? '' : 'disabled'}>선수 교체<small>${N.swaps ? `${nm()} · ${N.swaps}번 남음` : '다 썼다'}</small></button>` : '';
// 선수 교체: 로봇마다 내구도가 따로 남는다
function swap(back) {
  ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box wide"><h2>누구를 내보낼까</h2><p>다음 상대 ${N.foe.name} · ${weakTag(N.foe)}</p>${D.bots.map((b, i) => { const m = R.maxHp(b, gar()), h = i == D.cur ? N.hp : N.hps[b.uid] ?? m; return `<div class="job sub">${YD.mug(b)}<div><h3>${esc(b.name)}</h3><p class="tiny">${PARTS[b.parts.armR.id].name}, ${PARTS[b.parts.armL.id].name} · ${num(R.power(b, gar()))}</p>${bar(h / m, h / m < .4 ? '#e5341f' : '#ff6b1f')}</div><button data-w="${i}" ${i == D.cur || h < 1 ? 'disabled' : ''}>${i == D.cur ? '출전 중' : '교체'}</button></div>`; }).join('')}<button id="shut">그대로 간다</button></div></div>`); YD.mugs();
  on('#shut', () => $('.ask').remove()); document.querySelectorAll('[data-w]').forEach(q => q.onclick = () => { wake(); play.up(); N.hps[D.me.uid] = N.hp; D.cur = +q.dataset.w; N.hp = N.hps[D.me.uid] ?? maxHp(); N.swaps--; T.log('swap', { mode: N.mode, wins: N.wins }); save(); G.setMe(D.me); G.greedStage(N.foe); back(); });
}
function greed(keep) {
  if (keep !== true) N.foe = R.makeFoe(N.i, N.h); G.setMe(D.me); G.greedStage(N.foe); setMode('greed', true); play.crowd(.02);
  const now = pot(N.wins), nx = pot(N.wins + 1), v = N.hp / maxHp();
  dock(`<h2 class="greedt" style="font-size:44px">한 판 더?</h2><div class="ladder">${R.POT.map((m, i) => `<b class="${i == N.wins - 1 ? 'now' : i == N.wins ? 'nx' : ''}">×${m}</b>`).join('')}</div>
  <div class="box"><div class="row sp"><h3>내구도 ${Math.round(v * 100)}%</h3><div style="flex:1;max-width:190px">${bar(v, v < .4 ? '#e5341f' : '#ff6b1f')}</div></div><p><b style="font-size:19px">${N.foe.name}</b> ${weakTag(N.foe)}</p>${revengeOn() ? `<p class="or">복수전 현상금 ${num(R.revenge(N.i, N.h))}</p>` : ''}${N.foe.traits.map(k => `<p class="or">${R.TRAITS[k].name}: ${R.TRAITS[k].tip}</p>`).join('')}<p class="rd">지면 ${num(now * R.KEEP)}만 남습니다</p></div>${SWAP()}
  <div class="row"><button id="take">챙긴다<small>${num(now)} 확정</small></button><button id="more" class="go">한 판 더<small>이기면 ${num(nx)} · 카드 1장</small></button></div>`);
  const chose = go => T.log('greed', { go, wins: N.wins, hp: pct(), pot: now, next: nx, cards: N.cards });
  on('#swap', () => swap(() => greed(true))); on('#take', () => { chose(false); wipe(() => finish(true)); }); on('#more', () => { chose(true); N.offer = null; cards(); });
}
// 개조 카드: 한 판 더 할 때마다 한 장. 다 모으면 같은 카드가 겹쳐 쌓인다
const pool = n => { const all = Object.keys(R.CARDS), rest = all.filter(c => !N.cards.includes(c)); return (rest.length >= n ? rest : all).sort(() => Math.random() - .5).slice(0, n); };
function cards() {
  const deep = N.mode == 'deep', list = N.offer ||= pool(3 + pk('hand')), v = N.hp / maxHp();
  dock(`${deep ? `<div class="row sp"><h2>지하 ${N.f}층</h2><span class="dim">${R.bossFloor(N.f) ? '<b class="rd">보스 층</b>' : `보스까지 ${5 - (N.f - 1) % 5 - 1}층`} · 모은 돈 ${num(N.bank)}</span></div><p><b style="font-size:19px">${N.foe.name}</b> ${weakTag(N.foe)}<br> <span class="or">${N.foe.traits.map(k => R.TRAITS[k].name).join(', ')}</span> <span class="dim">· 내구도 ${Math.round(v * 100)}%</span></p>` : '<h2>개조 카드 한 장</h2><p class="dim">오늘 밤 동안 계속 쌓입니다.</p>'}<div class="cards">${list.map((c, i) => `<button id="c${i}" style="animation-delay:${i * .07}s"><b>${R.CARDS[c].name}</b><small>${R.CARDS[c].tip}</small></button>`).join('')}</div>${N.cards.length ? `<div class="deck">${deck()}</div>` : ''}${deep ? SWAP() + '<button class="link" id="quit">여기까지 하고 올라가기</button>' : ''}`); play.card();
  list.forEach((c, i) => on('#c' + i, () => { T.log('card', { mode: N.mode, pick: c, offered: list, wins: N.wins }); N.cards.push(c); N.offer = null; play.card(); play.hit(.4); wipe(beginFight); })); on('#swap', () => swap(cards)); on('#quit', () => wipe(() => finish(true)));
}

/* ---------- 정산 ---------- */
function finish(ok, clear) {
  const { mode, wins: w, h } = N; let got, title, text, extra = '', again = null, medal = 0;
  if (mode == 'deep') { const f = N.f - 1; got = Math.max(60, N.bank); title = clear ? '바닥까지 내려갔다' : N.rec ? '최고 기록' : ok ? '지상으로 올라왔다' : '더는 못 내려간다'; text = clear ? '100층의 태초를 쓰러뜨렸습니다. 이 도시 아래에는 이제 당신보다 센 로봇이 없습니다.' : w ? `지하 ${f}층까지 뚫었습니다. 다음에는 ${deepFrom()}층부터 이어집니다.` : `${N.f}층에서 쓰러졌습니다. 다음에도 ${N.f == deepFrom() ? '이 층' : `${deepFrom()}층`}부터 이어집니다.`; if (clear && !D.deepWon) { D.deepWon = 1; N.got = (N.got || 0) + 10; D.medals += 10; } medal = N.got || 0; again = clear ? null : [`${deepFrom()}층에 다시 도전`, () => startDeep()]; }
  else if (mode == 'day') { got = ok ? N.day.pay : 60; if (ok) { D.day = { at: today(), streak: D.day.at == yesterday() ? D.day.streak + 1 : 1 }; medal = D.day.streak % 3 ? 1 : 2; D.medals += medal; title = '오늘의 경기 승리'; text = `${D.day.streak}일 연속으로 이겼습니다. 3일마다 훈장을 하나 더 받습니다. 내일은 상대와 규칙이 바뀝니다.`; } else { title = '다시 붙어 볼까'; text = `오늘 안에 이기면 훈장을 받습니다. 몇 번이든 다시 붙을 수 있습니다.`; again = ['다시 붙는다', startDay]; } }
  else {
    const all = pot(w); got = ok ? all : Math.max(60, Math.round(all * R.KEEP)); if (ok && w >= 3) job('bank'); const first = clear && h == D.heat; if (first) { D.heat++; D.pick = D.heat; medal = 3; D.medals += 3; again = ['다음 구역으로 간다', startNight]; }
    title = clear ? `${R.zoneOf(h).name} 제패` : ok ? '상금을 챙겼다' : '고철이 됐다'; text = clear ? first ? `새 구역이 열렸습니다. <b class="or">${zoneLabel(D.heat)}</b><br>${R.zoneOf(D.heat).tip}.` : `이 구역의 주인은 여전히 ${nm()}입니다.` : ok ? `${w}연승으로 마무리했습니다.` : w ? `${w}연승 뒤에 쓰러져 상금의 30%만 건졌습니다. 뜯은 부품은 그대로 남습니다.` : '빈손은 면했습니다. 구경꾼들이 던진 돈을 주웠습니다.';
    if (first && h == 0) extra = '<p class="or">끝없는 지하, 오늘의 특별 경기, 각성도 열렸습니다. 대기실의 도전에서 볼 수 있습니다.</p>'; if (!ok) extra = `<p class="or">${R.foeName(D.grudge)}에게 복수하면 현상금을 받습니다.</p>`; if (first) D.news = 1;
  }
  if (mode == 'deep' && !ok) extra = '<p class="dim">막히면 지나온 층에서 부품을 더 뜯고, 정비소에서 세 개씩 합쳐 등급을 올려 보세요.</p>';
  D.money += got; T.log('settle', { mode, ok, clear: !!clear, wins: w, floor: N.f, got, medal }); N = null; F = null; home(); play.cash(); if (clear || medal) play.cheer(1.4);
  ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>${title}</h2><p>${text}</p>${extra}<div class="row sp">${got ? `<span class="money or">+${num(got)}</span>` : ''}${medal ? `<b class="medal">훈장 +${medal}</b>` : ''}</div>${again ? `<button id="again" class="go">${again[0]}</button>` : ''}<button id="okb" class="${again ? '' : 'go'}">${again ? '대기실로' : '확인'}</button></div></div>`); on('#okb', () => { $('.ask').remove(); drawHome(); if (!D.kit && D.tut > 1) welcome(); }); again && on('#again', () => { $('.ask').remove(); again[1](); }); save();
}
// 창고, 조립, 군단전을 처음 알리며 로봇 두 대와 부품을 준다
function welcome(then) {
  if ($('.ask') || D.kit || st != 'home') return; YD.kit(); save(); play.cheer(1); ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>내 로봇 군단</h2><p>이제 뜯은 부품이 정비소 창고에 쌓입니다. 부품 네 개로 새 로봇을 조립하고, 같은 부품 세 개는 한 등급 위로 합칠 수 있습니다.</p><p>만든 로봇은 경기에 골라 내보내거나, 여섯 대까지 묶어 <b class="or">군단전</b>에서 영토를 빼앗습니다.</p><div class="spoil">${D.bots.slice(-2).map(b => `<div>${YD.mug(b)}<b>${esc(b.name)}</b><small>${YD.spec(b).replace(/<[^>]+>/g, '').split(' · ').slice(0, 2).join(' · ')}</small></div>`).join('')}</div><p class="dim">시작 선물로 로봇 두 대와 부품을 드립니다.</p><button id="okb" class="go">${then ? '전장으로' : '좋다'}</button></div></div>`); YD.mugs(); on('#okb', () => { $('.ask').remove(); then ? then() : drawHome(); });
}
// 이미 제패한 적이 있는 사람에게 새로 생긴 것을 한 번 알린다
function whatsNew() { if (st != 'home') return; if (!owned && D.tut > 1 && !D.kit) return welcome(); if (!owned || $('.ask')) return; ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>새 구역이 열렸다</h2><p>지하 주차장 바깥에 폐차장, 제철소, 부두, 마천루 옥상이 생겼습니다. 구역마다 새 상대와 새 공격이 기다립니다.</p><p>끝없는 지하, 매일 바뀌는 특별 경기, 훈장으로 사는 각성도 생겼습니다. 이미 제패한 기록으로 <b class="or">훈장 ${D.medals}개</b>를 드립니다.</p><button id="okb" class="go">둘러보기</button></div></div>`); on('#okb', () => { $('.ask').remove(); dare(); }); }

const LG = legion({ get D() { return D; }, get st() { return st; }, num, dock, on, wipe, face, esc, toast, save, vib, pop, setMode, bar, home: () => home(), shop: t => shop(t), tall, yard: YD, job, ui, shakeK, calm });
/* ---------- 입력 ---------- */
let px = 0, py = 0, key = false, needUp = false, downAt = 0, pressAt = 0, second = null, slid = false; const SLIP = coarse ? 13 : 8;
const press = (x, y) => { if (st != 'fight' || !F || F.over) return; px = x; py = y; pressAt = performance.now() / 1000; ring.style.left = x + 'px'; ring.style.top = y + 'px'; F.press(performance.now() / 1000, key); };
const release = () => { needUp = false; if (F && st == 'fight') { const n = performance.now() / 1000; F.release(n, n - pressAt); hud(); } endInput(); };
// 뜯기 화면에서는 이름표가 아니라 로봇 몸을 눌러도 가장 가까운 부위가 골라진다
const pickPart = (x, y) => { let best = null, bd = 130; for (const s of SLOTS) if (!F.broken(s)) { const [a, b] = G.toScreen(G.partPos(G.S.foe, s)), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = s; } } if (best) choose(best); };
gl.addEventListener('pointerdown', e => {
  wake(); if (e.button > 0) return; e.preventDefault(); if (st == 'loot' && L) return pickPart(e.clientX, e.clientY);
  // 두 손가락으로 번갈아 톡톡 쳐도 막는다. 단, 첫 손가락이 움직였거나 오래 눌렀으면 공격 중이므로 무시한다
  if (dragging !== null) { if (F && st == 'fight') { if (F.fever > 0) F.press(); else if (F.held && !F.moved && e.timeStamp - downAt < 190) second = { id: e.pointerId, t: e.timeStamp }; } return; }
  second = null; slid = false;
  dragging = e.pointerId; downAt = e.timeStamp; try { gl.setPointerCapture(e.pointerId); } catch { } press(e.clientX, e.clientY);
});
gl.addEventListener('pointermove', e => {
  if (e.pointerId !== dragging || !F) return; const x = e.clientX - px, y = e.clientY - py; if (!slid) { if (Math.hypot(x, y) <= SLIP) return; slid = true; } if (!F.held) return; F.drag();
  // 아래는 몸통, 위는 머리, 옆은 팔. 세 방향이 고르게 나뉘도록 아래쪽 부채꼴을 넓게 잡는다
  if (Math.hypot(x, y) > (coarse ? 24 : 30)) F.aim(y < 0 && -y > Math.abs(x) * .9 ? 'head' : y > Math.abs(x) * .75 ? 'body' : x < 0 ? 'armR' : 'armL');
});
const lift = e => { if (second && e.pointerId === second.id) { if (F && st == 'fight' && F.held && !F.moved && e.timeStamp - second.t < 190 && e.timeStamp - downAt < 320) F.block(); second = null; return; } if (e.pointerId === dragging) { dragging = null; release(); } }; gl.addEventListener('pointerup', lift);
const drop = e => { if (e.pointerId === dragging) { dragging = null; needUp = false; if (F) { F.held = false; F.charge = 0; } endInput(); } }; gl.addEventListener('pointercancel', drop); gl.addEventListener('lostpointercapture', drop);
for (const k of ['touchstart', 'touchend', 'gesturestart', 'dblclick']) gl.addEventListener(k, e => e.cancelable && e.preventDefault(), { passive: false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (st != 'fight') return; if (e.code == 'Space') { e.preventDefault(); if (!key) { key = true; wake(); press(innerWidth * .5, innerHeight * .72); } } const a = { ArrowLeft: 'armR', ArrowRight: 'armL', ArrowUp: 'head', ArrowDown: 'body' }[e.code]; if (a && F) { e.preventDefault(); F.aim(a); } });
addEventListener('keyup', e => { if (e.code == 'Space' && key) { key = false; e.preventDefault(); release(); } });
$('#mute').onclick = () => { D.muted = !D.muted; setMute(); wake(); save(); }; const setMute = () => { mute(D.muted); $('#mute').textContent = D.muted ? '소리 꺼짐' : '소리 켜짐'; $('#mute').setAttribute('aria-label', D.muted ? '소리 켜기' : '소리 끄기'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (F) { F.held = false; F.charge = 0; } key = false; dragging = null; endInput(); } else last = 0; });
let rt, sw = innerWidth, sh = innerHeight; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth == sw && innerHeight == sh) return; sw = innerWidth; sh = innerHeight; G.resize(innerWidth, innerHeight); if (st == 'home' && !$('.ask')) drawHome(); const d = $('.dock'); G.setInset(d && !tall() ? 390 : 0, d && tall() ? Math.min(d.scrollHeight, innerHeight * .66) - 26 : 0); }, 120); });

/* ---------- 매 프레임 ---------- */
const arcP = (a, b) => { const f = t => { const r = (t * 300 - 240) * Math.PI / 180; return `${(62 * Math.cos(r)).toFixed(1)} ${(62 * Math.sin(r)).toFixed(1)}`; }; return `M${f(a)}A62 62 0 ${(b - a) * 300 > 180 ? 1 : 0} 1 ${f(b)}`; };
let last = 0, posed = '', tick = 0;
function draw3(now) {
  requestAnimationFrame(draw3); if (document.hidden) return; const raw = last ? Math.min(.25, (now - last) / 1000) : .016; last = now; step(Math.min(.05, raw), raw);
}
function step(dt, raw) {
  if (ko > 0) { ko -= dt * .7; ts = .28; } else ts = 1; let vt = dt * ts; if (stop > 0) { stop -= dt; vt = dt * .04; }
  if (F && st == 'fight' && !F.over) {
    // 처음 막기를 배울 때는 맞기 직전에 시간을 늦춘다
    let ft = stop > 0 ? 0 : dt; if (tu && TUT[tu.i].slow && F.foeState == 'wind' && F.foeT < .32) ft *= F.foeT < .2 ? .06 : .25; else if (tu && TUT[tu.i].laser && F.charging) ft *= .8; for (let k = ft; k > 0 && !F.over; k -= 1 / 120) F.step(Math.min(k, 1 / 120));
    // 맞아서 장전이 끊겨도 손가락을 떼지 않았으면 다시 장전한다
    if ((dragging !== null || key) && !needUp && !F.held && F.stun <= 0 && F.guard <= 0 && F.fever <= 0 && !F.over && F.lock <= 0) { F.tapAt = -9; F.press(undefined, key); if (slid) F.drag(); pressAt = performance.now() / 1000; }
    const me = G.S.me, c = F.held && F.moved ? F.charge : 0;
    if (F.fever > 0) { } else if (F.held && !F.moved) { ring.className.baseVal = 'on wait'; me.hold <= 0 && me.set('idle'); }
    else if (F.held) { const h = F.hot, z = c >= F.zone0 && c <= 1.04; ring.className.baseVal = 'on' + (z ? ' z' : c > 1.04 ? ' h' : ''); $('#rz').setAttribute('d', arcP(F.zone0 / h, 1.04 / h)); $('#rh').setAttribute('d', arcP(1.04 / h, 1)); $('#rc').setAttribute('d', arcP(0, Math.max(.003, Math.min(1, c / h)))); me.set({ ...G.swingPose(F.arm.id, F.side, Math.min(1, c)) }); me.J.eye.emissiveIntensity = 8 + c * 14; if (c > 1.04 && !calm) G.kick(.03); play.charge(c, c > 1.04); }
    else { if (!F.held) endInput(); if (me.hold <= 0 && F.stun <= 0 && F.guard <= 0) me.set('idle'); }
    if (warnEl) { if (F.foeState != 'wind') clearWarn(); else { const k = Math.max(0, F.foeT / F.windT), [x, y] = G.toScreen(G.partPos(G.S.foe, F.special && !F.broken('head') ? 'head' : 'body')), now = F.foeT < .4; warnEl.style.left = x + 'px'; warnEl.style.top = y + 'px'; warnEl.firstChild.style.scale = 1 + k * 1.5; const sp = F.special; if (sp) { const c = 1 - k, f = G.S.foe; if (sp == 'stomp') { f.gy = F.foeT < .32 ? Math.sin(Math.min(1, (1 - F.foeT / .32)) * Math.PI) * 1.7 : 0; } G.gather(G.partPos(f, sp == 'stomp' ? 'body' : F.broken('head') ? 'body' : 'head').add(V(0, .1, 1)), c, TINT[sp]); f.J.root.position.x += (Math.random() - .5) * .06 * c; }
      const hv = F.heavy, fk = F.feint > 0 && F.foeT < F.windT * .5; warnEl.className = 'warn' + (sp ? ' guardit' + (F.foeT < .5 ? ' now' : '') : hv ? ' heavy' : now && !fk ? ' now' : ''); put(warnEl.lastChild, sp ? F.foeT < .5 ? '톡톡! 막아!' : '기 모으는 중' : hv ? '때려서 끊어!' : fk ? '속임수' : now ? '톡톡!' : '', 'textContent'); } }
    if (F.fever > 0) stop = Math.min(stop, .16);
    const foe = G.S.foe; if (foe.hold <= 0 && F.foeState == 'wait' && foe.pose.k == 10) foe.set('idle'); if (++tick % 4 == 0) hud();
  }
  if (st == 'loot' && L) { L.hold = Math.max(0, L.hold + (L.on ? dt / .85 : -dt * 2)); const r = $('#rip'); r && r.style.setProperty('--v', Math.min(1, L.hold)); if (L.on) { G.shakePart(G.S.foe, L.s, L.hold); G.kick(.05 * L.hold * shakeK); if (tick++ % 6 == 0) { play.grind(); vib(8); } } if (L.hold >= 1) ripDone(); else tags(); }
  if (st != 'boot') D.money += income() / 60 * raw;
  if (st == 'home') { if (++tick % 20 == 0) { const m = $('#money'); if (m) { m.textContent = num(D.money); for (const k in R.ROOMS) { const b = $('#u-' + k); if (b && D.up[k] < 10) b.disabled = D.money < R.roomCost(k, D.up[k]); } } } if (tick % 600 == 0) save(); document.querySelectorAll('[data-r]').forEach(t => { const [x, y] = G.toScreen(G.roomPos(t.dataset.r, tall())); if (t.className == 'tag') t.style.left = Math.max(6, x) + 'px'; t.style.top = y + 'px'; }); }
  if (st == 'army') vt = LG.tick(vt, raw);
  G.frame(vt, raw);
}

/* ---------- 시작 ---------- */
(async () => {
  const say = (t, v) => { $('#bootmsg').textContent = t; $('#bootbar b').style.width = v + '%'; return new Promise(r => setTimeout(r, 30)); };
  try {
    setMute(); await say('불을 켜는 중', 15); await Promise.race([Promise.all([document.fonts.load("40px 'Black Han Sans'", '7X1234쇳밥지하투기장정비소폐차'), document.fonts.load("700 15px 'IBM Plex Sans KR'", '가')]), wait(2500)]).catch(() => { });
    const jobs = G.init(gl), msg = ['지하 주차장을 치우는 중', '정비소 문을 여는 중', '술집에 술을 채우는 중', '조명을 맞추는 중']; for (let i = 0; i < jobs.length; i++) { await say(msg[i], 30 + i * 14); jobs[i](); }
    await say('관중을 들이는 중', 90); G.resize(innerWidth, innerHeight); G.setMe(D.me); G.zone(D.pick % 5); G.setFoe(R.makeFoe(0, D.pick)); try { await G.warm(); } catch { } home(earned > 5 && away > 1 ? `자리를 비운 사이 ${num(earned)} 벌었습니다` : ''); step(.016, .016); await wait(60); requestAnimationFrame(draw3); T.opened({ device: coarse ? 'phone' : 'pc' }); setTimeout(whatsNew, 600); setTimeout(askLog, 700); $('#wipe').className = 'off'; setTimeout(() => { $('#boot').remove(); $('#wipe').style.transition = 'none'; $('#wipe').className = ''; $('#wipe').offsetWidth; $('#wipe').style.transition = ''; }, 400);
  } catch (e) { console.error(e); $('#bootmsg').textContent = '3D 화면을 열지 못했습니다. 브라우저를 새로 고치거나 다른 브라우저에서 열어 주세요.'; }
})();
// 점검용: 주소 뒤에 #check를 붙이면 기기와 속도를 화면에 보여 준다
if (location.hash == '#check') { const e = document.createElement('div'); e.className = 'check'; document.body.append(e); setInterval(() => { try { e.textContent = G.info(); } catch { } }, 1000); }
window.__game = { LG, YD, get F() { return F; }, get N() { return N; }, get D() { return D; }, get st() { return st; }, G, R, step };
