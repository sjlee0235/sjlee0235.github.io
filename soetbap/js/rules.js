// 게임 규칙과 수치. 화면과 무관해서 모의 대전(test/sim.mjs)에서도 그대로 쓴다.
export const PARTS = {
  // 팔 6종: atk 피해, time 최대 장전 시간(초)
  fist:   { slot: 'arm', name: '맨주먹',   atk: 10,   time: .72, tip: '평범하지만 다루기 쉽다' },
  hammer: { slot: 'arm', name: '망치',     atk: 18,   time: 1.18, tip: '느리지만 한 방이 크다' },
  claw:   { slot: 'arm', name: '집게',     atk: 12.5, time: .88, tip: '맞은 상대의 다음 공격을 늦춘다', delay: .45 },
  saw:    { slot: 'arm', name: '톱날',     atk: 10.5, time: .92, tip: '맞은 뒤에도 피해가 이어진다', bleed: 6 },
  piston: { slot: 'arm', name: '피스톤',   atk: 9.5,  time: .50, tip: '아주 빠르게 연타한다' },
  shock:  { slot: 'arm', name: '충격기',   atk: 20,   time: .90, tip: '강하지만 나도 조금 다친다', self: 2 },
  // 머리 3종
  visor:  { slot: 'head', name: '감시창',  tip: '기본 머리' },
  dome:   { slot: 'head', name: '감지기',  tip: '상대 공격을 더 일찍 알아챈다', warn: .22 },
  cage:   { slot: 'head', name: '조준경',  tip: '강타 구간이 넓어진다', zone: .09 },
  // 몸통 3종
  plate:  { slot: 'body', name: '철판',    hp: 0,  tip: '기본 몸통' },
  armor:  { slot: 'body', name: '장갑판',  hp: 34, tip: '내구도가 크게 오른다' },
  cooler: { slot: 'body', name: '냉각통',  hp: 10, tip: '과열될 때까지 더 버틴다', cool: .34 },
};
export const GRADES = [{ n: '일반', m: 1, c: '#c9ced2' }, { n: '희귀', m: 1.28, c: '#ff8a3c' }, { n: '영웅', m: 1.62, c: '#ffd24a' }];
export const SLOTS = ['armR', 'armL', 'head', 'body'];
export const SLOT_NAME = { armR: '오른팔', armL: '왼팔', head: '머리', body: '몸통' };
export const part = (id, g = 0, lv = 1, color) => ({ id, g, lv, color });
export const mult = p => GRADES[p.g].m * (1 + .1 * (p.lv - 1));
export const atkOf = p => PARTS[p.id].atk * mult(p);
export const POT = [1, 1.5, 2.5, 4, 7], KEEP = .3, BASE_PRIZE = 300;

export const FOES = [
  { name: '깡통',   no: '1', color: '#77736a', eye: '#ffd08a', bulk: .95, hp: 150, dmg: 15, gap: 1.35, wind: 0.90, parts: { armR: 'fist', armL: 'piston', head: 'visor', body: 'plate' }, line: '동네 고물상 출신' },
  { name: '집게발', no: '2', color: '#3f6076', eye: '#8fe0ff', bulk: 1.0, hp: 262, dmg: 23, gap: 1.10, wind: 0.80, parts: { armR: 'claw', armL: 'fist', head: 'cage', body: 'cooler' }, line: '한번 잡으면 놓지 않는다' },
  { name: '톱날',   no: '3', color: '#a3a8ad', eye: '#ff2a1c', bulk: 1.12, hp: 405, dmg: 33, gap: 0.95, wind: 0.72, parts: { armR: 'claw', armL: 'saw', head: 'dome', body: 'armor' }, line: '벌목장에서 쫓겨났다' },
  { name: '공성추', no: '4', color: '#b98a1e', eye: '#ffb347', bulk: 1.2, hp: 580, dmg: 45, gap: 0.86, wind: 0.66, parts: { armR: 'hammer', armL: 'shock', head: 'cage', body: 'armor' }, line: '문이든 로봇이든 부순다' },
  { name: '용광로', no: 'X', color: '#7a1712', eye: '#ffe08a', bulk: 1.3, hp: 800, dmg: 58, gap: 0.74, wind: 0.58, parts: { armR: 'saw', armL: 'hammer', head: 'dome', body: 'cooler' }, line: '지하 주차장의 주인' },
];
const pick = (r, w) => { let x = r() * w.reduce((a, b) => a + b); return w.findIndex(v => (x -= v) < 0); };
export function makeFoe(i, heat = 0, r = Math.random) {
  const f = FOES[i], k = 1 + heat * .42, parts = {};
  for (const s of SLOTS) parts[s] = part(f.parts[s], Math.max(0, pick(r, [Math.max(5, 70 - i * 13 - heat * 14), 28 + i * 7, 3 + i * 5 + heat * 9])), 1 + heat, f.color);
  const traits = Object.keys(TRAITS).sort(() => r() - .5).slice(0, heat ? heat > 2 ? 2 : 1 : 0);
  return { ...f, i, parts, traits, gap: f.gap * (traits.includes('hurry') ? .68 : 1), hp: Math.round(f.hp * k), dmg: f.dmg * (1 + heat * .3), power: Math.round((f.hp * 2.2 + f.dmg * 14) * k) };
}
export const newPlayer = () => ({ color: '#b9481a', no: '7', eye: '#ffc46b', bulk: 1, parts: { armR: part('fist', 0, 1, '#b9481a'), armL: part('fist', 0, 1, '#b9481a'), head: part('visor', 0, 1, '#b9481a'), body: part('plate', 0, 1, '#b9481a') } });
export const maxHp = (p, garage = 0) => Math.round((96 + PARTS[p.parts.body.id].hp * mult(p.parts.body) + 7 * (p.parts.body.lv - 1) + (GRADES[p.parts.body.g].m - 1) * 30) * (1 + garage * .06));
export const power = (p, garage = 0) => Math.round(maxHp(p, garage) * 2.2 + (atkOf(p.parts.armR) / PARTS[p.parts.armR.id].time + atkOf(p.parts.armL) / PARTS[p.parts.armL.id].time) * 9);
export const upCost = p => Math.round(90 * Math.pow(1.62, p.lv - 1) * (1 + p.g * .5) / 10) * 10;

// 개조 카드: "한 판 더"를 고를 때마다 한 장. 그날 밤 동안만 쌓인다
export const CARDS = {
  vamp:   { name: '흡혈 볼트',   tip: '강타를 넣을 때마다 내구도 +3', m: { vamp: 3 } },
  glass:  { name: '유리 대포',   tip: '주는 피해 +35%, 받는 피해 +20%', m: { atk: .35, def: .2 } },
  bone:   { name: '통뼈 프레임', tip: '받는 피해 -18%', m: { def: -.18 } },
  quick:  { name: '급속 장전',   tip: '장전이 18% 빨라진다', m: { fast: .18 } },
  dice:   { name: '도박꾼 회로', tip: '다섯 번에 한 번꼴로 피해 2배', m: { crit: .2 } },
  chain:  { name: '연쇄 볼트',   tip: '강타를 이어 갈수록 피해가 크게 쌓인다', m: { chain: .05 } },
  payback:{ name: '되갚기',      tip: '받아치면 상대가 크게 다친다', m: { pay: 1.6 } },
  finish: { name: '숨통 끊기',   tip: '상대 내구도 30% 아래에서 피해 +50%', m: { exec: .5 } },
  rage:   { name: '성난 엔진',   tip: '폭주 게이지가 50% 빨리 찬다', m: { rage: .5 } },
  scrap:  { name: '해체 전문',   tip: '팔과 머리에 주는 피해 +60%', m: { part: .6 } },
  volt:   { name: '합선',        tip: '강타 세 번마다 번개가 친다', m: { volt: 1.2 } },
  gold:   { name: '큰손의 내기', tip: '오늘 상금 +25%', m: { gold: .25 } },
  edge:   { name: '배수진',      tip: '내 내구도 30% 아래에서 피해 +60%', m: { edge: .6 } },
};
export const mods = (cards = [], atk = 0) => { const o = { atk, def: 0, fast: 0, crit: 0, chain: 0, pay: 0, exec: 0, rage: 0, part: 0, volt: 0, gold: 0, edge: 0, vamp: 0 }; for (const c of cards) for (const k in CARDS[c].m) o[k] += CARDS[c].m[k]; return o; };
export const deal = (n = 3, r = Math.random) => { const a = Object.keys(CARDS), o = []; while (o.length < n) o.push(a.splice(r() * a.length | 0, 1)[0]); return o; };
// 위험도가 오르면 상대에게 붙는 특성
export const TRAITS = { hurry: { name: '성급함', tip: '쉬지 않고 때린다' }, plate: { name: '두꺼운 장갑', tip: '몸통이 단단하다. 팔이나 머리를 노려라' }, twice: { name: '연속 공격', tip: '한 번 막아도 끝이 아니다' } };
// 의뢰
export const JOBS = {
  perfect: { t: '강타 넣기', n: 12, pay: 160 }, counter: { t: '카운터 넣기', n: 4, pay: 180 }, parry: { t: '받아치기', n: 4, pay: 200 }, break: { t: '팔이나 머리 부수기', n: 2, pay: 170 },
  win: { t: '경기에서 이기기', n: 3, pay: 180 }, fever: { t: '폭주하기', n: 3, pay: 190 }, bank: { t: '3연승 넘기고 상금 챙기기', n: 1, pay: 320 }, rip: { t: '부품 뜯어 달기', n: 3, pay: 160 },
};
export const newJob = (have = [], r = Math.random) => { const a = Object.keys(JOBS).filter(k => !have.includes(k)); return { id: a[r() * a.length | 0], n: 0 }; };
export const jobPay = (id, heat, done) => Math.round(JOBS[id].pay * (1 + heat * .5) * (1 + Math.min(done, 20) * .06) / 10) * 10;
// 도감: 부품 12종 x 등급 3개. 한 칸마다 공격 +1%
export const BOOK = Object.keys(PARTS).length * GRADES.length;
export const revenge = (i, heat) => Math.round(200 * (i + 1) * (1 + heat * .6) / 10) * 10;

// 투기장 경영
export const ROOMS = {
  seats:  { name: '관중석', base: 260, k: 1.7, info: l => `관중 ${60 + l * 45}명 · 상금 +${l * 8}%` },
  bar:    { name: '술집',   base: 200, k: 1.65, info: l => `분당 +${barIncome(l)}` },
  garage: { name: '정비실', base: 320, k: 1.75, info: l => `내구도 +${l * 6}%` },
};
export const barIncome = l => l ? Math.round(14 * l * Math.pow(1.22, l - 1)) : 0;
export const roomCost = (id, l) => Math.round(ROOMS[id].base * Math.pow(ROOMS[id].k, l) / 10) * 10;
export const prize = (wins, seats, heat) => wins ? Math.round(BASE_PRIZE * POT[wins - 1] * (1 + seats * .08) * (1 + heat * .6) / 10) * 10 : 0;

/* 한 판. 입력은 press/release/aim, 결과는 on(이벤트)로 알린다.
   누르면 장전, 강타 구간에서 놓으면 강타, 짧게 두 번 치면 막기. 예고 중인 상대를 때리면 끊긴다. */
export class Fight {
  constructor(me, foe, hp, garage, on, m, rnd = Math.random) {
    this.m = m || mods(); this.rage = 0; this.fever = 0; this.zaps = 0; this.short = false; this.tapAt = -9;
    this.me = me; this.foe = foe; this.on = on || (() => {}); this.rnd = rnd;
    this.maxHp = maxHp(me, garage); this.hp = hp; this.foeMax = foe.hp; this.foeHp = foe.hp;
    const h = foe.hp; this.sub = { armR: h * .34, armL: h * .34, head: h * .26 }; this.subMax = { ...this.sub };
    this.side = 'armR'; this.aimAt = 'body'; this.held = false; this.t = 0; this.charge = 0; this.lock = 0; this.guard = 0; this.guardAge = 9; this.stun = 0;
    this.foeT = 1.6; this.foeState = 'wait'; this.foeSide = 'armR'; this.foeStun = 0; this.bleed = 0; this.over = null; this.combo = 0;
    const H = PARTS[me.parts.head.id]; this.zone0 = .74 - (H.zone || 0) * mult(me.parts.head); this.warn = (H.warn || 0) * mult(me.parts.head);
    this.hot = 1.22 + (PARTS[me.parts.body.id].cool || 0) * mult(me.parts.body);
  }
  get arm() { return this.me.parts[this.side]; }
  broken(s) { return s !== 'body' && this.sub[s] <= 0; }
  press() { if (this.over) return; if (this.fever > 0) return this.flurry(); if (this.stun > 0) return; if (this.t - this.tapAt < .36) return this.block(); this.held = true; this.heldT = 0; this.charge = 0; this.aimAt = 'body'; }
  block() { if (this.over || this.stun > 0 || this.fever > 0) return; this.tapAt = -9; this.held = false; this.charge = 0; this.guard = .55; this.guardAge = 0; this.on('guard'); }
  aim(s) { if (this.held && !this.broken(s)) this.aimAt = s; }
  release() {
    if (!this.held) return; this.held = false; if (this.over || this.stun > 0) return;
    if (this.heldT < .19) { this.charge = 0; this.tapAt = this.t; return; }
    if (this.lock > 0) { this.charge = 0; return; }
    this.strike();
  }
  // 폭주: 게이지가 차면 잠깐 동안 누르는 대로 때린다. 상대는 그동안 움직이지 못한다
  heat(v) { if (this.fever > 0 || this.over) return; this.rage = Math.min(1, this.rage + v * (1 + this.m.rage)); if (this.rage >= 1) { this.rage = 0; this.fever = 2.5; this.feverAge = 0; this.taps = 0; this.held = false; this.charge = 0; this.stun = 0; this.foeState = 'wait'; this.foeT = this.foe.gap; this.on('fever'); } }
  flurry() {
    if (this.feverAge < .35 || this.t - (this.lastTap || 0) < .06) return; this.lastTap = this.t; const p = this.arm, side = this.side; this.side = side === 'armR' ? 'armL' : 'armR'; this.taps++;
    const dmg = atkOf(p) * PARTS[p.id].time * .36 * (1 + this.m.atk) * (.9 + this.rnd() * .2); this.foeHp -= dmg; this.on('flurry', { dmg, side, weapon: p.id, n: this.taps }); if (this.foeHp <= 0) this.end('win');
  }
  strike() {
    const c = this.charge, p = this.arm, d = PARTS[p.id], perfect = c >= this.zone0 && c <= 1.04, counter = this.foeState === 'wind' && c > .45, side = this.side, at = this.broken(this.aimAt) ? 'body' : this.aimAt;
    let dmg = atkOf(p) * (.3 + .7 * Math.pow(Math.min(c, 1), 1.6)) * (perfect ? 1.3 : 1) * (counter ? 1.35 : 1) * (this.foeStun > 0 ? 1.35 : 1) * (.94 + this.rnd() * .12);
    this.combo = perfect ? this.combo + 1 : 0; const m = this.m, crit = c > .45 && this.rnd() < m.crit; dmg *= (1 + Math.min(this.combo, 6) * (.03 + m.chain)) * (1 + m.atk) * (crit ? 2 : 1) * (this.foeHp < this.foeMax * .3 ? 1 + m.exec : 1) * (this.hp < this.maxHp * .3 ? 1 + m.edge : 1);
    if (at !== 'body') dmg *= 1 + m.part; else if (this.foe.traits?.includes('plate')) dmg *= .68;
    let zap = 0; if (perfect) { if (m.vamp) this.hp = Math.min(this.maxHp, this.hp + m.vamp); if (m.volt && ++this.zaps % 3 === 0) { zap = atkOf(p) * m.volt; this.foeHp -= zap; } }
    this.charge = 0; this.lock = .30; this.side = side === 'armR' ? 'armL' : 'armR';
    const whole = at === 'body' ? dmg : dmg * .82; this.foeHp -= whole;
    if (counter) { this.foeState = 'wait'; this.foeT = this.foe.gap * .6; this.foeStun = .3; }
    if (d.delay && this.foeState === 'wait') this.foeT += d.delay;
    if (d.bleed) this.bleed += d.bleed * mult(p) * (.4 + .6 * c);
    if (d.self && this.hp > d.self) this.hp -= d.self;
    let broke = null; if (at !== 'body') { this.sub[at] -= dmg * 1.25; if (this.sub[at] <= 0) { this.sub[at] = 0; broke = at; this.foeStun = Math.max(this.foeStun, .9); if (this.foeState === 'wind') { this.foeState = 'wait'; this.foeT = this.foe.gap; } } }
    this.on('hit', { dmg: whole, perfect, counter, side, at, c, weapon: p.id, combo: this.combo, broke, crit, zap });
    if (this.foeHp <= 0) return this.end('win'); this.heat((perfect ? .15 : .03) + (counter ? .13 : 0));
  }
  end(r) { if (this.over) return; this.over = r; this.held = false; this.on(r); }
  step(dt) {
    if (this.over) return; this.t += dt; this.guardAge += dt;
    for (const k of ['lock', 'guard', 'stun', 'foeStun']) this[k] = Math.max(0, this[k] - dt);
    if (this.held) { this.heldT += dt; if (this.lock <= 0) this.charge += dt / PARTS[this.arm.id].time * (1 + this.m.fast);
      if (this.charge > this.hot) { this.held = false; this.charge = 0; this.stun = 1.25; this.combo = 0; this.on('overheat'); } }
    if (this.bleed > 0) { const b = Math.min(this.bleed, dt * 4.5); this.bleed -= b; this.foeHp -= b; if (this.foeHp <= 0) return this.end('win'); }
    if (this.fever > 0) { this.fever -= dt; this.feverAge += dt; if (this.fever <= 0) { this.foeT = this.foe.gap * .8; this.on('cool', { n: this.taps }); } return; }
    if (this.foeStun > 0) return;
    this.foeT -= dt;
    if (this.foeState === 'wait' && this.foeT <= 0) {
      const ok = ['armR', 'armL'].filter(s => !this.broken(s)); this.foeSide = ok.length ? ok[this.rnd() * ok.length | 0] : 'head';
      this.windT = (this.foe.wind + this.warn + (this.broken('head') ? .28 : 0)) * (.92 + this.rnd() * .22); if (this.short) this.windT = Math.max(.46, this.windT * .62); this.foeState = 'wind'; this.foeT = this.windT; this.on('wind', { side: this.foeSide, t: this.windT });
    } else if (this.foeState === 'wind' && this.foeT <= 0) {
      this.foeState = 'wait'; this.short = !this.short && !!this.foe.traits?.includes('twice') && this.rnd() < .5; this.foeT = this.short ? .1 : this.foe.gap * (.75 + this.rnd() * .5);
      let d = this.foe.dmg * (.9 + this.rnd() * .2) * (this.foeSide === 'head' ? .55 : 1) * (1 - .14 * (this.broken('armR') + this.broken('armL')));
      const parry = this.guard > 0 && this.guardAge < .3, block = this.guard > 0;
      d *= Math.max(.3, 1 + this.m.def); if (parry) { d = 0; this.foeStun = .95; this.short = false; if (this.m.pay) this.foeHp -= atkOf(this.arm) * this.m.pay; } else if (block) d *= .3;
      this.hp -= d; if (!block) { this.charge = 0; this.held = false; this.combo = 0; this.stun = Math.max(this.stun, .22); }
      this.on('hurt', { dmg: d, block, parry, side: this.foeSide }); if (this.hp <= 0) { this.hp = 0; return this.end('lose'); } if (this.foeHp <= 0) return this.end('win'); this.heat(parry ? .2 : block ? .04 : .08);
    }
  }
}
