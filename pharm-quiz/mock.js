/* 랜덤 모의고사 (3교시 임상·실무약학1 형식)
 * - 표지 → 문제지(2단 편집, 쪽 단위) + OMR 답안지 + 남은 시간 → 제출 → 채점표·해설
 * - 문항은 사례(x) 문항에서만 뽑고, 아직 안 나온 문항을 먼저 쓴다. 약 80%는 최근 출제 개념, 20%는 주변·다른 개념(n)이다.
 * - 시험 시간은 75분으로 고정한다. 두 문제짜리 사례(set)는 묶어서 낸다.
 * - 풀던 답안은 브라우저(localStorage pharmquiz-mock)에 저장되어 이어서 볼 수 있다.
 */
window.initMock = function (dep) {
  'use strict';
  var $ = dep.$, esc = dep.esc, PARTS = dep.PARTS.filter(function (p) { return p.mock; });
  var KEY = 'pharmquiz-mock';
  var C = ['①', '②', '③', '④', '⑤'];
  // 파트별 두 문제짜리 사례 수 (실제 시험의 구성에 맞춤)
  var SETS = { cardio: 2, gastro: 1, renal: 1, endocrine: 2, infection: 1, neuro: 1, obgyn: 1, onco: 1 };
  // 문제지 순서: 비뇨생식기가 산부인과보다 앞
  var ORDER = PARTS.map(function (p) { return p.id; });
  var iu = ORDER.indexOf('urology'), io = ORDER.indexOf('obgyn');
  if (iu > io && io > -1) { ORDER.splice(iu, 1); ORDER.splice(io, 0, 'urology'); }

  var ex = null;      // { items, ans, flag, left, page, pages, end }
  var timer = null;
  var LIMIT = 75;     // 분

  function xs(pid) {
    var d = dep.data()[pid];
    return d ? d.mcq.filter(function (q) { return q.x && !q.off; }) : [];
  }
  function ready() { return PARTS.every(function (p) { return xs(p.id).length >= p.mock; }); }
  function idOf(pid, q) { return pid + ':mcq:' + q.k; }
  function find(id) {
    var s = id.split(':'), q = xs(s[0]).filter(function (y) { return y.k === s[2]; })[0];
    return q ? { part: s[0], kind: 'mcq', q: q, id: id } : null;
  }

  // ───── 출제 ─────
  var NEW = 0.2;      // 추가 개념 문항 비율
  function plan(pid) {
    var n = dep.part(pid).mock;
    var pool = 'mock:' + pid, singles = [], groups = {};
    xs(pid).forEach(function (q) {
      if (q.set) (groups[q.set] = groups[q.set] || []).push(q); else singles.push(q);
    });
    var seen = {}; dep.seen(pool).forEach(function (id) { seen[id] = true; });
    var fresh = function (id) { return !seen[id]; };
    var sIds = singles.map(function (q) { return idOf(pid, q); }), gIds = Object.keys(groups);
    var ns = Math.min(SETS[pid] || 0, gIds.length, Math.floor(n / 2));
    // 새 사례가 모자라고 새 단독 문항이 넉넉하면 단독 문항으로 채운다
    while (ns > gIds.filter(fresh).length && sIds.filter(fresh).length >= n - (ns - 1) * 2) ns--;
    while (sIds.length < n - ns * 2 && ns < gIds.length) ns++;
    var gs = dep.pick(pool, gIds, ns), nw = {};
    singles.forEach(function (q) { if (q.n) nw[idOf(pid, q)] = true; });
    var p = {
      left: n - ns * 2, setNew: 0,
      news: sIds.filter(function (id) { return nw[id]; }), base: sIds.filter(function (id) { return !nw[id]; })
    };
    gs.forEach(function (g) { groups[g].forEach(function (q) { if (q.n) p.setNew++; }); });
    p.max = Math.min(p.left, p.news.length);
    p.min = Math.max(0, p.left - p.base.length);
    p.q = Math.max(p.min, Math.min(p.max, Math.max(0, Math.round(n * NEW) - p.setNew)));
    p.done = function () { return finish(pid, pool, singles, groups, gIds, gs, p); };
    return p;
  }
  function finish(pid, pool, singles, groups, gIds, gs, p) {
    var ss = dep.pick(pool, p.news, p.q).concat(dep.pick(pool, p.base, p.left - p.q)), out = [];
    singles.forEach(function (q) { var id = idOf(pid, q); if (ss.indexOf(id) > -1) out.push(find(id)); });
    gIds.forEach(function (g) {
      if (gs.indexOf(g) > -1) groups[g].forEach(function (q) { out.push(find(idOf(pid, q))); });
    });
    return out;
  }
  function compose() {
    var ps = ORDER.map(plan), total = PARTS.reduce(function (s, p) { return s + p.mock; }, 0);
    // 파트별 반올림으로 생긴 차이를 메워 전체의 추가 개념 비율을 20%로 맞춘다
    var gap = Math.round(total * NEW) - ps.reduce(function (s, p) { return s + p.setNew + p.q; }, 0);
    while (gap) {
      var d = gap > 0 ? 1 : -1;
      var can = ps.filter(function (p) { return d > 0 ? p.q < p.max : p.q > p.min; });
      if (!can.length) break;
      can[Math.floor(Math.random() * can.length)].q += d; gap -= d;
    }
    return ps.reduce(function (list, p) { return list.concat(p.done()); }, []);
  }

  // ───── 저장 ─────
  function saved() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !s.ids || !s.ids.length) return null;
      var items = s.ids.map(find);
      if (!items.every(Boolean)) return null;
      // 예전에 다른 시간으로 시작한 시험도 75분 기준으로 이어 본다
      var left = s.limit ? Math.min(s.left, LIMIT * 60) : LIMIT * 60;
      return { items: items, ans: s.ans || {}, flag: s.flag || {}, left: left, page: s.page || 0 };
    } catch (e) { return null; }
  }
  function store() {
    if (!ex) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        ids: ex.items.map(function (i) { return i.id; }), ans: ex.ans, flag: ex.flag, left: left(), limit: LIMIT, page: ex.page
      }));
    } catch (e) { /* 저장 불가 환경 무시 */ }
  }
  function drop() { try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ } }

  // ───── 표지 ─────
  function renderCover() {
    var s = saved();
    $('mk-resume').hidden = !s;
    if (s) {
      $('mk-resume-text').textContent = '풀던 시험이 있어요 · ' + Object.keys(s.ans).length + ' / ' + s.items.length + '문항 표기' +
        ' · 남은 시간 ' + clock(s.left);
    }
    $('mk-start').textContent = s ? '새 시험 시작' : '시험 시작';
  }
  $('mk-start').addEventListener('click', function () {
    if (saved() && !confirm('풀던 시험은 지워지고 새 문제로 시작해요. 시작할까요?')) return;
    begin({ items: compose(), ans: {}, flag: {}, left: LIMIT * 60, page: 0 });
  });
  $('mk-continue').addEventListener('click', function () { var s = saved(); if (s) begin(s); });

  // ───── 문제지 만들기 ─────
  function boxHtml(t, dbl) {
    return '<div class="xp-box' + (dbl ? ' dbl' : '') + '">' + t.split('\n').map(function (l) {
      var m = /^(\[[^\]]+\])\s*(.*)$/.exec(l);
      return m ? '<div class="h"><b>' + esc(m[1]) + '</b> ' + esc(m[2]) + '</div>' : '<div>' + esc(l) + '</div>';
    }).join('') + '</div>';
  }
  function qHtml(it, n, noBox) {
    var q = it.q;
    return '<div class="xp-q" data-n="' + n + '"><p class="xp-stem"><button type="button" class="xp-no" data-flag="' + n + '" aria-label="' + (n + 1) + '번 다시 볼 문제로 표시">' +
      (n + 1) + '.</button><span>' + esc(q.q) + '</span></p>' + (q.box && !noBox ? boxHtml(q.box) : '') +
      '<div class="xp-opts" role="radiogroup" aria-label="' + (n + 1) + '번 보기">' + q.c.map(function (c, i) {
        return '<button type="button" class="xp-opt" role="radio" aria-checked="false" data-n="' + n + '" data-i="' + i + '"><i>' + C[i] + '</i><span>' + esc(c) + '</span></button>';
      }).join('') + '</div></div>';
  }
  function blocks(items) {
    var out = [];
    items.forEach(function (it, n) {
      var prev = items[n - 1], next = items[n + 1], sid = it.q.set;
      if (sid && next && next.q.set === sid) {
        out.push({ n: n, h: '<div class="xp-set"><p class="xp-seth">[' + (n + 1) + '~' + (n + 2) + '] 다음 사례를 읽고 각 문제에 적합한 답을 고르시오.</p>' + boxHtml(it.q.box, true) + '</div>' + qHtml(it, n, true) });
      } else out.push({ n: n, h: qHtml(it, n, !!(sid && prev && prev.q.set === sid)) });
    });
    return out;
  }
  // 화면 크기와 관계없이 같은 쪽 나눔이 되도록 종이 폭으로 높이를 잰 뒤 단에 채운다
  var COL_H = 1130, GAP = 40, HEAD = '<div class="xp-notice">각 문제에서 가장 적합한 답을 하나만 고르시오.</div><div class="xp-subject">임상·실무약학1</div>';
  function paginate(items) {
    var bs = blocks(items), m = $('xp-measure');
    m.innerHTML = '<div>' + HEAD + '</div>' + bs.map(function (b) { return '<div>' + b.h + '</div>'; }).join('');
    var hs = Array.prototype.map.call(m.children, function (e) { return e.offsetHeight; });
    m.innerHTML = '';
    var cols = [{ h: HEAD, t: hs[0], ns: [] }];
    bs.forEach(function (b, i) {
      var c = cols[cols.length - 1], h = hs[i + 1];
      if (c.ns.length && c.t + GAP + h > COL_H) { c = { h: '', t: 0, ns: [] }; cols.push(c); }
      c.h += '<div class="xp-block">' + b.h + '</div>'; c.t += GAP + h; c.ns.push(b.n);
    });
    var pages = [];
    for (var i = 0; i < cols.length; i += 2) pages.push([cols[i], cols[i + 1] || { h: '', ns: [] }]);
    return pages;
  }
  function renderPaper() {
    ex.pages = paginate(ex.items);
    ex.pageOf = {};
    var N = ex.pages.length;
    $('xp-pages').innerHTML = ex.pages.map(function (p, i) {
      p[0].ns.concat(p[1].ns).forEach(function (n) { ex.pageOf[n] = i; });
      return '<article class="xp-page" data-p="' + i + '" hidden><h2 class="xp-title">약사 국가시험 대비 모의고사 (3교시)</h2><div class="xp-cols"><div class="xp-col">' +
        p[0].h + '</div><div class="xp-col">' + p[1].h + (i === N - 1 ? '<div class="xp-end">3교시 <span>|</span> 종료</div>' : '') +
        '</div></div><div class="xp-badge">' + (i + 1) + '/' + N + '</div></article>';
    }).join('');
    var h = '', half = Math.ceil(ex.items.length / 2);
    [[0, half], [half, ex.items.length]].forEach(function (r) {
      h += '<div class="omr-col">';
      for (var n = r[0]; n < r[1]; n++) {
        h += '<div class="omr-row" data-row="' + n + '"><button type="button" class="omr-no" data-jump="' + n + '" aria-label="' + (n + 1) + '번 문제로 이동">' + (n + 1) + '</button>';
        for (var i = 0; i < 5; i++) h += '<button type="button" class="omr-b" data-n="' + n + '" data-i="' + i + '" aria-label="' + (n + 1) + '번 ' + (i + 1) + '">' + (i + 1) + '</button>';
        h += '</div>';
      }
      h += '</div>';
    });
    $('omr-grid').innerHTML = h;
    ex.items.forEach(function (_, n) { paint(n); });
  }
  function paint(n) {
    var a = ex.ans[n];
    document.querySelectorAll('#xp-pages .xp-opt[data-n="' + n + '"], #omr-grid .omr-b[data-n="' + n + '"]').forEach(function (b) {
      var on = a === +b.getAttribute('data-i');
      b.classList.toggle('on', on);
      if (b.classList.contains('xp-opt')) b.setAttribute('aria-checked', on);
    });
    var f = !!ex.flag[n];
    document.querySelector('#xp-pages [data-flag="' + n + '"]').classList.toggle('on', f);
    document.querySelector('#omr-grid [data-row="' + n + '"]').classList.toggle('flag', f);
    $('ex-count').textContent = Object.keys(ex.ans).length + ' / ' + ex.items.length;
  }
  function mark(n, i) {
    if (!ex) return;
    if (ex.ans[n] === i) delete ex.ans[n]; else ex.ans[n] = i; // 한 번 더 누르면 표기 취소
    paint(n); store();
  }
  function go(p, keep) {
    ex.page = Math.max(0, Math.min(ex.pages.length - 1, p));
    document.querySelectorAll('.xp-page').forEach(function (e) { e.hidden = +e.getAttribute('data-p') !== ex.page; });
    $('ex-prev').disabled = ex.page === 0;
    $('ex-next').textContent = ex.page === ex.pages.length - 1 ? '답안 제출' : '다음 쪽 →';
    $('ex-page').textContent = (ex.page + 1) + ' / ' + ex.pages.length + '쪽';
    if (!keep) window.scrollTo(0, 0);
    store();
  }
  function jump(n) {
    sheet(false);
    go(ex.pageOf[n], true);
    var e = document.querySelector('#xp-pages .xp-q[data-n="' + n + '"]');
    window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 84));
  }
  function sheet(open) { $('omr').classList.toggle('open', open); $('omr-dim').hidden = !open; }

  $('xp-pages').addEventListener('click', function (e) {
    var o = e.target.closest('.xp-opt'), f = e.target.closest('[data-flag]');
    if (o) mark(+o.getAttribute('data-n'), +o.getAttribute('data-i'));
    else if (f) { var n = +f.getAttribute('data-flag'); if (ex.flag[n]) delete ex.flag[n]; else ex.flag[n] = 1; paint(n); store(); }
  });
  $('omr-grid').addEventListener('click', function (e) {
    var b = e.target.closest('.omr-b'), j = e.target.closest('[data-jump]');
    if (b) mark(+b.getAttribute('data-n'), +b.getAttribute('data-i'));
    else if (j) jump(+j.getAttribute('data-jump'));
  });
  $('ex-omr').addEventListener('click', function () { sheet(!$('omr').classList.contains('open')); });
  $('omr-close').addEventListener('click', function () { sheet(false); });
  $('omr-dim').addEventListener('click', function () { sheet(false); });
  $('ex-prev').addEventListener('click', function () { go(ex.page - 1); });
  $('ex-next').addEventListener('click', function () { if (ex.page === ex.pages.length - 1) askSubmit(); else go(ex.page + 1); });
  $('ex-submit').addEventListener('click', askSubmit);
  $('omr-submit').addEventListener('click', askSubmit);
  $('ex-quit').addEventListener('click', function () {
    if (!confirm('시험을 잠시 멈출까요?\n답안과 남은 시간이 저장되어 나중에 이어서 볼 수 있어요.')) return;
    store(); stop(); ex = null; dep.show('mockcover');
  });
  document.addEventListener('keydown', function (e) {
    if (!ex || $('screen-mock').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') sheet(false);
    else if (e.key === 'ArrowLeft' && ex.page > 0) go(ex.page - 1);
    else if (e.key === 'ArrowRight' && ex.page < ex.pages.length - 1) go(ex.page + 1);
  });
  window.addEventListener('pagehide', function () { if (ex) store(); });

  // ───── 시간 ─────
  function clock(s) {
    s = Math.max(0, Math.ceil(s));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function left() { return Math.max(0, (ex.end - Date.now()) / 1000); }
  function stop() { clearInterval(timer); timer = null; }
  function tick() {
    if (!ex) return stop();
    var l = left();
    $('ex-time').textContent = clock(l);
    $('ex-time').classList.toggle('late', l <= 600);
    [10, 5, 1].forEach(function (m) {
      if (l <= m * 60 && l > m * 60 - 3 && ex.told !== m) { ex.told = m; dep.toast('시험 종료 ' + m + '분 전입니다'); }
    });
    ex.n = (ex.n || 0) + 1;
    if (ex.n % 5 === 0) store();
    if (l <= 0) { stop(); alert('시험 시간이 끝났습니다. 답안을 제출합니다.'); grade(); }
  }
  function begin(s) {
    ex = s;
    ex.end = Date.now() + ex.left * 1000;
    dep.show('mock');
    renderPaper(); sheet(false); go(ex.page);
    $('ex-time').classList.remove('late');
    stop(); tick(); timer = setInterval(tick, 1000);
  }

  // ───── 제출·채점 ─────
  function askSubmit() {
    if (!ex) return;
    var miss = ex.items.map(function (_, n) { return n; }).filter(function (n) { return ex.ans[n] === undefined; });
    var msg = miss.length
      ? '아직 표기하지 않은 문제가 ' + miss.length + '개 있어요.\n(' + miss.slice(0, 12).map(function (n) { return n + 1; }).join(', ') + (miss.length > 12 ? ' …' : '') + '번)\n그대로 제출할까요?'
      : '답안을 제출하고 채점할까요?';
    if (confirm(msg)) grade();
  }
  var done = null;
  function grade() {
    stop();
    var used = LIMIT * 60 - left();
    var res = ex.items.map(function (it, n) {
      return { n: n, item: it, choice: ex.ans[n], correct: ex.ans[n] === it.q.a };
    });
    ex = null; drop(); sheet(false);
    // 모의고사 출제 이력(안 나온 문제 우선)과 5지선다 연습 이력(틀린 문제 우선)에 함께 반영
    var h = [], sets = {};
    res.forEach(function (r) {
      var it = r.item;
      h.push({ item: { pool: 'pharm:' + it.part + ':mcq', id: it.id }, correct: r.correct });
      if (it.q.set) sets[it.q.set] = it.part; else h.push({ item: { pool: 'mock:' + it.part, id: it.id }, correct: true });
    });
    Object.keys(sets).forEach(function (s) { h.push({ item: { pool: 'mock:' + sets[s], id: s }, correct: true }); });
    dep.record(h);
    var score = res.filter(function (r) { return r.correct; }).length;
    dep.last({ label: '랜덤 모의고사', score: score, total: res.length });
    done = { res: res, score: score, used: used };
    dep.show('mockresult');
    renderResult();
  }
  function renderResult() {
    var N = done.res.length, pct = Math.round(done.score / N * 100), blank = done.res.filter(function (r) { return r.choice === undefined; }).length;
    var cut = Math.ceil(N * 0.6);
    $('mr-score').textContent = done.score;
    $('mr-total').textContent = '/ ' + N;
    $('mr-pct').textContent = '정답률 ' + pct + '%';
    $('mr-facts').innerHTML = [['맞힘', done.score], ['틀림', N - done.score - blank], ['미표기', blank], ['걸린 시간', clock(done.used)]].map(function (f) {
      return '<div><span>' + f[0] + '</span><b>' + f[1] + '</b></div>';
    }).join('');
    $('mr-cut').textContent = done.score >= cut
      ? '60% 기준선(' + cut + '문항)을 ' + (done.score - cut) + '문항 넘었어요.'
      : '60% 기준선(' + cut + '문항)까지 ' + (cut - done.score) + '문항 남았어요.';
    var by = {};
    done.res.forEach(function (r) { var b = by[r.item.part] || (by[r.item.part] = { s: 0, t: 0 }); b.t++; if (r.correct) b.s++; });
    $('mr-parts').innerHTML = ORDER.map(function (id) {
      var p = dep.part(id), b = by[id];
      return b ? '<div class="bd-row"><span>' + p.emoji + ' ' + esc(p.name) + '</span><span class="bd-bar"><i style="width:' + Math.round(b.s / b.t * 100) + '%"></i></span><b>' + b.s + ' / ' + b.t + '</b></div>' : '';
    }).join('');
    $('mr-map').innerHTML = done.res.map(function (r) {
      return '<button type="button" class="' + (r.correct ? 'ok' : r.choice === undefined ? 'none' : 'bad') + '" data-r="' + r.n + '">' + (r.n + 1) + '</button>';
    }).join('');
    review(done.score === N ? 'all' : 'wrong');
  }
  function review(mode) {
    document.querySelectorAll('#mr-filter button').forEach(function (b) {
      var on = b.getAttribute('data-f') === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    var list = done.res.filter(function (r) { return mode === 'all' || !r.correct; });
    $('mr-list').innerHTML = list.map(function (r) {
      var q = r.item.q, p = dep.part(r.item.part);
      return '<div class="card mr-item" id="mr-' + r.n + '"><div class="mr-h"><b>' + (r.n + 1) + '번</b><span class="tag">' + p.emoji + ' ' + esc(p.name) + '</span>' + (q.n ? '<span class="adv-tag">🔺 심화</span>' : '') + '<span class="mr-v ' + (r.correct ? 'ok">맞힘' : r.choice === undefined ? 'bad">미표기' : 'bad">틀림') + '</span></div>' +
        '<p class="rv-q">' + esc(q.q) + '</p>' + (q.box ? '<pre class="q-box">' + esc(q.box) + '</pre>' : '') +
        '<p class="rv-a">내 답 <span class="' + (r.correct ? 'ok' : 'bad') + '">' + (r.choice === undefined ? '미표기' : esc(C[r.choice] + ' ' + q.c[r.choice])) + '</span> · 정답 <span class="ok">' + esc(C[q.a] + ' ' + q.c[q.a]) + '</span></p>' +
        '<div class="rv-why">' + dep.whyHtml(r.item, q.why) + '</div></div>';
    }).join('');
  }
  document.querySelectorAll('#mr-filter button').forEach(function (b) {
    b.addEventListener('click', function () { review(b.getAttribute('data-f')); });
  });
  $('mr-map').addEventListener('click', function (e) {
    var b = e.target.closest('[data-r]'); if (!b) return;
    var n = b.getAttribute('data-r');
    if (!$('mr-' + n)) review('all');
    $('mr-' + n).scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  $('mr-again').addEventListener('click', function () { dep.show('mockcover'); });
  $('mr-home').addEventListener('click', function () { dep.show('home'); });

  return { ready: ready, cover: renderCover };
};
