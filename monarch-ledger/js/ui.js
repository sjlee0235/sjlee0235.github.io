// 군주의 장부 — 화면. 엔진(engine.js)의 상태를 그리고, 버튼을 엔진 행동으로 잇는다.
import * as E from './engine.js';
import { LEVELS, RULES, DIFFICULTY, KINGDOMS, RIVALS, TERRITORIES, ITEMS, ITEM, GOODS, EVENT, SOURCES, MERC, MERCHANTS } from './data.js';
import { MAP_W, MAP_H, terrain, ownership, settlement, iconURL, mercURL, merchantURL, bust, mercLook, merchantLook } from './art.js';

const SAVE_KEY = 'monarch-ledger-save-v1';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
const sign = (n, d = 0) => { const v = +n.toFixed(d); return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d); };
const tname = (id) => TERRITORIES[id].name;
const kname = (k) => KINGDOMS[k].name;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c - 0xac00) % 28 > 0 ? a : b); };

let st = null;
const ui = { tab: 'market', item: 'wheat', lot: null, qty: 1, sel: null, diff: 'normal', modal: null };

// ── 저장 ─────────────────────────────────────────────────────────
function save() {
  try { if (st) localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch { /* 저장 불가 환경 */ }
}
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && s.v === E.SAVE_VERSION) return s;
  } catch { /* 무시 */ }
  return null;
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* 무시 */ } }

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1800);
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
  const ph = [['trade', '① 거래'], ['deploy', '② 배치'], ['report', '③ 결과']];
  h.innerHTML = `<div class="brand">군주의 장부</div>
    <span class="stat"><img src="${iconURL('gold')}" alt="">금화 <b>${fmt(st.gold)}</b></span>
    <span class="stat">턴 <b>${st.turn}</b></span>
    <span class="stat">세금 <b>+${E.income(st)}</b></span>
    <span class="stat"><img src="${iconURL('sword')}" alt="">전투력 <b>${fmt(E.armyPower(st))}</b></span>
    <span class="steps">${ph.map(([k, n]) => `<span class="${st.phase === k ? 'on' : ''}">${n}</span>`).join('')}</span>
    <button class="btn plain small menu" data-act="menu">메뉴</button>`;
}

// ── 지도 ─────────────────────────────────────────────────────────
const mapc = $('mapc');
const mctx = mapc.getContext('2d');
let ownCache = { key: '', c: null };
function defShown(t) { return Math.round(E.defensePower(st, t.id)); }

function renderMap() {
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(terrain(), 0, 0);
  const terr = st ? st.terr : TERRITORIES.map((t) => ({ id: t.id, owner: t.owner, level: t.level }));
  const key = terr.map((t) => t.owner).join('');
  if (ownCache.key !== key) ownCache = { key, c: ownership(terr) };
  mctx.drawImage(ownCache.c, 0, 0);
  // 정벌 화살표
  if (st && st.phase === 'deploy') {
    const targets = new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk));
    for (const T of targets) {
      const src = E.attackSource(st, 'P', T);
      if (src < 0) continue;
      const A = TERRITORIES[src], B = TERRITORIES[T];
      const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y));
      for (let i = 4; i <= n - 4; i++) {
        const x = Math.round(A.x + ((B.x - A.x) * i) / n), y = Math.round(A.y + ((B.y - A.y) * i) / n);
        mctx.fillStyle = i % 4 < 2 ? '#ff4a2a' : '#1a1320';
        mctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }
  const order = [...terr].sort((a, b) => TERRITORIES[a.id].y - TERRITORIES[b.id].y);
  for (const t of order) settlement(mctx, TERRITORIES[t.id].x, TERRITORIES[t.id].y, t.level, t.owner);
  if (ui.sel != null && st) {
    const T = TERRITORIES[ui.sel];
    mctx.strokeStyle = '#f2cd55'; mctx.lineWidth = 1;
    mctx.strokeRect(T.x - 11.5, T.y - 15.5, 23, 23);
  }
  renderPins();
}

function renderPins() {
  const p = $('pins');
  if (!st) { p.innerHTML = ''; return; }
  const deploy = st.phase === 'deploy';
  const atkTargets = new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk));
  p.innerHTML = st.terr.map((t) => {
    const T = TERRITORIES[t.id];
    const K = KINGDOMS[t.owner];
    let cls = 'pin';
    if (ui.sel === t.id) cls += ' sel';
    let tag = `Lv${t.level} <i>${defShown(t)}</i>`;
    if (deploy && atkTargets.has(t.id)) {
      cls += ' attack';
      tag = `정벌 <i>${Math.round(E.attackPreview(st, t.id).p * 100)}%</i>`;
    } else if (deploy && t.owner !== 'P' && E.attackSource(st, 'P', t.id) >= 0) cls += ' target';
    const style = `left:${(T.x / MAP_W) * 100}%;top:${((T.y + 5) / MAP_H) * 100}%`;
    return `<button class="${cls}" style="${style}" data-act="pin" data-id="${t.id}" aria-label="${esc(T.name)}, ${esc(K.name)}, 레벨 ${t.level}, 방어력 ${defShown(t)}">
      <span class="hit"></span><span class="tag" style="border-color:${K.dark}">${tag}</span><span class="nm">${esc(T.name)}</span></button>`;
  }).join('');
}

function renderRealms() {
  const r = $('realms');
  if (!st) { r.innerHTML = ''; return; }
  r.innerHTML = ['P', ...RIVALS].map((k) => {
    const K = KINGDOMS[k];
    const alive = E.kingdomAlive(st, k);
    const n = E.ownedBy(st, k).length;
    const pw = k === 'P' ? E.armyPower(st) : E.aiPower(st, k);
    return `<div class="realm ${alive ? '' : 'dead'}" style="--c:${K.color}"><b>${esc(K.short)}${k === 'P' ? ' (나)' : ''}</b>
      ${alive ? `군집 ${n} · 병력 ${fmt(pw)}` : '멸망'}</div>`;
  }).join('');
}

// ── 패널 ─────────────────────────────────────────────────────────
function render() {
  document.body.classList.toggle('deploying', !!st && st.phase === 'deploy');
  renderHud(); renderMap(); renderRealms();
  const p = $('panel');
  if (!st) { p.innerHTML = ''; return; }
  if (st.phase === 'trade') p.innerHTML = panelTrade();
  else if (st.phase === 'deploy') p.innerHTML = panelDeploy();
  else p.innerHTML = panelReport();
  drawSpark();
}

function chg(id) {
  const h = st.hist[id] || [];
  if (h.length < 2) return '<span class="chg">처음 시세</span>';
  const c = (h[h.length - 1] / h[h.length - 2] - 1) * 100;
  return `<span class="chg ${c > 0.5 ? 'up' : c < -0.5 ? 'down' : ''}">${c > 0.5 ? '▲' : c < -0.5 ? '▼' : '—'} ${Math.abs(c).toFixed(0)}%</span>`;
}
const catCls = (it) => (it.loot ? 'loot' : it.special ? 'gem' : '');
const itemIcon = (it) => iconURL(it.icon, it.tint);

function panelTrade() {
  const m = st.market;
  const mer = MERCHANTS.find((x) => x.id === m.merchant);
  const unheard = m.rumors.filter((r) => !r.bought).length;
  const avail = m.mercs.filter((o) => !o.sold).length;
  const held = Object.keys(st.inv).length;
  const tabs = [['market', '시장'], ['rumor', '찌라시', unheard], ['merc', '용병', avail], ['inv', '창고', held]];
  let body = '';
  if (ui.tab === 'market') body = tabMarket();
  else if (ui.tab === 'rumor') body = tabRumor();
  else if (ui.tab === 'merc') body = tabMerc();
  else body = tabInv();
  return `<div class="merchant"><img src="${merchantURL(mer.id)}" alt="${esc(mer.name)}">
      <div><h2>${esc(mer.name)}</h2><div class="say">${esc(mer.line)}</div></div></div>
    <div class="tabs" role="tablist">${tabs.map(([k, n, c]) => `<button role="tab" aria-selected="${ui.tab === k}" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${n}${c ? `<span class="dot">${c}</span>` : ''}</button>`).join('')}</div>
    ${body}
    <div class="foot"><button class="btn gold" data-act="endTrade">거래 마치고 배치하기 →</button></div>`;
}

function itemRow(it, opts = {}) {
  const sel = opts.lot != null ? ui.lot === opts.lot : ui.lot == null && ui.item === it.id;
  const h = st.inv[it.id];
  const sub = [];
  if (opts.stock != null) sub.push(`재고 ${opts.stock}`);
  if (opts.lotQty != null) sub.push(`남은 매물 ${opts.lotQty}`);
  if (h) sub.push(`보유 ${h.qty}`);
  const price = opts.lotPrice != null ? `${fmt(opts.lotPrice)}` : it.loot || opts.sellOnly ? `팔 때 ${fmt(E.sellPrice(st, it.id))}` : `${fmt(E.buyPrice(st, it.id))}`;
  return `<button class="row ${sel ? 'on' : ''}" data-act="item" data-id="${it.id}" ${opts.lot != null ? `data-lot="${opts.lot}"` : ''}>
    <img src="${itemIcon(it)}" alt=""><span><span class="nm">${esc(it.name)}</span><span class="cat ${catCls(it)}">${it.cat}</span>
    <span class="sub"><br>${sub.join(' · ') || '&nbsp;'}</span></span>
    <span class="pr">${price}<br>${chg(it.id)}</span></button>`;
}

function tabMarket() {
  const m = st.market;
  const heldExtra = Object.keys(st.inv).map((id) => ITEM[id]).filter((it) => it.special || it.loot);
  return `<p class="note">값은 상인이 파는 값입니다. 팔 때는 ${Math.round(RULES.spread * 100)}% 낮게 쳐 줍니다. 투자 결과는 정벌이 끝난 다음 턴에 나옵니다.</p>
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
  const maxBuy = canBuy ? Math.min(lot ? lot.qty : st.market.stock[it.id], Math.floor(st.gold / bp)) : 0;
  const maxSell = h ? h.qty : 0;
  const max = Math.max(1, maxBuy, maxSell);
  ui.qty = Math.min(Math.max(1, ui.qty), max);
  const avg = h ? h.cost / h.qty : 0;
  const pl = h ? sp * h.qty - h.cost : 0;
  return `<div class="deal" id="deal">
    <div class="top"><img src="${itemIcon(it)}" alt=""><div><b>${esc(it.name)}</b> <span class="cat ${catCls(it)}">${it.cat}</span>
      <div class="muted">${canBuy ? `사는 값 ${fmt(bp)} · ` : ''}파는 값 ${fmt(sp)}${h ? ` · 보유 ${h.qty}개 (평균 ${fmt(avg)}, 평가 ${pl >= 0 ? '+' : '−'}${fmt(Math.abs(pl))})` : ''}</div></div></div>
    <canvas class="spark" id="spark" width="300" height="56" aria-label="최근 시세 흐름"></canvas>
    ${it.loot ? '<p class="note">전리품은 상인에게 팔기만 할 수 있습니다. 시세가 오를 때 파세요.</p>' : ''}
    <div class="qty"><button class="btn plain small" data-act="qty" data-d="-10">−10</button><button class="btn plain small" data-act="qty" data-d="-1">−</button>
      <input type="range" id="qty" min="1" max="${max}" value="${ui.qty}" aria-label="수량"><output id="qtyo">${ui.qty}개</output>
      <button class="btn plain small" data-act="qty" data-d="1">+</button><button class="btn plain small" data-act="qty" data-d="10">+10</button></div>
    <div class="acts">
      <button class="btn blue" data-act="buy" ${maxBuy < 1 ? 'disabled' : ''}>사기 <span id="buyt">${fmt(bp * ui.qty)}</span></button>
      <button class="btn" data-act="sell" ${maxSell < 1 ? 'disabled' : ''}>팔기 <span id="sellt">${fmt(sp * ui.qty)}</span></button>
      <button class="btn plain small" data-act="buyMax" ${maxBuy < 1 ? 'disabled' : ''}>살 수 있는 만큼 (${maxBuy})</button>
      <button class="btn plain small" data-act="sellAll" ${maxSell < 1 ? 'disabled' : ''}>전부 팔기 (${maxSell})</button>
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
  x.fillStyle = '#c9ad78';
  for (let i = 0; i < w; i += 4) x.fillRect(i, Math.round(Y(it.base)), 2, 1);
  const step = h.length > 1 ? (w - 16) / (h.length - 1) : 0;
  x.fillStyle = '#7d2a1e';
  for (let i = 1; i < h.length; i++) {
    const x0 = 8 + step * (i - 1), y0 = Y(h[i - 1]), x1 = 8 + step * i, y1 = Y(h[i]);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2));
    for (let j = 0; j <= n; j++) x.fillRect(Math.round(x0 + ((x1 - x0) * j) / n) - 1, Math.round(y0 + ((y1 - y0) * j) / n) - 1, 3, 3);
  }
  h.forEach((v, i) => { x.fillStyle = i === h.length - 1 ? '#c4503c' : '#2a1c12'; x.fillRect(Math.round(8 + step * i) - 2, Math.round(Y(v)) - 2, 5, 5); });
  x.fillStyle = '#6a4e34'; x.font = '13px Galmuri11, monospace';
  x.fillText('기준가', 4, Math.max(12, Math.round(Y(it.base)) - 3));
}

function tabRumor() {
  const m = st.market;
  const book = st.notebook.slice(-8).reverse();
  return `<p class="note">찌라시는 앞일을 돌려 말합니다. 어떤 품목 값이 오르거나 내릴지 스스로 추리하세요. 값이 비싼 출처일수록 맞을 때가 많고, 가끔은 전쟁 소문도 섞여 있습니다.</p>
    <div class="rumors">${m.rumors.map((r, i) => {
      const s = SOURCES.find((x) => x.id === r.src);
      const t = s.trust > 0.9 ? 't3' : s.trust > 0.7 ? 't2' : 't1';
      return `<div class="rumor"><div class="hd"><b>${esc(s.name)}</b><span class="trust ${t}">믿을 만함: ${s.trustLabel}</span></div>
        ${r.bought ? `<div class="paper">${esc(r.text)}</div>` : `<button class="btn blue small" data-act="rumor" data-i="${i}">금화 ${r.price}에 듣기</button>`}</div>`;
    }).join('')}</div>
    <h3>찌라시 수첩</h3>
    ${book.length ? `<div class="book">${book.map((n) => {
      const s = SOURCES.find((x) => x.id === n.src);
      const res = n.result == null ? '<span class="muted">결과 대기</span>' : n.result ? '<span class="ok">맞았다</span>' : '<span class="no">헛소문</span>';
      return `<div>턴 ${n.turn} · ${esc(s.name)} · ${res}<br>${esc(n.text)}</div>`;
    }).join('')}</div>` : '<p class="note">아직 들은 찌라시가 없습니다.</p>'}`;
}

function tabMerc() {
  const m = st.market;
  return `<p class="note">용병 값은 매번 다릅니다. <b>전투력 1당 값</b>을 비교해 싸게 사세요 (평균 약 ${RULES.mercPPP}골드). 정벌에 실패하면 나간 용병은 모두 전사합니다.</p>
    <div class="mercs">${m.mercs.map((o, i) => {
      const c = MERC[o.cls];
      return `<div class="card ${o.sold ? 'sold' : ''}"><img src="${mercURL(o.cls)}" alt="">
        <div>${esc(c.name)}<br><span class="muted">${esc(o.name)}</span></div>
        <div class="pw">전투력 ${o.power}</div><div class="ppp">1당 ${(o.price / o.power).toFixed(1)}골드</div>
        ${o.sold ? '<b>고용됨</b>' : `<button class="btn blue small wide" data-act="hire" data-i="${i}" ${o.price > st.gold ? 'disabled' : ''}>금화 ${fmt(o.price)}</button>`}</div>`;
    }).join('')}</div>
    <h3>내 용병단 · ${st.mercs.length}명 · 전투력 ${fmt(E.armyPower(st))}</h3>
    <div class="army">${st.mercs.map((u) => chip(u)).join('') || '<p class="note">용병이 없습니다.</p>'}</div>`;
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
  return `<table class="tbl"><tr><th>물품</th><th>수량</th><th>지금 가치</th><th>손익</th><th></th></tr>${rows}
    <tr><td>합계</td><td></td><td>${fmt(tv)}</td><td class="${tv - tc >= 0 ? 'ok' : 'no'}">${tv - tc >= 0 ? '+' : '−'}${fmt(Math.abs(tv - tc))}</td><td></td></tr></table>
    <p class="note">전리품은 사들인 값이 0이라 판 금액이 그대로 이익입니다. 지금까지 투자 실현 손익: ${st.stats.tradePL - st.stats.lootSold >= 0 ? '+' : '−'}${fmt(Math.abs(st.stats.tradePL - st.stats.lootSold))}</p>`;
}

function chip(u, mode, sel) {
  const c = MERC[u.cls];
  let where = u.atk != null ? `정벌 → ${tname(u.atk)}` : `주둔 · ${tname(u.at)}`;
  let cls = 'chip';
  if (mode === 'def' && u.at === sel && u.atk == null) cls += ' here';
  if (mode === 'atk' && u.atk === sel) cls += ' atk';
  const tagName = mode ? 'button' : 'div';
  return `<${tagName} class="${cls}" ${mode ? `data-act="${mode}" data-id="${u.id}"` : ''}><img src="${mercURL(u.cls)}" alt="">
    <span>${esc(u.name)} · ${esc(c.name)}<small>전투력 ${u.power}${u.wins ? ` · 승리 ${u.wins}` : ''} · ${esc(where)}</small></span></${tagName}>`;
}

// ── 배치 단계 ────────────────────────────────────────────────────
function panelDeploy() {
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const mine = E.ownedBy(st, 'P');
  let sel = '';
  if (ui.sel == null) {
    sel = `<p class="muted">지도에서 군집을 누르세요. <b>내 군집</b>이면 용병을 주둔시켜 지키고, <b>맞닿은 남의 군집</b>(깜빡이는 곳)이면 정벌대를 꾸립니다.</p>`;
  } else {
    const t = st.terr[ui.sel], T = TERRITORIES[ui.sel], L = LEVELS[t.level];
    const head = `<h2>${esc(T.name)}</h2><div class="muted">${esc(kname(t.owner))} · 레벨 ${t.level}${E.isCapitalOf(t.id) && t.owner !== 'N' && E.isCapitalOf(t.id) === t.owner ? ' · 수도' : ''}</div>
      <div class="info"><div>턴당 세금<b>${L.income}</b></div><div>기본 방어<b>${Math.round(E.baseDefense(st, t.id))}</b></div><div>기본 공격<b>${L.atk}</b></div><div>주둔 병력<b>${fmt(E.garrison(st, t.id))}</b></div></div>`;
    if (t.owner === 'P') {
      const threats = T && E.ADJ[t.id].filter((n) => RIVALS.includes(st.terr[n].owner)).map((n) => ({ n, g: E.garrison(st, n), k: st.terr[n].owner }));
      const th = threats.filter((x) => x.g > 0).sort((a, b) => b.g - a.g)[0];
      sel = `${head}
        <p class="note">방어력 ${fmt(E.defensePower(st, t.id))} = 기본 ${Math.round(E.baseDefense(st, t.id))} + 주둔 ${fmt(E.garrison(st, t.id))}.
        ${th ? `옆 <b>${esc(tname(th.n))}</b>에 ${esc(KINGDOMS[th.k].short)} 병력 ${fmt(th.g)}이 있습니다.` : '맞닿은 적국 병력은 없습니다.'}</p>
        <h3>여기 주둔시킬 용병 (누르면 이동)</h3><div class="army">${st.mercs.map((u) => chip(u, 'def', t.id)).join('') || '<p class="note">용병이 없습니다.</p>'}</div>`;
    } else if (E.attackSource(st, 'P', t.id) >= 0) {
      const pv = E.attackPreview(st, t.id);
      const lootNames = TERRITORIES[t.id].loot.map((id) => ITEM[id].name).join(', ');
      sel = `${head}
        <div class="odds"><div class="vs"><span>공격 ${fmt(pv.a)}</span><span>방어 ${fmt(pv.d)}</span></div>
          <div class="bar"><i style="width:${(pv.p * 100).toFixed(0)}%"></i><span>성공 확률 ${(pv.p * 100).toFixed(0)}%</span></div>
          <div class="note">공격 = ${esc(tname(pv.src))}의 기본 공격 ${pv.base} + 정벌대 ${fmt(pv.a - pv.base)}. 실패하면 정벌대 전원 전사.</div></div>
        <p class="note">얻을 수 있는 전리품: ${esc(lootNames)}${E.isCapitalOf(t.id) === t.owner && RIVALS.includes(t.owner) ? ', 적국의 왕관 — 수도를 빼앗으면 그 나라는 멸망합니다' : ''}</p>
        <h3>정벌대 편성 (누르면 넣고 빼기)</h3><div class="army">${st.mercs.map((u) => chip(u, 'atk', t.id)).join('') || '<p class="note">용병이 없습니다. 기본 공격력만으로 정벌합니다.</p>'}</div>`;
    } else {
      sel = `${head}<p class="note">맞닿은 내 군집이 없어 아직 정벌할 수 없습니다.</p>`;
    }
  }
  const orders = `<h3>이번 턴 명령</h3><div class="orders">
    ${atk.map((T) => { const pv = E.attackPreview(st, T); return `<div><span>정벌 → ${esc(tname(T))} (${pv.units.length}명)</span><span>성공 ${(pv.p * 100).toFixed(0)}%</span></div>`; }).join('')}
    ${mine.map((t) => `<div class="d"><span>방어 · ${esc(tname(t.id))}</span><span>${fmt(E.defensePower(st, t.id))}</span></div>`).join('')}</div>`;
  return `${sel}${orders}
    <div class="foot"><button class="btn plain" data-act="back">← 거래로</button><button class="btn plain" data-act="clearAtk" ${atk.length ? '' : 'disabled'}>정벌 모두 취소</button>
    <button class="btn gold" data-act="endDeploy">출정! 턴 마치기</button></div>`;
}

// ── 결과 ─────────────────────────────────────────────────────────
function battleHtml(b) {
  const T = tname(b.target);
  const mineA = b.att === 'P', mineD = b.def === 'P';
  let title, good;
  if (mineA) { title = `${T} 정벌 ${b.win ? '성공' : '실패'}`; good = b.win; }
  else if (mineD) { title = `${KINGDOMS[b.att].short}의 ${T} 침공 — ${b.win ? '함락당함' : '방어 성공'}`; good = !b.win; }
  else { title = `${KINGDOMS[b.att].short} → ${T}(${KINGDOMS[b.def].short}) ${b.win ? '점령' : '격퇴'}`; good = null; }
  const res = good == null ? `<span class="res" style="background:${KINGDOMS[b.att].color}">소식</span>` : `<span class="res ${good ? 'w' : 'l'}">${good ? '승리' : '패배'}</span>`;
  const dead = b.dead.length ? `<small>전사: ${b.dead.map((d) => esc(d.name)).join(', ')}</small>` : '';
  const loot = b.loot.length ? `<div>${b.loot.map((l) => `<span class="loot"><img src="${itemIcon(ITEM[l.id])}" alt="">${esc(ITEM[l.id].name)} ×${l.qty}</span>`).join('')}</div>` : '';
  return `<div class="battle">${res}<div>${esc(title)}<small>공격 ${fmt(b.a)} 대 방어 ${fmt(b.d)} · 확률 ${(b.p * 100).toFixed(0)}%</small>${dead}${loot}</div></div>`;
}

function reportHtml() {
  const r = st.report;
  const mine = r.battles.filter((b) => b.att === 'P' || b.def === 'P');
  const other = r.battles.filter((b) => b.att !== 'P' && b.def !== 'P');
  return `${mine.length ? mine.map(battleHtml).join('') : '<p>이번 턴은 우리 땅에서 싸움이 없었습니다.</p>'}
    ${r.destroyed.length ? `<p class="big">${r.destroyed.map((k) => `${esc(kname(k))} 멸망!`).join(' ')}</p>` : ''}
    ${other.length ? `<h3>다른 나라 소식</h3>${other.map(battleHtml).join('')}` : ''}
    ${st.result ? '' : `<p>세금 <b>+${fmt(r.income)}</b>골드가 들어왔습니다.</p>`}`;
}

function panelReport() {
  if (st.phase === 'over') {
    return `<h2>${st.result === 'win' ? '천하 통일!' : '왕국 함락'}</h2>${reportHtml()}
      <div class="foot"><button class="btn plain" data-act="showEnd">전적 보기</button><button class="btn gold" data-act="newGame">새 게임</button></div>`;
  }
  return `<h2>턴 ${st.turn} 결과</h2>${reportHtml()}
    <div class="foot"><button class="btn gold" data-act="nextTurn">다음 턴 → 투자 결과 보기</button></div>`;
}

// ── 창 ───────────────────────────────────────────────────────────
function openModal(html, opts = {}) {
  const m = $('modal');
  m.innerHTML = opts.raw ? html : `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  m.classList.toggle('dark', opts.name === 'title');
  ui.modal = opts.name || 'sheet';
  const f = m.querySelector('[data-focus]') || m.querySelector('button');
  if (f) f.focus();
}
function closeModal() { const m = $('modal'); m.hidden = true; m.innerHTML = ''; ui.modal = null; }

function newsModal() {
  const n = st.marketNews;
  if (!n) return;
  const evs = n.events.map((id) => EVENT[id]);
  const rows = ITEMS.filter((it) => !it.loot || st.inv[it.id]).filter((it) => !it.special || st.inv[it.id] || Math.abs(n.after[it.id] / n.before[it.id] - 1) > 0.15)
    .map((it) => {
      const c = (n.after[it.id] / n.before[it.id] - 1) * 100;
      const h = st.inv[it.id];
      return `<tr><td><span class="loot"><img src="${itemIcon(it)}" alt="">${esc(it.name)}</span></td><td>${fmt(n.before[it.id])}</td><td>${fmt(n.after[it.id])}</td>
        <td class="${c >= 0 ? 'ok' : 'no'}">${sign(c)}%</td><td>${h ? h.qty : ''}</td></tr>`;
    }).join('');
  const dv = n.holdAfter - n.holdBefore;
  openModal(`<h2>턴 ${st.turn} · 투자 결과</h2>
    <h3>지난 턴에 일어난 일</h3>
    ${evs.length ? evs.map((e) => `<p>· ${esc(e.news)}</p>`).join('') : '<p>· 큰 사건 없이 시장이 잔잔했습니다.</p>'}
    <h3>창고 평가액</h3>
    <p class="big">${fmt(n.holdBefore)} → ${fmt(n.holdAfter)} <span class="${dv >= 0 ? 'ok' : 'no'}">(${dv >= 0 ? '+' : '−'}${fmt(Math.abs(dv))})</span></p>
    ${n.rumors.length ? `<h3>지난 턴 찌라시 확인</h3>${n.rumors.map((r) => `<p>${r.truth ? '<span class="ok">맞았다</span>' : '<span class="no">헛소문</span>'} · ${esc(SOURCES.find((s) => s.id === r.src).name)}: ${esc(r.text)}</p>`).join('')}` : ''}
    <h3>시세 변동</h3>
    <table class="tbl"><tr><th>품목</th><th>전</th><th>후</th><th>변동</th><th>보유</th></tr>${rows}</table>
    <div class="acts"><button class="btn gold" data-act="close" data-focus>상인 맞이하기</button></div>`, { name: 'news' });
}

function reportModal() {
  openModal(`<h2>턴 ${st.turn} 전투 결과</h2>${reportHtml()}
    <div class="acts"><button class="btn gold" data-act="${st.phase === 'over' ? 'showEnd' : 'nextTurn'}" data-focus>${st.phase === 'over' ? (st.result === 'win' ? '승리!' : '결과 보기') : '다음 턴 → 투자 결과 보기'}</button>
    ${st.phase === 'over' ? '' : '<button class="btn plain" data-act="close">지도 보기</button>'}</div>`, { name: 'report' });
}

function endModal() {
  const win = st.result === 'win';
  const s = st.stats;
  openModal(`<h2>${win ? '천하 통일!' : '은사자성이 함락되었다'}</h2>
    <p>${win ? `${st.turn}턴 만에 세 적국을 모두 무너뜨렸습니다. 대륙은 이제 은빛 사자의 깃발 아래 있습니다.` : `${st.turn}턴째, 수도를 잃고 왕국이 무너졌습니다. 다음에는 국경에 모이는 적군을 잘 살펴보세요.`}</p>
    <table class="tbl">
      <tr><td>난이도</td><td>${esc(DIFFICULTY[st.diff].name)}</td></tr>
      <tr><td>정벌한 군집</td><td>${s.conquered}</td></tr>
      <tr><td>잃은 군집</td><td>${s.lostTerr}</td></tr>
      <tr><td>전사한 용병</td><td>${s.mercsLost}명</td></tr>
      <tr><td>투자 실현 손익 (전리품 제외)</td><td>${fmt(s.tradePL - s.lootSold)}</td></tr>
      <tr><td>전리품 판매</td><td>${fmt(s.lootSold)}</td></tr>
      <tr><td>찌라시</td><td>${s.rumors}장</td></tr>
      <tr><td>최종 재산</td><td>${fmt(E.netWorth(st))}</td></tr>
    </table>
    <div class="acts"><button class="btn gold" data-act="newGame" data-focus>새 게임</button><button class="btn plain" data-act="close">지도 보기</button></div>`, { name: 'end' });
}

function confirmDeploy() {
  const atk = [...new Set(st.mercs.filter((m) => m.atk != null).map((m) => m.atk))];
  const warn = [];
  for (const T of atk) { const p = E.attackPreview(st, T).p; if (p < 0.5) warn.push(`${tname(T)} 정벌 성공 확률이 ${(p * 100).toFixed(0)}%뿐입니다.`); }
  const capG = E.garrison(st, E.PLAYER_CAPITAL);
  if (capG === 0) warn.push('수도 은사자성에 주둔한 용병이 없습니다.');
  openModal(`<h2>출정하시겠습니까?</h2>
    ${atk.length ? atk.map((T) => { const pv = E.attackPreview(st, T); return `<p>· ${esc(tname(T))} 정벌: ${pv.units.length}명, 성공 ${(pv.p * 100).toFixed(0)}%</p>`; }).join('') : '<p>· 이번 턴은 정벌 없이 지키기만 합니다.</p>'}
    ${warn.map((w) => `<p class="no">! ${esc(w)}</p>`).join('')}
    <div class="acts"><button class="btn gold" data-act="goDeploy" data-focus>출정</button><button class="btn plain" data-act="close">돌아가기</button></div>`, { name: 'confirm' });
}

function territoryModal(id) {
  const t = st.terr[id], T = TERRITORIES[id], L = LEVELS[t.level];
  openModal(`<h2>${esc(T.name)}</h2><p>${esc(kname(t.owner))} · 레벨 ${t.level}</p>
    <div class="info"><div>턴당 세금<b>${L.income}</b></div><div>방어력<b>${fmt(E.defensePower(st, id))}</b></div><div>기본 공격<b>${L.atk}</b></div><div>주둔 병력<b>${fmt(E.garrison(st, id))}</b></div></div>
    <p class="note">정벌과 주둔은 거래를 마친 뒤 배치 단계에서 정합니다.</p>
    <div class="acts"><button class="btn plain" data-act="close" data-focus>닫기</button></div>`);
}

function helpHtml() {
  return `<h2>게임 방법</h2>
  <ol class="help">
    <li>한 턴은 <b>① 거래 → ② 배치 → ③ 결과</b> 순서입니다.</li>
    <li><b>거래</b>: 매 턴 오는 상인에게 밀·포도주·양모(농산물), 철광석·목재·소금(원자재)을 사고팝니다. 가끔 보석·공예품 매물도 들어옵니다.</li>
    <li><b>찌라시</b>: 상인에게 돈을 내면 소문을 들을 수 있습니다. 소문은 돌려 말하니 어떤 품목 값이 움직일지 추리하세요. 비싼 출처일수록 잘 맞습니다.</li>
    <li><b>투자 결과</b>는 정벌이 끝난 다음 턴 시작에 나옵니다. 원금을 잃을 수도, 크게 벌 수도 있습니다.</li>
    <li><b>용병</b>: 상인이 매 턴 다른 용병을 데려오고 값도 제각각입니다. 전투력 1당 값을 비교하세요.</li>
    <li><b>배치</b>: 내 군집에 용병을 주둔시키면 방어력이 오르고, 맞닿은 군집을 골라 정벌대를 보낼 수 있습니다.<br>
      공격력 = 출발 군집의 기본 공격력 + 정벌대 전투력 · 방어력 = 군집의 기본 방어력 + 주둔 병력.</li>
    <li>정벌에 실패하면 정벌대는 전원 전사합니다. 방어에 실패하면 주둔 용병이 전사하고 군집을 빼앗깁니다.</li>
    <li>정벌에 성공하면 그 군집이 내 땅이 되어 레벨에 맞는 세금이 매 턴 쌓이고, <b>전리품</b>을 얻습니다. 전리품도 시세가 움직이며 팔기만 할 수 있습니다.</li>
    <li>적국 수도를 빼앗으면 그 나라는 멸망합니다. <b>세 적국을 모두 멸망시키면 승리</b>, 수도 <b>은사자성</b>을 잃으면 패배입니다.</li>
    <li>요령: 적군이 국경 군집에 모이면 침공 신호입니다. 지도 숫자는 각 군집의 지금 방어력입니다.</li>
  </ol>`;
}

// ── 첫 화면 ──────────────────────────────────────────────────────
function titleScene() {
  const c = document.createElement('canvas');
  c.width = 192; c.height = 96;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const sky = ['#161a33', '#1d2246', '#262c5a', '#33386e', '#4a3f7a', '#6a4a7a'];
  sky.forEach((s, i) => { x.fillStyle = s; x.fillRect(0, i * 10, 192, 10); });
  for (let i = 0; i < 40; i++) { x.fillStyle = i % 5 ? '#ffffff88' : '#fff'; x.fillRect((i * 53) % 192, (i * 29) % 50, 1, 1); }
  x.fillStyle = '#f4ecd8'; x.fillRect(150, 10, 10, 10); x.fillRect(149, 12, 12, 6); x.fillStyle = '#d8d0b8'; x.fillRect(153, 13, 2, 2);
  x.fillStyle = '#2a3a5a'; for (let i = 0; i < 192; i++) x.fillRect(i, 60 + Math.round(Math.sin(i / 14) * 5), 1, 40);
  x.fillStyle = '#3a5a3a'; for (let i = 0; i < 192; i++) x.fillRect(i, 72 + Math.round(Math.sin(i / 9 + 2) * 3), 1, 30);
  x.fillStyle = '#4a7a3a'; x.fillRect(0, 84, 192, 12);
  const off = document.createElement('canvas'); off.width = 40; off.height = 32;
  const ox = off.getContext('2d'); ox.imageSmoothingEnabled = false;
  settlement(ox, 20, 25, 5, 'P');
  x.drawImage(off, 0, 0, 40, 32, 56, 20, 80, 64);
  x.drawImage(bust(merchantLook('hamel')), 0, 0, 16, 16, 8, 62, 32, 32);
  x.drawImage(bust(mercLook('knight')), 0, 0, 16, 16, 148, 62, 32, 32);
  x.drawImage(bust(mercLook('dwarf')), 0, 0, 16, 16, 124, 66, 28, 28);
  return c;
}

function titleScreen() {
  const has = !!loadSave();
  openModal(`<div class="title"><div id="tscene"></div>
    <h1>군주의 장부</h1>
    <p>상인과 거래하고, 찌라시를 읽고, 용병을 보내 대륙을 통일하라.</p>
    <div class="acts">
      ${has ? '<button class="btn gold" data-act="continue" data-focus>이어하기</button>' : ''}
      <div class="diff">${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="${ui.diff === k ? 'on' : ''}" data-act="diff" data-d="${k}">${d.name}<small>${k === 'easy' ? '쉬움' : k === 'normal' ? '보통' : '어려움'}</small></button>`).join('')}</div>
      <button class="btn ${has ? 'plain' : 'gold'}" data-act="start" ${has ? '' : 'data-focus'}>새 게임 시작</button>
      <button class="btn plain" data-act="help">게임 방법</button>
    </div></div>`, { raw: true, name: 'title' });
  $('tscene').appendChild(titleScene());
}

function startGame() {
  st = E.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, ui.diff);
  ui.tab = 'market'; ui.item = 'wheat'; ui.lot = null; ui.sel = null; ui.qty = 1;
  save(); closeModal(); render();
  openModal(`${helpHtml()}<p>첫 상인이 성문 앞에 도착했습니다. 행운을 빕니다, 군주님.</p>
    <div class="acts"><button class="btn gold" data-act="close" data-focus>시작하기</button></div>`);
}

// ── 이벤트 ───────────────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const a = b.dataset.act;
  const id = b.dataset.id != null ? +b.dataset.id : null;
  switch (a) {
    case 'tab': ui.tab = b.dataset.tab; render(); break;
    case 'item': ui.item = b.dataset.id; ui.lot = b.dataset.lot != null ? +b.dataset.lot : null; ui.qty = 1; render(); document.getElementById('deal')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break;
    case 'qty': ui.qty += +b.dataset.d; render(); break;
    case 'buy': buy(ui.qty); break;
    case 'buyMax': buy(Infinity); break;
    case 'sell': act(E.sell(st, ui.item, ui.qty), '팔았습니다'); break;
    case 'sellAll': act(E.sell(st, ui.item, st.inv[ui.item]?.qty || 0), '모두 팔았습니다'); break;
    case 'sellId': act(E.sell(st, b.dataset.id, st.inv[b.dataset.id]?.qty || 0), '모두 팔았습니다'); break;
    case 'rumor': act(E.buyRumor(st, +b.dataset.i)); break;
    case 'hire': { const r = E.buyMerc(st, +b.dataset.i); act(r, r.ok ? `${r.merc.name} 고용! 은사자성에 대기합니다` : ''); break; }
    case 'endTrade': act(E.endTrade(st)); ui.sel = null; render(); toast('지도에서 군집을 골라 배치하세요'); break;
    case 'back': st.phase = 'trade'; for (const m of st.mercs) m.atk = null; save(); render(); break;
    case 'pin':
      if (!st) break;
      if (st.phase === 'deploy') { ui.sel = ui.sel === id ? null : id; render(); if (innerWidth <= 860) $('panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else territoryModal(id);
      break;
    case 'def': act(E.station(st, id, ui.sel)); break;
    case 'atk': { const m = st.mercs.find((x) => x.id === id); act(E.orderAttack(st, id, m.atk === ui.sel ? null : ui.sel)); break; }
    case 'clearAtk': for (const m of st.mercs) m.atk = null; save(); render(); break;
    case 'endDeploy': confirmDeploy(); break;
    case 'goDeploy': {
      closeModal();
      const r = E.endDeploy(st);
      if (!r.ok) { toast(r.msg); break; }
      ui.sel = null; save(); render();
      reportModal();
      if (st.phase === 'over') clearSave();
      break;
    }
    case 'nextTurn': closeModal(); act(E.nextTurn(st)); ui.tab = 'market'; ui.lot = null; render(); newsModal(); break;
    case 'close': closeModal(); break;
    case 'showEnd': endModal(); break;
    case 'menu':
      openModal(`<h2>메뉴</h2><p>${esc(DIFFICULTY[st.diff].name)} 난이도 · 턴 ${st.turn} · 자동 저장됨</p>
        <div class="acts"><button class="btn plain" data-act="help">게임 방법</button><button class="btn" data-act="toTitle">첫 화면으로</button><button class="btn gold" data-act="close" data-focus>계속하기</button></div>`);
      break;
    case 'help': openModal(`${helpHtml()}<div class="acts"><button class="btn gold" data-act="${st ? 'close' : 'toTitle'}" data-focus>${st ? '닫기' : '돌아가기'}</button></div>`); break;
    case 'toTitle': save(); titleScreen(); break;
    case 'diff': ui.diff = b.dataset.d; titleScreen(); break;
    case 'start': startGame(); break;
    case 'continue': st = loadSave(); closeModal(); render(); if (st.phase === 'report') reportModal(); break;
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

// 화면 갱신(새 버전) 때도 진행 상황 유지
window.claude?.hot?.snapshot?.(() => ({ st, ui: { ...ui, modal: null } }));
function start(data) {
  if (data && data.st) {
    st = data.st; Object.assign(ui, data.ui || {});
    render();
    if (st.phase === 'report') reportModal();
    return;
  }
  render();
  titleScreen();
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
