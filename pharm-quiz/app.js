/* 처음 화면은 누구나 볼 수 있고, '시작'을 누르면 입장 코드(gate.js)로 문제 데이터를 받아온 뒤 진행한다 */
(function () {
  'use strict';

  var PARTS = window.PARTS || [];
  var DATA = {};
  var PER_PART = { ox: 20, mcq: 10 };
  var TYPE_LABEL = { ox: 'O,X', mcq: '5지선다' };
  var SYN_LABEL = { name: '이름 맞추기', struct: '구조 맞추기', rxn: '반응 맞추기' };
  var RXN_CAT = { cc: '탄소골격 형성', rearr: '전위', ox: '산화', red: '환원', coupling: '커플링', hetero: '헤테로고리 합성', subst: '치환·작용기' };
  var SYN_COUNT = 30; // 합성학 1회 문항 수
  var SYN = null;      // 합성학 데이터 (입장 후 필요할 때 로드)
  var RX = null;       // 합성학 named reaction 데이터
  var HB = null;       // 생약학 데이터 { parts, data } (입장 후 필요할 때 로드)
  var HB_PER_PART = { ox: 30, blank: 20 };
  var HB_LABEL = { ox: 'O,X 퀴즈', blank: '5지선다' };
  var PC = null;       // 약제학 데이터 { topics, mcq }
  var PC_PER = { ox: 20, mcq: 10 }; // 약제학: 선택한 파트마다 출제 수
  var PC_LABEL = { ox: 'O,X 퀴즈', mcq: '5지선다' };
  var PL = null;       // 약물학 데이터 { parts, topics, ox, mcq }
  var PL_PER = { ox: 30, mcq: 10 }; // 약물학: 선택한 파트마다 출제 수
  var PL_LABEL = { ox: 'O,X 퀴즈', mcq: '5지선다' };
  var AN = null;       // 분석학 데이터 { parts, topics, mcq }
  var AN_COUNT = 20;
  var MB = null;       // 미생물학 데이터 { parts, topics, mcq } (면역학 포함)
  var MB_PER = 10;     // 미생물학: 파트당 1회 출제 수 (파트 데이터의 per로 덮어쓸 수 있음)
  var PP = null;       // 병태생리학 데이터 { parts, topics, mcq }
  var PP_PER = 10;     // 병태생리학: 선택한 범위마다 출제 수
  var SO = null;       // 사회약학 데이터 { parts, topics, mcq }
  var SO_PER = 10;     // 사회약학: 선택한 범위마다 출제 수
  function mbPer(pid) { var p = mbPart(pid); return p.per || MB_PER; }
  var BC = null;       // 생화학 데이터 { topics, ox, mcq } (입장 후 필요할 때 로드)
  var BC_COUNT = { ox: 30, mcq: 20, blank: 20, struct: 20 };
  var BC_LABEL = { ox: 'O,X 퀴즈', mcq: '5지선다', blank: '빈칸채우기', struct: '구조식 퀴즈' };
  var STORE_KEY = 'pharmquiz-v1';
  var HIST_KEY = 'pharmquiz-hist';

  var $ = function (id) { return document.getElementById(id); };

  // ───── 상태 (설정·최근 결과는 브라우저에 저장되어 처음 화면으로 돌아와도 유지) ─────
  var state = load() || { parts: [], type: null, last: null };
  state.subject = state.subject || 'pharm';
  state.hbParts = state.hbParts || [];
  state.pcParts = state.pcParts || [];
  state.plParts = state.plParts || [];
  state.mbParts = state.mbParts || [];
  state.ppParts = state.ppParts || [];
  state.bcParts = state.bcParts || [];
  state.soParts = state.soParts || [];
  var session = null;

  // ───── 다시 풀기 규칙 (모든 과목 공통) ─────
  // 문제 묶음(과목·파트·유형)마다 최근에 본 문제와 틀린 문제를 기억해 두고,
  // 다음에 고를 때 ① 방금 틀린 문제 → ② 아직 안 본 문제 → ③ 본 지 오래된 문제 순으로 뽑는다.
  var hist = loadHist();
  function loadHist() {
    try { return JSON.parse(localStorage.getItem(HIST_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveHist() {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(hist)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }
  // prio(id)가 클수록(또는 true면) 같은 단계 안에서 먼저 뽑는다 (기출·중요 문제 우선)
  function pick(pool, ids, n, prio) {
    var h = hist[pool] || { seen: [], wrong: [] };
    var has = {}; ids.forEach(function (id) { has[id] = true; });
    var wrong = h.wrong.filter(function (id) { return has[id]; });
    var seen = h.seen.filter(function (id) { return has[id]; }); // 오래된 것 → 최근 순
    var inSeen = {}; seen.forEach(function (id) { inSeen[id] = true; });
    var isWrong = {}; wrong.forEach(function (id) { isWrong[id] = true; });
    var fresh = ids.filter(function (id) { return !inSeen[id] && !isWrong[id]; });
    var old = seen.filter(function (id) { return !isWrong[id]; });
    if (prio) {
      var score = function (id) { return +prio(id) || 0; };
      var first = function (arr) {
        return arr.map(function (id, i) { return [id, i]; })
          .sort(function (x, y) { return score(y[0]) - score(x[0]) || x[1] - y[1]; })
          .map(function (x) { return x[0]; });
      };
      return first(shuffle(wrong)).concat(first(shuffle(fresh)), first(old)).slice(0, n);
    }
    return shuffle(wrong).concat(shuffle(fresh), old).slice(0, n);
  }
  function recordHist(results) {
    var byPool = {};
    results.forEach(function (r) {
      var it = r.item;
      if (!it.pool) return;
      var b = byPool[it.pool] || (byPool[it.pool] = { shown: [], wrong: [] });
      b.shown.push(it.id);
      if (!r.correct) b.wrong.push(it.id);
    });
    Object.keys(byPool).forEach(function (pool) {
      var b = byPool[pool];
      var h = hist[pool] || { seen: [], wrong: [] };
      var shown = {}; b.shown.forEach(function (id) { shown[id] = true; });
      var keep = function (id) { return !shown[id]; };
      h.seen = h.seen.filter(keep).concat(b.shown);
      h.wrong = h.wrong.filter(keep).concat(b.wrong);
      hist[pool] = h;
    });
    saveHist();
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function partById(id) { for (var i = 0; i < PARTS.length; i++) if (PARTS[i].id === id) return PARTS[i]; return null; }
  function isReady(id) { var d = DATA[id]; return !!(d && d.ox && d.ox.length && d.mcq && d.mcq.length); }
  // 랜덤 모의고사(mock.js): 모든 파트에 사례(x) 문항이 충분하면 열린다
  var mock = null;
  function mockReady() { return !!mock && mock.ready(); }

  // 문제 데이터가 들어오면(입장 코드 확인 후) 사용할 수 없는 파트/유형 정리
  function setData(data) {
    DATA = data || {};
    state.parts = (state.parts || []).filter(isReady);
    if (!TYPE_LABEL[state.type]) state.type = null; // 유형 화면에는 O,X와 5지선다만 있다
  }

  // ───── 화면 전환 ─────
  var screens = ['home', 'gate', 'subject', 'syn', 'hbparts', 'hbtype', 'bctype', 'bcparts', 'anparts', 'pcparts', 'pctype', 'plparts', 'pltype', 'mbparts', 'ppparts', 'soparts', 'parts', 'type', 'quiz', 'result', 'mockcover', 'mock', 'mockresult'];
  function show(name) {
    screens.forEach(function (s) { $('screen-' + s).hidden = s !== name; });
    document.body.classList.toggle('exam-mode', name === 'mock');
    if (name === 'home') renderHome();
    if (name === 'mockcover') mock.cover();
    if (name === 'parts') renderParts();
    if (name === 'type') renderType();
    if (name === 'syn') renderSyn();
    if (name === 'hbparts') renderHbParts();
    if (name === 'hbtype') renderHbType();
    if (name === 'mbparts') renderMbParts();
    if (name === 'ppparts') renderPpParts();
    if (name === 'soparts') renderSoParts();
    if (name === 'bctype') renderBcType();
    if (name === 'pcparts') renderPcParts();
    if (name === 'bcparts') renderBcParts();
    if (name === 'pctype') renderPcType();
    if (name === 'plparts') renderPlParts();
    if (name === 'pltype') renderPlType();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-go')); });
  });

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  function partNames(ids) { return ids.map(function (id) { return partById(id).name; }).join(', '); }
  function hbPart(id) {
    var ps = HB ? HB.parts : [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return { id: id, name: id, emoji: '🌿' };
  }
  function hbNames(ids) { return ids.map(function (id) { return hbPart(id).name; }).join(', '); }
  function anName(id) { return id === 'qual' ? '정성' : id === 'quant' ? '정량' : id; }
  function anTopic(id) {
    var ts = AN ? AN.topics : [];
    for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i];
    return { id: id, name: id, emoji: '🔬' };
  }
  document.querySelectorAll('.an-card').forEach(function (c) {
    c.addEventListener('click', function () {
      if (!AN) return;
      state.anPart = c.getAttribute('data-an'); save(); startQuiz();
    });
  });
  function pcTopic(id) {
    var ts = PC ? PC.topics : [];
    for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i];
    return { id: id, name: id, emoji: '⚗️' };
  }
  function plTopic(id) {
    var ts = PL ? PL.topics : [];
    for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i];
    return { id: id, name: id, emoji: '🎯' };
  }
  function mbTopic(id) {
    var ts = MB ? MB.topics : [];
    for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i];
    return { id: id, name: id, emoji: '🦠' };
  }
  function mbPart(id) {
    var ps = MB ? MB.parts : [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return { id: id, name: id, emoji: '🦠' };
  }
  function mbNames(ids) { return ids.map(function (id) { return mbPart(id).name; }).join(', '); }
  function bcTopic(id) {
    var ts = BC ? BC.topics : [];
    for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i];
    return { id: id, name: id, emoji: '🧬' };
  }

  // ───── 국가고시 D-day (2027-01-21 00:00 한국시간 기준, 초 단위) ─────
  var EXAM_AT = Date.UTC(2027, 0, 20, 15, 0, 0); // = 2027-01-21 00:00 KST
  var KST = 9 * 3600 * 1000, DAY = 86400000;
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function tickDday() {
    var now = Date.now(), left = EXAM_AT - now;
    var dNum = Math.floor((EXAM_AT + KST) / DAY) - Math.floor((now + KST) / DAY); // 한국 날짜 기준 D-n
    var tm = $('dday-time');
    tm.hidden = true;
    if (left > 0) {
      $('dday-num').textContent = dNum > 0 ? 'D-' + dNum : 'D-DAY';
      { // 초 단위 카운트다운
        var s = Math.floor(left / 1000);
        var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
        tm.textContent = (d ? d + '일 ' : '') + pad2(h) + ':' + pad2(m) + ':' + pad2(sec);
        tm.hidden = false;
      }
    } else if (dNum >= 0) {
      $('dday-num').textContent = 'D-DAY';
      tm.textContent = '합격 기원 🍀'; tm.hidden = false;
    } else {
      $('dday-num').textContent = 'D+' + (-dNum);
      tm.textContent = '모두 수고했어요 🎉'; tm.hidden = false;
    }
  }
  tickDday();
  setInterval(tickDday, 1000);

  // ───── 1. 처음 화면 ─────
  function renderHome() {
    var hasSetting = state.parts.length && state.type;
    if (state.subject === 'synth') hasSetting = !!state.synMode;
    if (state.subject === 'herb') hasSetting = state.hbParts.length && state.hbType;
    if (state.subject === 'micro') hasSetting = state.mbParts.length > 0;
    if (state.subject === 'patho') hasSetting = state.ppParts.length > 0;
    if (state.subject === 'social') hasSetting = state.soParts.length > 0;
    if (state.subject === 'biochem') hasSetting = !!state.bcType && (state.bcType !== 'blank' || state.bcParts.length);
    if (state.subject === 'pharmaceutics') hasSetting = state.pcParts.length && state.pcType;
    if (state.subject === 'pharmacol') hasSetting = state.plParts.length && state.plType;
    if (state.subject === 'analysis') hasSetting = !!state.anPart;
    $('recent-card').hidden = !(hasSetting || state.last);
    $('recent-setting').textContent = state.subject === 'synth'
      ? '합성학' + (state.synMode ? ' · ' + SYN_LABEL[state.synMode] : '')
      : state.subject === 'micro'
        ? '미생물학' + (MB && state.mbParts.length ? ' · ' + mbNames(state.mbParts) : '')
      : state.subject === 'patho'
        ? '병태생리학' + (PP && state.ppParts.length ? ' · ' + ppNames(state.ppParts) : '')
      : state.subject === 'social'
        ? '사회약학' + (SO && state.soParts.length ? ' · ' + soNames(state.soParts) : '')
      : state.subject === 'biochem'
        ? '생화학' + (state.bcType ? ' · ' + BC_LABEL[state.bcType] : '') + (state.bcType === 'blank' && BC && state.bcParts.length ? ' · ' + bcPartNames(state.bcParts) : '')
      : state.subject === 'analysis'
        ? '분석학' + (state.anPart ? ' · ' + anName(state.anPart) : '')
      : state.subject === 'pharmacol'
        ? '약물학' + (PL && state.plParts.length ? ' · ' + plNames(state.plParts) : '') + (state.plType ? ' · ' + PL_LABEL[state.plType] : '')
      : state.subject === 'pharmaceutics'
        ? '약제학' + (PC && state.pcParts.length ? ' · ' + pcNames(state.pcParts) : '') + (state.pcType ? ' · ' + PC_LABEL[state.pcType] : '')
      : state.subject === 'herb'
        ? '생약학' + (HB && state.hbParts.length ? ' · ' + hbNames(state.hbParts) : '') + (state.hbType ? ' · ' + HB_LABEL[state.hbType] : '')
      : state.type === 'mock'
        ? '랜덤 모의고사'
        : (state.parts.length ? partNames(state.parts) : '-') + (state.type ? ' · ' + TYPE_LABEL[state.type] : '');
    $('recent-result-row').hidden = !state.last;
    if (state.last) {
      $('recent-result').textContent = state.last.label + ' · ' + state.last.score + '/' + state.last.total +
        ' (' + Math.round(state.last.score / state.last.total * 100) + '%)';
    }
  }
  // 시작: 이미 입장한 기기면 바로 과목 선택, 아니면 입장 코드 화면
  $('btn-start').addEventListener('click', function () {
    if (window.__quizUnlocked) { show('subject'); return; }
    show('gate');
    window.dispatchEvent(new Event('quiz:gate'));
  });
  window.addEventListener('quiz:unlocked', function (e) {
    setData(e.detail);
    if (!$('screen-gate').hidden) show('subject');
  });

  // ───── 과목 선택 ─────
  document.querySelectorAll('.subject-card').forEach(function (c) {
    c.addEventListener('click', function () {
      var sub = c.getAttribute('data-subject');
      if (sub === 'pharm') { state.subject = 'pharm'; save(); show('parts'); return; }
      var cfg = sub === 'synth'
        ? { name: '합성학', loaded: !!SYN, load: window.loadSynth, set: function (d) { SYN = d.drugs; RX = d.rxns || []; }, screen: 'syn' }
        : sub === 'analysis'
          ? { name: '분석학', loaded: !!AN, load: window.loadAnalysis, set: function (d) { AN = d; }, screen: 'anparts' }
        : sub === 'pharmacol'
          ? { name: '약물학', loaded: !!PL, load: window.loadPharmacol, set: function (d) { PL = d; var ok = {}; d.parts.forEach(function (p) { ok[p.id] = true; }); state.plParts = state.plParts.filter(function (id) { return ok[id]; }); }, screen: 'plparts' }
        : sub === 'pharmaceutics'
          ? { name: '약제학', loaded: !!PC, load: window.loadPharmaceutics, set: function (d) { PC = d; var ok = {}; d.parts.forEach(function (p) { ok[p.id] = true; }); state.pcParts = state.pcParts.filter(function (id) { return ok[id]; }); }, screen: 'pcparts' }
        : sub === 'micro'
          ? { name: '미생물학', loaded: !!MB, load: window.loadMicro, set: function (d) { MB = d; var ok = {}; d.parts.forEach(function (p) { ok[p.id] = true; }); state.mbParts = state.mbParts.filter(function (id) { return ok[id]; }); }, screen: 'mbparts' }
        : sub === 'patho'
          ? { name: '병태생리학', loaded: !!PP, load: window.loadPatho, set: function (d) { PP = d; var ok = {}; d.parts.forEach(function (p) { ok[p.id] = true; }); state.ppParts = state.ppParts.filter(function (id) { return ok[id]; }); }, screen: 'ppparts' }
        : sub === 'social'
          ? { name: '사회약학', loaded: !!SO, load: window.loadSocial, set: function (d) { SO = d; var ok = {}; d.parts.forEach(function (p) { ok[p.id] = true; }); state.soParts = state.soParts.filter(function (id) { return ok[id]; }); }, screen: 'soparts' }
        : sub === 'biochem'
          ? { name: '생화학', loaded: !!BC, load: window.loadBiochem, set: function (d) { BC = d; }, screen: 'bctype' }
          : { name: '생약학', loaded: !!HB, load: window.loadHerb, set: setHerb, screen: 'hbparts' };
      if (cfg.loaded) { state.subject = sub; save(); show(cfg.screen); return; }
      c.disabled = true;
      toast(cfg.name + ' 문제를 불러오는 중…');
      cfg.load().then(function (data) {
        cfg.set(data);
        state.subject = sub; save(); show(cfg.screen);
      }).catch(function (err) {
        toast(err && /gzip/.test(err.message) ? '이 브라우저에서는 열 수 없어요. 최신 크롬/사파리로 열어주세요' : cfg.name + ' 문제를 불러오지 못했어요. 잠시 후 다시 시도해주세요');
      }).then(function () { c.disabled = false; });
    });
  });

  // ───── 합성학 유형 선택 ─────
  function renderSyn() {
    $('syn-count').textContent = '약물 ' + SYN.length + '개 · Named reaction ' + (RX ? RX.length : 0) + '종 · 회당 ' + SYN_COUNT + '문제 랜덤';
    document.querySelectorAll('.syn-card').forEach(function (c) {
      c.classList.toggle('selected', state.synMode === c.getAttribute('data-syn'));
    });
    var synN = state.synMode === 'rxn' ? Math.min(SYN_COUNT, RX ? RX.length : SYN_COUNT) : SYN_COUNT;
    $('syn-summary').textContent = state.synMode ? SYN_LABEL[state.synMode] + ' · 5지선다 ' + synN + '문제' : '';
    $('btn-syn-next').disabled = !state.synMode;
  }
  document.querySelectorAll('.syn-card').forEach(function (c) {
    c.addEventListener('click', function () { state.synMode = c.getAttribute('data-syn'); save(); renderSyn(); });
  });
  $('btn-syn-next').addEventListener('click', function () { if (state.synMode) startQuiz(); });
  if (window.__quizUnlocked) setData(window.QUIZ_DATA);

  // ───── 약제학 파트·유형 선택 ─────
  function pcPart(id) {
    var ps = PC ? PC.parts : [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return { id: id, name: id, emoji: '⚗️' };
  }
  function pcNames(ids) { return ids.map(function (id) { return pcPart(id).name; }).join(', '); }
  function pcCountOf(id, type) { return PC[type].filter(function (q) { return q.part === id; }).length; }
  function renderPcParts() {
    var grid = $('pc-grid');
    grid.innerHTML = '';
    PC.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.pcParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span><small>' + esc(p.desc || '') + '</small></span>';
      b.addEventListener('click', function () {
        var i = state.pcParts.indexOf(p.id);
        if (i > -1) state.pcParts.splice(i, 1); else state.pcParts.push(p.id);
        state.pcParts = PC.parts.map(function (x) { return x.id; }).filter(function (id) { return state.pcParts.indexOf(id) > -1; });
        save(); renderPcParts();
      });
      grid.appendChild(b);
    });
    var all = state.pcParts.length === PC.parts.length;
    $('btn-pc-all').textContent = all ? '전체 해제' : '전체 선택';
    $('btn-pc-next').disabled = state.pcParts.length === 0;
  }
  $('btn-pc-all').addEventListener('click', function () {
    state.pcParts = state.pcParts.length === PC.parts.length ? [] : PC.parts.map(function (x) { return x.id; });
    save(); renderPcParts();
  });
  $('btn-pc-next').addEventListener('click', function () { if (state.pcParts.length) show('pctype'); });
  function pcCount() {
    return state.pcParts.reduce(function (s, id) { return s + Math.min(PC_PER[state.pcType], pcCountOf(id, state.pcType)); }, 0);
  }
  function renderPcType() {
    $('pc-parts-label').textContent = '선택한 파트: ' + pcNames(state.pcParts);
    document.querySelectorAll('.pc-card').forEach(function (c) {
      c.classList.toggle('selected', state.pcType === c.getAttribute('data-pc'));
    });
    $('pc-summary').textContent = state.pcType ? PC_LABEL[state.pcType] + ' 총 ' + pcCount() + '문제 · 순서 랜덤' : '';
    $('btn-pctype-next').disabled = !state.pcType;
  }
  document.querySelectorAll('.pc-card').forEach(function (c) {
    c.addEventListener('click', function () { state.pcType = c.getAttribute('data-pc'); save(); renderPcType(); });
  });
  $('btn-pctype-next').addEventListener('click', function () { if (state.pcType && state.pcParts.length) startQuiz(); });

  // ───── 약물학 파트·유형 선택 ─────
  function plPart(id) {
    var ps = PL ? PL.parts : [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return { id: id, name: id, emoji: '🎯' };
  }
  function plNames(ids) { return ids.map(function (id) { return plPart(id).name; }).join(', '); }
  function plCountOf(id, type) { return PL[type].filter(function (q) { return q.part === id; }).length; }
  function renderPlParts() {
    var grid = $('pl-grid');
    grid.innerHTML = '';
    PL.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.plParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span><small>' + esc(p.desc || '') + '</small></span>';
      b.addEventListener('click', function () {
        var i = state.plParts.indexOf(p.id);
        if (i > -1) state.plParts.splice(i, 1); else state.plParts.push(p.id);
        state.plParts = PL.parts.map(function (x) { return x.id; }).filter(function (id) { return state.plParts.indexOf(id) > -1; });
        save(); renderPlParts();
      });
      grid.appendChild(b);
    });
    $('btn-pl-all').textContent = state.plParts.length === PL.parts.length ? '전체 해제' : '전체 선택';
    $('btn-pl-next').disabled = state.plParts.length === 0;
  }
  $('btn-pl-all').addEventListener('click', function () {
    state.plParts = state.plParts.length === PL.parts.length ? [] : PL.parts.map(function (x) { return x.id; });
    save(); renderPlParts();
  });
  $('btn-pl-next').addEventListener('click', function () { if (state.plParts.length) show('pltype'); });
  function plCount() {
    return state.plParts.reduce(function (s, id) { return s + Math.min(PL_PER[state.plType], plCountOf(id, state.plType)); }, 0);
  }
  function renderPlType() {
    $('pl-parts-label').textContent = '선택한 파트: ' + plNames(state.plParts);
    document.querySelectorAll('.pl-card').forEach(function (c) {
      c.classList.toggle('selected', state.plType === c.getAttribute('data-pl'));
    });
    $('pl-summary').textContent = state.plType ? PL_LABEL[state.plType] + ' 총 ' + plCount() + '문제 · 순서 랜덤' : '';
    $('btn-pltype-next').disabled = !state.plType;
  }
  document.querySelectorAll('.pl-card').forEach(function (c) {
    c.addEventListener('click', function () { state.plType = c.getAttribute('data-pl'); save(); renderPlType(); });
  });
  $('btn-pltype-next').addEventListener('click', function () { if (state.plType && state.plParts.length) startQuiz(); });

  // ───── 면역학 유형 선택 ─────
  function mbCountOf(pid) {
    return MB ? MB.mcq.filter(function (q) { return q.part === pid; }).length : 0;
  }
  function renderMbParts() {
    var grid = $('mb-grid');
    grid.innerHTML = '';
    MB.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.mbParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span><small>5지선다 ' + Math.min(p.per || MB_PER, mbCountOf(p.id)) + '문제</small></span>';
      b.addEventListener('click', function () {
        var i = state.mbParts.indexOf(p.id);
        if (i > -1) state.mbParts.splice(i, 1); else state.mbParts.push(p.id);
        state.mbParts = MB.parts.map(function (x) { return x.id; }).filter(function (id) { return state.mbParts.indexOf(id) > -1; });
        save(); renderMbParts();
      });
      grid.appendChild(b);
    });
    $('btn-mb-all').textContent = state.mbParts.length === MB.parts.length ? '전체 해제' : '전체 선택';
    $('mb-summary').textContent = !state.mbParts.length ? '' : '5지선다 ' + mbCount() + '문제 · 순서 랜덤';
    $('btn-mb-next').disabled = state.mbParts.length === 0;
  }
  function mbCount() {
    return state.mbParts.reduce(function (s, id) { return s + Math.min(mbPer(id), mbCountOf(id)); }, 0);
  }
  $('btn-mb-all').addEventListener('click', function () {
    state.mbParts = state.mbParts.length === MB.parts.length ? [] : MB.parts.map(function (x) { return x.id; });
    save(); renderMbParts();
  });
  $('btn-mb-next').addEventListener('click', function () { if (state.mbParts.length) startQuiz(); });

  // ───── 병태생리학 범위 선택 ─────
  function ppFind(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id, name: id, emoji: '🩺' };
  }
  function ppNames(ids) { return ids.map(function (id) { return ppFind(PP.parts, id).name; }).join(', '); }
  function renderPpParts() {
    var grid = $('pp-grid');
    grid.innerHTML = '';
    PP.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.ppParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span><small>' + esc(p.desc || '') + '</small></span>';
      b.addEventListener('click', function () {
        var i = state.ppParts.indexOf(p.id);
        if (i > -1) state.ppParts.splice(i, 1); else state.ppParts.push(p.id);
        state.ppParts = PP.parts.map(function (x) { return x.id; }).filter(function (id) { return state.ppParts.indexOf(id) > -1; });
        save(); renderPpParts();
      });
      grid.appendChild(b);
    });
    $('btn-pp-all').textContent = state.ppParts.length === PP.parts.length ? '전체 해제' : '전체 선택';
    $('pp-summary').textContent = !state.ppParts.length ? '' : '5지선다 ' + state.ppParts.length * PP_PER + '문제 · 순서 랜덤';
    $('btn-pp-next').disabled = state.ppParts.length === 0;
  }
  $('btn-pp-all').addEventListener('click', function () {
    state.ppParts = state.ppParts.length === PP.parts.length ? [] : PP.parts.map(function (x) { return x.id; });
    save(); renderPpParts();
  });
  $('btn-pp-next').addEventListener('click', function () { if (state.ppParts.length) startQuiz(); });

  // ───── 사회약학 범위 선택 ─────
  function soFind(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id, name: id, emoji: '🏛️' };
  }
  function soNames(ids) { return ids.map(function (id) { return soFind(SO.parts, id).name; }).join(', '); }
  function renderSoParts() {
    var grid = $('so-grid');
    grid.innerHTML = '';
    SO.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.soParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span><small>' + esc(p.desc || '') + '</small></span>';
      b.addEventListener('click', function () {
        var i = state.soParts.indexOf(p.id);
        if (i > -1) state.soParts.splice(i, 1); else state.soParts.push(p.id);
        state.soParts = SO.parts.map(function (x) { return x.id; }).filter(function (id) { return state.soParts.indexOf(id) > -1; });
        save(); renderSoParts();
      });
      grid.appendChild(b);
    });
    $('btn-so-all').textContent = state.soParts.length === SO.parts.length ? '전체 해제' : '전체 선택';
    $('so-summary').textContent = !state.soParts.length ? '' : '5지선다 ' + state.soParts.length * SO_PER + '문제 · 순서 랜덤';
    $('btn-so-next').disabled = state.soParts.length === 0;
  }
  $('btn-so-all').addEventListener('click', function () {
    state.soParts = state.soParts.length === SO.parts.length ? [] : SO.parts.map(function (x) { return x.id; });
    save(); renderSoParts();
  });
  $('btn-so-next').addEventListener('click', function () { if (state.soParts.length) startQuiz(); });

  // ───── 생화학 유형 선택 ─────
  function renderBcType() {
    $('bc-count').textContent = 'O,X ' + BC.ox.length + '문제 · 5지선다 ' + BC.mcq.length + '문제' + (BC.blank ? ' · 빈칸채우기 ' + BC.blank.length + '문제' : '');
    document.querySelectorAll('.bc-card').forEach(function (c) {
      c.classList.toggle('selected', state.bcType === c.getAttribute('data-bc'));
    });
    $('bc-summary').textContent = !state.bcType ? '' : state.bcType === 'blank' ? '빈칸채우기 · 다음 화면에서 파트 선택' : BC_LABEL[state.bcType] + ' ' + BC_COUNT[state.bcType] + '문제 · 순서 랜덤';
    $('btn-bctype-next').disabled = !state.bcType;
  }
  document.querySelectorAll('.bc-card').forEach(function (c) {
    c.addEventListener('click', function () { state.bcType = c.getAttribute('data-bc'); save(); renderBcType(); });
  });
  $('btn-bctype-next').addEventListener('click', function () {
    if (!state.bcType) return;
    if (state.bcType === 'blank') show('bcparts'); else startQuiz();
  });

  // ───── 생화학 빈칸채우기 파트 선택 (파트는 데이터의 blankParts 로 추가 가능) ─────
  function bcPart(id) {
    var ps = (BC && BC.blankParts) || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return { id: id, name: id, emoji: '🧬' };
  }
  function bcPartNames(ids) { return ids.map(function (id) { return bcPart(id).name; }).join(', '); }
  function bcBlankOf(id) { return BC.blank.filter(function (q) { return q.part === id; }).length; }
  function renderBcParts() {
    var ok = {}; BC.blankParts.forEach(function (p) { ok[p.id] = true; });
    state.bcParts = state.bcParts.filter(function (id) { return ok[id]; });
    var grid = $('bc-grid');
    grid.innerHTML = '';
    BC.blankParts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.bcParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="pc-name"><span class="name">' + esc(p.name) + '</span></span>';
      b.addEventListener('click', function () {
        var i = state.bcParts.indexOf(p.id);
        if (i > -1) state.bcParts.splice(i, 1); else state.bcParts.push(p.id);
        state.bcParts = BC.blankParts.map(function (x) { return x.id; }).filter(function (id) { return state.bcParts.indexOf(id) > -1; });
        save(); renderBcParts();
      });
      grid.appendChild(b);
    });
    $('btn-bc-all').textContent = state.bcParts.length === BC.blankParts.length ? '전체 해제' : '전체 선택';
    var n = state.bcParts.reduce(function (s, id) { return s + Math.min(BC_COUNT.blank, bcBlankOf(id)); }, 0);
    $('bcparts-summary').textContent = state.bcParts.length ? '빈칸채우기 총 ' + n + '문제 · 순서 랜덤' : '';
    $('btn-bcparts-next').disabled = state.bcParts.length === 0;
  }
  $('btn-bc-all').addEventListener('click', function () {
    state.bcParts = state.bcParts.length === BC.blankParts.length ? [] : BC.blankParts.map(function (x) { return x.id; });
    save(); renderBcParts();
  });
  $('btn-bcparts-next').addEventListener('click', function () { if (state.bcType === 'blank' && state.bcParts.length) startQuiz(); });

  // ───── 생약학 파트·유형 선택 ─────
  function setHerb(data) {
    HB = data;
    var ok = {}; HB.parts.forEach(function (p) { ok[p.id] = true; });
    state.hbParts = state.hbParts.filter(function (id) { return ok[id]; });
  }
  function renderHbParts() {
    var grid = $('hb-grid');
    grid.innerHTML = '';
    HB.parts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'part' + (state.hbParts.indexOf(p.id) > -1 ? ' selected' : '');
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="name">' + esc(p.name) + '</span>' +
        '<span class="sub">생약 ' + p.herbs + '개</span>';
      b.addEventListener('click', function () {
        var i = state.hbParts.indexOf(p.id);
        if (i > -1) state.hbParts.splice(i, 1); else state.hbParts.push(p.id);
        state.hbParts = HB.parts.map(function (x) { return x.id; }).filter(function (id) { return state.hbParts.indexOf(id) > -1; });
        save(); renderHbParts();
      });
      grid.appendChild(b);
    });
    $('btn-hb-next').disabled = state.hbParts.length === 0;
  }
  $('btn-hb-next').addEventListener('click', function () { if (state.hbParts.length) show('hbtype'); });
  function renderHbType() {
    $('hb-parts-label').textContent = '선택한 파트: ' + hbNames(state.hbParts);
    document.querySelectorAll('.hb-card').forEach(function (c) {
      c.classList.toggle('selected', state.hbType === c.getAttribute('data-hb'));
    });
    $('hb-summary').textContent = state.hbType ? '총 ' + hbCount() + '문제 · 순서 랜덤' : '';
    $('btn-hbtype-next').disabled = !state.hbType;
  }
  function hbCount() {
    return state.hbParts.reduce(function (s, id) { return s + Math.min(HB_PER_PART[state.hbType], HB.data[id][state.hbType].length); }, 0);
  }
  document.querySelectorAll('.hb-card').forEach(function (c) {
    c.addEventListener('click', function () { state.hbType = c.getAttribute('data-hb'); save(); renderHbType(); });
  });
  $('btn-hbtype-next').addEventListener('click', function () { if (state.hbType && state.hbParts.length) startQuiz(); });

  // ───── 2. 파트 선택 ─────
  function renderParts() {
    var grid = $('part-grid');
    grid.innerHTML = '';
    PARTS.forEach(function (p) {
      var ready = isReady(p.id);
      var b = document.createElement('button');
      b.className = 'part' + (state.parts.indexOf(p.id) > -1 ? ' selected' : '');
      b.disabled = !ready;
      b.innerHTML = '<span class="emoji">' + p.emoji + '</span><span class="name">' + esc(p.name) + '</span>' +
        (ready ? '' : '<span class="soon">준비중</span>');
      b.addEventListener('click', function () {
        var i = state.parts.indexOf(p.id);
        if (i > -1) state.parts.splice(i, 1); else state.parts.push(p.id);
        // 파트 순서는 항상 목록 순서로 유지
        state.parts = PARTS.map(function (x) { return x.id; }).filter(function (id) { return state.parts.indexOf(id) > -1; });
        save(); renderParts();
      });
      grid.appendChild(b);
    });
    $('btn-parts-next').disabled = state.parts.length === 0;
    $('btn-mock').hidden = !mockReady();
  }
  $('btn-mock').addEventListener('click', function () { show('mockcover'); });
  $('btn-parts-next').addEventListener('click', function () { if (state.parts.length) show('type'); });

  // ───── 3. 유형 선택 ─────
  function renderType() {
    $('type-parts-label').textContent = '선택한 파트: ' + partNames(state.parts);
    document.querySelectorAll('.type-card[data-type]').forEach(function (c) {
      var t = c.getAttribute('data-type');
      c.classList.toggle('selected', state.type === t);
    });
    $('type-summary').textContent = state.type ? '총 ' + countFor(state.type) + '문제 · 순서 랜덤' : '';
    $('btn-type-next').disabled = !state.type;
  }
  function countFor(type) {
    return state.parts.reduce(function (s, id) { return s + Math.min(PER_PART[type], DATA[id][type].length); }, 0);
  }
  document.querySelectorAll('.type-card[data-type]').forEach(function (c) {
    c.addEventListener('click', function () {
      state.type = c.getAttribute('data-type');
      save(); renderType();
    });
  });
  $('btn-type-next').addEventListener('click', function () {
    if (state.type) startQuiz();
  });

  // ───── 4. 퀴즈 ─────
  // 합성학 해설: "Ketamine(케타민) · 1장 전신마취약물" + 두 자료의 이야기
  function synExp(d) {
    // 현재는 이야기 제목만 공개 (세부 이야기·합성 반응 암기는 데이터에 넣지 않음)
    var parts = ['📖 ' + d.head + (d.detail ? '\n' + d.detail : '')];
    if (d.head2 || d.steps2) parts.push('📖 ' + [d.head2, d.steps2].filter(Boolean).join('\n'));
    if (d.rxn2) parts.push('🧪 ' + d.rxn2);
    return parts.join('\n');
  }
  // 합성학: 오답 보기는 비슷한 약물에서 뽑는다 (구조 맞추기 = 구조가 비슷한 약물, 이름 맞추기 = 이름·구조가 비슷한 약물)
  // 합성학 '반응 맞추기': 반응식을 보여주고 named reaction 이름을 5지선다로 (오답은 같은 계열 반응)
  function buildSynRxn() {
    var pool = 'syn:rxn';
    var idx = {}; RX.forEach(function (d, i) { idx[d.name] = i; });
    var names = pick(pool, RX.map(function (d) { return d.name; }), Math.min(SYN_COUNT, RX.length),
      function (nm) { return RX[idx[nm]].pri || 0; });
    return shuffle(names).map(function (name) {
      var i = idx[name], d = RX[i];
      var opts = shuffle([i].concat(shuffle((d.near || []).slice(0, 8)).slice(0, 4)));
      var q = {
        q: '다음 반응의 이름은?',
        svg: d.svg, cond: d.cond, cat: d.cat,
        opts: opts.map(function (j) { return RX[j]; }), a: opts.indexOf(i),
        exp: d.ko + ' (' + d.name + ') · ' + d.cond
      };
      q.c = q.opts.map(function (o) { return o.ko + ' (' + o.name + ')'; });
      return { part: d.cat, kind: 'syn-rxn', q: q, pool: pool, id: name };
    });
  }
  function buildSynth() {
    if (state.synMode === 'rxn') return buildSynRxn();
    var pool = 'syn:' + state.synMode;
    var idx = {}; SYN.forEach(function (d, i) { idx[d.name] = i; });
    var names = pick(pool, SYN.map(function (d) { return d.name; }), SYN_COUNT);
    return shuffle(names).map(function (name) {
      var i = idx[name];
      var d = SYN[i];
      var pool = (state.synMode === 'name' ? d.nearN : d.near) || d.near;
      var opts = shuffle([i].concat(shuffle(pool.slice(0, 6)).slice(0, 4)));
      var q = {
        q: state.synMode === 'name' ? '다음 구조를 가진 약물의 이름은?' : '다음 약물의 구조로 옳은 것은?',
        name: d.name, svg: d.svg, opts: opts.map(function (j) { return SYN[j]; }), a: opts.indexOf(i),
        exp: d.name + '(' + d.ko + ') · ' + d.ch, detail: synExp(d), ch: d.ch, cls: d.cls
      };
      q.c = q.opts.map(function (o) { return o.name; });
      return { part: d.ch, kind: state.synMode === 'name' ? 'syn-name' : 'syn-struct', q: q, pool: pool, id: name };
    });
  }
  // 생화학 구조식 퀴즈: 구조를 보여주고 이름을 5지선다로 맞추기 (오답 보기는 같은 계열 분자)
  function buildBcStruct() {
    var ST = BC.struct;
    var idx = {}; ST.forEach(function (d, i) { idx[d.name] = i; });
    var pool = 'bc:struct';
    var names = pick(pool, ST.map(function (d) { return d.name; }), Math.min(BC_COUNT.struct, ST.length),
      function (nm) { return ST[idx[nm]].pri || 0; });
    return shuffle(names).map(function (name) {
      var i = idx[name], d = ST[i];
      var opts = shuffle([i].concat(shuffle((d.near || []).slice(0, 8)).slice(0, 4)));
      var q = {
        q: '다음 구조를 가진 물질의 이름은?',
        name: d.name, svg: d.svg, opts: opts.map(function (j) { return ST[j]; }), a: opts.indexOf(i),
        exp: d.ko + ' (' + d.name + ') · ' + d.role
      };
      q.c = q.opts.map(function (o) { return o.ko + ' (' + o.name + ')'; });
      return { part: d.topic, kind: 'bc-struct', q: q, pool: pool, id: name };
    });
  }

  // 5지선다에서 '심화' 문항이 전체의 약 20%가 되도록 먼저 뽑고, 나머지는 심화가 아닌 문항으로만 채운다
  function pickMix(pool, ids, n, prio, isAdv) {
    var advIds = ids.filter(isAdv);
    var nonAdv = ids.filter(function (id) { return !isAdv(id); });
    var nAdv = Math.min(advIds.length, Math.round(n * 0.2));
    var a = nAdv > 0 ? pick(pool, advIds, nAdv, prio) : [];
    return a.concat(pick(pool, nonAdv, n - a.length, prio));
  }
  // 한 묶음(qs)에서 n문제 고르기 (다시 풀기 규칙 적용)
  // isNew: 최근 출제 개념이 아닌 문항. 한 묶음의 20%만 넣고 나머지 80%는 최근 출제 개념으로 채운다
  function pickItems(pool, part, kind, qs, n, isNew) {
    // 사례 문항은 고유 키(k)로, 나머지는 순번으로 기억한다
    var by = {};
    // off: 출제에서 뺀 문항. 순번 기억이 밀리지 않게 데이터에는 남겨 둔다
    var ids = qs.map(function (q, i) { var id = part + ':' + kind + ':' + (q.k || i); by[id] = q; return id; })
      .filter(function (id) { return !by[id].off; });
    var prio = function (id) { return by[id].e ? 2 : by[id].past ? 1 : 0; };
    var h = hist[pool] || { seen: [], wrong: [] };
    // 사례(x) 문항이 있으면 안 풀었거나 틀린 것부터 60%까지 먼저 채운다
    var take = function (from, cnt) {
      var todo = from.filter(function (id) { return by[id].x && (h.seen.indexOf(id) < 0 || h.wrong.indexOf(id) > -1); });
      var nx = Math.round(cnt * 0.6), a = pick(pool, todo, nx), used = {};
      a.forEach(function (id) { used[id] = true; });
      var rest = from.filter(function (id) { return !used[id] && !(a.length === nx && by[id].x); });
      return a.concat(pick(pool, rest, cnt - a.length, prio));
    };
    var fresh = ids.filter(function (id) { return isNew(by[id]); });
    var base = ids.filter(function (id) { return !isNew(by[id]); });
    var nNew = Math.max(Math.min(fresh.length, Math.round(n * 0.2)), n - base.length);
    return take(fresh, nNew).concat(take(base, n - nNew)).map(function (id) {
      return { part: part, kind: kind, q: by[id], pool: pool, id: id };
    });
  }
  // 생약학 5지선다: 최근 3개년 시험의 유형 비율대로 80%를 채우고, 나머지 20%는 심화·그 밖의 유형(f 없음)으로 채운다
  // f: h 생약·약용식물 / c 화합물 / g 화합물군·생합성·확인시험·작용 / b 본초 효능 / r 한약제제 / z 장부·기(氣)
  var HERB_MIX = [['h', 6], ['c', 4], ['g', 3], ['b', 1], ['r', 1], ['z', 1]];
  function pickHerb(part, qs, n) {
    var pool = 'hb:' + part + ':blank:x';
    var h = hist[pool] || { seen: [], wrong: [] };
    var by = {}, ids = [], out = [], used = {}, concept = {}, left = {};
    qs.forEach(function (q, i) { if (q.x) { var id = part + ':blank:' + i; by[id] = q; ids.push(id); } });
    // 이미 푼 문항은 점수를 매기지 않아 오래전에 푼 것부터 다시 나온다
    var prio = function (id) { return h.seen.indexOf(id) < 0 ? by[id].pri || 0 : 0; };
    var key = function (id) { return by[id].s || by[id].c[by[id].a]; };
    var add = function (id) { used[id] = true; concept[key(id)] = true; out.push(id); };
    var take = function (ok, cnt) {
      var order = pick(pool, ids.filter(function (id) { return !used[id] && !by[id].set && ok(by[id]); }), ids.length, prio);
      var got = 0;
      [true, false].forEach(function (distinct) { // 한 회에 같은 생약·성분이 겹치지 않게 먼저 고른다
        order.forEach(function (id) {
          if (got < cnt && !used[id] && !(distinct && concept[key(id)])) { add(id); got++; }
        });
      });
      return got;
    };
    HERB_MIX.forEach(function (m) { left[m[0]] = m[1]; });
    // 두 문항 사례: 안 풀었거나 틀린 것이 있으면 한 묶음
    var sets = shuffle(ids.filter(function (id) { return by[id].set && (h.seen.indexOf(id) < 0 || h.wrong.indexOf(id) > -1); }));
    if (sets.length) ids.forEach(function (id) { if (by[id].set === by[sets[0]].set) { add(id); left[by[id].f]--; } });
    take(function (q) { return !q.f; }, Math.round(n * 0.2)); // 심화(pri가 높아 먼저) → 그 밖의 유형
    HERB_MIX.forEach(function (m) { take(function (q) { return q.f === m[0]; }, left[m[0]]); });
    if (out.length < n) take(function (q) { return q.f === 'h'; }, n - out.length);
    return out.map(function (id) { return { part: part, kind: 'blank', q: by[id], pool: pool, id: id }; });
  }
  // 약물치료학: 최근 출제 개념이 아닌 주변·다른 개념 문항. 사례 문항은 n, 5지선다는 e·과거 출제(past) 표시가 모두 없는 것,
  // O,X는 e·과거 출제(past)·중요/개정(tag) 표시가 모두 없는 것
  function isNewConcept(q) { return q.x ? !!q.n : q.c ? !(q.e || q.past) : !!q.adv || !(q.e || q.past || q.tag); }
  function buildQuestions() {
    if (state.subject === 'synth') return buildSynth();
    var list = [];
    if (state.subject === 'analysis') {
      var aqs = AN.mcq, apool = 'an:' + state.anPart + ':mcq', aids = [];
      aqs.forEach(function (q, i) { if (q.part === state.anPart) aids.push('an:mcq:' + i); });
      return shuffle(pickMix(apool, aids, AN_COUNT, function (id) { return aqs[+id.split(':').pop()].pri || 0; }, function (id) { return !!aqs[+id.split(':').pop()].adv; }).map(function (id) {
        var q = aqs[+id.split(':').pop()];
        return { part: q.topic, kind: 'mcq', q: q, pool: apool, id: id };
      }));
    }
    if (state.subject === 'pharmacol') {
      var lt = state.plType, lqs = PL[lt];
      var lprio = function (id) { return lqs[+id.split(':').pop()].pri || 0; };
      state.plParts.forEach(function (pid) {
        var pool = 'pl:' + pid + ':' + lt;
        var ids = [];
        lqs.forEach(function (q, i) { if (q.part === pid) ids.push('pl:' + lt + ':' + i); });
        list = list.concat(pickMix(pool, ids, PL_PER[lt], lprio, function (id) { return !!lqs[+id.split(':').pop()].adv; }).map(function (id) {
          return { part: pid, kind: lt, q: lqs[+id.split(':').pop()], pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'pharmaceutics') {
      var pt = state.pcType, pqs = PC[pt];
      var prio = function (id) { return pqs[+id.split(':').pop()].pri || 0; };
      state.pcParts.forEach(function (pid) {
        var pool = 'pc:' + pid + ':' + pt;
        var ids = [];
        pqs.forEach(function (q, i) { if (q.part === pid) ids.push('pc:' + pt + ':' + i); });
        list = list.concat(pickMix(pool, ids, PC_PER[pt], prio, function (id) { return !!pqs[+id.split(':').pop()].adv; }).map(function (id) {
          return { part: pid, kind: pt, q: pqs[+id.split(':').pop()], pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'micro') {
      var mqs = MB.mcq;
      var mprio = function (id) { return mqs[+id.split(':').pop()].pri || 0; };
      state.mbParts.forEach(function (pid) {
        var pool = 'mb:' + pid;
        var ids = [];
        mqs.forEach(function (q, i) { if (q.part === pid) ids.push('mb:' + i); });
        list = list.concat(pickMix(pool, ids, mbPer(pid), mprio, function (id) {
          return !!mqs[+id.split(':').pop()].adv;
        }).map(function (id) {
          return { part: pid, kind: 'mcq', q: mqs[+id.split(':').pop()], pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'patho') {
      var ppq = function (id) { return PP.mcq[+id.split(':').pop()]; };
      state.ppParts.forEach(function (pid) {
        var pool = 'pp:' + pid, ids = [];
        PP.mcq.forEach(function (q, i) { if (q.part === pid) ids.push('pp:' + i); });
        list = list.concat(pickMix(pool, ids, PP_PER, function (id) { return ppq(id).pri || 0; }, function (id) { return !!ppq(id).adv; }).map(function (id) {
          return { part: pid, kind: 'mcq', q: ppq(id), pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'social') {
      var soq = function (id) { return SO.mcq[+id.split(':').pop()]; };
      state.soParts.forEach(function (pid) {
        var pool = 'so:' + pid, ids = [];
        SO.mcq.forEach(function (q, i) { if (q.part === pid) ids.push('so:' + i); });
        list = list.concat(pickMix(pool, ids, SO_PER, function (id) { return soq(id).pri || 0; }, function (id) { return !!soq(id).adv; }).map(function (id) {
          return { part: pid, kind: 'mcq', q: soq(id), pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'biochem' && state.bcType === 'struct') return buildBcStruct();
    if (state.subject === 'biochem' && state.bcType === 'blank') {
      var blq = BC.blank;
      var bprio = function (id) { return blq[+id.split(':').pop()].pri || 0; };
      state.bcParts.forEach(function (pid) {
        var pool = 'bc:blank:' + pid, ids = [];
        blq.forEach(function (q, i) { if (q.part === pid) ids.push('bc:blank:' + i); });
        list = list.concat(pick(pool, ids, BC_COUNT.blank, bprio).map(function (id) {
          var q = blq[+id.split(':').pop()];
          return { part: q.topic, kind: 'mcq', q: q, pool: pool, id: id };
        }));
      });
      return shuffle(list);
    }
    if (state.subject === 'biochem') {
      var bqs = BC[state.bcType];
      var bids = bqs.map(function (_, i) { return 'bc:' + state.bcType + ':' + i; });
      return shuffle(pickMix('bc:' + state.bcType, bids, BC_COUNT[state.bcType], function (id) {
        return bqs[+id.split(':').pop()].pri || 0;
      }, function (id) { return !!bqs[+id.split(':').pop()].adv; }).map(function (id) {
        var q = bqs[+id.split(':').pop()];
        return { part: q.topic, kind: state.bcType === 'blank' ? 'mcq' : state.bcType, q: q, pool: 'bc:' + state.bcType, id: id };
      }));
    }
    if (state.subject === 'herb') {
      state.hbParts.forEach(function (id) {
        var qs = HB.data[id][state.hbType];
        if (state.hbType !== 'blank') {
          list = list.concat(pickItems('hb:' + id + ':' + state.hbType, id, state.hbType, qs, HB_PER_PART.ox, function (q) { return !!q.adv; }));
          return;
        }
        list = list.concat(pickHerb(id, qs, HB_PER_PART.blank));
      });
      // 같은 사례를 함께 쓰는 두 문항은 시험처럼 맨 뒤에 이어서 낸다
      var pairs = list.filter(function (it) { return it.q.set; });
      return shuffle(list.filter(function (it) { return !it.q.set; })).concat(pairs);
    }
    state.parts.forEach(function (id) {
      list = list.concat(pickItems('pharm:' + id + ':' + state.type, id, state.type, DATA[id][state.type], PER_PART[state.type], isNewConcept));
    });
    return shuffle(list);
  }

  function startQuiz() {
    session = { items: buildQuestions(), idx: 0, results: [] };
    show('quiz');
    renderQuestion();
  }

  var CIRCLED = ['①', '②', '③', '④', '⑤'];

  // 5지선다 보기별 풀이: 정답 보기 먼저, 이어서 나머지 오답 보기 (문항에 why[] 가 있으면 사용)
  function whyFor(it) {
    var q = it.q;
    if (it.kind === 'ox') return null;
    if (it.kind === 'syn-rxn') {
      return q.opts.map(function (o) { return o.ko + ' (' + o.name + ') · ' + o.cond; });
    }
    if (/^syn/.test(it.kind)) {
      return q.opts.map(function (o) { return o.name + '(' + o.ko + ') · ' + o.ch; });
    }
    if (it.kind === 'bc-struct') {
      return q.opts.map(function (o) { return o.ko + ' (' + o.name + ') · ' + o.role; });
    }
    return Array.isArray(q.why) && q.why.length === q.c.length ? q.why : null;
  }
  // O,X에서 정답이 X인 문항: 문장의 틀린 부분이 원래 무엇에 해당하는지
  function wrongHtml(t) {
    return '<div class="why wrong-part"><div class="why-h">❌ 틀린 부분</div><p>' + esc(t) + '</p></div>';
  }
  function optLabel(it, i) {
    if (it.kind === 'syn-struct') return CIRCLED[i];
    return CIRCLED[i] + ' ' + it.q.c[i];
  }
  // 사례에 나온 비정상 검사값과 정상 범위: lab = [[검사, 값, '↑'|'↓'|'', 정상 범위], ...]
  function labHtml(q) {
    if (!q.lab || !q.lab.length) return '';
    return '<div class="lab-ref"><div class="lab-h">📊 검사 수치와 정상 범위</div><dl>' + q.lab.map(function (r) {
      return '<div><dt>' + esc(r[0]) + '</dt><dd><b class="' + (r[2] ? 'off' : '') + '">' + esc(r[1]) + (r[2] ? ' <i>' + r[2] + '</i>' : '') + '</b><span>' + esc(r[3]) + '</span></dd></div>';
    }).join('') + '</dl></div>';
  }
  function whyHtml(it, why) {
    var q = it.q, a = q.a;
    var h = '<div class="why ok"><div class="why-h">정답 ' + esc(optLabel(it, a)) + '</div><p>' + esc(why[a]) + '</p></div>';
    h += labHtml(q);
    h += '<div class="why-sub">오답 풀이</div>';
    why.forEach(function (w, i) {
      if (i === a) return;
      h += '<div class="why"><div class="why-h">' + esc(optLabel(it, i)) + '</div><p>' + esc(w) + '</p>' +
        (it.kind === 'syn-name' || it.kind === 'bc-struct' || it.kind === 'syn-rxn' ? '<div class="struct-box small why-struct' + (it.kind === 'syn-rxn' ? ' rxn' : '') + '">' + q.opts[i].svg + '</div>' : '') + '</div>';
    });
    if (q.exp && !/^syn/.test(it.kind) && it.kind !== 'bc-struct' && !/^✔/.test(q.exp)) h += '<div class="why-sum"><b>📌 핵심 정리</b><p>' + esc(q.exp) + '</p></div>';
    return h;
  }
  // 대사경로 빈칸채우기: 물질은 상자, 효소는 화살표 옆, 조효소·부산물은 반대편에 작게
  function flowHtml(q) {
    var h = '';
    if (q.flow) {
      h += '<div class="flow">';
      q.flow.forEach(function (x) {
        if ('n' in x) {
          h += '<div class="fl-node' + (x.b ? ' blank' : '') + '">' + esc(x.n) + '</div>';
        } else {
          h += '<div class="fl-arrow"><span class="fl-co">' + esc(x.co || '') + '</span><span class="fl-ar">↓</span>' +
            '<span class="fl-enz' + (x.b ? ' blank' : '') + '">' + esc(x.e || '') + '</span></div>';
        }
      });
      h += '</div>';
    }
    if (q.rows) {
      h += '<div class="fl-rows">' + q.rows.map(function (r) {
        return '<div class="fl-row ' + esc(r[2] || '') + '"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>';
      }).join('') + '<div class="fl-row ask"><b>효소</b><span class="fl-enz blank">( ㉠ )</span></div></div>';
    }
    if (q.note) h += '<div class="fl-note">' + esc(q.note) + '</div>';
    return h;
  }
  // 자료 표(q.tbl: 첫 줄이 제목)와 그림(q.fig: SVG 문자열)
  function dataHtml(q) {
    var h = '';
    if (q.tbl) {
      h += '<table class="q-tbl' + (q.tbl[0].length > 3 ? ' wide' : '') + '"><thead><tr>' + q.tbl[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        q.tbl.slice(1).map(function (r) {
          return '<tr>' + r.map(function (c, i) { return i ? '<td>' + esc(c) + '</td>' : '<th>' + esc(c) + '</th>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
    }
    if (q.fig) h += '<div class="q-fig">' + q.fig + '</div>';
    return h;
  }
  var MARKS = ['㉠', '㉡', '㉢', '㉣'];
  // 빈칸 넣기 보기: "콩과 / isoflavonoid / puerarin" → ㉠ 콩과 ㉡ isoflavonoid ㉢ puerarin
  function blankOpt(text) {
    return '<span class="slots">' + text.split(' / ').map(function (v, i) {
      return '<span class="slot"><i>' + MARKS[i] + '</i>' + esc(v) + '</span>';
    }).join('') + '</span>';
  }
  function renderQuestion() {
    var it = session.items[session.idx];
    var q = it.q;
    var total = session.items.length;
    $('q-counter').textContent = (session.idx + 1) + ' / ' + total;
    $('progress-bar').style.width = (session.results.length / total * 100) + '%';

    var syn = it.kind === 'syn-name' || it.kind === 'syn-struct';
    var meta;
    if (it.kind === 'syn-rxn') {
      meta = '<span class="tag">⚗️ ' + esc(RXN_CAT[q.cat] || 'Named reaction') + '</span>';
    } else if (syn) {
      meta = '<span class="tag">⚗️ ' + esc(q.ch) + '</span>';
    } else if (state.subject === 'analysis') {
      var at = anTopic(q.topic);
      meta = '<span class="tag">' + at.emoji + ' ' + esc(at.name) + '</span>';
    } else if (state.subject === 'pharmacol') {
      var lt2 = plTopic(q.topic);
      meta = '<span class="tag">' + lt2.emoji + ' ' + esc(lt2.name) + '</span>';
    } else if (state.subject === 'pharmaceutics') {
      var pt = pcTopic(q.topic);
      meta = '<span class="tag">' + pt.emoji + ' ' + esc(pt.name) + '</span>';
    } else if (state.subject === 'micro') {
      var mt2 = mbTopic(q.topic);
      meta = '<span class="tag">' + mt2.emoji + ' ' + esc(mt2.name) + '</span>';
    } else if (state.subject === 'patho') {
      var pt2 = ppFind(PP.topics, q.topic);
      meta = '<span class="tag">' + pt2.emoji + ' ' + esc(pt2.name) + '</span>';
    } else if (state.subject === 'social') {
      var pt3 = soFind(SO.topics, q.topic);
      meta = '<span class="tag">' + pt3.emoji + ' ' + esc(pt3.name) + '</span>';
    } else if (state.subject === 'biochem') {
      var bt = bcTopic(it.part);
      meta = '<span class="tag">' + bt.emoji + ' ' + esc(bt.name) + '</span>';
    } else if (state.subject === 'herb') {
      var hp = hbPart(it.part);
      meta = '<span class="tag">' + hp.emoji + ' ' + esc(hp.name) + '</span>';
    } else {
      var p = partById(it.part);
      meta = '<span class="tag">' + p.emoji + ' ' + esc(p.name) + '</span>';
      if (q.tag === 'red') meta += '<span class="tag red">🆕 2026 개정</span>';
      if (q.tag === 'hl') meta += '<span class="tag hl">⭐ 중요</span>';
    }
    $('q-meta').innerHTML = meta;

    $('q-text').textContent = q.q;
    var rxnCond = false; // 반응식 이미지에 시약이 포함되어 별도 '시약·조건' 캡션은 표시하지 않음 (약물명은 해설에만)
    $('q-data').hidden = !q.tbl && !q.fig;
    $('q-data').innerHTML = dataHtml(q);
    $('q-box').hidden = !q.box && !q.flow && !q.rows && it.kind !== 'syn-struct' && !rxnCond;
    $('q-box').className = 'q-box' + (it.kind === 'syn-struct' ? ' q-name' : '') + (rxnCond ? ' q-cond' : '') + (q.flow || q.rows ? ' q-flow' : '');
    if (q.flow || q.rows) $('q-box').innerHTML = flowHtml(q);
    else $('q-box').textContent = it.kind === 'syn-struct' ? q.name : rxnCond ? ('시약 · 조건:  ' + q.cond) : (q.box || '');
    var showStruct = it.kind === 'syn-name' || it.kind === 'bc-struct' || it.kind === 'syn-rxn';
    $('q-struct').hidden = !showStruct;
    $('q-struct').className = 'struct-box' + (it.kind === 'syn-rxn' ? ' rxn' : '');
    $('q-struct').innerHTML = showStruct ? q.svg : '';

    var box = $('answers');
    box.innerHTML = '';
    box.className = 'answers' + (it.kind === 'ox' ? ' ox' : '') + (it.kind === 'syn-struct' ? ' structs' : '');
    if (it.kind === 'syn-struct') {
      q.opts.forEach(function (o, i) {
        var b = document.createElement('button');
        b.className = 'ans struct';
        b.setAttribute('aria-label', (i + 1) + '번 구조');
        b.innerHTML = '<span class="num">' + (i + 1) + '</span><span class="svg">' + o.svg + '</span>';
        b.addEventListener('click', function () { answer(i); });
        box.appendChild(b);
      });
    } else if (it.kind === 'ox') {
      [['O', true, 'o-btn'], ['X', false, 'x-btn']].forEach(function (o) {
        var b = document.createElement('button');
        b.className = 'ans ' + o[2];
        b.textContent = o[0];
        b.setAttribute('aria-label', o[0]);
        b.addEventListener('click', function () { answer(o[1]); });
        box.appendChild(b);
      });
    } else {
      q.c.forEach(function (text, i) {
        var b = document.createElement('button');
        b.className = 'ans';
        b.innerHTML = '<span class="num">' + (i + 1) + '</span><span>' + (it.kind === 'blank' && !q.x ? blankOpt(text) : esc(text)) + '</span>';
        b.addEventListener('click', function () { answer(i); });
        box.appendChild(b);
      });
    }
    $('feedback').hidden = true;
    session.locked = false;
    var done = session.results[session.idx]; // 이미 푼 문제면 고른 답과 해설을 다시 보여 준다
    if (done) reveal(done.choice);
    renderNav();
  }
  function renderNav() {
    $('quiz-nav').hidden = !session.locked;
    $('btn-prev').disabled = session.idx === 0; // 숨기면 연달아 누르다가 '다음 문제'를 누르게 된다
    $('btn-next').textContent = session.idx === session.items.length - 1 ? '결과 보기' : '다음 문제';
  }
  function goTo(i) {
    session.idx = i;
    renderQuestion();
    if (session.locked) session.movedAt = Date.now();
    window.scrollTo({ top: 0, behavior: session.locked ? 'auto' : 'smooth' });
  }
  // 버튼을 연달아 누르며 넘기던 중인지 (안 푼 문제의 보기나 '결과 보기'가 잘못 눌리지 않게)
  function tapping() { return Date.now() - (session.movedAt || 0) < 450; }

  function answer(choice) {
    if (session.locked || Date.now() < (session.holdUntil || 0)) return;
    var it = session.items[session.idx];
    session.results.push({ item: it, choice: choice, correct: choice === it.q.a });
    reveal(choice);
    renderNav();
    $('progress-bar').style.width = (session.results.length / session.items.length * 100) + '%';
    $('feedback').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // 채점 표시와 해설
  function reveal(choice) {
    session.locked = true;
    var it = session.items[session.idx];
    var q = it.q;
    var correct = choice === q.a;
    var btns = Array.prototype.slice.call($('answers').children);
    btns.forEach(function (b) { b.disabled = true; });

    var correctIdx = it.kind === 'ox' ? (q.a ? 0 : 1) : q.a;
    var btn = btns[it.kind === 'ox' ? (choice ? 0 : 1) : choice];
    btns[correctIdx].classList.add('correct');
    if (!correct) btn.classList.add('wrong');
    btns.forEach(function (b, i) { if (i !== correctIdx && b !== btn) b.classList.add('dim'); });

    var ansLabel = it.kind === 'ox' ? (q.a ? 'O' : 'X') : CIRCLED[q.a];
    var v = $('verdict');
    v.className = 'verdict ' + (correct ? 'ok' : 'bad');
    v.innerHTML = correct ? '⭕ 정답이에요!' : '❌ 오답이에요 <small>정답 ' + ansLabel + '</small>';
    var why = whyFor(it);
    $('exp-text').hidden = !!why;
    $('exp-text').textContent = why ? '' : q.exp;
    var wrongTxt = it.kind === 'ox' && q.wrong ? q.wrong : '';
    $('exp-why').hidden = !why && !wrongTxt;
    $('exp-why').innerHTML = why ? whyHtml(it, why) : (wrongTxt ? wrongHtml(wrongTxt) : '');
    $('exp-detail').hidden = !q.detail;
    $('exp-detail').textContent = q.detail || '';
    $('exp-adv').hidden = !(q.adv || q.n);
    $('feedback').hidden = false;
  }

  $('btn-next').addEventListener('click', function () {
    var fast = tapping();
    if (session.idx < session.items.length - 1) {
      goTo(session.idx + 1);
      if (fast && !session.locked) session.holdUntil = Date.now() + 450;
    } else if (!fast) finish();
  });
  $('btn-prev').addEventListener('click', function () { if (session.idx > 0) goTo(session.idx - 1); });

  $('btn-quit').addEventListener('click', function () {
    if (confirm('퀴즈를 그만두고 처음 화면으로 돌아갈까요?\n(현재 풀이 기록은 저장되지 않아요)')) show('home');
  });

  // 키보드: O/X, 1~5, Enter, ←(이전 문제)
  document.addEventListener('keydown', function (e) {
    if ($('screen-quiz').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    var btns = $('answers').children;
    var k = e.key.toLowerCase();
    if (k === 'enter' && e.target.id === 'btn-prev') return;
    if (k === 'arrowleft' && !e.target.closest('.struct-box')) { if (session.locked && session.idx > 0) goTo(session.idx - 1); return; }
    if (!session.locked) {
      var it = session.items[session.idx];
      if (it.kind === 'ox' && (k === 'o' || k === 'x')) btns[k === 'o' ? 0 : 1].click();
      else if (it.kind !== 'ox' && k >= '1' && k <= '5') btns[+k - 1].click();
    } else if (k === 'enter') {
      e.preventDefault(); $('btn-next').click();
    }
  });

  // ───── 5. 결과 ─────
  function finish() {
    var res = session.results;
    var score = res.filter(function (r) { return r.correct; }).length;
    var total = res.length;
    var pct = Math.round(score / total * 100);

    $('score-num').textContent = score;
    $('score-total').textContent = '/ ' + total;
    $('score-ring').style.setProperty('--p', pct);
    $('result-msg').textContent = pct >= 90 ? '완벽해요! 합격 각 🎉' : pct >= 70 ? '잘하고 있어요! 💪' : pct >= 50 ? '조금만 더! 🔥' : '틀린 문제 복습하면 오를 거예요 📚';
    var isSyn = session.items[0] && /^syn/.test(session.items[0].kind);
    var isHb = state.subject === 'herb' && !isSyn;
    var isMb = state.subject === 'micro' && !isSyn;
    var isPp = state.subject === 'patho' && !isSyn;
    var isSo = state.subject === 'social' && !isSyn;
    var isBc = state.subject === 'biochem' && !isSyn;
    var isPc = state.subject === 'pharmaceutics' && !isSyn;
    var isPl = state.subject === 'pharmacol' && !isSyn;
    var isAn = state.subject === 'analysis' && !isSyn;
    var label = isSyn ? '합성학 · ' + SYN_LABEL[state.synMode]
      : isAn ? '분석학 · ' + anName(state.anPart) + ' · 5지선다'
      : isPl ? '약물학 · ' + plNames(state.plParts) + ' · ' + PL_LABEL[state.plType]
      : isPc ? '약제학 · ' + pcNames(state.pcParts) + ' · ' + PC_LABEL[state.pcType]
      : isMb ? '미생물학 · ' + mbNames(state.mbParts)
      : isPp ? '병태생리학 · ' + ppNames(state.ppParts)
      : isSo ? '사회약학 · ' + soNames(state.soParts)
      : isBc ? '생화학 · ' + BC_LABEL[state.bcType] + (state.bcType === 'blank' ? ' · ' + bcPartNames(state.bcParts) : '')
      : isHb ? '생약학 · ' + hbNames(state.hbParts) + ' · ' + HB_LABEL[state.hbType]
      : partNames(state.parts) + ' · ' + TYPE_LABEL[state.type];
    $('result-sub').textContent = label + ' · 정답률 ' + pct + '%';

    // 파트별 정답률
    var by = {};
    res.forEach(function (r) {
      var b = by[r.item.part] || (by[r.item.part] = { s: 0, t: 0 });
      b.t++; if (r.correct) b.s++;
    });
    var rowsSrc = isSyn
      ? (state.synMode === 'rxn'
          ? Object.keys(RXN_CAT).filter(function (k) { return by[k]; }).map(function (k) { return { id: k, label: '⚗️ ' + RXN_CAT[k] }; })
          : Object.keys(by).sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); }).map(function (k) { return { id: k, label: '⚗️ ' + k }; }))
      : isHb ? HB.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isAn ? AN.topics.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isPl ? PL.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isPc ? PC.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isMb ? MB.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isPp ? PP.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isSo ? SO.parts.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : isBc ? BC.topics.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; })
      : PARTS.filter(function (p) { return by[p.id]; }).map(function (p) { return { id: p.id, label: p.emoji + ' ' + p.name }; });
    $('breakdown').innerHTML = rowsSrc.map(function (p) {
      var b = by[p.id];
      return '<div class="bd-row"><span>' + esc(p.label) + '</span><span class="bd-bar"><i style="width:' +
        Math.round(b.s / b.t * 100) + '%"></i></span><b>' + b.s + ' / ' + b.t + '</b></div>';
    }).join('');

    // 틀린 문제
    var wrong = res.filter(function (r) { return !r.correct; });
    $('wrong-count').textContent = '(' + wrong.length + ')';
    $('review-wrap').hidden = wrong.length === 0;
    $('review-wrap').open = false;
    $('review-list').innerHTML = wrong.map(function (r) {
      var q = r.item.q, isOx = r.item.kind === 'ox';
      if (r.item.kind === 'syn-rxn') {
        return '<div class="rv-item"><p class="rv-q">' + esc(q.q) + '</p><p class="rv-cond">시약 · 조건: ' + esc(q.cond) + '</p><div class="struct-box small rxn">' + q.svg + '</div>' +
          '<p class="rv-a">내 답 <span class="bad">' + esc(CIRCLED[r.choice] + ' ' + q.c[r.choice]) + '</span> · 정답 <span class="ok">' + esc(CIRCLED[q.a] + ' ' + q.c[q.a]) + '</span></p>' +
          '<p class="rv-exp syn"><b>' + esc(q.exp) + '</b></p></div>';
      }
      if (/^syn/.test(r.item.kind)) {
        return '<div class="rv-item"><p class="rv-q">' + esc(q.name) + '</p><div class="struct-box small">' + q.svg + '</div>' +
          '<p class="rv-a">내 답 <span class="bad">' + esc(CIRCLED[r.choice] + ' ' + q.opts[r.choice].name) + '</span> · 정답 <span class="ok">' + esc(CIRCLED[q.a] + ' ' + q.name) + '</span></p>' +
          '<p class="rv-exp syn"><b>' + esc(q.exp) + '</b>\n' + esc(q.detail) + '</p></div>';
      }
      if (r.item.kind === 'bc-struct') {
        return '<div class="rv-item"><p class="rv-q">' + esc(q.q) + '</p><div class="struct-box small">' + q.svg + '</div>' +
          '<p class="rv-a">내 답 <span class="bad">' + esc(CIRCLED[r.choice] + ' ' + q.c[r.choice]) + '</span> · 정답 <span class="ok">' + esc(CIRCLED[q.a] + ' ' + q.c[q.a]) + '</span></p>' +
          '<p class="rv-exp syn"><b>' + esc(q.exp) + '</b></p></div>';
      }
      var mine = isOx ? (r.choice ? 'O' : 'X') : CIRCLED[r.choice] + ' ' + q.c[r.choice];
      var right = isOx ? (q.a ? 'O' : 'X') : CIRCLED[q.a] + ' ' + q.c[q.a];
      var why = whyFor(r.item);
      return '<div class="rv-item">' + (q.adv || q.n ? '<span class="adv-tag">🔺 심화</span>' : '') + '<p class="rv-q">' + esc(q.q) + (q.flow || q.rows ? '' : q.box ? '\n' + esc(q.box) : '') + '</p>' +
        (q.flow || q.rows ? '<div class="q-box q-flow rv-flow">' + flowHtml(q) + '</div>' : '') +
        (q.tbl || q.fig ? '<div class="q-data">' + dataHtml(q) + '</div>' : '') +
        '<p class="rv-a">내 답 <span class="bad">' + esc(mine) + '</span> · 정답 <span class="ok">' + esc(right) + '</span></p>' +
        (why ? '<div class="rv-why">' + whyHtml(r.item, why) + '</div>' : '<p class="rv-exp">' + esc(q.exp) + '</p>' +
          (isOx && q.wrong ? '<div class="rv-why">' + wrongHtml(q.wrong) + '</div>' : '')) + '</div>';
    }).join('');

    state.last = { label: label, score: score, total: total };
    save();
    recordHist(res);
    show('result');
  }

  $('btn-home').addEventListener('click', function () { show('home'); });
  $('btn-retry').addEventListener('click', startQuiz);

  // ───── 랜덤 모의고사 (mock.js) ─────
  mock = window.initMock({
    $: $, esc: esc, PARTS: PARTS, part: partById, data: function () { return DATA; }, show: show, toast: toast, pick: pick,
    seen: function (pool) { return (hist[pool] || { seen: [] }).seen; }, record: recordHist, whyHtml: whyHtml,
    last: function (l) { state.last = l; save(); }
  });

  // 시작
  show('home');
})();
