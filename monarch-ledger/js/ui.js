// 군주의 장부 — 화면. 엔진(engine.js)의 상태를 그리고, 버튼을 엔진 행동으로 잇는다.
import * as E from './engine.js';
import { LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, ITEMS, ITEM, GOODS, EVENT, MERC, MERCHANTS, skillOf,
  REPORT_TOPICS, RUMOR_GRADES, BUILDINGS, BUILDING, JOB, TALENT, MOOD_TAX, SPY_TABLE } from './data.js';
import { MAP_W, MAP_H, OL, terrain, ownership, settlement, drawUnit, portrait, iconURL, portraitURL, titleScene, spark, slash, puff,
  CASTLE, castleScene, villager, graveSprite } from './art.js';

const SAVE_KEY = 'monarch-ledger-save-v4';
const BATTLE_MS = 10000;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
const sign = (n, d = 0) => { const v = +n.toFixed(d); return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d); };
const pct = (p) => `${Math.round(p * 100)}%`;
const tname = (id) => TERRITORIES[id].name;
const kname = (k) => KINGDOMS[k].name;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 > 0 ? a : b); };
const isSpecial = (cls) => !!MERC[cls]?.special;
const SKILL_NAME = (id) => { const c = Object.values(MERC).find((x) => x.skill === id); return c ? skillOf(c.id).name : id; };
const bySpecial = (a, b) => (isSpecial(b) - isSpecial(a)) || (MERC[b]?.legend ? 1 : 0) - (MERC[a]?.legend ? 1 : 0);
const skillTag = (cls) => { const k = skillOf(cls); return k ? `<span class="sk" title="${esc(k.desc)}">${esc(k.name)}</span>` : ''; };

let st = null;
const ui = { tab: 'news', item: 'wheat', lot: null, qty: 1, sel: null, picked: [], diff: 'normal', modal: null, anim: null, view: 'castle', dusk: 0 };
const dayView = () => !!st && st.phase === 'trade' && ui.view === 'castle' && !ui.anim;
const villagerURLs = new Map();
const villagerURL = (job) => { if (!villagerURLs.has(job)) villagerURLs.set(job, villager(job, 0, false).toDataURL()); return villagerURLs.get(job); };
const GRADE_WORD = { low: '소문', mid: '대략', high: '거의 확실', top: '확실' };
const MOOD_FX_NAME = { drift: '제자리로', priest: '사제', starve: '굶주림', death: '죽음', plague: '역병', conquer: '출정 승리', lost: '영지를 잃음', defend: '수비 성공', capital: '적국 본성 함락' };
const daysOfFood = () => { const net = E.foodNet(st); return net >= 0 ? Infinity : Math.floor(st.food / -net); };

// ── 저장 ─────────────────────────────────────────────────────────
function save() { try { if (st) localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch { /* 저장 불가 */ } }
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && s.v === E.SAVE_VERSION) return s; } catch { /* 무시 */ }
  return null;
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* 무시 */ } }

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}
function act(res, okMsg) {
  if (!res.ok) { toast(res.msg); return false; }
  if (okMsg) toast(okMsg);
  save(); render();
  return true;
}

// ── 상단 ─────────────────────────────────────────────────────────
function renderHud() {
  const h = $('hud');
  if (!st) { h.innerHTML = '<div class="brand">군주의 장부</div>'; return; }
  const ph = [['trade', '낮'], ['deploy', '밤'], ['battle', '새벽'], ['report', '아침']];
  const cur = ui.anim ? 'battle' : st.phase === 'over' ? 'report' : st.phase;
  const net = E.foodNet(st), days = daysOfFood();
  const tier = E.moodTier(st.mood);
  h.innerHTML = `<div class="brand">군주의 장부</div>
    <span class="stat day"><b>${st.turn}</b>일째</span>
    <span class="stat"><img src="${iconURL('gold')}" alt="">금화 <b>${fmt(st.gold)}</b><small class="up">+${E.income(st)}</small></span>
    <span class="stat ${days <= 2 ? 'bad' : ''}" title="하루 생산 ${E.foodMade(st)} · 소비 ${E.foodEaten(st)}"><img src="${iconURL('wheat')}" alt="">식량 <b>${fmt(st.food)}</b><small class="${net >= 0 ? 'up' : 'down'}">${sign(net)}</small></span>
    <span class="stat mood ${st.mood < 50 ? 'bad' : st.mood >= 80 ? 'good' : ''}" title="세금 ×${tier.mult}">민심 <b>${st.mood}</b><small>${tier.label}</small></span>
    <span class="stat"><img src="${iconURL('sword')}" alt="">전투력 <b>${fmt(E.armyPower(st))}</b></span>
    <span class="steps">${ph.map(([k, n]) => `<span class="${cur === k ? 'on' : ''}">${n}</span>`).join('')}</span>
    <button class="btn ghost small menu" data-act="menu">메뉴</button>`;
}

// ── 지도 ─────────────────────────────────────────────────────────
const mapc = $('mapc');
const mctx = mapc.getContext('2d');
let ownCache = { key: '', c: null };
function drawGround(owners) {
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(terrain(), 0, 0);
  const key = owners.join('');
  if (ownCache.key !== key) ownCache = { key, c: ownership(owners) };
  mctx.drawImage(ownCache.c, 0, 0);
}
function drawTowns(owners) {
  const order = TERRITORIES.map((t) => t.id).sort((a, b) => TERRITORIES[a].y - TERRITORIES[b].y);
  for (const id of order) settlement(mctx, TERRITORIES[id].x, TERRITORIES[id].y, st ? st.terr[id].level : TERRITORIES[id].level, owners[id]);
}

// 작은 숫자 글꼴 (3×5)
const DIG = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '+': '000010111010000' };
function num(x, y, str, col = '#ffffff') {
  const s = String(str);
  const w = s.length * 4 - 1;
  const x0 = Math.round(x - w / 2), y0 = Math.round(y);
  mctx.fillStyle = OL; mctx.fillRect(x0 - 1, y0 - 1, w + 2, 7);
  [...s].forEach((ch, i) => {
    const g = DIG[ch]; if (!g) return;
    mctx.fillStyle = col;
    for (let j = 0; j < 15; j++) if (g[j] === '1') mctx.fillRect(x0 + i * 4 + (j % 3), y0 + Math.floor(j / 3), 1, 1);
  });
}

function pathPoints(path) { return path.map((id) => [TERRITORIES[id].x, TERRITORIES[id].y - 4]); }
function pointAlong(pts, f) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
  let d = f * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) { const u = segs[i] ? Math.min(1, d / segs[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; }
    d -= segs[i];
  }
  return pts[pts.length - 1];
}
// 점선 경로 + 화살촉 (phase를 바꾸면 점선이 흐른다)
function drawRoute(path, color, phase, trimEnd = 10) {
  const pts = pathPoints(path);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const s0 = i === 1 ? Math.min(8, Math.round(n * 0.25)) : 0, s1 = i === pts.length - 1 ? n - Math.min(trimEnd, Math.round(n * 0.3)) : n;
    for (let k = s0; k <= s1; k++) {
      if ((k + 600 - (phase % 600)) % 6 >= 4) continue;
      const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
      mctx.fillStyle = OL; mctx.fillRect(x - 1, y - 1, 4, 4);
      mctx.fillStyle = color; mctx.fillRect(x, y, 2, 2);
    }
  }
  const [xa, ya] = pts[pts.length - 2], [xb, yb] = pts[pts.length - 1];
  const L = Math.hypot(xb - xa, yb - ya) || 1, ux = (xb - xa) / L, uy = (yb - ya) / L;
  const te = Math.min(trimEnd, L * 0.3);
  const tx = xb - ux * (te - 2), ty = yb - uy * (te - 2);
  const tri = (c, grow) => {
    for (let k = -grow; k < 6 + grow; k++) {
      const cx = tx - ux * k, cy = ty - uy * k, w = Math.max(0, k) * 0.7 + grow;
      for (let s = -w; s <= w; s += 0.5) { mctx.fillStyle = c; mctx.fillRect(Math.round(cx - uy * s), Math.round(cy + ux * s), 1, 1); }
    }
  };
  tri(OL, 1); tri(color, 0);
}

function renderMap(t = performance.now()) {
  if (ui.anim) return; // 전투 중에는 애니메이션이 그린다
  if (dayView()) { drawCastle(t); return; }
  const owners = st ? st.terr.map((x) => x.owner) : TERRITORIES.map((x) => x.owner);
  drawGround(owners);
  if (st && ui.sel != null) {
    const T = TERRITORIES[ui.sel];
    mctx.fillStyle = 'rgba(242,199,92,.4)';
    mctx.beginPath(); mctx.ellipse(T.x, T.y + 1, 18, 7, 0, 0, Math.PI * 2); mctx.fill();
  }
  drawTowns(owners);
  if (!st) return;
  // 내 용병 (지금 있는 곳). 특수 용병은 제 모습으로 앞에 선다
  const groups = {};
  for (const m of st.mercs) (groups[m.at] ||= []).push(m);
  const picked = new Set(ui.picked);
  for (const [at, ms] of Object.entries(groups)) {
    const T = TERRITORIES[at];
    const list = [...ms].sort((a, b) => bySpecial(a.cls, b.cls));
    const show = list.slice(0, 3).reverse();
    show.forEach((m, i) => {
      const bob = picked.has(m.id) ? Math.round(Math.sin(t / 130 + i)) - 1 : 0;
      drawUnit(mctx, 'P', m.cls, T.x + 15 + (show.length - 1 - i) * 7, T.y + 5 - (i % 2) * 2 + bob);
    });
    num(T.x + 15, T.y + 7, ms.length, '#bfe4ff');
  }
  // 예상 경로
  if (st.phase === 'deploy') {
    const routes = new Map();
    for (const m of st.mercs) {
      const path = E.orderPath(st, m);
      if (!path) continue;
      const key = path.join('-') + (m.atk != null ? 'a' : 'm');
      const r = routes.get(key) || { path, atk: m.atk != null, n: 0 };
      r.n++; routes.set(key, r);
    }
    const phase = Math.floor(t / 80);
    const pulse = 1 + (Math.floor(t / 250) % 2);
    for (const r of routes.values()) {
      const T = TERRITORIES[r.path[r.path.length - 1]];
      mctx.strokeStyle = OL; mctx.lineWidth = 3;
      mctx.beginPath(); mctx.ellipse(T.x, T.y + 1, 17 + pulse, 7 + pulse / 2, 0, 0, Math.PI * 2); mctx.stroke();
      mctx.strokeStyle = r.atk ? '#ff5a4a' : '#7fd0ff'; mctx.lineWidth = 1;
      mctx.beginPath(); mctx.ellipse(T.x, T.y + 1, 17 + pulse, 7 + pulse / 2, 0, 0, Math.PI * 2); mctx.stroke();
    }
    for (const r of routes.values()) {
      drawRoute(r.path, r.atk ? '#ff5a4a' : '#7fd0ff', phase);
      const pts = pathPoints(r.path);
      const [x, y] = pointAlong(pts, 0.5);
      num(x, y - 9, r.n, r.atk ? '#ffd0c0' : '#bfe4ff');
    }
  }
}

function defLabel(t) {
  if (t.owner === 'P' || t.owner === 'N') return fmt(E.defensePower(st, t.id));
  const k = E.knownDefense(st, t.id);
  if (k.kind === 'known') return fmt(k.lo);
  if (k.kind === 'range') return `${fmt(k.lo)}~${fmt(k.hi)}`;
  if (k.kind === 'feel') return `${fmt(k.base)}+${k.label}`;
  return `${fmt(k.base)}+?`;
}

function renderPins() {
  const p = $('pins');
  if (!st) { p.innerHTML = ''; return; }
  if (ui.anim) return;
  if (dayView()) {
    const spots = [['keep', CASTLE.keep], ...Object.entries(CASTLE.spots)];
    p.innerHTML = spots.map(([id, S]) => {
      const B = BUILDING[id];
      const lv = B ? st.build[id] : null;
      const n = id === 'house' ? `${st.people.length}/${E.houseCap(st)}` : id === 'barracks' ? `${st.mercs.length}/${E.barracksCap(st)}` : B ? `${E.jobCount(st, B.job)}/${E.capOf(st, id)}` : '';
      const y = id === 'keep' ? S.y + 4 : S.y + 5;
      const x = id === 'attic' ? S.x + 7 : S.x; // 예배당 지붕과 겹치지 않게
      return `<button class="pin bpin" style="left:${(x / MAP_W) * 100}%;top:${(y / MAP_H) * 100}%;--k:#4a8fe0;--kd:#23508f" data-act="bpin" data-b="${id}" aria-label="${esc(B ? B.name : '본성')}">
        <span class="hit"></span>${B ? `<span class="tag"><em>Lv${lv}</em> ${n}</span>` : ''}<span class="nm">${esc(B ? B.name : '본성 · 은사자성')}</span></button>`;
    }).join('');
    return;
  }
  const deploy = st.phase === 'deploy';
  const atkTargets = new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk));
  const picked = st.mercs.filter((m) => ui.picked.includes(m.id));
  p.innerHTML = st.terr.map((t) => {
    const T = TERRITORIES[t.id];
    const K = KINGDOMS[t.owner];
    let cls = 'pin';
    if (ui.sel === t.id) cls += ' sel';
    let tag = `<em>Lv${t.level}</em> ${defLabel(t)}`;
    if (st.intel.turn === st.turn && st.intel.plans.some((x) => x.target === t.id) && t.owner === 'P') { cls += ' warned'; tag = `<b class="ex">!</b>${tag}`; }
    if (deploy && atkTargets.has(t.id)) {
      const pv = E.attackPreview(st, t.id);
      cls += ' attack';
      tag = `⚔${pv.units.length} <em>${pv.pWorst == null ? `≤${pct(pv.pBest)}` : Math.abs(pv.pWorst - pv.pBest) < 0.005 ? pct(pv.pBest) : `${pct(pv.pWorst)}~${pct(pv.pBest)}`}</em>`;
    } else if (deploy && picked.length) {
      const reach = picked.some((m) => m.at !== t.id && E.canReach(st, m, t.id));
      if (reach) cls += t.owner === 'P' ? ' movable' : ' target';
    }
    const style = `left:${(T.x / MAP_W) * 100}%;top:${((T.y + 5) / MAP_H) * 100}%;--k:${K.color};--kd:${K.dark}`;
    return `<button class="${cls}" style="${style}" data-act="pin" data-id="${t.id}" aria-label="${esc(T.name)}, ${esc(K.name)}, 레벨 ${t.level}">
      <span class="hit"></span><span class="tag">${tag}</span><span class="nm">${esc(T.name)}</span></button>`;
  }).join('');
}

function renderRealms() {
  const r = $('realms');
  if (!st) { r.innerHTML = ''; return; }
  r.innerHTML = ['P', ...RIVALS].map((k) => {
    const K = KINGDOMS[k];
    const alive = E.kingdomAlive(st, k);
    const n = E.ownedBy(st, k).length;
    return `<div class="realm ${alive ? '' : 'dead'}" style="--c:${K.color}"><b>${esc(K.short)}${k === 'P' ? ' (나)' : ''}</b>
      <span>${alive ? `영지 ${n} · ${k === 'P' ? `전투력 ${fmt(E.armyPower(st))}` : '병력 ?'}${st.plague[k] > 0 ? ' · 역병' : ''}` : '멸망'}</span></div>`;
  }).join('');
}

// 배치 턴에는 경로 점선이 흐르도록 계속 다시 그린다
let rafId = 0;
function loop(t) {
  rafId = 0;
  if (!st || ui.anim || (st.phase !== 'deploy' && !dayView())) return;
  renderMap(t);
  rafId = requestAnimationFrame(loop);
}

// ── 내 성 (실시간): 백성이 일하고 걷는다. 화면 연출이라 저장하지 않는다 ──────
const town = { key: '', actors: [], flakes: [], last: 0 };
const rr = (a, b) => a + Math.random() * (b - a);
const inArea = (A) => [rr(A[0], A[2]), rr(A[1], A[3])];
function jobArea(a) {
  const S = CASTLE.spots;
  if (a.kind === 'm') return S.barracks.area;
  if (a.job === 'farmer') return S.farm.area;
  if (a.job === 'priest') return Math.random() < 0.7 ? S.chapel.area : CASTLE.plaza;
  return null;
}
function nextGoal(a) {
  const mood = st.mood;
  if (a.kind === 'p' && mood >= 75 && Math.random() < 0.35) { a.mode = 'dance'; return inArea(CASTLE.plaza); }
  if (a.kind === 'p' && mood < 35 && Math.random() < 0.4) { a.mode = 'angry'; return [rr(132, 156), rr(76, 86)]; }
  a.mode = 'work';
  if (a.job === 'spy') { a.out = !a.out; return a.out ? [CASTLE.gate.x + rr(-6, 6), CASTLE.gate.y - 10] : [CASTLE.spots.attic.x + rr(-8, 8), CASTLE.spots.attic.y + rr(2, 8)]; }
  const A = jobArea(a);
  return A ? inArea(A) : inArea(CASTLE.plaza);
}
function syncTown() {
  const people = st.people, mercs = st.mercs;
  const key = people.map((p) => p.id).join(',') + '|' + mercs.map((m) => m.id).join(',');
  if (key === town.key) return;
  town.key = key;
  // 30명이 넘으면 직업별로 대표만 그린다
  const all = [...people.map((p) => ({ kind: 'p', id: p.id, job: p.job, name: p.name, talent: p.talent })), ...mercs.map((m) => ({ kind: 'm', id: m.id, cls: m.cls, name: m.name }))];
  let shown = all;
  if (all.length > 30) {
    const groups = {};
    for (const a of all) (groups[a.kind === 'm' ? 'm' : a.job] ||= []).push(a);
    shown = [];
    for (const g of Object.values(groups)) shown.push(...g.sort((a, b) => (b.talent ? 1 : 0) - (a.talent ? 1 : 0)).slice(0, Math.max(1, Math.round((g.length / all.length) * 30))));
  }
  const old = new Map(town.actors.map((a) => [a.kind + a.id, a]));
  const first = !town.actors.length; // 처음 그릴 때는 모두 제자리에서 시작한다
  town.actors = shown.map((a) => {
    const o = old.get(a.kind + a.id);
    if (o) return Object.assign(o, a);
    const [x, y] = [CASTLE.gate.x + rr(-4, 4), CASTLE.gate.y - 4]; // 새 얼굴은 성문으로 들어온다
    const n = { ...a, x, y, wait: rr(0, 800), speed: rr(13, 19), phase: rr(0, 6) };
    [n.tx, n.ty] = nextGoal(n);
    if (first) { [n.x, n.y] = [n.tx, n.ty]; n.wait = rr(0, 2500); }
    return n;
  });
  if (!town.flakes.length) for (let i = 0; i < 46; i++) town.flakes.push({ x: rr(0, MAP_W), y: rr(0, MAP_H), v: rr(5, 12), w: rr(0, 6) });
}
function drawCastle(t) {
  syncTown();
  const dt = Math.min(80, t - (town.last || t)); town.last = t;
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(castleScene(st.build), 0, 0);
  // 무덤 (어제 죽은 백성 자리, 하루 뒤 사라진다)
  const G = CASTLE.graves;
  (st.graves || []).forEach((g, i) => mctx.drawImage(graveSprite(), G[0] + (i % 3) * 7, G[1] + Math.floor(i / 3) * 7 + (g.seed % 3)));
  const hungry = st.food <= 0 || daysOfFood() <= 1;
  const sick = st.plague.P > 0;
  const dusk = ui.dusk ? Math.min(1, (t - ui.dusk) / 1100) : 0;
  // 굴뚝 연기
  for (let k = 0; k < 3; k++) {
    const f = ((t / 2600 + k / 3) % 1);
    puff(mctx, CASTLE.spots.house.x - 6 + k * 9 + Math.sin(t / 700 + k) * 2, CASTLE.spots.house.y - 18 - f * 16, 1.5 + f * 2.5, 0.45 * (1 - f));
  }
  const list = [...town.actors].sort((a, b) => a.y - b.y);
  for (const a of list) {
    // 걷기
    if (dusk) { a.tx = a.kind === 'm' ? CASTLE.spots.barracks.x : CASTLE.spots.house.x + rr(-12, 12); a.ty = a.kind === 'm' ? CASTLE.spots.barracks.y - 2 : CASTLE.spots.house.y - 4; a.wait = 0; }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    let moving = false;
    if (a.wait > 0) a.wait -= dt;
    else if (d > 1) {
      const v = (a.speed * (hungry ? 0.45 : 1) * (dusk ? 4 : 1) * dt) / 1000;
      a.x += (dx / d) * Math.min(v, d); a.y += (dy / d) * Math.min(v, d); moving = true;
    } else { a.wait = a.mode === 'dance' || a.mode === 'angry' ? rr(2500, 5000) : rr(600, 2600); [a.tx, a.ty] = nextGoal(a); }
    const x = Math.round(a.x), y = Math.round(a.y);
    if (a.kind === 'm') {
      const swing = !moving && Math.floor(t / 300 + a.phase) % 2 ? -1 : 0;
      drawUnit(mctx, 'P', a.cls, x, y + swing, dx < 0);
      continue;
    }
    let frame = moving ? (Math.floor(t / (hungry ? 320 : 180) + a.phase) % 2) : 0;
    if (!moving && a.mode === 'dance') frame = Math.floor(t / 220 + a.phase) % 2 ? 2 : 1;
    if (!moving && a.mode === 'angry') frame = Math.floor(t / 260 + a.phase) % 2 ? 2 : 0;
    if (!moving && a.mode === 'work' && a.job === 'farmer') frame = Math.floor(t / 400 + a.phase) % 3 === 0 ? 2 : 0;
    const img = villager(a.job, frame, sick);
    mctx.drawImage(img, x - 4, y - 11 + (!moving && a.mode === 'dance' && frame === 2 ? -1 : 0));
    if (a.talent) spark(mctx, x, y - 14 + Math.round(Math.sin(t / 300 + a.phase)), 1, '#f2c75c');
    if (sick && Math.floor(t / 500 + a.phase) % 5 === 0) puff(mctx, x + 3, y - 9, 1.5, 0.7);
  }
  // 눈
  for (const f of town.flakes) {
    f.y += (f.v * dt) / 1000; f.x += Math.sin(t / 900 + f.w) * 0.08;
    if (f.y > MAP_H) { f.y = -2; f.x = rr(0, MAP_W); }
    mctx.fillStyle = f.v > 9 ? '#ffffff' : 'rgba(255,255,255,.7)';
    mctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
  }
  if (sick) { mctx.fillStyle = 'rgba(80,160,60,.08)'; mctx.fillRect(0, 0, MAP_W, MAP_H); }
  if (dusk) { mctx.fillStyle = `rgba(12,10,30,${(dusk * 0.75).toFixed(2)})`; mctx.fillRect(0, 0, MAP_W, MAP_H); }
}
function tapCastle(ev) {
  if (!dayView()) return;
  const r = mapc.getBoundingClientRect();
  const x = ((ev.clientX - r.left) / r.width) * MAP_W, y = ((ev.clientY - r.top) / r.height) * MAP_H;
  let best = null, bd = 9;
  for (const a of town.actors) { const d = Math.hypot(a.x - x, a.y - 6 - y); if (d < bd) { bd = d; best = a; } }
  if (!best) return;
  if (best.kind === 'm') { const c = MERC[best.cls]; toast(`${best.name} · ${c.name} · 전투력 ${st.mercs.find((m) => m.id === best.id)?.power ?? '?'}`); return; }
  const T = best.talent ? TALENT[best.talent] : null;
  toast(`${best.name} · ${JOB[best.job].name}${T ? ` · ★ ${T.name}: ${T.desc}` : ''}`);
}
mapc.addEventListener('click', tapCastle);

// ── 그리기 ───────────────────────────────────────────────────────
function render() {
  document.body.classList.toggle('deploying', !!st && st.phase === 'deploy');
  document.body.classList.toggle('daytime', dayView());
  renderHud(); renderMap(); renderPins(); renderRealms();
  const vt = $('viewtoggle');
  if (vt) { vt.hidden = !st || st.phase !== 'trade' || !!ui.anim; vt.textContent = ui.view === 'castle' ? '대륙 지도 보기' : '내 성 보기'; }
  const p = $('panel');
  if (!st) p.innerHTML = '';
  else if (st.phase === 'trade') p.innerHTML = panelTrade();
  else if (st.phase === 'deploy') p.innerHTML = panelDeploy();
  else p.innerHTML = panelReport();
  drawSpark();
  if (st && (st.phase === 'deploy' || dayView()) && !rafId) rafId = requestAnimationFrame(loop);
}

// ── 거래 턴 ──────────────────────────────────────────────────────
function chg(id) {
  const h = st.hist[id] || [];
  if (h.length < 2) return '<span class="chg">—</span>';
  const c = (h[h.length - 1] / h[h.length - 2] - 1) * 100;
  return `<span class="chg ${c > 0.5 ? 'up' : c < -0.5 ? 'down' : ''}">${c > 0.5 ? '▲' : c < -0.5 ? '▼' : '—'} ${Math.abs(c).toFixed(0)}%</span>`;
}
const catCls = (it) => (it.loot ? 'loot' : it.special ? 'gem' : '');
const itemIcon = (it) => iconURL(it.icon, it.tint);

function panelTrade() {
  const m = st.market;
  const mer = MERCHANTS.find((x) => x.id === m.merchant);
  const held = Object.keys(st.inv).length;
  const left = (RULES.mercLimit - m.hired > 0 ? m.mercs.filter((o) => !o.sold).length : 0) + m.people.filter((o) => !o.sold).length;
  const warn = st.reports.some((r) => r.warn);
  const tabs = [['news', '밀정 보고', st.reports.length, warn], ['home', '성안', st.builtToday ? '' : '', false], ['hire', '모집방', left || '', false], ['market', '시장', '', false], ['inv', '창고', held || '', false]];
  const body = ui.tab === 'news' ? tabNews() : ui.tab === 'home' ? tabHome() : ui.tab === 'hire' ? tabHire() : ui.tab === 'market' ? tabMarket() : tabInv();
  const head = ui.tab === 'market' || ui.tab === 'inv'
    ? `<div class="merchant"><img src="${portraitURL(mer.art)}" alt="${esc(mer.name)}">
      <div><span class="kick">${st.turn}일째 · 낮 · 성안 살림</span><h2>${esc(mer.name)}</h2><div class="say">${esc(mer.line)}</div></div></div>`
    : `<div class="phase-h"><span class="kick">${st.turn}일째 · 낮 · 성안 살림</span><h2>${ui.tab === 'news' ? '낮이 밝았다' : ui.tab === 'home' ? '성안 살림' : '성문 모집방'}</h2></div>`;
  return `${head}
    <div class="tabs five" role="tablist">${tabs.map(([k, n, c, w]) => `<button role="tab" aria-selected="${ui.tab === k}" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${n}${c !== '' ? `<span class="dot ${w ? 'warn' : ''}">${c}</span>` : ''}</button>`).join('')}</div>
    <div class="tabbody">${body}</div>
    <div class="foot"><button class="btn gold wide" data-act="endTrade">밤으로 ▶ 작전 회의</button></div>`;
}

// ── 밀정 보고 ────────────────────────────────────────────────────
function tabNews() {
  const tier = E.spyTier(st), n = E.spyCount(st);
  const g = RUMOR_GRADES.find((x) => x.id === tier.grade);
  const book = st.notebook.filter((x) => x.turn < st.turn).slice(-8).reverse();
  const nextTier = SPY_TABLE.slice().reverse().find((r) => r.min > n);
  return `<div class="spyhead"><img src="${villagerURL('spy')}" alt=""><div><b>밀정 ${n}명 · 소식 ${tier.n}건</b><span class="muted">등급 ${g.name} · 맞을 확률 ${Math.round(g.trust * 100)}%${hasKeen() ? ' · 귀밝은 자: 첫 소식은 늘 정확' : ''}</span></div></div>
    <div class="reports">${st.reports.map((r) => {
      const tp = REPORT_TOPICS.find((x) => x.id === r.topic);
      const word = r.sure ? '확실' : GRADE_WORD[r.grade];
      return `<div class="report ${r.warn ? 'warn' : ''}"><div class="hd"><span class="topic t-${r.topic}">${esc(tp.name)}</span><span class="acc g-${r.sure ? 'top' : r.grade}">정확도 ${word}</span></div>
        ${r.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
    }).join('')}</div>
    <p class="note">밀정이 많을수록 소식이 늘고 정확해집니다 (0명 1건 → 7명 이상 4건·특급).${nextTier ? ` 밀정 ${nextTier.min}명이면 ${nextTier.n}건 · ${RUMOR_GRADES.find((x) => x.id === nextTier.grade).name}.` : ''} 적국이 우리 영지를 노리면 밀정이 1명만 있어도 그 소식을 먼저 전합니다.</p>
    <h3>보고 수첩</h3>
    ${book.length ? `<div class="book">${book.map((x) => {
      const tp = REPORT_TOPICS.find((y) => y.id === x.topic);
      const res = x.result == null ? '' : x.result ? ' · <span class="ok">맞았다</span>' : ' · <span class="no">헛소문</span>';
      return `<div><b>${x.turn}일째 · ${esc(tp.name)}</b>${res}<br>${x.lines.map(esc).join('<br>')}</div>`;
    }).join('')}</div>` : '<p class="note">지난 보고가 없습니다.</p>'}`;
}
const hasKeen = () => E.hasTalent(st, 'keen');

// ── 성안: 자원·직업·건물 ─────────────────────────────────────────
function tabHome() {
  const net = E.foodNet(st), days = daysOfFood();
  const tier = E.moodTier(st.mood);
  const alerts = [];
  if (st.plague.P > 0) alerts.push(`역병이 돌고 있습니다 (${st.plague.P}일 남음). 한 사람마다 하루 ${Math.round(E.plagueRisk(st) * 100)}% 확률로 죽습니다. 사제가 있으면 줄어듭니다.`);
  if (st.famine > 0) alerts.push(`흉년입니다 (${st.famine}일 남음). 농부 생산이 절반입니다.`);
  if (days <= 2) alerts.push(days === 0 ? '식량이 오늘 밤 바닥납니다! 모자라면 백성과 용병이 무작위로 죽습니다.' : `식량이 ${days}일치밖에 없습니다.`);
  if (st.mood < 50) alerts.push(`민심 ${st.mood}: 세금이 ×${tier.mult}로 줄었습니다.`);
  const row = (img, name, n, cap, what, bid) => `<div class="jobrow"><img src="${img}" alt=""><span class="mid"><b>${name}</b> <span class="muted">${n}${cap != null ? ` / ${cap}` : ''}명</span><small>${what}</small></span>${bid ? `<span class="muted sm">${esc(BUILDING[bid].name)}</span>` : ''}</div>`;
  const pm = E.priestMood(st);
  const jobs = `${row(villagerURL('farmer'), '농부', E.jobCount(st, 'farmer'), E.slotCap(st, 'farmer'), `식량 +${E.foodMade(st)}/일${st.famine > 0 ? ' (흉년 절반)' : ''}`, 'farm')}
    ${row(villagerURL('spy'), '밀정', E.spyCount(st), E.slotCap(st, 'spy'), `소식 ${E.spyTier(st).n}건 · ${RUMOR_GRADES.find((x) => x.id === E.spyTier(st).grade).name}`, 'attic')}
    ${row(villagerURL('priest'), '사제', E.jobCount(st, 'priest'), E.slotCap(st, 'priest'), pm ? `민심 +${pm}/일 · 역병 사망 ${Math.round(E.plagueRisk(st) * 100)}%` : '예배당이 비어 있음', 'chapel')}
    ${row(portraitURL('sword'), '용병', st.mercs.length, E.barracksCap(st), `전투력 ${fmt(E.armyPower(st))} · 식량 −${st.mercs.length}/일`, 'barracks')}`;
  const talents = st.people.filter((p) => p.talent);
  const blds = BUILDINGS.map((B) => {
    const lv = st.build[B.id], cost = E.upgradeCost(st, B.id);
    const now = B.id === 'barracks' ? `${E.barracksCap(st)}명 (영지 ${E.ownedBy(st, 'P').length}곳 +${RULES.barracksPerLand * E.ownedBy(st, 'P').length})` : `${B.cap[lv - 1]}${B.unit}`;
    return `<div class="bld"><span class="lv">Lv${lv}</span><span class="mid"><b>${esc(B.name)}</b><small>${esc(B.what)} · 지금 ${now}${cost != null ? ` → ${B.cap[lv]}${B.unit}` : ''}</small></span>
      ${cost == null ? '<span class="muted sm">최고 레벨</span>' : `<button class="btn small ${st.builtToday ? 'ghost' : 'blue'}" data-act="upgrade" data-b="${B.id}" ${st.builtToday || cost > st.gold ? 'disabled' : ''}>올리기 ${fmt(cost)}</button>`}</div>`;
  }).join('');
  return `<div class="res3">
      <div><span>금화</span><b>${fmt(st.gold)}</b><small>오늘 밤 세금 +${E.income(st)}</small></div>
      <div class="${days <= 2 ? 'bad' : ''}"><span>식량</span><b>${st.food}</b><small>${net >= 0 ? `하루 +${net}` : `하루 ${net} · ${days}일치`}</small></div>
      <div class="${st.mood < 50 ? 'bad' : ''}"><span>민심</span><b>${st.mood}</b><small>${tier.label} · 세금 ×${tier.mult}</small></div></div>
    ${alerts.map((a) => `<p class="warn">! ${esc(a)}</p>`).join('')}
    <h3>백성과 일자리 · 백성 ${st.people.length} / ${E.houseCap(st)}</h3>
    <div class="jobs">${jobs}</div>
    ${talents.length ? `<div class="talents">${talents.map((p) => `<span class="tal">★ ${esc(p.name)} · ${esc(TALENT[p.talent].name)}<small>${esc(TALENT[p.talent].desc)}</small></span>`).join('')}</div>` : ''}
    <p class="note">모두가 하루 식량 1을 먹고, 백성은 한 명당 세금 ${RULES.peopleTax}금을 냅니다. 세금 = (영지 ${E.landIncome(st)} + 백성 ${st.people.length}×${RULES.peopleTax}) × 민심 ${tier.mult}.</p>
    <h3>건물 ${st.builtToday ? '<span class="muted sm">· 오늘은 이미 하나 올렸습니다</span>' : '<span class="muted sm">· 하루에 하나만 올릴 수 있습니다</span>'}</h3>
    <div class="blds">${blds}</div>`;
}

// ── 성문 모집방: 지원자 8명 (용병 5 · 백성 3) ─────────────────────────
function personCard(o, i) {
  const J = JOB[o.job], T = o.talent ? TALENT[o.talent] : null;
  const why = E.canHirePerson(st, o);
  return `<div class="card person ${o.sold ? 'sold' : ''} ${T ? 'special' : ''}">
    ${T ? '<span class="rib sp">특기</span>' : ''}
    <img class="vil" src="${villagerURL(o.job)}" alt="">
    <div class="cn">${esc(J.name)}<small>${esc(o.name)}</small></div>
    ${T ? `<div class="skill"><b>★ ${esc(T.name)}</b>${esc(T.desc)}</div>` : `<div class="skill">${esc(J.what)}</div>`}
    ${o.why ? `<div class="why">${esc(o.why)}</div>` : ''}
    ${o.sold ? '<b class="hired">모집함</b>' : `<button class="btn ${T ? 'gold' : 'blue'} small wide" data-act="hireP" data-i="${i}" ${why ? `disabled title="${esc(why)}"` : ''}>모집 ${fmt(o.price)}</button>${why && why !== '금화가 모자랍니다' ? `<small class="no">${esc(why.split('.')[0])}</small>` : ''}`}</div>`;
}
function tabHire() {
  const m = st.market;
  const left = RULES.mercLimit - m.hired;
  return `<p class="note">오늘 찾아온 지원자 8명입니다. 내일은 새 얼굴로 바뀝니다. 모집비는 한 번만 내고, 모두가 매일 식량 1을 먹습니다.</p>
    <h3>백성 3 <span class="muted sm">· 모자란 것을 메울 직업이 먼저 옵니다 · 민가 ${st.people.length}/${E.houseCap(st)}</span></h3>
    <div class="mercs">${m.people.map(personCard).join('')}</div>
    <h3>용병 5 <span class="muted sm">· 병영 ${st.mercs.length}/${E.barracksCap(st)}</span></h3>
    <div class="hirebar"><span>오늘 용병 모집</span><span class="pips">${Array.from({ length: RULES.mercLimit }, (_, i) => `<i class="${i < m.hired ? 'on' : ''}"></i>`).join('')}</span><b>${m.hired}/${RULES.mercLimit}</b></div>
    <p class="note">모든 나라가 하루에 <b>${RULES.mercLimit}명</b>까지만 용병을 모집합니다. 한 명 한 명이 ${Math.round(RULES.specialChance * 100)}% 확률로 <b>특수 용병</b>입니다.${left <= 0 ? ' <b>오늘 용병 모집을 모두 마쳤습니다.</b>' : ''}</p>
    <div class="mercs">${m.mercs.map(mercCard).join('')}</div>
    <h3>내 용병단 · ${st.mercs.length}명 · 전투력 ${fmt(E.armyPower(st))}</h3>
    <div class="army">${[...st.mercs].sort((a, b) => bySpecial(a.cls, b.cls)).map((u) => chip(u)).join('') || '<p class="note">용병이 없습니다.</p>'}</div>`;
}

function itemRow(it, opts = {}) {
  const sel = opts.lot != null ? ui.lot === opts.lot : ui.lot == null && ui.item === it.id;
  const h = st.inv[it.id];
  const sub = [];
  if (opts.stock != null) sub.push(`재고 ${opts.stock}`);
  if (opts.lotQty != null) sub.push(`남은 매물 ${opts.lotQty}`);
  if (h) sub.push(`보유 ${h.qty}`);
  const price = opts.lotPrice != null ? fmt(opts.lotPrice) : it.loot || opts.sellOnly ? `팔 때 ${fmt(E.sellPrice(st, it.id))}` : fmt(E.buyPrice(st, it.id));
  return `<button class="row ${sel ? 'on' : ''}" data-act="item" data-id="${it.id}" ${opts.lot != null ? `data-lot="${opts.lot}"` : ''}>
    <img src="${itemIcon(it)}" alt=""><span class="mid"><span class="nm">${esc(it.name)}</span> <span class="cat ${catCls(it)}">${it.cat}</span>
    <span class="sub">${sub.join(' · ') || '&nbsp;'}</span></span>
    <span class="pr">${price}<br>${chg(it.id)}</span></button>`;
}

function tabMarket() {
  const m = st.market;
  const heldExtra = Object.keys(st.inv).map((id) => ITEM[id]).filter((it) => it.special || it.loot);
  const need = Math.max(0, -E.foodNet(st) - st.food);
  const bp = E.foodBuyPrice(st), sp = E.foodSellPrice(st);
  return `<div class="foodbox"><img src="${iconURL('wheat')}" alt=""><span class="mid"><b>식량 ${st.food} / ${RULES.foodMax}</b><small>밀 시세를 따릅니다 · 사는 값 ${bp.toFixed(1)} · 파는 값 ${sp.toFixed(1)} (1당)</small></span>
      <span class="fb"><button class="btn small blue" data-act="food" data-d="10" ${st.food >= RULES.foodMax || Math.ceil(10 * bp) > st.gold ? 'disabled' : ''}>10 사기 ${Math.ceil(10 * bp)}</button>
      <button class="btn small" data-act="food" data-d="-10" ${st.food < 10 ? 'disabled' : ''}>10 팔기 ${Math.floor(10 * sp)}</button>
      ${need > 0 ? `<button class="btn small gold" data-act="food" data-d="${need}">모자란 ${need} 사기</button>` : ''}</span></div>
    <p class="note">값은 상인이 파는 값이고, 팔 때는 ${Math.round(RULES.spread * 100)}% 낮게 쳐 줍니다. 투자 결과는 아침 장부에 나옵니다.</p>
    <div class="rows">${GOODS.map((it) => itemRow(it, { stock: m.stock[it.id] })).join('')}</div>
    ${m.lots.length ? `<h3>오늘의 특별 매물</h3><div class="rows">${m.lots.map((l, i) => itemRow(ITEM[l.id], { lot: i, lotQty: l.qty, lotPrice: l.price })).join('')}</div>` : '<p class="note">이번 상인은 보석·공예품 매물이 없습니다.</p>'}
    ${heldExtra.length ? `<h3>창고의 보석·공예품·전리품</h3><div class="rows">${heldExtra.map((it) => itemRow(it, { sellOnly: true })).join('')}</div>` : ''}
    ${dealBox()}`;
}

function dealBox() {
  const it = ITEM[ui.item];
  if (!it) return '';
  const h = st.inv[it.id];
  const lot = ui.lot != null ? st.market.lots[ui.lot] : null;
  const canBuy = lot ? lot.qty > 0 : !it.special && !it.loot;
  const bp = lot ? lot.price : E.buyPrice(st, it.id);
  const sp = E.sellPrice(st, it.id);
  const maxBuy = canBuy ? Math.max(0, Math.min(lot ? lot.qty : st.market.stock[it.id], Math.floor(st.gold / bp))) : 0;
  const maxSell = h ? h.qty : 0;
  const max = Math.max(1, maxBuy, maxSell);
  ui.qty = Math.min(Math.max(1, ui.qty), max);
  const avg = h ? h.cost / h.qty : 0;
  const pl = h ? sp * h.qty - h.cost : 0;
  return `<div class="deal" id="deal">
    <div class="top"><img src="${itemIcon(it)}" alt=""><div><b>${esc(it.name)}</b> <span class="cat ${catCls(it)}">${it.cat}</span>
      <div class="muted">${canBuy ? `사는 값 ${fmt(bp)} · ` : ''}파는 값 ${fmt(sp)}${h ? ` · 보유 ${h.qty}개 (평균 ${fmt(avg)}, 평가 ${pl >= 0 ? '+' : '−'}${fmt(Math.abs(pl))})` : ''}</div></div></div>
    <canvas class="spark" id="spark" width="300" height="56" aria-label="최근 시세 흐름"></canvas>
    ${it.loot ? '<p class="note">전리품은 팔기만 할 수 있습니다. 시세가 오를 때 파세요.</p>' : ''}
    <div class="qty"><button class="btn ghost small" data-act="qty" data-d="-10">−10</button><button class="btn ghost small" data-act="qty" data-d="-1">−</button>
      <input type="range" id="qty" min="1" max="${max}" value="${ui.qty}" aria-label="수량"><output id="qtyo">${ui.qty}개</output>
      <button class="btn ghost small" data-act="qty" data-d="1">+</button><button class="btn ghost small" data-act="qty" data-d="10">+10</button></div>
    <div class="acts">
      <button class="btn blue" data-act="buy" ${maxBuy < 1 ? 'disabled' : ''}>사기 <span id="buyt">${fmt(bp * ui.qty)}</span></button>
      <button class="btn" data-act="sell" ${maxSell < 1 ? 'disabled' : ''}>팔기 <span id="sellt">${fmt(sp * ui.qty)}</span></button>
      <button class="btn ghost small" data-act="buyMax" ${maxBuy < 1 ? 'disabled' : ''}>살 수 있는 만큼 (${maxBuy})</button>
      <button class="btn ghost small" data-act="sellAll" ${maxSell < 1 ? 'disabled' : ''}>전부 팔기 (${maxSell})</button>
    </div></div>`;
}

function drawSpark() {
  const c = $('spark');
  if (!c) return;
  const it = ITEM[ui.item];
  const h = st.hist[it.id] || [];
  const w = c.clientWidth || 300;
  c.width = w; c.height = 56;
  const x = c.getContext('2d');
  const lo = Math.min(...h, it.base) * 0.95, hi = Math.max(...h, it.base) * 1.05;
  const Y = (v) => 50 - ((v - lo) / (hi - lo)) * 44;
  x.fillStyle = '#4a4670';
  for (let i = 0; i < w; i += 4) x.fillRect(i, Math.round(Y(it.base)), 2, 1);
  const step = h.length > 1 ? (w - 16) / (h.length - 1) : 0;
  x.fillStyle = '#7fd0ff';
  for (let i = 1; i < h.length; i++) {
    const x0 = 8 + step * (i - 1), y0 = Y(h[i - 1]), x1 = 8 + step * i, y1 = Y(h[i]);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2));
    for (let j = 0; j <= n; j++) x.fillRect(Math.round(x0 + ((x1 - x0) * j) / n) - 1, Math.round(y0 + ((y1 - y0) * j) / n) - 1, 2, 2);
  }
  h.forEach((v, i) => { x.fillStyle = i === h.length - 1 ? '#f2c75c' : '#ece8f8'; x.fillRect(Math.round(8 + step * i) - 2, Math.round(Y(v)) - 2, 4, 4); });
  x.fillStyle = '#a8a2c8'; x.font = '12px Galmuri11, monospace';
  x.fillText('기준가', 4, Math.max(12, Math.round(Y(it.base)) - 3));
}

function mercCard(o, i) {
  const c = MERC[o.cls];
  const k = skillOf(o.cls);
  const full = st.market.hired >= RULES.mercLimit;
  const kind = o.legend ? 'legend' : o.special ? 'special' : '';
  return `<div class="card ${o.sold ? 'sold' : ''} ${kind}">
    ${o.legend ? '<span class="rib lg">전설</span>' : o.special ? '<span class="rib sp">특수</span>' : ''}
    <img src="${portraitURL(o.cls)}" alt="">
    <div class="cn">${esc(c.name)}<small>${esc(o.name)}</small></div>
    <div class="pw">전투력 <b>${o.power}</b></div>
    ${k ? `<div class="skill"><b>${esc(k.name)}</b>${esc(k.desc)}</div>` : '<div class="skill none">기술 없음</div>'}
    <div class="ppp">1당 ${(o.price / o.power).toFixed(1)}골드</div>
    ${o.sold ? '<b class="hired">모집함</b>' : `<button class="btn ${o.special ? 'gold' : 'blue'} small wide" data-act="hire" data-i="${i}" ${o.price > st.gold || full || st.mercs.length >= E.barracksCap(st) ? 'disabled' : ''}>모집 ${fmt(o.price)}</button>`}</div>`;
}
function tabInv() {
  const ids = Object.keys(st.inv);
  if (!ids.length) return '<p class="note">창고가 비었습니다. 시장에서 물품을 사거나 출정으로 전리품을 얻으세요.</p>';
  let tv = 0, tc = 0;
  const rows = ids.map((id) => {
    const h = st.inv[id], it = ITEM[id], v = E.sellPrice(st, id) * h.qty;
    tv += v; tc += h.cost;
    const pl = v - h.cost;
    return `<tr><td><span class="loot"><img src="${itemIcon(it)}" alt="">${esc(it.name)}</span></td><td>${h.qty}</td><td>${fmt(v)}</td>
      <td class="${pl >= 0 ? 'ok' : 'no'}">${pl >= 0 ? '+' : '−'}${fmt(Math.abs(pl))}</td>
      <td><button class="btn small" data-act="sellId" data-id="${id}">팔기</button></td></tr>`;
  }).join('');
  const real = st.stats.tradePL - st.stats.lootSold;
  return `<div class="scroll"><table class="tbl"><tr><th>물품</th><th>수량</th><th>지금 가치</th><th>손익</th><th></th></tr>${rows}
    <tr class="sum"><td>합계</td><td></td><td>${fmt(tv)}</td><td class="${tv - tc >= 0 ? 'ok' : 'no'}">${tv - tc >= 0 ? '+' : '−'}${fmt(Math.abs(tv - tc))}</td><td></td></tr></table></div>
    <p class="note">전리품은 들인 값이 0이라 판 금액이 그대로 이익입니다. 지금까지 투자 실현 손익: ${real >= 0 ? '+' : '−'}${fmt(Math.abs(real))}</p>`;
}

function orderText(u) {
  if (u.atk != null) return `출정 → ${tname(u.atk)}`;
  if (u.dest != null) return `이동 → ${tname(u.dest)}`;
  return `수비 · ${tname(u.at)}`;
}
function chip(u, pickable) {
  const c = MERC[u.cls];
  let cls = 'chip';
  if (pickable && ui.picked.includes(u.id)) cls += ' picked';
  if (u.atk != null) cls += ' atk'; else if (u.dest != null) cls += ' mv';
  if (c.legend) cls += ' legend'; else if (c.special) cls += ' special';
  const tag = pickable ? 'button' : 'div';
  const ordered = u.atk != null || u.dest != null;
  const tip = pickable ? (ordered ? '누르면 예약 해제' : ui.picked.includes(u.id) ? '선택됨' : '') : '';
  return `<${tag} class="${cls}" ${pickable ? `data-act="pick" data-id="${u.id}" aria-pressed="${ui.picked.includes(u.id)}" title="${tip}"` : ''}><img src="${portraitURL(u.cls)}" alt="">
    <span><span class="cn">${esc(u.name)} · ${esc(c.name)}${skillTag(u.cls)}${u.fresh && st.phase === 'deploy' ? '<span class="fr">신병</span>' : ''}</span><small>전투력 ${u.power}${u.wins ? ` · 승리 ${u.wins}` : ''} · ${esc(orderText(u))}</small></span>${pickable && ordered ? '<i class="x" aria-hidden="true">✕</i>' : ''}</${tag}>`;
}

// ── 배치 턴 ──────────────────────────────────────────────────────
function oddsText(pv) {
  if (pv.src < 0) return '출정할 수 없음';
  if (pv.pWorst == null) return `빈 성이라면 ${pct(pv.pBest)} · 적 병력 모름`;
  if (Math.abs(pv.pWorst - pv.pBest) < 0.005) return `성공 확률 ${pct(pv.pBest)}`;
  return `성공 확률 ${pct(pv.pWorst)}~${pct(pv.pBest)}`;
}
function defText(k) {
  if (k.hi == null) return `${fmt(k.base)} + ?${k.label ? ` (${k.label})` : ''}`;
  return k.lo === k.hi ? fmt(k.lo) : `${fmt(k.lo)}~${fmt(k.hi)}`;
}
function territoryCard(id) {
  const t = st.terr[id], T = TERRITORIES[id], L = LEVELS[t.level];
  const k = E.knownDefense(st, id);
  const gText = t.owner === 'P' || t.owner === 'N' ? fmt(E.garrison(st, id)) : k.kind === 'known' ? fmt(k.lo - k.base) : k.kind === 'range' ? `${fmt(k.lo - k.base)}~${fmt(k.hi - k.base)}` : k.kind === 'feel' ? k.label : '모름';
  const cap = E.isCapitalOf(id) === t.owner && t.owner !== 'N';
  let extra = '';
  if (t.owner !== 'P') {
    const pv = E.attackPreview(st, id);
    if (pv.src < 0) extra = '<p class="note">맞닿은 내 영지가 없어 아직 출정할 수 없습니다.</p>';
    else if (pv.units.length) {
      const pw = pv.pWorst ?? 0;
      extra = `<div class="odds"><div class="vs"><span>공격 ${fmt(pv.a)}</span><span>방어 ${defText(k)}</span></div>
        <div class="bar"><i class="lo" style="width:${(pw * 100).toFixed(0)}%"></i><i class="hi" style="left:${(pw * 100).toFixed(0)}%;width:${((pv.pBest - pw) * 100).toFixed(0)}%"></i><span>${oddsText(pv)}</span></div>
        <div class="note">공격 = ${esc(tname(pv.src))}의 기본 공격 ${pv.base} + 출정대 ${fmt(pv.a - pv.base)} (${pv.units.length}명, 맨몸 ${fmt(pv.raw)}${pv.a - pv.base > pv.raw + 0.5 ? ` → 기술로 +${fmt(pv.a - pv.base - pv.raw)}` : ''})${pv.wall ? ` · 성벽 −${Math.round(pv.wall * 100)}%` : ''}${pv.fear ? ` · 적 수비대 −${Math.round(pv.fear * 100)}%` : ''}. 지면 출정대 전원 전사${pv.units.some((u) => E.survives(u)) ? ' (비행 퇴각·불굴은 생존)' : ''}.</div>
        <div class="squad"><span class="muted">출정대 — 누르면 빠집니다</span><div class="army">${pv.units.map((u) => chip(u, true)).join('')}</div></div></div>`;
    } else if (st.phase === 'deploy') extra = '<p class="note">용병을 고른 뒤 이 영지를 누르면 출정대가 됩니다.</p>';
    extra += `<p class="note">전리품: ${esc(TERRITORIES[id].loot.map((x) => ITEM[x].name).join(', '))}${cap && RIVALS.includes(t.owner) ? ' + 적국의 왕관 (본성을 빼앗으면 그 나라는 멸망)' : ''}</p>`;
  }
  if (t.owner !== 'P' && t.owner !== 'N' && k.kind === 'hidden') extra += '<p class="warn">! 적 수비대는 보이지 않습니다. 밀정 보고(적국 침범)가 국경 영지를 정찰해 올 때가 있습니다.</p>';
  const plans = st.intel.turn === st.turn ? st.intel.plans.filter((p) => p.target === id) : [];
  return `<div class="tcard" style="--k:${KINGDOMS[t.owner].color}"><h2>${esc(T.name)}</h2>
    <div class="muted">${esc(kname(t.owner))} · 레벨 ${t.level}${cap ? ' · 본성' : ''}</div>
    <div class="info"><div>하루 세금<b>${L.income}</b></div><div>기본 방어<b>${fmt(k.base)}</b></div><div>기본 공격<b>${L.atk}</b></div><div>수비대<b>${gText}</b></div></div>
    ${plans.map((p) => `<p class="warn">! 밀정 보고: ${esc(KINGDOMS[p.k].short)} 군대가 오늘 밤 이곳을 노립니다${p.lo != null ? ` (출정대 ${p.lo}~${p.hi})` : ''}</p>`).join('')}
    ${extra}</div>`;
}

function panelDeploy() {
  const picked = st.mercs.filter((m) => ui.picked.includes(m.id));
  const groups = {};
  for (const m of st.mercs) (groups[m.at] ||= []).push(m);
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const moves = st.mercs.filter((m) => m.dest != null);
  const pickBar = picked.length
    ? `<div class="pickbar"><span><b>${picked.length}명</b> 고름 · 전투력 ${fmt(picked.reduce((s, m) => s + m.power, 0))}<small>지도에서 갈 곳을 누르세요 — 내 영지는 이동(수비), 적 영지는 출정</small></span><button class="btn ghost small" data-act="unpick">해제</button></div>`
    : '<p class="guide"><b>①</b> 용병을 고르거나 지도에서 내 영지를 누르고 <b>②</b> <b>맞닿은</b> 영지를 누르면 예상 경로가 뜹니다. 하루에 한 칸. 이미 예약한 용병을 다시 누르면 예약이 풀립니다.</p>';
  const plans = st.intel.turn === st.turn ? st.intel.plans : [];
  return `<div class="phase-h"><span class="kick">${st.turn}일째 · 밤</span><h2>작전 회의</h2></div>${pickBar}
    ${plans.map((p) => `<p class="warn">! 침범 예고 (밀정 보고): ${esc(KINGDOMS[p.k].short)} 군대가 ${esc(josa(tname(p.target), '을', '를'))} 노립니다${p.lo != null ? ` · 출정대 ${p.lo}~${p.hi}` : ''}</p>`).join('')}
    ${ui.sel != null ? territoryCard(ui.sel) : ''}
    <h3>내 용병 (있는 곳별)</h3>
    ${Object.entries(groups).map(([at, ms]) => `<div class="grp"><div class="gh"><span>${esc(tname(+at))}${+at === E.PLAYER_CAPITAL ? ' (본성)' : ''} · ${ms.length}명</span><button class="btn ghost small" data-act="pickAt" data-id="${at}">남은 용병 고르기</button></div>
      <div class="army">${[...ms].sort((a, b) => bySpecial(a.cls, b.cls)).map((u) => chip(u, true)).join('')}</div></div>`).join('') || '<p class="note">용병이 없습니다. 기본 방어력만으로 지킵니다.</p>'}
    ${st.mercs.some((m) => m.fresh) ? '<p class="note"><b>신병</b>은 오늘 모집한 용병이라 이번 밤에 내 영지 어디로든 보낼 수 있습니다 (출정은 맞닿은 곳만).</p>' : ''}
    <h3>오늘 밤 명령</h3><div class="orders">
    ${atk.map((T) => { const pv = E.attackPreview(st, T); return `<div class="a"><span>⚔ 출정 → ${esc(tname(T))} (${pv.units.length}명)</span><span>${oddsText(pv)}</span></div>`; }).join('')}
    ${moves.length ? `<div class="m"><span>➜ 이동 ${moves.length}명</span><span>${[...new Set(moves.map((m) => tname(m.dest)))].map(esc).join(', ')}</span></div>` : ''}
    ${E.ownedBy(st, 'P').map((t) => { const w = plans.some((p) => p.target === t.id); return `<div class="d ${w ? 'w' : ''}"><span>${w ? '! ' : ''}수비 · ${esc(tname(t.id))}</span><span>${fmt(E.defensePower(st, t.id))}</span></div>`; }).join('')}</div>
    <div class="foot"><button class="btn ghost small" data-act="back">← 낮</button><button class="btn ghost small" data-act="clearOrders" ${atk.length || moves.length ? '' : 'disabled'}>명령 취소</button>
    <button class="btn gold" data-act="endDeploy">새벽 전투 ▶</button></div>`;
}

// ── 결과 ─────────────────────────────────────────────────────────
function battleHtml(b) {
  const T = tname(b.target);
  const mineA = b.att === 'P', mineD = b.def === 'P';
  let title, good;
  if (mineA) { title = `${T} 출정 ${b.win ? '— 점령!' : '실패'}`; good = b.win; }
  else if (mineD) { title = `${T} 수비 — ${KINGDOMS[b.att].short}의 침범을 ${b.win ? '막지 못함' : '막아냄!'}`; good = !b.win; }
  else { title = `${KINGDOMS[b.att].short} → ${T}(${KINGDOMS[b.def].short}) ${b.win ? '점령' : '격퇴'}`; good = null; }
  const res = good == null ? `<span class="res n" style="--c:${KINGDOMS[b.att].dark}">소식</span>` : `<span class="res ${good ? 'w' : 'l'}">${good ? '승리' : '패배'}</span>`;
  const dead = (b.dead.length ? `<small class="no">전사: ${b.dead.map((d) => esc(d.name)).join(', ')}</small>` : '') + (b.saved && b.saved.length ? `<small class="ok">살아 돌아옴: ${b.saved.map((d) => esc(d.name)).join(', ')}</small>` : '');
  const sk = [...(b.atkSkills || []).map((k) => [b.att, k]), ...(b.defSkills || []).map((k) => [b.def, k])].filter(([o]) => o === 'P' || mineA || mineD);
  const skl = sk.length ? `<small class="sks">${sk.map(([o, k]) => `<span class="sk ${o === 'P' ? '' : 'foe'}">${esc(KINGDOMS[o].short)} ${esc(SKILL_NAME(k))}</span>`).join('')}</small>` : '';
  const loot = b.loot.length ? `<div>${b.loot.map((l) => `<span class="loot"><img src="${itemIcon(ITEM[l.id])}" alt="">${esc(ITEM[l.id].name)} ×${l.qty}</span>`).join('')}</div>` : '';
  const garr = mineA ? ` (적 수비대 ${fmt(b.gar)})` : '';
  return `<div class="battle">${res}<div>${esc(title)}<small>공격 ${fmt(b.a)} 대 방어 ${fmt(b.d)}${garr} · 확률 ${pct(b.p)}</small>${skl}${dead}${loot}</div></div>`;
}

function battlesHtml() {
  const r = st.report;
  const mine = r.battles.filter((b) => b.att === 'P' || b.def === 'P');
  const other = r.battles.filter((b) => b.att !== 'P' && b.def !== 'P');
  return `${mine.length ? mine.map(battleHtml).join('') : '<p>어젯밤 우리 영지에서는 싸움이 없었습니다.</p>'}
    ${r.destroyed.length ? `<p class="big">${r.destroyed.map((k) => `${esc(kname(k))} 멸망!`).join(' ')}</p>` : ''}
    ${other.length ? `<h3>다른 나라 소식</h3>${other.map(battleHtml).join('')}` : ''}
    `;
}

function marketHtml() {
  const n = st.marketNews;
  if (!n) return '';
  const evs = n.events.map((id) => EVENT[id]);
  const rows = ITEMS.filter((it) => (!it.loot && !it.special) || st.inv[it.id] || (it.special && Math.abs(n.after[it.id] / n.before[it.id] - 1) > 0.15))
    .map((it) => {
      const c = (n.after[it.id] / n.before[it.id] - 1) * 100;
      const h = st.inv[it.id];
      return `<tr><td><span class="loot"><img src="${itemIcon(it)}" alt="">${esc(it.name)}</span></td><td>${fmt(n.before[it.id])}</td><td>${fmt(n.after[it.id])}</td>
        <td class="${c >= 0 ? 'ok' : 'no'}">${sign(c)}%</td><td>${h ? h.qty : ''}</td></tr>`;
    }).join('');
  const dv = n.holdAfter - n.holdBefore;
  const R = n.rumor;
  return `<h3>시장에 일어난 일</h3>
    ${evs.length ? evs.map((e) => `<p>· ${esc(e.news)}</p>`).join('') : '<p>· 큰 사건 없이 시장이 잔잔했습니다.</p>'}
    ${R ? `<p class="paper sm">${R.truth ? '<span class="ok">밀정의 시세 보고가 맞았다!</span>' : '<span class="no">시세 보고는 헛소문이었다</span>'}<br>${R.lines.map(esc).join('<br>')}</p>` : ''}
    <h3>창고 평가액</h3>
    <p class="big">${fmt(n.holdBefore)} → ${fmt(n.holdAfter)} <span class="${dv >= 0 ? 'ok' : 'no'}">(${dv >= 0 ? '+' : '−'}${fmt(Math.abs(dv))})</span></p>
    <div class="scroll"><table class="tbl"><tr><th>품목</th><th>전</th><th>후</th><th>변동</th><th>보유</th></tr>${rows}</table></div>`;
}

function homeHtml() {
  const r = st.report, h = r.home;
  if (!h) return '';
  const moodD = h.moodAfter - h.moodBefore;
  const fx = h.moodFx.filter(([, v]) => v).map(([k, v]) => `${MOOD_FX_NAME[k] || k} ${sign(v)}`).join(' · ');
  const deaths = h.deaths;
  const plagueDead = deaths.filter((d) => d.cause === 'plague'), starveDead = deaths.filter((d) => d.cause === 'starve');
  const who = (list) => list.map((d) => `${esc(d.name)}(${d.kind === 'p' ? JOB[d.job].name : MERC[d.job]?.name || '용병'})`).join(', ');
  return `<h3 class="sec">금고</h3>
    <div class="ledger"><div><span>영지 세금</span><b>+${fmt(r.landTax)}</b></div><div><span>백성 세금 (${r.peopleTax / RULES.peopleTax}명 × ${RULES.peopleTax})</span><b>+${fmt(r.peopleTax)}</b></div>
      <div><span>민심 배율</span><b class="${r.moodMult < 1 ? 'no' : r.moodMult > 1 ? 'ok' : ''}">×${r.moodMult}</b></div><div class="sum"><span>합계</span><b class="goldt">+${fmt(r.income)}</b></div></div>
    ${r.moodMult < 1 ? '<p class="note">민심이 50 아래라 세금이 줄었습니다.</p>' : ''}
    <h3 class="sec">백성</h3>
    <div class="ledger"><div><span>식량</span><b>${h.foodBefore} → ${h.foodAfter}</b></div><div><span>생산 · 소비</span><b>+${h.made} · −${h.eaten}${h.famine ? ' (흉년)' : ''}</b></div>
      <div><span>민심</span><b>${h.moodBefore} → ${h.moodAfter} <span class="${moodD >= 0 ? 'ok' : 'no'}">(${sign(moodD)})</span></b></div></div>
    ${fx ? `<p class="note">민심: ${esc(fx)}</p>` : ''}
    ${h.plague ? `<p class="${plagueDead.length ? 'warn' : 'note'}">역병 ${plagueDead.length ? `— ${plagueDead.length}명이 죽었습니다: ${who(plagueDead)}` : '— 다행히 죽은 사람이 없습니다'} (사망 확률 ${Math.round(h.risk * 100)}%)</p>` : ''}
    ${h.starved ? `<p class="warn">! 굶주림 — 식량이 ${h.short} 모자라 ${starveDead.length}명이 죽었습니다: ${who(starveDead)}</p>` : '<p class="note">굶주림 없음</p>'}
    ${deaths.length ? '<p class="note">죽은 사람의 자리에는 오늘 하루 성안에 작은 무덤이 남습니다.</p>' : ''}`;
}

function panelReport() {
  if (st.phase === 'over') {
    return `<h2>${st.result === 'win' ? '대륙 통일!' : '왕국 함락'}</h2>${battlesHtml()}
      <div class="foot"><button class="btn ghost" data-act="showEnd">전적 보기</button><button class="btn gold" data-act="newGame">새 게임</button></div>`;
  }
  return `<div class="phase-h"><span class="kick">${st.turn}일째 · 아침</span><h2>아침 장부</h2></div>${battlesHtml()}
    <div class="foot"><button class="btn ghost" data-act="showReport">아침 장부 다시 보기</button><button class="btn gold" data-act="nextTurn">${st.turn + 1}일째 ▶</button></div>`;
}

// ── 창 ───────────────────────────────────────────────────────────
function openModal(html, opts = {}) {
  const m = $('modal');
  m.innerHTML = opts.raw ? html : `<div class="sheet ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  m.classList.toggle('dark', opts.name === 'title');
  ui.modal = opts.name || 'sheet';
  const f = m.querySelector('[data-focus]') || m.querySelector('button');
  if (f) f.focus({ preventScroll: true });
  m.scrollTop = 0;
}
function closeModal() { const m = $('modal'); m.hidden = true; m.innerHTML = ''; ui.modal = null; }

function resultModal() {
  const over = st.phase === 'over';
  const r = st.report;
  const wins = r.battles.filter((b) => (b.att === 'P' && b.win) || (b.def === 'P' && !b.win)).length;
  const losses = r.battles.filter((b) => (b.att === 'P' && !b.win) || (b.def === 'P' && b.win)).length;
  openModal(`<div class="rhead"><span class="kick">${st.turn}일째 아침 장부</span><h2>${over ? (st.result === 'win' ? '대륙 통일!' : '왕국 함락') : wins && !losses ? '승전보!' : losses && !wins ? '뼈아픈 밤' : wins || losses ? '승패가 엇갈렸다' : '조용한 밤'}</h2>
    <div class="worth">재산 ${fmt(r.worthBefore)} → <b>${fmt(r.worthAfter)}</b> <span class="${r.worthAfter >= r.worthBefore ? 'ok' : 'no'}">(${r.worthAfter >= r.worthBefore ? '+' : '−'}${fmt(Math.abs(r.worthAfter - r.worthBefore))})</span></div></div>
    <div class="cols"><section><h3 class="sec">전투</h3>${battlesHtml()}${homeHtml()}</section><section><h3 class="sec">투자</h3>${marketHtml()}</section></div>
    <div class="acts"><button class="btn gold" data-act="${over ? 'showEnd' : 'nextTurn'}" data-focus>${over ? '결과 보기' : `${st.turn + 1}일째 ▶ 밀정 보고`}</button>
    <button class="btn ghost" data-act="close">지도 보기</button></div>`, { name: 'report', wide: true });
}

function endModal() {
  const win = st.result === 'win';
  const s = st.stats;
  openModal(`<h2>${win ? '대륙 통일!' : '은사자성이 함락되었다'}</h2>
    <p>${win ? `${st.turn}일 만에 세 적국을 모두 무너뜨렸습니다. 대륙은 이제 은빛 사자의 깃발 아래 있습니다.` : `${st.turn}일째, 본성을 잃고 왕국이 무너졌습니다. 다음에는 밀정을 두어 적국의 침범을 미리 살펴보세요.`}</p>
    <table class="tbl">
      <tr><td>난이도</td><td>${esc(DIFFICULTY[st.diff].name)}</td></tr>
      <tr><td>점령한 영지</td><td>${s.conquered}</td></tr>
      <tr><td>잃은 영지</td><td>${s.lostTerr}</td></tr>
      <tr><td>죽은 용병</td><td>${s.mercsLost}명</td></tr>
      <tr><td>굶주림 · 역병으로 죽은 사람</td><td>${s.starved}명 · ${s.plagued}명</td></tr>
      <tr><td>마지막 백성 · 민심</td><td>${st.people.length}명 · ${st.mood}</td></tr>
      <tr><td>투자 실현 손익 (전리품 제외)</td><td>${fmt(s.tradePL - s.lootSold)}</td></tr>
      <tr><td>전리품 판매</td><td>${fmt(s.lootSold)}</td></tr>
      <tr><td>밀정 보고</td><td>${s.reports}건</td></tr>
      <tr><td>최종 재산</td><td>${fmt(E.netWorth(st))}</td></tr>
    </table>
    <div class="acts"><button class="btn gold" data-act="newGame" data-focus>새 게임</button><button class="btn ghost" data-act="close">지도 보기</button></div>`, { name: 'end' });
}

function confirmDeploy() {
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const warn = [];
  for (const T of atk) {
    const pv = E.attackPreview(st, T);
    if (pv.pWorst == null) warn.push(`${tname(T)}의 적 수비대를 모릅니다. 숨은 병력이 많으면 출정대가 전멸할 수 있습니다.`);
    else if (pv.pWorst < 0.5) warn.push(`${tname(T)} 출정 성공 확률이 ${pct(pv.pWorst)}까지 낮을 수 있습니다.`);
  }
  const capLeft = st.mercs.filter((m) => E.placeOf(m) === E.PLAYER_CAPITAL && m.atk == null).length;
  if (!capLeft) warn.push('본성 은사자성에 남는 용병이 없습니다. 본성을 잃으면 패배합니다.');
  for (const p of (st.intel.turn === st.turn ? st.intel.plans : [])) if (st.terr[p.target].owner === 'P') warn.push(`밀정 보고: ${josa(KINGDOMS[p.k].short, '이', '가')} ${josa(tname(p.target), '을', '를')} 노립니다. 수비는 ${fmt(E.defensePower(st, p.target))}입니다.`);
  openModal(`<h2>새벽 전투를 시작할까요?</h2>
    <p class="muted">적국도 같은 규칙으로 밤을 보내고, 새벽에 10초 동안 전투가 벌어집니다.</p>
    ${atk.length ? atk.map((T) => { const pv = E.attackPreview(st, T); return `<p>⚔ ${esc(tname(T))} 출정: ${pv.units.length}명, ${oddsText(pv)}</p>`; }).join('') : '<p>오늘 밤은 출정 없이 지키기만 합니다.</p>'}
    ${warn.map((w) => `<p class="warn">! ${esc(w)}</p>`).join('')}
    <div class="acts"><button class="btn gold" data-act="goBattle" data-focus>전투 시작</button><button class="btn ghost" data-act="close">돌아가기</button></div>`, { name: 'confirm' });
}

function territoryModal(id) {
  openModal(`${territoryCard(id)}<p class="note">출정과 이동은 낮을 마친 뒤 밤 · 작전 회의에서 정합니다.</p>
    <div class="acts"><button class="btn ghost" data-act="close" data-focus>닫기</button></div>`);
}

function helpHtml() {
  return `<h2>게임 방법</h2>
  <ol class="help">
    <li>한 턴은 <b>하루</b>입니다. <b>낮 · 성안 살림 → 밤 · 작전 회의 → 새벽 전투(10초) → 아침 장부</b> 순서로 흘러갑니다. 낮과 밤에 플레이어가 정하고, 새벽과 아침은 자동입니다.</li>
    <li><b>밀정 보고</b>: 낮이 밝으면 밀정이 시세 · 적국 침범 · 특수 용병 소문 · 나라 조짐(역병·흉년)을 전합니다. 밀정이 많을수록 소식이 늘고 정확해집니다 (0명 1건 소문 → 7명 이상 4건 확실).</li>
    <li><b>성안</b>: 자원은 <b>금화 · 식량 · 민심</b> 셋. 모두가 하루 식량 1을 먹고, 농부가 4를 만듭니다. 식량이 모자라면 백성과 용병이 무작위로 죽습니다. 건물 다섯(민가·병영·농지·밀정의 다락방·예배당)은 금화로 레벨을 올리고, 하루에 하나만 올릴 수 있습니다.</li>
    <li><b>민심</b>이 50 아래로 떨어지면 세금이 줄고, 80 이상이면 늘어납니다. 사제와 승전은 민심을 올리고, 굶주림·죽음·역병·영지 상실은 내립니다.</li>
    <li><b>성문 모집방</b>: 매일 지원자 8명(용병 5 · 백성 3)이 옵니다. 용병은 하루 <b>3명</b>까지. 백성 첫 자리는 성에 모자란 직업(식량이 모자라면 농부)이 먼저 옵니다. 가끔 <b>특기 백성</b>(★)과 <b>특수 용병</b>이 옵니다.</li>
    <li><b>시장</b>: 상인에게 물품을 사고팔아 투자하고, 식량도 밀 시세로 사고팝니다.</li>
    <li><b>밤 · 작전 회의</b>: 대륙 지도에서 용병을 고르고 <b>맞닿은</b> 영지를 누릅니다. <b>하루에 한 칸</b>. 내 영지면 이동(수비), 적 영지면 출정. 예약한 용병을 다시 누르면 예약이 풀려 승률 변화를 볼 수 있습니다. 밀정이 알려 준 침범 예고는 지도에 <b>!</b>로 뜹니다.</li>
    <li><b>적의 수비대는 보이지 않습니다.</b> 출정에 성공한 용병은 그 영지에 머물러 다음 날 그곳에서 시작합니다. 지면 출정대 전원, 수비에 지면 수비대 전원이 죽습니다.</li>
    <li>세 적국의 본성을 모두 빼앗으면 승리, 내 본성 <b>은사자성</b>을 잃으면 패배입니다.</li>
  </ol>`;
}

// ── 전투 연출 (10초) ──────────────────────────────────────────────
const T_MARCH = 2600, T_FIGHT_END = 8600;
function startBattle() {
  const before = st.terr.map((t) => t.owner);
  const r = E.endDeploy(st);
  if (!r.ok) { toast(r.msg); return; }
  if (st.phase === 'over') clearSave(); else save();
  const rep = st.report;
  // 모든 군집에서 동시에 싸우되, 같은 군집에 여러 번 쳐들어오면 엔진이 처리한 순서대로 이어서 보여 준다
  const byTarget = {};
  rep.battles.forEach((b) => (byTarget[b.target] ||= []).push(b));
  const fx = rep.battles.map((b) => {
    const list = byTarget[b.target], k = list.length, i = list.indexOf(b);
    const span = (T_FIGHT_END - T_MARCH) / k;
    let t0 = T_MARCH + span * i;
    const t1 = t0 + span;
    if (k === 1 && b.wave === 1) t0 += 500; // 적국 군대는 살짝 늦게 도착
    const ratio = b.win ? b.d / Math.max(1, b.a) : b.a / Math.max(1, b.d);
    return { b, t0, t1, keep: Math.max(0.12, Math.min(0.9, 1 - ratio * 0.8)), done: false };
  });
  for (const m of rep.marches) {
    const f = m.kind === 'atk' && fx.find((x) => x.b.att === m.owner && x.b.target === m.path[m.path.length - 1]);
    m.until = f ? f.t0 - 300 : T_MARCH;
  }
  ui.anim = { start: performance.now(), rep, owners: [...before], fx };
  ui.sel = null; ui.picked = [];
  document.body.classList.add('battling');
  document.body.classList.remove('deploying');
  $('pins').innerHTML = fx.map((f, i) => {
    const T = TERRITORIES[f.b.target];
    return `<div class="boom" id="boom${i}" style="left:${(T.x / MAP_W) * 100}%;top:${((T.y - 34) / MAP_H) * 100}%"></div>`;
  }).join('');
  $('battlebar').hidden = false;
  renderHud();
  $('panel').innerHTML = `<div class="phase-h"><span class="kick">${st.turn}일째 · 새벽</span><h2>새벽 전투</h2></div>
    <p class="muted">우리 군대와 적국 군대가 동시에 움직입니다. 지도에서 전투를 지켜보세요.</p>
    <div class="orders">${fx.map((f) => { const b = f.b; return `<div class="${b.att === 'P' ? 'a' : b.def === 'P' ? 'd' : 'm'}"><span>${esc(KINGDOMS[b.att].short)} → ${esc(tname(b.target))} ${b.att === 'P' ? '출정' : b.def === 'P' ? '· 수비' : ''}</span><span>${b.nAtt}명 대 ${b.nDef}명</span></div>`; }).join('') || '<div class="d"><span>오늘 새벽은 전투가 없습니다</span><span></span></div>'}</div>
    <div class="foot"><button class="btn ghost" data-act="skip">건너뛰기 ▶▶</button></div>`;
  $('mapbox').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  requestAnimationFrame(animFrame);
}

function finishBattle() {
  ui.anim = null;
  document.body.classList.remove('battling');
  $('battlebar').hidden = true;
  render();
  resultModal();
}

// 군대 그리기: 특수 용병은 제 모습, 나머지는 병사. 최대 3명까지 보인다
function drawArmy(x, y, owner, cls, now, dir, shake) {
  const list = [...(cls && cls.length ? cls : ['sword'])].sort(bySpecial).slice(0, 3);
  for (let i = list.length - 1; i >= 0; i--) {
    const jx = shake ? Math.round(Math.sin(now / 55 + i * 2) * 1.5) : 0;
    const jy = Math.round(Math.abs(Math.sin(now / 110 + i)) * -2);
    drawUnit(mctx, owner, list[i], x - i * 6 * dir, y + 1 + (i % 2) * 2 + jy + jx * 0, dir < 0);
    if (isSpecial(list[i]) && Math.floor(now / 200 + i) % 3 === 0) spark(mctx, Math.round(x - i * 6 * dir + 5), Math.round(y - 16), 1, MERC[list[i]].legend ? '#fff2a8' : '#bff0ff');
  }
}
function hpBar(x, y, f, color) {
  x = Math.round(x); y = Math.round(y);
  mctx.fillStyle = OL; mctx.fillRect(x - 13, y - 1, 26, 5);
  mctx.fillStyle = '#3a2a40'; mctx.fillRect(x - 12, y, 24, 3);
  const w = Math.round(24 * Math.max(0, Math.min(1, f)));
  mctx.fillStyle = color; mctx.fillRect(x - 12, y, w, 3);
  mctx.fillStyle = 'rgba(255,255,255,.5)'; mctx.fillRect(x - 12, y, w, 1);
}
const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

function animFrame(now) {
  const A = ui.anim;
  if (!A) return;
  const t = now - A.start;
  const { rep, fx } = A;
  // 끝난 전투: 깃발을 바꾸고 결과 글자를 띄운다
  fx.forEach((f, i) => {
    if (t < f.t1 || f.done) return;
    f.done = true;
    const b = f.b;
    if (b.win) A.owners[b.target] = b.att;
    if (b.win && RIVALS.includes(b.def) && KINGDOMS[b.def].capital === b.target) A.owners.forEach((o, j) => { if (o === b.def) A.owners[j] = 'N'; });
    const el = $(`boom${i}`);
    if (el) {
      const good = b.att === 'P' ? b.win : b.def === 'P' ? !b.win : null;
      el.textContent = b.att === 'P' ? (b.win ? '점령!' : '전멸') : b.def === 'P' ? (b.win ? '빼앗김' : '수비!') : (b.win ? '점령' : '격퇴');
      el.className = `boom on ${good == null ? 'n' : good ? 'w' : 'l'}`;
    }
  });
  drawGround(A.owners);
  drawTowns(A.owners);
  // 행군
  const marchF = Math.min(1, t / (T_MARCH - 200));
  for (const m of rep.marches) {
    const pts = pathPoints(m.path);
    const color = m.owner === 'P' ? (m.kind === 'atk' ? '#ff5a4a' : '#7fd0ff') : KINGDOMS[m.owner].light;
    if (t < (m.kind === 'atk' ? m.until : T_MARCH)) drawRoute(m.path, color, Math.floor(now / 80));
    if (m.kind === 'move' ? marchF < 1 : t < m.until) {
      const f = m.kind === 'atk' ? marchF * 0.78 : marchF;
      const [x, y] = pointAlong(pts, f);
      const dir = pts[pts.length - 1][0] >= pts[0][0] ? 1 : -1;
      drawArmy(x, y + 4, m.owner, m.cls, now, dir, false);
      num(x, y - 17, m.n, m.owner === 'P' ? '#bfe4ff' : '#ffd0c0');
    }
  }
  // 전투
  fx.forEach((f, i) => {
    const b = f.b;
    if (t < f.t0 - 300) return;
    const T = TERRITORIES[b.target], S = TERRITORIES[b.src];
    const dir = T.x >= S.x ? 1 : -1;
    const u = Math.max(0, Math.min(1, (t - f.t0) / (f.t1 - f.t0)));
    const ease = u * u * (3 - 2 * u);
    const attF = b.win ? 1 - (1 - f.keep) * ease : 1 - ease;
    const defF = b.win ? 1 - ease : 1 - (1 - f.keep) * ease;
    const fighting = t >= f.t0 && t < f.t1;
    if (t < f.t1 || b.win) drawArmy(T.x - 14 * dir + (fighting ? Math.sin(now / 60) * 2 * dir : 0), T.y + 6, b.att, b.attCls, now, dir, fighting);
    if (b.nDef && (t < f.t1 || !b.win)) drawArmy(T.x + 13 * dir, T.y + 8, b.def, b.defCls, now, -dir, fighting);
    if (fighting) {
      const tick = Math.floor(now / 100);
      for (let k = 0; k < 4; k++) {
        const sx = T.x - 9 + hash2(tick + i, k) * 18, sy = T.y - 16 + hash2(k, tick + i * 3) * 14;
        if (k === 0) slash(mctx, sx, sy, 8, dir, '#e8f4ff');
        else if (k === 3) slash(mctx, sx, sy, 6, -dir, '#ffe2b0');
        else spark(mctx, Math.round(sx), Math.round(sy), 1 + (tick % 2), k === 1 ? '#fff2a8' : '#ffb070');
      }
      if (tick % 3 === 0) puff(mctx, T.x + Math.sin(now / 200) * 6, T.y + 2, 3 + (now / 100) % 3, 0.35);
      const dmgT = (now % 650) / 650;
      const dmg = Math.max(1, Math.round(((b.win ? b.d : b.a) / 14) * (0.6 + hash2(Math.floor(now / 650), i) * 0.8)));
      num(T.x + (Math.floor(now / 650) % 2 ? 7 : -7), T.y - 22 - dmgT * 8, `-${dmg}`, '#ff8a7a');
    }
    if (t < f.t1 + 400) {
      hpBar(T.x, T.y - 33, attF, KINGDOMS[b.att].light);
      hpBar(T.x, T.y - 28, defF, KINGDOMS[b.def].light);
    }
    if (t >= f.t1 && t < f.t1 + 900) {
      const g = (t - f.t1) / 900;
      for (let k = 0; k < 6; k++) puff(mctx, T.x + Math.cos(k) * 12 * g, T.y - 6 + Math.sin(k) * 7 * g, 4 * (1 - g) + 1, 0.6 * (1 - g));
    }
  });
  const left = Math.max(0, Math.ceil((BATTLE_MS - t) / 1000));
  $('btime').textContent = t < T_MARCH ? `진군 중 · ${left}초` : t < T_FIGHT_END ? `교전 중 · ${left}초` : `전투 종료 · ${left}초`;
  $('bfill').style.width = `${Math.min(100, (t / BATTLE_MS) * 100)}%`;
  if (t >= BATTLE_MS) { finishBattle(); return; }
  requestAnimationFrame(animFrame);
}

// ── 첫 화면 ──────────────────────────────────────────────────────
function titleScreen() {
  const has = !!loadSave();
  openModal(`<div class="title"><div id="tscene" class="tscene"></div>
    <h1>군주의 장부</h1>
    <p>낮에는 성안 살림을, 밤에는 작전 회의를. 백성을 먹이고 용병을 보내 대륙을 통일하라.</p>
    <div class="acts">
      ${has ? '<button class="btn gold" data-act="continue" data-focus>이어하기</button>' : ''}
      <div class="diff">${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="${ui.diff === k ? 'on' : ''}" data-act="diff" data-d="${k}">${d.name}<small>${k === 'easy' ? '쉬움' : k === 'normal' ? '보통' : '어려움'}</small></button>`).join('')}</div>
      <button class="btn ${has ? 'ghost' : 'gold'}" data-act="start" ${has ? '' : 'data-focus'}>새 게임 시작</button>
      <button class="btn ghost" data-act="help">게임 방법</button>
    </div></div>`, { raw: true, name: 'title' });
  const c = titleScene();
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.drawImage(portrait('knight'), 0, 0, 32, 32, 18, 52, 64, 64);
  x.drawImage(portrait('hamel'), 0, 0, 32, 32, 172, 70, 48, 48);
  $('tscene').appendChild(c);
}

function startGame() {
  st = E.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, ui.diff);
  Object.assign(ui, { tab: 'news', view: 'castle', item: 'wheat', lot: null, sel: null, qty: 1, picked: [] });
  town.actors = []; town.key = '';
  save(); closeModal(); render();
  openModal(`${helpHtml()}<p>1일째 아침, 밀정이 첫 소식을 들고 왔습니다. 행운을 빕니다, 군주님.</p>
    <div class="acts"><button class="btn gold" data-act="close" data-focus>시작하기</button></div>`);
}

// ── 입력 ─────────────────────────────────────────────────────────
function tapTerritory(id) {
  if (!st || ui.anim) return;
  if (st.phase !== 'deploy') { territoryModal(id); return; }
  const picked = st.mercs.filter((m) => ui.picked.includes(m.id));
  if (picked.length) {
    // 고른 용병이 모두 명령 없이 이미 여기 있으면 → 고르기만 해제
    if (picked.every((m) => m.at === id && m.atk == null && m.dest == null)) { ui.picked = []; ui.sel = id; render(); return; }
    let ok = 0, last = null, err = '', far = 0;
    for (const m of picked) { const r = E.order(st, m.id, id); if (r.ok) { ok++; last = r.kind; } else { err = r.msg; far++; } }
    if (!ok) { toast(err); return; }
    if (far) setTimeout(() => toast(`${far}명은 너무 멀어 못 갑니다 (하루에 한 칸)`), 1400);
    ui.picked = []; ui.sel = id;
    save(); render();
    toast(last === 'atk' ? `${ok}명이 ${josa(tname(id), '을', '를')} 치러 출정합니다` : last === 'move' ? `${ok}명이 ${tname(id)}${josa(tname(id), '으로', '로').slice(tname(id).length)} 이동합니다` : `${ok}명 명령 취소`);
    return;
  }
  ui.sel = ui.sel === id ? null : id;
  if (ui.sel != null && st.terr[id].owner === 'P') ui.picked = st.mercs.filter((m) => m.at === id && m.atk == null && m.dest == null).map((m) => m.id);
  render();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const a = b.dataset.act;
  const id = b.dataset.id != null ? +b.dataset.id : null;
  switch (a) {
    case 'tab': ui.tab = b.dataset.tab; render(); break;
    case 'item': ui.item = b.dataset.id; ui.lot = b.dataset.lot != null ? +b.dataset.lot : null; ui.qty = 1; render(); $('deal')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break;
    case 'qty': ui.qty += +b.dataset.d; render(); break;
    case 'buy': buy(ui.qty); break;
    case 'buyMax': buy(Infinity); break;
    case 'sell': act(E.sell(st, ui.item, ui.qty), '팔았습니다'); break;
    case 'sellAll': act(E.sell(st, ui.item, st.inv[ui.item]?.qty || 0), '모두 팔았습니다'); break;
    case 'sellId': act(E.sell(st, b.dataset.id, st.inv[b.dataset.id]?.qty || 0), '모두 팔았습니다'); break;
    case 'hire': { const r = E.buyMerc(st, +b.dataset.i); act(r, r.ok ? `용병 ${r.merc.name} 모집! (${st.market.hired}/${RULES.mercLimit})` : ''); break; }
    case 'hireP': { const r = E.hirePerson(st, +b.dataset.i); act(r, r.ok ? `${JOB[r.person.job].name} ${josa(r.person.name, '이', '가')} 성문으로 들어옵니다` : ''); break; }
    case 'upgrade': { const r = E.upgrade(st, b.dataset.b); act(r, r.ok ? `${BUILDING[b.dataset.b].name} Lv${r.level}!` : ''); break; }
    case 'food': { const d = +b.dataset.d; const r = d > 0 ? E.buyFood(st, d) : E.sellFood(st, -d); act(r, r.ok ? (d > 0 ? `식량 ${r.qty}을 ${r.cost}금에 샀습니다` : `식량 ${r.qty}을 ${r.revenue}금에 팔았습니다`) : ''); break; }
    case 'bpin': { const id = b.dataset.b; ui.tab = 'home'; render(); if (id !== 'keep') toast(`${BUILDING[id].name} · ${BUILDING[id].what}`); break; }
    case 'view': ui.view = ui.view === 'castle' ? 'map' : 'castle'; ui.sel = null; render(); break;
    case 'endTrade': {
      if (ui.dusk) break;
      ui.sel = null; ui.picked = [];
      if (ui.view !== 'castle') { if (act(E.endTrade(st))) toast('용병을 고르고 갈 영지를 누르세요'); break; }
      ui.dusk = performance.now(); // 해가 지고 백성들이 집으로 들어간다
      setTimeout(() => { ui.dusk = 0; ui.view = 'castle'; if (act(E.endTrade(st))) toast('밤 · 작전 회의: 용병을 고르고 갈 영지를 누르세요'); }, 1300);
      break;
    }
    case 'back': st.phase = 'trade'; for (const m of st.mercs) { m.atk = null; m.dest = null; } ui.picked = []; ui.sel = null; ui.view = 'castle'; save(); render(); break;
    case 'pin': tapTerritory(id); break;
    case 'pick': {
      const m = st.mercs.find((x) => x.id === id);
      if (m && (m.atk != null || m.dest != null)) {
        const where = tname(m.atk ?? m.dest);
        E.cancelOrder(st, id); ui.picked = ui.picked.filter((x) => x !== id); save(); render();
        toast(`${m.name}의 ${where} 예약 해제`);
        break;
      }
      ui.picked = ui.picked.includes(id) ? ui.picked.filter((x) => x !== id) : [...ui.picked, id]; render(); break;
    }
    case 'pickAt': ui.picked = st.mercs.filter((m) => m.at === id && m.atk == null && m.dest == null).map((m) => m.id); ui.sel = id; render(); break;
    case 'unpick': ui.picked = []; render(); break;
    case 'clearOrders': for (const m of st.mercs) { m.atk = null; m.dest = null; } save(); render(); break;
    case 'endDeploy': confirmDeploy(); break;
    case 'goBattle': closeModal(); startBattle(); break;
    case 'skip': if (ui.anim) ui.anim.start -= BATTLE_MS; break;
    case 'showReport': resultModal(); break;
    case 'nextTurn': closeModal(); if (act(E.nextTurn(st))) { ui.tab = 'news'; ui.view = 'castle'; ui.lot = null; ui.sel = null; render(); } break;
    case 'close': closeModal(); break;
    case 'showEnd': endModal(); break;
    case 'menu':
      openModal(`<h2>메뉴</h2><p>${esc(DIFFICULTY[st.diff].name)} 난이도 · ${st.turn}일째 · 자동 저장됨</p>
        <div class="acts"><button class="btn ghost" data-act="help">게임 방법</button><button class="btn ghost" data-act="toTitle">첫 화면으로</button><button class="btn gold" data-act="close" data-focus>계속하기</button></div>`);
      break;
    case 'help': openModal(`${helpHtml()}<div class="acts"><button class="btn gold" data-act="${st ? 'close' : 'toTitle'}" data-focus>${st ? '닫기' : '돌아가기'}</button></div>`); break;
    case 'toTitle': save(); titleScreen(); break;
    case 'diff': ui.diff = b.dataset.d; titleScreen(); break;
    case 'start': startGame(); break;
    case 'continue': st = loadSave(); town.actors = []; town.key = ''; closeModal(); ui.picked = []; ui.sel = null; render(); if (st.phase === 'report' || st.phase === 'over') resultModal(); break;
    case 'newGame': clearSave(); st = null; render(); titleScreen(); break;
    default: break;
  }
});

function buy(q) {
  const it = ITEM[ui.item];
  if (ui.lot != null) {
    const lot = st.market.lots[ui.lot];
    const n = Math.min(q, lot.qty, Math.floor(st.gold / lot.price));
    act(E.buyLot(st, ui.lot, n), `${it.name} ${n}개를 샀습니다`);
  } else {
    const n = Math.min(q, st.market.stock[it.id], Math.floor(st.gold / E.buyPrice(st, it.id)));
    act(E.buyGood(st, it.id, n), `${it.name} ${n}개를 샀습니다`);
  }
}

document.addEventListener('input', (e) => {
  if (e.target.id !== 'qty') return;
  ui.qty = +e.target.value;
  const it = ITEM[ui.item];
  const lot = ui.lot != null ? st.market.lots[ui.lot] : null;
  $('qtyo').textContent = `${ui.qty}개`;
  $('buyt').textContent = fmt((lot ? lot.price : E.buyPrice(st, it.id)) * ui.qty);
  $('sellt').textContent = fmt(E.sellPrice(st, it.id) * ui.qty);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal && ui.modal !== 'title') closeModal();
});
addEventListener('resize', () => drawSpark());

// 새 버전이 열려도 진행 상황 유지
window.claude?.hot?.snapshot?.(() => ({ st, ui: { ...ui, modal: null, anim: null } }));
function start(data) {
  if (data && data.st && data.st.v === E.SAVE_VERSION) {
    st = data.st; Object.assign(ui, data.ui || {}, { anim: null, picked: [] });
    render();
    if (st.phase === 'report' || st.phase === 'over') resultModal();
    return;
  }
  render();
  titleScreen();
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
