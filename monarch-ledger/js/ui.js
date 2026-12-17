// 군주의 장부 — 화면. 엔진(engine.js)의 상태를 그리고, 버튼을 엔진 행동으로 잇는다.
import * as E from './engine.js';
import { LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, ITEMS, ITEM, GOODS, EVENT, MERC, MERCHANTS, RUMOR_TOPICS, skillOf } from './data.js';
import { MAP_W, MAP_H, OL, terrain, ownership, settlement, drawUnit, portrait, iconURL, portraitURL, titleScene, spark, slash, puff } from './art.js';

const SAVE_KEY = 'monarch-ledger-save-v3';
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
const ui = { tab: 'market', item: 'wheat', lot: null, qty: 1, sel: null, picked: [], diff: 'normal', modal: null, anim: null };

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
  const ph = [['trade', '거래'], ['deploy', '배치'], ['report', '전투']];
  const cur = st.phase === 'over' ? 'report' : ui.anim ? 'report' : st.phase;
  h.innerHTML = `<div class="brand">군주의 장부</div>
    <span class="stat"><img src="${iconURL('gold')}" alt="">금화 <b>${fmt(st.gold)}</b></span>
    <span class="stat">턴 <b>${st.turn}</b></span>
    <span class="stat">세금 <b>+${E.income(st)}</b></span>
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
  const deploy = st.phase === 'deploy';
  const atkTargets = new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk));
  const picked = st.mercs.filter((m) => ui.picked.includes(m.id));
  p.innerHTML = st.terr.map((t) => {
    const T = TERRITORIES[t.id];
    const K = KINGDOMS[t.owner];
    let cls = 'pin';
    if (ui.sel === t.id) cls += ' sel';
    let tag = `<em>Lv${t.level}</em> ${defLabel(t)}`;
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
      <span>${alive ? `군집 ${n} · ${k === 'P' ? `전투력 ${fmt(E.armyPower(st))}` : '병력 ?'}` : '멸망'}</span></div>`;
  }).join('');
}

// 배치 턴에는 경로 점선이 흐르도록 계속 다시 그린다
let rafId = 0;
function loop(t) {
  rafId = 0;
  if (!st || ui.anim || st.phase !== 'deploy') return;
  renderMap(t);
  rafId = requestAnimationFrame(loop);
}

// ── 그리기 ───────────────────────────────────────────────────────
function render() {
  document.body.classList.toggle('deploying', !!st && st.phase === 'deploy');
  renderHud(); renderMap(); renderPins(); renderRealms();
  const p = $('panel');
  if (!st) p.innerHTML = '';
  else if (st.phase === 'trade') p.innerHTML = panelTrade();
  else if (st.phase === 'deploy') p.innerHTML = panelDeploy();
  else p.innerHTML = panelReport();
  drawSpark();
  if (st && st.phase === 'deploy' && !rafId) rafId = requestAnimationFrame(loop);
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
  const avail = m.hired >= RULES.mercLimit ? 0 : m.mercs.filter((o) => !o.sold).length;
  const held = Object.keys(st.inv).length;
  const g = E.gradeOf(m.rumor.grade);
  const tabs = [['market', '시장', ''], ['rumor', '찌라시', m.rumor.bought ? '' : g.name], ['merc', '용병', avail || ''], ['inv', '창고', held || '']];
  const body = ui.tab === 'market' ? tabMarket() : ui.tab === 'rumor' ? tabRumor() : ui.tab === 'merc' ? tabMerc() : tabInv();
  return `<div class="merchant"><img src="${portraitURL(mer.art)}" alt="${esc(mer.name)}">
      <div><span class="kick">거래 턴 · ${st.turn}턴</span><h2>${esc(mer.name)}</h2><div class="say">${esc(mer.line)}</div></div></div>
    <div class="tabs" role="tablist">${tabs.map(([k, n, c]) => `<button role="tab" aria-selected="${ui.tab === k}" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${n}${c !== '' ? `<span class="dot ${k === 'rumor' ? `g-${m.rumor.grade}` : ''}">${c}</span>` : ''}</button>`).join('')}</div>
    <div class="tabbody">${body}</div>
    <div class="foot"><button class="btn gold wide" data-act="endTrade">턴 종료 ▶ 배치 턴</button></div>`;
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
  return `<p class="note">값은 상인이 파는 값이고, 팔 때는 ${Math.round(RULES.spread * 100)}% 낮게 쳐 줍니다. 투자 결과는 전투가 끝난 뒤 결과창에 나옵니다.</p>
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

function tabRumor() {
  const R = st.market.rumor;
  const g = E.gradeOf(R.grade);
  const book = st.notebook.slice(-8).reverse();
  return `<div class="grade g-${g.id}"><span class="lbl">이번 턴 상인의 찌라시</span><b>${g.name}</b><span class="price"><img src="${iconURL('gold')}" alt="">${fmt(R.price)}</span></div>
    <p class="note">상인은 매 턴 한 등급의 찌라시만 들고 옵니다. <b>한 턴에 한 장</b>만 살 수 있으니 주제를 골라 사세요. 등급이 높을수록 자세하고 정확합니다.</p>
    <div class="rumors">${RUMOR_TOPICS.map((tp) => {
      const mine = R.bought === tp.id;
      return `<div class="rumor ${mine ? 'mine' : ''} ${R.bought && !mine ? 'off' : ''}"><div class="hd"><img src="${iconURL(tp.icon)}" alt=""><b>${tp.name}</b><span class="muted">${tp.what}</span></div>
        <div class="help">${g.name}: ${tp.help[g.id]}</div>
        ${mine ? `<div class="paper">${R.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`
          : `<button class="btn blue small" data-act="rumor" data-topic="${tp.id}" ${R.bought || R.price > st.gold ? 'disabled' : ''}>${R.bought ? '이번 턴엔 더 못 삼' : R.price > st.gold ? '금화 부족' : `금화 ${fmt(R.price)}에 듣기`}</button>`}</div>`;
    }).join('')}</div>
    <h3>찌라시 수첩</h3>
    ${book.length ? `<div class="book">${book.map((n) => {
      const tp = RUMOR_TOPICS.find((x) => x.id === n.topic);
      const res = n.topic !== 'market' ? '' : n.result == null ? ' · <span class="muted">결과 대기</span>' : n.result ? ' · <span class="ok">맞았다</span>' : ' · <span class="no">헛소문</span>';
      return `<div><b>${n.turn}턴 · ${E.gradeOf(n.grade).name} ${tp.name}</b>${res}<br>${n.lines.map(esc).join('<br>')}</div>`;
    }).join('')}</div>` : '<p class="note">아직 들은 찌라시가 없습니다.</p>'}`;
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
    ${o.sold ? '<b class="hired">고용됨</b>' : `<button class="btn ${o.special ? 'gold' : 'blue'} small wide" data-act="hire" data-i="${i}" ${o.price > st.gold || full ? 'disabled' : ''}>금화 ${fmt(o.price)}</button>`}</div>`;
}
function tabMerc() {
  const m = st.market;
  const left = RULES.mercLimit - m.hired;
  return `<div class="hirebar"><span>이번 턴 고용</span><span class="pips">${Array.from({ length: RULES.mercLimit }, (_, i) => `<i class="${i < m.hired ? 'on' : ''}"></i>`).join('')}</span><b>${m.hired}/${RULES.mercLimit}</b></div>
    <p class="note">모든 나라가 한 턴에 <b>${RULES.mercLimit}명</b>까지만 고용합니다. 매물 한 명 한 명이 ${Math.round(RULES.specialChance * 100)}% 확률로 <b>특수 용병</b>입니다. 특수 용병은 비싸지만 고유 기술이 있고, 지도에서 모습이 다릅니다.${left <= 0 ? ' <b>이번 턴 고용을 모두 마쳤습니다.</b>' : ''}</p>
    <div class="mercs">${m.mercs.map(mercCard).join('')}</div>
    <h3>내 용병단 · ${st.mercs.length}명 · 전투력 ${fmt(E.armyPower(st))}</h3>
    <div class="army">${[...st.mercs].sort((a, b) => bySpecial(a.cls, b.cls)).map((u) => chip(u)).join('') || '<p class="note">용병이 없습니다.</p>'}</div>`;
}

function tabInv() {
  const ids = Object.keys(st.inv);
  if (!ids.length) return '<p class="note">창고가 비었습니다. 시장에서 물품을 사거나 정벌로 전리품을 얻으세요.</p>';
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
  if (u.atk != null) return `정벌 → ${tname(u.atk)}`;
  if (u.dest != null) return `이동 → ${tname(u.dest)}`;
  return `주둔 · ${tname(u.at)}`;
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
  if (pv.src < 0) return '정벌할 수 없음';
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
    if (pv.src < 0) extra = '<p class="note">맞닿은 내 군집이 없어 아직 정벌할 수 없습니다.</p>';
    else if (pv.units.length) {
      const pw = pv.pWorst ?? 0;
      extra = `<div class="odds"><div class="vs"><span>공격 ${fmt(pv.a)}</span><span>방어 ${defText(k)}</span></div>
        <div class="bar"><i class="lo" style="width:${(pw * 100).toFixed(0)}%"></i><i class="hi" style="left:${(pw * 100).toFixed(0)}%;width:${((pv.pBest - pw) * 100).toFixed(0)}%"></i><span>${oddsText(pv)}</span></div>
        <div class="note">공격 = ${esc(tname(pv.src))}의 기본 공격 ${pv.base} + 정벌대 ${fmt(pv.a - pv.base)} (${pv.units.length}명, 맨몸 ${fmt(pv.raw)}${pv.a - pv.base > pv.raw + 0.5 ? ` → 기술로 +${fmt(pv.a - pv.base - pv.raw)}` : ''})${pv.wall ? ` · 성벽 −${Math.round(pv.wall * 100)}%` : ''}${pv.fear ? ` · 적 주둔 병력 −${Math.round(pv.fear * 100)}%` : ''}. 지면 정벌대 전원 전사${pv.units.some((u) => E.survives(u)) ? ' (비행 퇴각·불굴은 생존)' : ''}.</div>
        <div class="squad"><span class="muted">정벌대 — 누르면 빠집니다</span><div class="army">${pv.units.map((u) => chip(u, true)).join('')}</div></div></div>`;
    } else if (st.phase === 'deploy') extra = '<p class="note">용병을 고른 뒤 이 군집을 누르면 정벌대가 됩니다.</p>';
    extra += `<p class="note">전리품: ${esc(TERRITORIES[id].loot.map((x) => ITEM[x].name).join(', '))}${cap && RIVALS.includes(t.owner) ? ' + 적국의 왕관 (수도를 빼앗으면 그 나라는 멸망)' : ''}</p>`;
  }
  if (t.owner !== 'P' && t.owner !== 'N' && k.kind === 'hidden') extra += '<p class="warn">! 적 주둔 병력은 보이지 않습니다. \'적국 동향\' 찌라시로 알아낼 수 있습니다.</p>';
  const plans = st.intel.turn === st.turn ? st.intel.plans.filter((p) => p.target === id) : [];
  return `<div class="tcard" style="--k:${KINGDOMS[t.owner].color}"><h2>${esc(T.name)}</h2>
    <div class="muted">${esc(kname(t.owner))} · 레벨 ${t.level}${cap ? ' · 수도' : ''}</div>
    <div class="info"><div>턴당 세금<b>${L.income}</b></div><div>기본 방어<b>${fmt(k.base)}</b></div><div>기본 공격<b>${L.atk}</b></div><div>주둔 병력<b>${gText}</b></div></div>
    ${plans.map((p) => `<p class="warn">! 찌라시: ${esc(KINGDOMS[p.k].short)} 군대가 이곳을 노립니다</p>`).join('')}
    ${extra}</div>`;
}

function panelDeploy() {
  const picked = st.mercs.filter((m) => ui.picked.includes(m.id));
  const groups = {};
  for (const m of st.mercs) (groups[m.at] ||= []).push(m);
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const moves = st.mercs.filter((m) => m.dest != null);
  const pickBar = picked.length
    ? `<div class="pickbar"><span><b>${picked.length}명</b> 고름 · 전투력 ${fmt(picked.reduce((s, m) => s + m.power, 0))}<small>지도에서 갈 곳을 누르세요 — 내 군집은 이동, 적 군집은 정벌</small></span><button class="btn ghost small" data-act="unpick">해제</button></div>`
    : '<p class="guide"><b>①</b> 용병을 고르거나 지도에서 내 군집을 누르고 <b>②</b> <b>맞닿은</b> 군집을 누르면 예상 경로가 뜹니다. 한 턴에 한 칸. 이미 예약한 용병을 다시 누르면 예약이 풀립니다.</p>';
  const plans = st.intel.turn === st.turn ? st.intel.plans : [];
  return `<div class="phase-h"><span class="kick">배치 턴 · ${st.turn}턴</span><h2>군대를 보내라</h2></div>${pickBar}
    ${plans.map((p) => `<p class="warn">! 찌라시: ${esc(KINGDOMS[p.k].short)} 군대가 ${esc(tname(p.target))}${st.terr[p.target].owner === 'P' ? '(우리 땅)' : ''}을(를) 노립니다</p>`).join('')}
    ${ui.sel != null ? territoryCard(ui.sel) : ''}
    <h3>내 용병 (있는 곳별)</h3>
    ${Object.entries(groups).map(([at, ms]) => `<div class="grp"><div class="gh"><span>${esc(tname(+at))} · ${ms.length}명</span><button class="btn ghost small" data-act="pickAt" data-id="${at}">남은 용병 고르기</button></div>
      <div class="army">${[...ms].sort((a, b) => bySpecial(a.cls, b.cls)).map((u) => chip(u, true)).join('')}</div></div>`).join('') || '<p class="note">용병이 없습니다. 기본 방어력만으로 지킵니다.</p>'}
    ${st.mercs.some((m) => m.fresh) ? '<p class="note"><b>신병</b>은 상인이 데려다주므로 이번 배치 때 내 군집 어디로든 보낼 수 있습니다 (정벌은 맞닿은 곳만).</p>' : ''}
    <h3>이번 턴 명령</h3><div class="orders">
    ${atk.map((T) => { const pv = E.attackPreview(st, T); return `<div class="a"><span>⚔ 정벌 → ${esc(tname(T))} (${pv.units.length}명)</span><span>${oddsText(pv)}</span></div>`; }).join('')}
    ${moves.length ? `<div class="m"><span>➜ 이동 ${moves.length}명</span><span>${[...new Set(moves.map((m) => tname(m.dest)))].map(esc).join(', ')}</span></div>` : ''}
    ${E.ownedBy(st, 'P').map((t) => `<div class="d"><span>방어 · ${esc(tname(t.id))}</span><span>${fmt(E.defensePower(st, t.id))}</span></div>`).join('')}</div>
    <div class="foot"><button class="btn ghost small" data-act="back">← 거래</button><button class="btn ghost small" data-act="clearOrders" ${atk.length || moves.length ? '' : 'disabled'}>명령 취소</button>
    <button class="btn gold" data-act="endDeploy">턴 종료 ▶ 전투</button></div>`;
}

// ── 결과 ─────────────────────────────────────────────────────────
function battleHtml(b) {
  const T = tname(b.target);
  const mineA = b.att === 'P', mineD = b.def === 'P';
  let title, good;
  if (mineA) { title = `${T} 정벌 ${b.win ? '성공' : '실패'}`; good = b.win; }
  else if (mineD) { title = `${KINGDOMS[b.att].short}의 ${T} 침공 — ${b.win ? '함락당함' : '막아냄'}`; good = !b.win; }
  else { title = `${KINGDOMS[b.att].short} → ${T}(${KINGDOMS[b.def].short}) ${b.win ? '점령' : '격퇴'}`; good = null; }
  const res = good == null ? `<span class="res n" style="--c:${KINGDOMS[b.att].dark}">소식</span>` : `<span class="res ${good ? 'w' : 'l'}">${good ? '승리' : '패배'}</span>`;
  const dead = (b.dead.length ? `<small class="no">전사: ${b.dead.map((d) => esc(d.name)).join(', ')}</small>` : '') + (b.saved && b.saved.length ? `<small class="ok">살아 돌아옴: ${b.saved.map((d) => esc(d.name)).join(', ')}</small>` : '');
  const sk = [...(b.atkSkills || []).map((k) => [b.att, k]), ...(b.defSkills || []).map((k) => [b.def, k])].filter(([o]) => o === 'P' || mineA || mineD);
  const skl = sk.length ? `<small class="sks">${sk.map(([o, k]) => `<span class="sk ${o === 'P' ? '' : 'foe'}">${esc(KINGDOMS[o].short)} ${esc(SKILL_NAME(k))}</span>`).join('')}</small>` : '';
  const loot = b.loot.length ? `<div>${b.loot.map((l) => `<span class="loot"><img src="${itemIcon(ITEM[l.id])}" alt="">${esc(ITEM[l.id].name)} ×${l.qty}</span>`).join('')}</div>` : '';
  const garr = mineA ? ` (적 주둔 ${fmt(b.gar)})` : '';
  return `<div class="battle">${res}<div>${esc(title)}<small>공격 ${fmt(b.a)} 대 방어 ${fmt(b.d)}${garr} · 확률 ${pct(b.p)}</small>${skl}${dead}${loot}</div></div>`;
}

function battlesHtml() {
  const r = st.report;
  const mine = r.battles.filter((b) => b.att === 'P' || b.def === 'P');
  const other = r.battles.filter((b) => b.att !== 'P' && b.def !== 'P');
  return `${mine.length ? mine.map(battleHtml).join('') : '<p>이번 턴은 우리 땅에서 싸움이 없었습니다.</p>'}
    ${r.destroyed.length ? `<p class="big">${r.destroyed.map((k) => `${esc(kname(k))} 멸망!`).join(' ')}</p>` : ''}
    ${other.length ? `<h3>다른 나라 소식</h3>${other.map(battleHtml).join('')}` : ''}
    ${st.result ? '' : `<p>세금 <b class="goldt">+${fmt(r.income)}</b>골드가 들어왔습니다.</p>`}`;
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
    ${R && R.bought === 'market' ? `<p class="paper sm">${R.truth ? '<span class="ok">찌라시가 맞았다!</span>' : '<span class="no">찌라시는 헛소문이었다</span>'}<br>${R.lines.map(esc).join('<br>')}</p>` : ''}
    <h3>창고 평가액</h3>
    <p class="big">${fmt(n.holdBefore)} → ${fmt(n.holdAfter)} <span class="${dv >= 0 ? 'ok' : 'no'}">(${dv >= 0 ? '+' : '−'}${fmt(Math.abs(dv))})</span></p>
    <div class="scroll"><table class="tbl"><tr><th>품목</th><th>전</th><th>후</th><th>변동</th><th>보유</th></tr>${rows}</table></div>`;
}

function panelReport() {
  if (st.phase === 'over') {
    return `<h2>${st.result === 'win' ? '대륙 통일!' : '왕국 함락'}</h2>${battlesHtml()}
      <div class="foot"><button class="btn ghost" data-act="showEnd">전적 보기</button><button class="btn gold" data-act="newGame">새 게임</button></div>`;
  }
  return `<h2>${st.turn}턴 결과</h2>${battlesHtml()}
    <div class="foot"><button class="btn ghost" data-act="showReport">결과창 다시 보기</button><button class="btn gold" data-act="nextTurn">다음 거래 턴 →</button></div>`;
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
  openModal(`<div class="rhead"><span class="kick">${st.turn}턴 결과</span><h2>${over ? (st.result === 'win' ? '대륙 통일!' : '왕국 함락') : wins && !losses ? '승전보!' : losses && !wins ? '뼈아픈 패배' : wins || losses ? '승패가 엇갈렸다' : '조용한 하루'}</h2>
    <div class="worth">재산 ${fmt(r.worthBefore)} → <b>${fmt(r.worthAfter)}</b> <span class="${r.worthAfter >= r.worthBefore ? 'ok' : 'no'}">(${r.worthAfter >= r.worthBefore ? '+' : '−'}${fmt(Math.abs(r.worthAfter - r.worthBefore))})</span></div></div>
    <div class="cols"><section><h3 class="sec">전투</h3>${battlesHtml()}</section><section><h3 class="sec">투자</h3>${marketHtml()}</section></div>
    <div class="acts"><button class="btn gold" data-act="${over ? 'showEnd' : 'nextTurn'}" data-focus>${over ? '결과 보기' : '다음 거래 턴 →'}</button>
    <button class="btn ghost" data-act="close">지도 보기</button></div>`, { name: 'report', wide: true });
}

function endModal() {
  const win = st.result === 'win';
  const s = st.stats;
  openModal(`<h2>${win ? '대륙 통일!' : '은사자성이 함락되었다'}</h2>
    <p>${win ? `${st.turn}턴 만에 세 적국을 모두 무너뜨렸습니다. 대륙은 이제 은빛 사자의 깃발 아래 있습니다.` : `${st.turn}턴째, 수도를 잃고 왕국이 무너졌습니다. 다음에는 '적국 동향' 찌라시로 적의 움직임을 살펴보세요.`}</p>
    <table class="tbl">
      <tr><td>난이도</td><td>${esc(DIFFICULTY[st.diff].name)}</td></tr>
      <tr><td>정벌한 군집</td><td>${s.conquered}</td></tr>
      <tr><td>잃은 군집</td><td>${s.lostTerr}</td></tr>
      <tr><td>전사한 용병</td><td>${s.mercsLost}명</td></tr>
      <tr><td>투자 실현 손익 (전리품 제외)</td><td>${fmt(s.tradePL - s.lootSold)}</td></tr>
      <tr><td>전리품 판매</td><td>${fmt(s.lootSold)}</td></tr>
      <tr><td>찌라시</td><td>${s.rumors}장 (${fmt(s.rumorGold)}골드)</td></tr>
      <tr><td>최종 재산</td><td>${fmt(E.netWorth(st))}</td></tr>
    </table>
    <div class="acts"><button class="btn gold" data-act="newGame" data-focus>새 게임</button><button class="btn ghost" data-act="close">지도 보기</button></div>`, { name: 'end' });
}

function confirmDeploy() {
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const warn = [];
  for (const T of atk) {
    const pv = E.attackPreview(st, T);
    if (pv.pWorst == null) warn.push(`${tname(T)}의 적 병력을 모릅니다. 숨은 병력이 많으면 정벌대가 전멸할 수 있습니다.`);
    else if (pv.pWorst < 0.5) warn.push(`${tname(T)} 정벌 성공 확률이 ${pct(pv.pWorst)}까지 낮을 수 있습니다.`);
  }
  const capLeft = st.mercs.filter((m) => E.placeOf(m) === E.PLAYER_CAPITAL && m.atk == null).length;
  if (!capLeft) warn.push('수도 은사자성에 남는 용병이 없습니다. 수도를 잃으면 패배합니다.');
  openModal(`<h2>턴을 마칠까요?</h2>
    <p class="muted">적국도 같은 규칙으로 배치를 마치고, 10초 동안 전투가 벌어집니다.</p>
    ${atk.length ? atk.map((T) => { const pv = E.attackPreview(st, T); return `<p>⚔ ${esc(tname(T))} 정벌: ${pv.units.length}명, ${oddsText(pv)}</p>`; }).join('') : '<p>이번 턴은 정벌 없이 지키기만 합니다.</p>'}
    ${warn.map((w) => `<p class="warn">! ${esc(w)}</p>`).join('')}
    <div class="acts"><button class="btn gold" data-act="goBattle" data-focus>전투 시작</button><button class="btn ghost" data-act="close">돌아가기</button></div>`, { name: 'confirm' });
}

function territoryModal(id) {
  openModal(`${territoryCard(id)}<p class="note">정벌과 이동은 거래 턴을 마친 뒤 배치 턴에서 정합니다.</p>
    <div class="acts"><button class="btn ghost" data-act="close" data-focus>닫기</button></div>`);
}

function helpHtml() {
  return `<h2>게임 방법</h2>
  <ol class="help">
    <li>한 턴은 <b>거래 턴 → 배치 턴 → 전투(10초) → 결과</b> 순서입니다. 거래와 배치는 [턴 종료]로 넘깁니다.</li>
    <li><b>거래 턴</b>: 밀·포도주·양모, 철광석·목재·소금을 사고팔고, 가끔 들어오는 보석·공예품도 삽니다. 용병을 고용하고 전리품을 팝니다. 투자 결과는 전투 뒤 결과창에서 확인합니다.</li>
    <li><b>찌라시</b>: 상인이 매 턴 <b>하급·중급·상급·특급</b> 중 한 등급을 가져옵니다. 한 턴에 한 장, 주제를 골라 삽니다.
      <br>· 시장 소문 — 다음 시세를 움직일 사건을 돌려 말합니다 (추리 필요)
      <br>· 적국 동향 — <b>보이지 않는 적 주둔 병력</b>과 침공 계획
      <br>· 용병 소식 — 다음 턴에 올 용병 (전설 용병이 오면 돈을 모아 두세요)</li>
    <li><b>적의 병력은 보이지 않습니다.</b> 레벨이 낮아 보여도 용병이 잔뜩 숨어 있을 수 있습니다.</li>
    <li><b>용병</b>: 모든 나라가 한 턴에 <b>3명</b>까지만 고용합니다. 매물마다 20% 확률로 <b>특수 용병</b>(비싸지만 기술 보유, 지도에서 모습이 다름)이 나옵니다. 예: 드워프 '철벽' 방어 +50%, 엘프 '일제 사격' 3명 이상 정벌 시 +50%, 기사 '지휘' 동료 +15%.</li>
    <li><b>배치 턴</b>: 용병을 고르고(지도에서 내 군집을 누르면 그곳 용병이 골라집니다) <b>맞닿은</b> 군집을 누르면 예상 경로가 뜹니다. <b>한 턴에 한 칸</b>. 내 군집이면 이동, 적 군집이면 정벌입니다. 예약한 용병을 다시 누르면 예약이 풀려 승률 변화를 볼 수 있습니다. 신병은 첫 배치 때 내 군집 어디로든 갈 수 있습니다.</li>
    <li>정벌에 성공한 용병은 그 군집에 머물러 다음 턴 그곳에서 시작합니다.</li>
    <li>공격력 = 목표와 맞닿은 내 군집의 기본 공격력 + 정벌대 · 방어력 = 기본 방어력 + 주둔 병력. 정벌에 지면 정벌대 전원, 방어에 지면 주둔 용병 전원이 죽습니다.</li>
    <li>정벌에 성공하면 그 땅의 세금이 매 턴 들어오고 <b>전리품</b>(팔기만 가능, 시세 변동)을 얻습니다.</li>
    <li>세 적국의 수도를 모두 빼앗으면 승리, 수도 <b>은사자성</b>을 잃으면 패배입니다.</li>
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
  $('panel').innerHTML = `<div class="phase-h"><span class="kick">전투 · ${st.turn}턴</span><h2>전투가 벌어지고 있다</h2></div>
    <p class="muted">우리 군대와 적국 군대가 동시에 움직입니다. 지도에서 전투를 지켜보세요.</p>
    <div class="orders">${fx.map((f) => { const b = f.b; return `<div class="${b.att === 'P' ? 'a' : b.def === 'P' ? 'd' : 'm'}"><span>${esc(KINGDOMS[b.att].short)} → ${esc(tname(b.target))}</span><span>${b.nAtt}명 대 ${b.nDef}명</span></div>`; }).join('') || '<div class="d"><span>이번 턴은 전투가 없습니다</span><span></span></div>'}</div>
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
      el.textContent = b.att === 'P' ? (b.win ? '함락!' : '전멸') : b.def === 'P' ? (b.win ? '빼앗김' : '방어!') : (b.win ? '점령' : '격퇴');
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
    <p>상인과 거래하고, 찌라시를 읽고, 용병을 보내 대륙을 통일하라.</p>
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
  Object.assign(ui, { tab: 'market', item: 'wheat', lot: null, sel: null, qty: 1, picked: [] });
  save(); closeModal(); render();
  openModal(`${helpHtml()}<p>첫 상인이 성문 앞에 도착했습니다. 행운을 빕니다, 군주님.</p>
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
    if (far) setTimeout(() => toast(`${far}명은 너무 멀어 못 갑니다 (한 턴에 한 칸)`), 1400);
    ui.picked = []; ui.sel = id;
    save(); render();
    toast(last === 'atk' ? `${ok}명이 ${josa(tname(id), '을', '를')} 정벌하러 갑니다` : last === 'move' ? `${ok}명이 ${tname(id)}${josa(tname(id), '으로', '로').slice(tname(id).length)} 이동합니다` : `${ok}명 명령 취소`);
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
    case 'rumor': act(E.buyRumor(st, b.dataset.topic), '찌라시를 샀습니다'); break;
    case 'hire': { const r = E.buyMerc(st, +b.dataset.i); act(r, r.ok ? `${r.merc.name} 고용! (${st.market.hired}/${RULES.mercLimit})` : ''); break; }
    case 'endTrade': ui.sel = null; ui.picked = []; if (act(E.endTrade(st))) toast('용병을 고르고 갈 군집을 누르세요'); break;
    case 'back': st.phase = 'trade'; for (const m of st.mercs) { m.atk = null; m.dest = null; } ui.picked = []; ui.sel = null; save(); render(); break;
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
    case 'nextTurn': closeModal(); if (act(E.nextTurn(st))) { ui.tab = 'market'; ui.lot = null; ui.sel = null; render(); } break;
    case 'close': closeModal(); break;
    case 'showEnd': endModal(); break;
    case 'menu':
      openModal(`<h2>메뉴</h2><p>${esc(DIFFICULTY[st.diff].name)} 난이도 · ${st.turn}턴 · 자동 저장됨</p>
        <div class="acts"><button class="btn ghost" data-act="help">게임 방법</button><button class="btn ghost" data-act="toTitle">첫 화면으로</button><button class="btn gold" data-act="close" data-focus>계속하기</button></div>`);
      break;
    case 'help': openModal(`${helpHtml()}<div class="acts"><button class="btn gold" data-act="${st ? 'close' : 'toTitle'}" data-focus>${st ? '닫기' : '돌아가기'}</button></div>`); break;
    case 'toTitle': save(); titleScreen(); break;
    case 'diff': ui.diff = b.dataset.d; titleScreen(); break;
    case 'start': startGame(); break;
    case 'continue': st = loadSave(); closeModal(); ui.picked = []; ui.sel = null; render(); if (st.phase === 'report' || st.phase === 'over') resultModal(); break;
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
