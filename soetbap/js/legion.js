// 군단전 화면: 배치하고, 싸움을 지켜보며 명령을 내리고, 영토를 넓힌다. 규칙은 army.js
import * as R from './rules.js';
import * as G from './view.js';
import * as A from './army.js';
import { play, wake, music } from './sound.js';
import { V } from './props.js';
import * as T from './log.js';
const { PARTS, GRADES } = R, $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
export function legion(c) {
  const { num, dock, on, wipe, face, esc, toast, save, vib, pop, setMode, bar, home, tall, yard, job, ui, shakeK, calm } = c;
  let at = 0, sel = -1, W = null, fast = 1, run = 0, units = [], over = 0, hush = 0, slow = 0; const D = () => c.D, N = () => D().army;
  const troop = () => D().bots.slice(1), botOf = uid => troop().find(b => b.uid == uid), mine = () => N().map((u, seat) => ({ bot: u && botOf(u), seat })).filter(x => x.bot);
  const might = l => l.reduce((s, x) => s + R.power(x.bot) * (x.k || 1) * (x.boss ? 2 : 1), 0);
  function auto() { const d = D(), l = troop().sort((a, b) => R.power(b) - R.power(a)).slice(0, 6), n = [null, null, null, null, null, null], front = [1, 0, 2, 4, 3, 5], back = [4, 3, 5, 1, 0, 2]; for (const b of l.sort((a, b) => (A.roleOf(b) == '방패') - (A.roleOf(a) == '방패'))) { const s = (A.roleOf(b) == '사수' ? back : front).find(i => !n[i]); n[s] = b.uid; } d.army = n; }
  function enter() { wipe(() => { at = Math.min(D().land, at || D().land); if (at > D().land || !run) at = D().land; run = 1; if (!mine().length) auto(); scene(); }); }
  // 배치 화면. 로봇을 한 대씩 세워서 처음 열 때도 멈칫하지 않게 한다
  function scene() { const S = A.stage(at); W = null; over = 0; sel = -1; G.zone(S.z); G.squadHide(); setMode('army', true); music(false); play.crowd(.03); line(S); prep(S); }
  let token = 0;
  function line(S, keepFoes) {
    const t = ++token; if (!keepFoes) G.squadClear(); else G.squadDrop(0); const l = [...mine().map(x => ({ bot: x.bot, side: 0, x: A.SEATS[x.seat][0], z: A.SEATS[x.seat][1], hp: 1, max: 1 })), ...(keepFoes ? [] : S.foes.map(x => ({ bot: x.bot, side: 1, boss: x.boss, x: -A.SEATS[x.seat][0], z: -A.SEATS[x.seat][1], hp: 1, max: 1 })))];
    units = l; let i = 0; const next = () => { if (t != token || i >= l.length || W) return; G.squadAdd(l[i++]).bars = false; setTimeout(next, 12); }; next(); line.left = () => { while (i < l.length) G.squadAdd(l[i++]).bars = false; };
  }
  function prep(S = A.stage(at)) {
    const d = D(), my = mine(), y = A.synergy(my.map(x => x.bot)), a = might(my), b = might(S.foes), w = {}, won = at < d.land; for (const f of S.foes) { const k = R.weakOf(f.bot)[0]; w[k] = (w[k] || 0) + 1; }
    const zone = at / 5 | 0, r = a / b, says = r > 1.35 ? ['우세', '#6fe08a'] : r > .85 ? ['팽팽하다', '#ffc23a'] : ['열세', '#ff7a5e'];
    ui.innerHTML = ''; dock(`<div class="row sp lands"><button id="pv" aria-label="이전 영토" ${at ? '' : 'disabled'}>‹</button><div><h2>${S.name}</h2><span class="tiny">${at < 25 ? `${R.ZONES[zone].name} ${[0, 1, 2, 3, 4].map(i => `<i class="${zone * 5 + i < d.land ? 'on' : ''} ${zone * 5 + i == at ? 'now' : ''}"></i>`).join('')}` : '끝없이 이어지는 전선'}${S.medal && !won ? ' &nbsp;<b class="or">훈장</b>' : ''}</span></div><button id="nx" aria-label="다음 영토" ${at < d.land ? '' : 'disabled'}>›</button></div>
    <div class="box"><div class="row sp"><span>우리 <b class="or">${num(a)}</b> : 적 <b>${num(b)}</b></span><b style="color:${says[1]}">${says[0]}</b></div><p class="dim">적 약점 ${Object.entries(w).map(([k, n]) => `<b style="color:var(--p)">${R.TYPE_NAME[k]}</b> ${n}대`).join(' · ')}</p>${y.list.length ? `<p class="or">${y.list.join('<br>')}</p>` : `<p class="dim">같은 종류 무기 4개면 편성 효과 (타격 ${y.n.hit} · 절단 ${y.n.cut} · 열 ${y.n.heat})</p>`}</div>
    <div class="shelf crewline">${troop().map(q => { const on = N().includes(q.uid); return `<button data-u="${q.uid}" class="${on ? 'sel' : ''}">${yard.mug(q)}<small>${esc(q.name)}</small><u>${A.roleOf(q)}</u></button>`; }).join('')}${d.bots.length <= R.CREW ? '<button id="more2"><b>+</b><small>조립하러</small></button>' : ''}</div>
    <div class="row"><button id="back">나가기</button><button id="auto">자동</button><button id="fight" class="go" style="flex:1.6" ${my.length ? '' : 'disabled'}>전투 시작<small>${won ? `다시 싸우기 ${num(pay(S, won))}` : `${num(S.pay)} · 부품 ${S.parts}개`}</small></button></div>`);
    ui.insertAdjacentHTML('beforeend', A.SEATS.map((_, i) => `<button class="seat" data-i="${i}" aria-label="자리 ${i + 1}">${N()[i] && botOf(N()[i]) ? '' : '+'}</button>`).join('')); G.seats(A.SEATS, sel); yard.mugs();
    $$('.seat').forEach(q => q.onclick = () => { wake(); play.click(); const i = +q.dataset.i, n = N(); if (sel < 0) { sel = i; if (!n[i]) toast('아래에서 세울 로봇을 고르세요'); G.seats(A.SEATS, sel); return; } if (sel != i) { [n[sel], n[i]] = [n[i], n[sel]]; save(); } sel = -1; line(S, 1); prep(S); });
    $$('[data-u]').forEach(q => q.onclick = () => { wake(); play.click(); const u = +q.dataset.u, n = N(), i = n.indexOf(u); if (i >= 0 && sel < 0) n[i] = null; else { let s = sel >= 0 ? sel : (A.roleOf(botOf(u)) == '사수' ? [4, 3, 5, 1, 0, 2] : [1, 0, 2, 4, 3, 5]).find(k => !n[k] || !botOf(n[k])); if (s === undefined) return toast('여섯 대까지만 나갑니다. 한 대를 눌러 빼세요'); if (i >= 0) n[i] = n[s] || null; n[s] = u; } sel = -1; save(); line(S, 1); const x = $('.crewline').scrollLeft; prep(S); $('.crewline').scrollLeft = x; });
    on('#pv', () => { at--; scene(); }); on('#nx', () => { at++; scene(); }); on('#auto', () => { auto(); save(); line(S, 1); prep(S); }); on('#back', () => { token++; wipe(() => { G.squadClear(); home(); }); }); on('#more2', () => { token++; wipe(() => { G.squadClear(); c.shop('bots'); }); }); on('#fight', () => start(S));
  }
  const pay = (S, won) => Math.round(S.pay * (won ? .3 : 1) / 10) * 10;
  function start(S) {
    line.left(); W = new A.War(mine(), S.foes, onWar); G.seats(null); for (const u of W.units) G.squadBind(u); T.log('war_start', { stage: at + 1, n: mine().length }); D().wars++; sel = -1; fast = D().fast || 1; over = 0; play.bell(); play.cheer(1.2); music(true); G.hype(.35);
    ui.innerHTML = `<div class="whud"><div class="box"><div class="row sp"><b>${S.name}</b><span class="tiny" id="wt"></span></div><div class="duo"><div id="wa"></div><div id="wb"></div></div></div></div><div class="orders">${Object.entries(A.ORDERS).map(([k, o]) => `<button data-o="${k}">${o.name}<small>${o.tip}</small></button>`).join('')}<div class="row"><button id="spd">${fast > 1 ? '두 배 빠르게' : '보통 빠르기'}</button><button id="run">후퇴</button></div></div>`; G.setInset(tall() ? 0 : 300, tall() ? 150 : 0);
    $$('[data-o]').forEach(q => q.onclick = () => { wake(); if (W && W.order(q.dataset.o)) { q.disabled = true; vib(25); } }); on('#spd', () => { fast = D().fast = fast > 1 ? 1 : 2; $('#spd').textContent = fast > 1 ? '두 배 빠르게' : '보통 빠르기'; }); on('#run', () => { if (W && !W.over) { W.over = 'lose'; onWar('lose'); } });
  }
  const COL = { hit: '#ffb070', cut: '#fff0d0', heat: '#7fd4ff' }; let pops = 0;
  const say = (t, u, cls = 'mid') => { if (pops > 5 && cls == 'mid') return; pops++; setTimeout(() => pops--, 420); pop(t, G.squadPos(u, 2), cls); };
  function onWar(e, d = {}) {
    const p = d.u && G.squadPos(d.u);
    if (e == 'hit') { const f = G.squadPos(d.f), id = d.id, far = A.ROLE[id].r > 2.6; G.squadAct(d.u, d.arm ? 'armL' : 'armR', .24, d.f); p.y += .35; if (id == 'rail') G.beam(p, f, '#7fe9ff', .2, .05); else if (id == 'shock' || id == 'magnet') G.beam(p, f, id == 'shock' ? '#7fd4ff' : '#a08aff', .16, .035); else if (id == 'hook') G.beam(p, f, '#c9ced2', .22, .025); else if (id == 'gatling') G.sparks(p, f.clone().sub(p).normalize(), 6, 14, '#ffd24a'); else if (id == 'flame') for (let i = 1; i < 4; i++) G.puff(p.clone().lerp(f, i / 3), 1, .7, '#ff7a1a', .5);
      if (hush <= 0) { hush = .07; far ? play.zap() : play.jab(Math.random() * 12 | 0); } }
    if (e == 'hurt') { G.squadFlash(d.u, d.crit || d.good > 0 ? 1.3 : .7, d.by); G.sparks(p, V(0, .6, .3), d.crit ? 26 : 9, 7, d.good > 0 ? '#ffd24a' : '#ff9a3a'); if (d.crit) say('두 배 ' + num(d.d), d.u); else if (d.good > 0 && Math.random() < .35) say('약점 ' + num(d.d), d.u); }
    if (e == 'dodge' && Math.random() < .4) say('회피', d.u); if (e == 'chain') G.beam(G.squadPos(d.a), G.squadPos(d.b), '#7fd4ff', .18, .03);
    if (e == 'ult') { G.squadAct(d.u, 'armR', .5); G.kick(.28 * shakeK, 3); vib(30); if (!calm) slow = .28; pop(A.ULT[d.kind], G.squadPos(d.u, 2.6), d.u.side ? 'mid foeu' : 'big'); if (d.kind == 'heat') { play.beam(); const a = p.clone(); a.y += .4; G.beam(a, a.clone().add(V(d.a * 11, -.2, d.b * 11)), d.u.side ? '#ff3a2a' : '#7fe9ff', .5, .16); } else if (d.kind == 'hit') { play.boom(); const g = V(d.u.x, 0, d.u.z); G.shock(g, '#ffb070', .45); G.puff(g, 5, 1.4, '#8a8178', .35); } else { play.rip(); for (let i = 0; i < 10; i++) { const a = i * .63; G.sparks(p.clone().add(V(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4)), V(-Math.sin(a), .1, Math.cos(a)), 8, 10, '#fff0d0'); } } }
    if (e == 'down') { G.puff(p, 4, 1.4, '#6b6660', .4); G.sparks(p, V(0, .8, .2), 40, 10); G.chunks(p, 4, d.u.bot.color); G.flash(p, 90); G.kick(.2 * shakeK, 2); play.boom(); play.cheer(d.u.side ? 1.1 : .5); G.hype(.3); vib(d.u.side ? 30 : [40, 30, 60]); say(d.u.side ? '격파' : '쓰러졌다', d.u, d.u.side ? 'mid' : 'mid'); }
    if (e == 'focus') { play.warn(); pop('집중 공격', G.squadPos(d.u, 2.4), 'big'); G.squadFlash(d.u, 2); } if (e == 'fix') { G.sparks(p, V(0, 1, 0), 16, 5, '#6fe08a'); if (hush <= 0) { hush = .1; play.up(); } } if (e == 'rush') { play.fever(); pop('총공격', [innerWidth / 2, innerHeight * .4], 'big'); G.kick(.3 * shakeK, 6); }
    if (e == 'win' || e == 'lose') { over = 1; music(false); slow = .7; play.ko(); play.cheer(e == 'win' ? 1.8 : .7); pop(e == 'win' ? (at < 25 ? '점령' : '승리') : '패배', [innerWidth / 2, innerHeight * .36], 'big'); $$('.orders button').forEach(b => b.disabled = true); setTimeout(() => done(e == 'win'), 1700); }
  }
  function done(win) {
    if (!W || c.st != 'army') return; const S = A.stage(at), d = D(), first = at >= d.land, best = W.units.filter(u => !u.side).sort((a, b) => b.dealt - a.dealt)[0], sec = Math.round(W.t); T.log('war_end', { stage: at + 1, win, sec, n: mine().length, left: Math.round(W.hpOf(0) * 100) }); let got = win ? pay(S, !first) : 40, items = [];
    if (win) { job('war'); items = [...Array(first ? S.parts : 1)].map(() => R.crate(S.z, 8 + at + (S.boss ? 4 : 0), 1 + (at / 8 | 0))); if (first) { d.land++; if (S.medal) d.medals++; } } d.money += got; const news = items.map(p => { const n = yard.known(p); yard.stow(p, 1); return n; }); save(); play.cash();
    ui.insertAdjacentHTML('beforeend', `<div class="ask"><div class="box"><h2>${win ? first ? `${S.name} 점령` : '승리' : '밀려났다'}</h2><p>${win ? `가장 활약한 로봇은 <b class="or">${esc(best.bot.name)}</b>, 피해 ${num(best.dealt)}.` : `적은 ${Math.round(W.hpOf(1) * 100)}%가 남았습니다. 적 약점에 맞는 무기를 앞세우거나, 부품을 합쳐 등급을 올려 보세요.`}</p>${items.length ? `<div class="spoil">${items.map((p, i) => `<div style="--g:${GRADES[p.g].c}">${face(R.slotOf(p) == 'arm' ? 'armR' : R.slotOf(p), p)}<b>${PARTS[p.id].name}</b><small>${GRADES[p.g].n}${news[i] ? ' · 첫 발견' : ''}</small></div>`).join('')}</div>` : ''}<div class="row sp"><span class="money or">+${num(got)}</span>${win && first && S.medal ? '<b class="medal">훈장 +1</b>' : ''}${win && first ? `<span class="dim">영토 수입 분당 +${num(A.landIncome(d.land))}</span>` : ''}</div><button id="go2" class="go">${win ? '다음 영토' : '다시 배치'}</button><button id="okb">대기실로</button></div></div>`);
    on('#go2', () => { if (win) at = first ? d.land : Math.min(at + 1, d.land); wipe(scene); }); on('#okb', () => wipe(() => { G.squadClear(); W = null; home(); }));
  }
  function tick(dt, raw) {
    hush -= raw; slow = Math.max(0, slow - raw); const v = dt * (slow > 0 ? .3 : 1) * (over ? 1 : fast);
    if (W && !W.over) { for (let k = v; k > 0 && !W.over; k -= 1 / 60) W.step(Math.min(k, 1 / 60)); if (++tick.n % 5 == 0) { const a = $('#wa'), b = $('#wb'); if (a) { a.innerHTML = bar(W.hpOf(0), '#6fe08a'); b.innerHTML = bar(W.hpOf(1), '#e5341f'); $('#wt').textContent = `${W.alive(0).length} : ${W.alive(1).length}`; } } }
    G.squadTick(v); if (!W) $$('.seat').forEach((q, i) => { const [x, y] = G.toScreen(V(A.SEATS[i][0], .5, A.SEATS[i][1])); q.style.left = x + 'px'; q.style.top = y + 'px'; }); return v;
  }
  tick.n = 0;
  return { enter, tick, get W() { return W; }, set at(v) { at = v; run = 1; }, get at() { return at; } };
}
