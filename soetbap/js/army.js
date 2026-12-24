// 군단전 규칙. 전력을 모아 세 줄에 로봇을 내보내고 적의 핵을 부순다. 화면과 무관해서 모의 실험(test/war.mjs)에서도 그대로 쓴다
import { PARTS, SLOTS, ZONES, part, atkOf, maxHp, TYPE, weakOf } from './rules.js';
// 무기마다 사거리(r)와 특기가 다르다
export const ROLE = {
  fist: { r: 1.5, tip: '가까이서 꾸준히 때린다' }, hammer: { r: 1.6, tip: '맞은 적과 옆의 적까지 잠깐 멈춘다' }, claw: { r: 2.4, tip: '적을 앞으로 끌어온다' },
  saw: { r: 1.6, tip: '맞은 뒤에도 피해가 이어진다' }, piston: { r: 1.5, tip: '빠르게 때려 필살기를 빨리 모은다' }, shock: { r: 3.6, tip: '번개가 옆의 적에게 옮겨 간다' },
  drill: { r: 1.6, tip: '장갑과 상성을 무시한다' }, flame: { r: 2.7, tip: '앞에 있는 적을 한꺼번에 태운다' }, gatling: { r: 4.4, tip: '멀리서 쉬지 않고 쏜다' },
  crusher: { r: 1.6, tip: '느리지만 가장 아프게 찍는다' }, blade: { r: 1.8, tip: '앞의 적들을 한꺼번에 벤다' }, leech: { r: 1.6, tip: '때린 만큼 내구도를 되찾는다' }, magnet: { r: 4.6, tip: '적을 끌어오고 잠깐 멈춘다' }, rail: { r: 6.4, tip: '한 줄로 선 적을 모두 뚫는다' },
  hook: { r: 5.4, tip: '뒤에서 가장 약한 적을 노린다' },
};
const W = { fist: 1.6, hammer: 1.18, claw: .79, saw: 1.3, piston: 1.34, shock: .8, drill: 1.32, flame: 1.4, hook: 1.02, gatling: 1.06, crusher: 1.38, blade: .96, leech: 1.13, magnet: .78, rail: .74 };
export const LEGS = { '': { name: '두 다리', v: 1, tip: '평범하다' }, boots: { name: '장화', v: .9, tip: '멈춤에 잘 버틴다' }, tread: { name: '무한궤도', v: .75, tip: '느리지만 내구도 +20%' }, quad: { name: '네 다리', v: 1.1, tip: '끌려가지 않고 공격 +8%' }, spider: { name: '거미 다리', v: 1.25, tip: '끌려가지 않고 내구도 +10%' }, hover: { name: '부유 장치', v: 1.35, tip: '공격을 10% 확률로 피한다' }, wheel: { name: '외바퀴', v: 1.6, tip: '빠르게 달려 핵을 노린다' } };
export const HEAD_TIP = { visor: '필살기 +20% 빨리', dome: '15% 확률로 회피', cage: '20% 확률로 두 배', tri: '공격 +12%', mask: '필살기를 절반만 맞음', core: '필살기 +45% 빨리' };
export const BODY_TIP = { plate: '싸고 약하다', armor: '맷집이 좋고 피해 -20%', cooler: '공격 속도 +20%', spike: '때린 적도 다친다', nano: '계속 고쳐진다', titan: '가장 단단한 벽' };
// 몸통과 무기가 출격 비용을 정한다. 싼 로봇을 쏟아붓거나, 비싼 로봇 하나로 밀거나
const BODY = { plate: [1, .95], cooler: [2, 1.12], nano: [2, 1.12], spike: [2, 1.15], armor: [3, 1.6], titan: [4, 2.15] }, ARM = { fist: .5, piston: .5, claw: .5, hammer: 1, crusher: 1.5, rail: 1.5 };
export const costOf = b => Math.max(2, Math.round(BODY[b.parts.body.id][0] + (ARM[b.parts.armR.id] ?? 1) + (ARM[b.parts.armL.id] ?? 1)) - (has(b, 'light') ? 1 : 0));
const has = (b, k) => SLOTS.reduce((n, s) => n + (b.parts[s].x == k), 0);
export const legsOf = b => { const l = b.style?.legs || b.parts.body.legs || b.look?.legs || ''; return LEGS[l] ? l : ''; };
export const kindOf = b => { const n = { hit: 0, cut: 0, heat: 0 }; for (const s of ['armR', 'armL']) n[TYPE[b.parts[s].id]] += atkOf(b.parts[s]) / PARTS[b.parts[s].id].time; return Object.keys(n).sort((a, c) => n[c] - n[a])[0]; };
// 두 팔의 무기가 짝이 맞으면 숨은 조합이 터진다. 만들어 보기 전에는 이름을 모른다
export const COMBO = {
  furnace: { a: ['magnet', 'flame'], name: '용광로', tip: '끌어모아 태운다. 타는 피해 두 배', f: u => u.burn = 2 }, quake: { a: ['hammer', 'crusher'], name: '지진', tip: '모든 타격이 0.4초 멈추게 한다', f: u => u.stunner = .4 },
  sniper: { a: ['hook', 'gatling'], name: '저격수', tip: '사거리 +1.5', f: u => u.far = 1.5 }, storm: { a: ['shock', 'rail'], name: '번개포', tip: '필살기가 60% 빨리 찬다', f: u => u.enK *= 1.6 },
  shred: { a: ['saw', 'blade'], name: '난도질', tip: '공격 속도 +30%', f: u => u.spd *= 1.3 }, vampire: { a: ['leech', 'claw'], name: '흡혈귀', tip: '준 피해의 25% 회복', f: u => u.vamp += .25 },
  breaker: { a: ['drill', 'piston'], name: '성문 파괴자', tip: '핵에 주는 피해 두 배', f: u => u.siege *= 2 }, boxer: { a: ['fist', 'fist'], name: '권투 선수', tip: '공격 +30%', f: u => u.k *= 1.3 },
};
export const comboOf = b => { const s = [b.parts.armR.id, b.parts.armL.id].sort().join(); return Object.keys(COMBO).find(k => [...COMBO[k].a].sort().join() == s); };
export const ULT = { hit: '지면 강타', cut: '회전 베기', heat: '관통 레이저' };
export const FAR = ['hook', 'shock', 'gatling', 'magnet', 'rail'];
export const roleOf = b => ['armor', 'titan'].includes(b.parts.body.id) ? '방패' : FAR.includes(b.parts.armR.id) || FAR.includes(b.parts.armL.id) ? '사수' : legsOf(b) == 'wheel' ? '돌격' : '싸움꾼';
export const statOf = b => { const l = legsOf(b), P = b.parts; return { hp: maxHp(b) * 2.6 * BODY[P.body.id][1] * (l == 'tread' ? 1.2 : l == 'spider' ? 1.1 : 1) * (1 + .14 * has(b, 'thick')), dps: ['armR', 'armL'].reduce((s, k) => s + atkOf(P[k]) * W[P[k].id], 0) / ((PARTS[P.armR.id].time + PARTS[P.armL.id].time) * 1.45) * (P.body.id == 'cooler' ? 1.2 : 1) * (1 + .12 * has(b, 'quick')), cost: costOf(b), v: 1.55 * LEGS[l].v * (1 + .25 * has(b, 'rush')) }; };

export const LANES = [-2.6, 0, 2.6], LEN = 6.2, CAP = 10, LIMIT = 110, STRIKE = 3;
// 전투 도중 고르는 전술. 핵의 껍질이 깨질 때마다 셋 중 하나를 고른다
export const TACTICS = {
  power: { name: '발전기 과열', tip: '전력이 30% 빨리 찬다', f: b => b.regen *= 1.3 }, atk: { name: '날 세우기', tip: '모든 로봇 공격 +25%', f: b => b.atk *= 1.25 }, hp: { name: '덧댄 철판', tip: '모든 로봇 내구도 +30%', f: (b, w) => { b.hp *= 1.3; for (const u of w.alive(0)) { u.hp *= 1.3; u.max *= 1.3; } } },
  ult: { name: '붉은 단추', tip: '필살기가 50% 빨리 찬다', f: b => b.ult *= 1.5 }, twin: { name: '쌍둥이 설계도', tip: '내보낼 때 30% 확률로 한 대 더', f: b => b.twin += .3 }, boom: { name: '자폭 장치', tip: '쓰러질 때 주변이 터진다', f: b => b.boom += 1 },
  vamp: { name: '고철 포식', tip: '준 피해의 12%만큼 회복', f: b => b.vamp += .12 }, hunt: { name: '약점 분석', tip: '약점 피해가 훨씬 커진다', f: b => b.weak += .5 }, haste: { name: '급가속', tip: '이동 +35%, 공격 속도 +15%', f: b => { b.v *= 1.35; b.spd *= 1.15; } },
  bomb: { name: '포병 연대', tip: '포격이 세 발씩 떨어진다', f: b => b.bomb += 2 }, cheap: { name: '대량 생산', tip: '모든 출격 비용 -1', f: b => b.cheap += 1 }, fix: { name: '핵 긴급 수리', tip: '내 핵을 35% 고친다', f: (b, w) => { w.core[0].hp = Math.min(w.core[0].max, w.core[0].hp + w.core[0].max * .35); } },
};
const boost = () => ({ regen: 1, atk: 1, hp: 1, ult: 1, twin: 0, boom: 0, vamp: 0, weak: 0, v: 1, spd: 1, bomb: 1, cheap: 0 });
// 전장마다 하나씩 붙는 규칙
export const GIMMICK = { '': { name: '', tip: '' }, crate: { name: '보급 상자', tip: '떨어진 상자에 먼저 닿으면 전력 +3' }, lava: { name: '쇳물 줄', tip: '달아오른 줄에 서 있으면 계속 탄다' }, storm: { name: '정전기 폭풍', tip: '양쪽 다 필살기가 두 배 빨리 찬다' }, surge: { name: '과전압', tip: '양쪽 다 전력이 1.6배로 찬다' }, wall: { name: '두꺼운 핵', tip: '적의 핵 포탑이 세다. 여럿이 밀어라' } };
export class War {
  // deck: 내 로봇 목록. S: stage()가 만든 전장
  constructor(deck, S, on = () => { }, rnd = Math.random) {
    Object.assign(this, { deck, S, on, rnd, t: 0, over: null, units: [], id: 0, wait: false, kills: 0, layer: 3, bombCd: 0, crate: null, crateT: 9, drops: [], shots: [] });
    this.cd = deck.map(() => 0); this.en = [5, 4]; this.b = [boost(), boost()]; Object.assign(this.b[1], { atk: S.k, hp: S.k, regen: S.regen }); if (S.gim == 'storm') for (const b of this.b) b.ult *= 2; if (S.gim == 'surge') for (const b of this.b) b.regen *= 1.6; this.lava = S.gim == 'lava' ? S.s % 3 : -1;
    this.core = [{ hp: S.core0, max: S.core0, side: 0, x: 0, z: LEN, cd: 1 }, { hp: S.core1, max: S.core1, side: 1, x: 0, z: -LEN, cd: 1 }]; this.foeCd = S.foes.map((_, i) => i * 1.2); this.aiT = 2.5; this.next = null; this.taken = [];
  }
  cost(i) { return Math.max(1, costOf(this.deck[i]) - this.b[0].cheap); }
  can(i) { return !this.over && !this.wait && this.cd[i] <= 0 && this.en[0] >= this.cost(i); }
  deploy(i, lane) { if (!this.can(i)) return false; const c = this.cost(i); this.en[0] -= c; this.cd[i] = 1.5 + c * .75; this.cdMax ||= []; this.cdMax[i] = this.cd[i]; this.drop(this.deck[i], 0, lane); if (this.rnd() < this.b[0].twin) this.drop(this.deck[i], 0, (lane + 1) % 3); return true; }
  drop(bot, side, lane, boss) { this.drops.push({ bot, side, lane, boss, t: side ? .75 : .32 }); this.on('drop', { side, lane, x: LANES[lane], z: (side ? -1 : 1) * (LEN - 1.9), t: side ? .75 : .32, bot, boss }); }
  spawn({ bot, side, lane, boss }) {
    const s = statOf(bot), b = this.b[side], P = bot.parts, l = legsOf(bot), hp = s.hp * b.hp * (boss ? 3.4 : 1), u = { id: ++this.id, bot, side, lane, boss, x: LANES[lane] + (this.rnd() - .5) * .7, z: (side ? -1 : 1) * (LEN - 1.9), hp, max: hp, arms: [P.armR, P.armL], turn: 0, cd: .25, wind: 0, stun: 0, bleed: 0, en: 0, enK: P.head.id == 'visor' ? 1.2 : P.head.id == 'core' ? 1.45 : 1, spd: (P.body.id == 'cooler' ? 1.2 : 1) * (1 + .12 * has(bot, 'quick')), v: s.v * (boss ? .6 : 1), legs: l, head: P.head.id, body: P.body.id, k: (l == 'quad' ? 1.08 : 1) * (P.head.id == 'tri' ? 1.12 : 1) * (boss ? 1.5 : 1), crit: (P.head.id == 'cage' ? .2 : 0) + .12 * has(bot, 'sharp'), vamp: .12 * has(bot, 'vamp'), siege: 1 + .6 * has(bot, 'siege'), hunt: .4 * has(bot, 'hunter'), boom: has(bot, 'burst'), first: has(bot, 'rush'), kind: kindOf(bot), weak: weakOf(bot), ready: 0, dealt: 0, born: this.t };
    u.enK *= 1 + .25 * has(bot, 'over'); u.burn = 1; u.far = 0; const cb = comboOf(bot); if (cb) COMBO[cb].f(u); this.units.push(u); this.on('spawn', { u }); return u;
  }
  alive(side) { return this.units.filter(u => u.hp > 0 && u.side === side); }
  // 포격: 누른 곳에 떨어진다
  strike(x, z) { if (this.over || this.wait || this.bombCd > 0 || this.en[0] < STRIKE) return false; this.en[0] -= STRIKE; this.bombCd = 8; for (let i = 0; i < this.b[0].bomb; i++) this.shots.push({ x: x + (i ? (this.rnd() - .5) * 3 : 0), z: z + (i ? (this.rnd() - .5) * 3 : 0), t: .55 + i * .16 }); this.on('strike', { x, z }); return true; }
  blast(x, z, r, d, side, by) { for (const o of this.units) if (o.hp > 0 && o.side !== side && Math.hypot(o.x - x, o.z - z) < r) { this.hurt(o, d, by, null, 1); o.stun = Math.max(o.stun, o.boss ? .3 : .8); } }
  pick(u) { let best = null, bs = 1e9; const far = u.arms.some(p => p.id == 'hook' || p.id == 'rail'); for (const f of this.units) { if (f.hp <= 0 || f.side === u.side) continue; const dz = Math.abs(f.z - u.z), dx = Math.abs(f.x - u.x); if (dx > 1.9 && dz > 1.6 || dx > 3.2 || dz > (far ? 6 : 3.4 + u.far)) continue; let s = dz + dx * 1.5; if (far) s = f.hp / f.max * 3 + s * .3; if (['armor', 'titan'].includes(f.body)) s -= .8; if (s < bs) { bs = s; best = f; } } return best; }
  hurt(f, d, u, type, raw) {
    if (f.hp <= 0) return 0; if (f.core) return this.hurtCore(f, d * (u?.siege || 1), u); if (!raw && (f.head == 'dome' && this.rnd() < .15 || f.legs == 'hover' && this.rnd() < .1)) { this.on('dodge', { u: f }); return 0; }
    let good = 0, crit = false; const b = u ? this.b[u.side] : boost(); if (type) { if (type === f.weak[0]) { d *= 1.5 + b.weak + (u?.hunt || 0); good = 1; } else if (type === f.weak[1] && !raw) { d *= .65; good = -1; } }
    if (!raw) { if (f.body == 'armor') d *= .8; if (f.body == 'spike' && u?.hp > 0) u.hp = Math.max(1, u.hp - d * .18); if (u && this.rnd() < u.crit) { d *= 2; crit = true; } } if (this.ulting && f.head == 'mask') d *= .5; d *= .92 + this.rnd() * .16; f.hp -= d;
    if (u) { u.dealt += d; const v = (u.vamp || 0) + b.vamp; if (v && u.hp > 0) u.hp = Math.min(u.max, u.hp + d * v); } f.en = Math.min(100, f.en + 3 * f.enK * this.b[f.side].ult); this.on('hurt', { u: f, by: u, d, good, crit }); if (f.hp <= 0) this.die(f, u); return d;
  }
  die(f, u) { f.hp = 0; if (f.side) { this.kills++; this.en[0] = Math.min(CAP, this.en[0] + .5); } const b = f.boom + this.b[f.side].boom; this.on('down', { u: f, by: u, boom: b }); if (b) this.blast(f.x, f.z, 1.9, f.max * .22 * b, f.side); }
  hurtCore(c, d, u) {
    c.hp -= d; this.on('core', { c, d, u }); if (c.hp <= 0) { c.hp = 0; this.over = c.side ? 'win' : 'lose'; this.on(this.over); return d; }
    if (c.side) { const l = Math.ceil(c.hp / c.max * 3); if (l < this.layer) { this.layer = l; for (const o of this.alive(0)) { o.z = Math.min(LEN - 1.5, o.z + 3.2); o.stun = .7; } this.b[1].regen *= 1.18; this.en[1] = Math.min(CAP, this.en[1] + 3); if (this.S.boss && l == 1) this.drop(this.S.bossBot, 1, 1, 1); this.wait = true; this.on('layer', { l, pick: this.offer() }); } } return d;
  }
  offer() { const a = Object.keys(TACTICS).filter(k => !this.taken.includes(k)), o = []; while (o.length < 3) o.push(a.splice(this.rnd() * a.length | 0, 1)[0]); return o; }
  choose(k) { this.taken.push(k); TACTICS[k].f(this.b[0], this); this.wait = false; }
  near(f, r) { return f.core ? [] : this.units.filter(o => o !== f && o.hp > 0 && o.side === f.side && Math.hypot(o.x - f.x, o.z - f.z) < r); }
  attack(u, f) {
    const p = u.arms[u.turn], P = PARTS[p.id], type = TYPE[p.id], b = this.b[u.side]; let d = atkOf(p) * W[p.id] * u.k * b.atk; if (u.first) { d *= 1 + u.first; u.first = 0; } this.on('hit', { u, f, id: p.id, arm: u.turn }); this.hurt(f, d, u, type, p.id == 'drill' || p.id == 'rail');
    u.en = Math.min(100, u.en + (p.id == 'piston' ? 9 : 6 + P.time * 4) * u.enK * b.ult);
    if (!f.core) {
      const drag = (k, s) => { if (['quad', 'spider'].includes(f.legs) || f.boss) return; const l = Math.hypot(f.x - u.x, f.z - u.z) || 1; if (l > 1.4) { f.x += (u.x - f.x) / l * k; f.z += (u.z - f.z) / l * k; } f.stun = Math.max(f.stun, s); };
      if (p.id == 'hammer') for (const o of [f, ...this.near(f, 1.6)]) { if (o !== f) this.hurt(o, d * .4, u, type); o.stun = Math.max(o.stun, o.legs == 'boots' ? .2 : .5); } if (p.id == 'claw') drag(.8, .3); if (p.id == 'magnet') drag(1.2, .4);
      if (p.id == 'leech') u.hp = Math.min(u.max, u.hp + d * .35); if (p.id == 'blade') for (const o of this.near(f, 1.6)) this.hurt(o, d * .55, u, type); if (p.id == 'rail') for (const o of this.near(f, 9)) if (Math.abs(o.x - f.x) < .8) this.hurt(o, d * .7, u, type, 1);
      if (u.stunner) f.stun = Math.max(f.stun, u.stunner); if (p.id == 'saw') f.bleed += d * .75; if (p.id == 'flame') { f.bleed += d * .4 * u.burn; for (const o of this.near(f, 1.8)) { this.hurt(o, d * .6, u, type); o.bleed += d * .2 * u.burn; } } if (p.id == 'shock') { const o = this.near(f, 2.8)[0]; if (o) { this.on('chain', { a: f, b: o }); this.hurt(o, d * .55, u, type); } }
    }
    u.cd = P.time * 1.45 / (u.spd * b.spd); u.turn = 1 - u.turn;
  }
  // 필살기. 직접 누르면 1.6배로 터진다
  ult(u, tap) {
    if (u.hp <= 0 || u.en < 100 || this.over || this.wait) return false; u.en = 0; u.ready = 0; const s = u.side ? 1 : -1, d = (atkOf(u.arms[0]) * W[u.arms[0].id] + atkOf(u.arms[1]) * W[u.arms[1].id]) * u.k * this.b[u.side].atk * (tap ? 1.6 : 1), foe = o => o.side !== u.side && o.hp > 0, C = this.core[1 - u.side], reach = u.kind == 'heat' ? 9 : 3;
    this.on('ult', { u, kind: u.kind, tap, s }); this.ulting = 1; const hit = this.units.filter(o => foe(o) && (u.kind == 'heat' ? Math.abs(o.x - u.x) < 1.1 && (o.z - u.z) * s > -.5 : Math.hypot(o.x - u.x, o.z - u.z) < (u.kind == 'hit' ? 3 : 2.5)));
    for (const o of hit) { this.hurt(o, d * (u.kind == 'hit' ? 1 : u.kind == 'cut' ? 1.15 : 1.35), u, u.kind); if (u.kind == 'hit') { o.stun = Math.max(o.stun, 1.2); o.z += s * .9; } if (u.kind == 'cut') o.bleed += d * .6; } if (Math.abs(C.z - u.z) < reach) this.hurtCore(C, d * .8 * u.siege, u); this.ulting = 0; u.cd = .5; u.wind = 0; return true;
  }
  ai(dt) {
    const S = this.S; this.aiT -= dt; if (this.next === null) { const r = this.rnd(); this.next = r * S.foes.length | 0; } const i = this.next, c = costOf(S.foes[i]); if (this.aiT > 0 || this.en[1] < c) return;
    const mine = this.alive(0), th = [0, 1, 2].map(l => mine.filter(u => u.lane == l).reduce((s, u) => s + 1 + (LEN - u.z) * .2, 0) - this.alive(1).filter(u => u.lane == l).length * .8 + this.rnd() * 1.6), lane = th.indexOf(Math.max(...th)); this.en[1] -= c; this.drop(S.foes[i], 1, lane); this.next = null; this.aiT = .5 + this.rnd() * S.pause;
  }
  step(dt) {
    if (this.over || this.wait) return; this.t += dt; const late = this.t > 60 ? 1.6 : 1; for (const s of [0, 1]) this.en[s] = Math.min(CAP, this.en[s] + dt * .76 * this.b[s].regen * late); this.cd = this.cd.map(c => Math.max(0, c - dt)); this.bombCd = Math.max(0, this.bombCd - dt); this.ai(dt);
    for (const d of this.drops) if ((d.t -= dt) <= 0) this.spawn(d); this.drops = this.drops.filter(d => d.t > 0); for (const s of this.shots) if ((s.t -= dt) <= 0) { this.on('boom', s); this.blast(s.x, s.z, 1.9, this.S.bomb, 0); } this.shots = this.shots.filter(s => s.t > 0);
    if (this.S.gim == 'crate') { this.crateT -= dt; if (!this.crate && this.crateT <= 0) { this.crate = { x: LANES[this.rnd() * 3 | 0], z: (this.rnd() - .5) * 2, t: .7 }; this.on('crate', this.crate); } else if (this.crate && (this.crate.t -= dt) < 0) for (const u of this.units) if (u.hp > 0 && Math.hypot(u.x - this.crate.x, u.z - this.crate.z) < 1) { this.en[u.side] = Math.min(CAP, this.en[u.side] + 3); this.on('got', { u, c: this.crate }); this.crate = null; this.crateT = 12; break; } }
    for (const c of this.core) { c.cd -= dt; if (c.cd <= 0) { let best = null, bd = 3.9; for (const u of this.units) if (u.hp > 0 && u.side !== c.side) { const l = Math.hypot(u.x * .6, u.z - c.z); if (l < bd) { bd = l; best = u; } } if (best) { c.cd = 1.05; this.on('gun', { c, u: best }); this.hurt(best, c.side ? this.S.gun : this.S.gun0, null, null, 1); } } }
    for (const u of this.units) {
      if (u.hp <= 0) continue; if (this.lava >= 0 && u.lane == this.lava && Math.abs(u.z) < 2.6) u.bleed = Math.max(u.bleed, u.max * .06); if (u.bleed > 0) { const b = Math.min(u.bleed, dt * (u.max * .02 + u.bleed * .4)); u.bleed -= b; u.hp -= b; if (u.hp <= 0) { this.die(u); continue; } } if (u.body == 'nano') u.hp = Math.min(u.max, u.hp + u.max * .015 * dt);
      u.move = 0; u.cd -= dt; if (u.stun > 0) { u.stun -= dt; u.wind = 0; continue; } if (u.en >= 100) { u.ready += dt; if (u.ready > (u.side ? .8 : 5)) { const near = this.units.some(o => o.hp > 0 && o.side !== u.side && Math.hypot(o.x - u.x, o.z - u.z) < 3) || Math.abs(this.core[1 - u.side].z - u.z) < 3; if (near) { this.ult(u); continue; } } }
      const s = u.side ? 1 : -1, C = this.core[1 - u.side], r = ROLE[u.arms[u.turn].id].r + u.far + (u.boss ? .5 : 0); let f = this.pick(u), l; if (f) l = Math.hypot(f.x - u.x, f.z - u.z) - (f.boss ? .5 : 0); else { l = Math.abs(C.z - u.z) - .9; f = l < r ? { core: 1, side: C.side, hp: C.hp, max: C.max, x: u.x * .5, z: C.z, c: C } : null; }
      if (f && l <= r) { u.tx = f.x; u.tz = f.z; if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) { if (f.core) { const c = f.c; c.core = 1; this.attack(u, c); } else this.attack(u, f); if (this.over || this.wait) return; } } else if (u.cd <= 0) { u.wind = Math.min(.3, PARTS[u.arms[u.turn].id].time * .28); this.on('wind', { u, arm: u.turn, t: u.wind, f }); } }
      else { u.wind = 0; const v = u.v * this.b[u.side].v * dt; if (f) { u.x += (f.x - u.x) / l * v; u.z += (f.z - u.z) / l * v; } else { u.z += s * v; u.x += Math.max(-v, Math.min(v, LANES[u.lane] - u.x)) * .7; } u.move = 1; }
      for (const o of this.units) if (o !== u && o.hp > 0) { const x = u.x - o.x, z = u.z - o.z, q = Math.hypot(x, z) || .01, m = 1.05 + (o.boss || u.boss ? .5 : 0); if (q < m) { const w = (m - q) * .5 * Math.min(1, dt * 10); u.x += (x / q || .1) * w; u.z += z / q * w; } } u.x = Math.max(-3.7, Math.min(3.7, u.x)); u.z = Math.max(-LEN + .5, Math.min(LEN - .5, u.z));
    }
    this.units = this.units.filter(u => u.hp > 0); if (this.t > LIMIT && !this.over) { this.over = this.core[0].hp / this.core[0].max > this.core[1].hp / this.core[1].max ? 'win' : 'lose'; this.on(this.over); }
  }
  stars() { return this.over != 'win' ? 0 : 1 + (this.core[0].hp / this.core[0].max >= .7) + (this.t <= 75); }
}
// 영토: 구역마다 다섯 곳. 다 차지하면 끝없이 세지는 전면전이 이어진다
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LAND = [['매표소', '비상계단', '기계실', '환기구', '주차장 금고'], ['고물 언덕', '타이어 산', '분해장', '크레인 밑', '압착기 제어실'], ['석탄 창고', '냉각탑', '압연실', '용광로 입구', '고로 심장부'], ['어시장', '빈 컨테이너', '하역장', '등대', '크레인 조종석'], ['로비', '환풍구', '헬기장', '전광판', '회장실']], GIM = ['', '', 'crate', '', '', 'crate', 'surge', 'wall', '', '', 'lava', 'crate', 'storm', 'lava', '', 'surge', 'wall', 'crate', 'storm', '', 'crate', 'storm', 'lava', 'surge', 'wall'];
export const landName = s => s < 25 ? LAND[s / 5 | 0][s % 5] : `전면전 ${s - 24}`, zoneAt = s => s < 25 ? s / 5 | 0 : s % 5;
export function stage(s) {
  const r = seeded(s * 7919 + 13), z = zoneAt(s), boss = s % 5 == 4, n = Math.min(6, 2 + (s / 3 | 0)), foes = [], used = [], lv = 1 + Math.min(8, s / 4 | 0);
  const mk = i => { const f = ZONES[z].foes[i], parts = {}; for (const q of SLOTS) { parts[q] = part(f.parts[q], Math.min(4, s / 8 + r() * .99 | 0), lv, f.color); const L = f.look, v = q == 'head' ? L.face : q == 'body' ? L.torso : L.shoulder; if (v) parts[q].look = v; if (q == 'body') parts[q].legs = L.legs; } return { ...f, no: String(i + 1), parts, style: {} }; };
  for (let i = 0; i < Math.min(4, n); i++) { let k; do k = r() * 4 | 0; while (used.includes(k)); used.push(k); const b = mk(k); if (s < 8 && b.parts.body.id == 'armor' && i % 2) b.parts.body.id = 'cooler'; foes.push(b); }
  const k = DIFF(s), avg = statOf(foes[0]).dps * k; return { s, z, boss, foes, bossBot: mk(4), k, regen: .74 + Math.min(.34, s * .016), pause: Math.max(.6, 2.6 - s * .1), core1: Math.round(statOf(foes[0]).hp * k * (2.1 + Math.min(2.1, s * .105))), core0: Math.round(avg * 62), gun: avg * (GIM[s] == 'wall' ? 2 : .9), gun0: avg * 1.1, bomb: avg * 6, gim: s < 25 ? GIM[s] : ['crate', 'lava', 'storm', 'surge', 'wall'][s % 5], name: landName(s), pay: Math.round(500 * (1 + s * .4) * (boss ? 2 : 1) / 10) * 10, parts: boss ? 3 : 2 };
}
const DIFF = s => (globalThis.K0 ?? .96) * Math.pow(globalThis.K1 ?? 1.004, s) * (s > 24 ? Math.pow(1.03, s - 24) : 1);
export const landIncome = n => Math.round(n * 5 * (1 + n * .06));
