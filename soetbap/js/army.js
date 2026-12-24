// 군단전 규칙. 화면과 무관해서 모의 실험(test/war.mjs)에서도 그대로 쓴다
import { PARTS, SLOTS, ZONES, part, atkOf, maxHp, mult, TYPE, weakOf } from './rules.js';
// 무기마다 싸우는 거리와 특기가 다르다
export const ROLE = {
  fist: { r: 1.5, tip: '가까이서 꾸준히 때린다' }, hammer: { r: 1.6, tip: '맞은 적과 옆의 적까지 잠깐 멈춘다' }, claw: { r: 2.4, tip: '적을 앞으로 끌어온다' },
  saw: { r: 1.6, tip: '맞은 뒤에도 피해가 이어진다' }, piston: { r: 1.5, tip: '빠르게 때려 필살기를 빨리 모은다' }, shock: { r: 3.6, tip: '번개가 옆의 적에게 옮겨 간다' },
  drill: { r: 1.6, tip: '장갑과 상성을 무시한다' }, flame: { r: 2.7, tip: '앞에 있는 적을 한꺼번에 태운다' },  gatling: { r: 4.6, tip: '멀리서 쉬지 않고 쏜다' }, crusher: { r: 1.6, tip: '느리지만 가장 아프게 찍는다' }, blade: { r: 1.8, tip: '앞의 적들을 한꺼번에 벤다' }, leech: { r: 1.6, tip: '때린 만큼 내구도를 되찾는다' }, magnet: { r: 5, tip: '적을 끌어오고 잠깐 멈춘다' }, rail: { r: 8, tip: '한 줄로 선 적을 모두 뚫는다' },
  hook: { r: 6.5, tip: '뒤에서 가장 약한 적을 노린다' },
};
// 군단전에서만 쓰는 무기 보정. 결투와 싸우는 방식이 달라 따로 맞춘다
const W = { fist: 1.6, hammer: 1.0, claw: .8, saw: 1.12, piston: 1.32, shock: .8, drill: 1.16, flame: 1.28, hook: .66, gatling: 1.05, crusher: 1.0, blade: .95, leech: 1.05, magnet: .85, rail: .72 };
export const LEGS = { '': { name: '두 다리', v: 1, tip: '평범하다' }, boots: { name: '장화', v: .9, tip: '멈춤에 잘 버틴다' }, tread: { name: '무한궤도', v: .75, tip: '느리지만 내구도 +20%' }, quad: { name: '네 다리', v: 1.15, tip: '끌려가지 않고 공격 +8%' }, spider: { name: '거미 다리', v: 1.3, tip: '끌려가지 않고 내구도 +10%' }, hover: { name: '부유 장치', v: 1.4, tip: '공격을 10% 확률로 피한다' }, wheel: { name: '외바퀴', v: 1.7, tip: '빠르게 돌아 뒷줄을 친다' } };
export const HEAD_TIP = { visor: '필살기가 20% 빨리 찬다', dome: '공격을 15% 확률로 피한다', cage: '20% 확률로 두 배 피해', tri: '공격 +12%', mask: '필살기 피해를 절반만 받는다', core: '필살기가 45% 빨리 찬다' };
export const BODY_TIP = { plate: '특별한 능력은 없다', armor: '적의 공격을 대신 맞고 피해 -25%', cooler: '공격 속도 +20%', spike: '맞을 때마다 상대도 다친다', nano: '싸우는 동안 계속 고쳐진다', titan: '적의 공격을 대신 맞는다. 내구도 +15%' };
export const legsOf = b => { const l = b.style?.legs || b.parts.body.legs || b.look?.legs || ''; return LEGS[l] ? l : ''; };
export const kindOf = b => { const n = { hit: 0, cut: 0, heat: 0 }; for (const s of ['armR', 'armL']) n[TYPE[b.parts[s].id]] += atkOf(b.parts[s]) / PARTS[b.parts[s].id].time; return Object.keys(n).sort((a, c) => n[c] - n[a])[0]; };
export const ULT = { hit: '지면 강타', cut: '회전 베기', heat: '관통 레이저' };
export const FAR = ['hook', 'shock', 'gatling', 'magnet', 'rail'];
export const roleOf = b => ['armor', 'titan'].includes(b.parts.body.id) ? '방패' : FAR.includes(b.parts.armR.id) || FAR.includes(b.parts.armL.id) ? '사수' : legsOf(b) == 'wheel' ? '돌격' : '싸움꾼';
// 편성 효과: 팔 무기의 종류를 센다
export function synergy(bots) {
  const n = { hit: 0, cut: 0, heat: 0 }; for (const b of bots) for (const s of ['armR', 'armL']) n[TYPE[b.parts[s].id]]++;
  const o = { hp: 1, atk: 1, ult: 1, spd: 1, list: [], n };
  for (const [k, name, key, tip] of [['hit', '철권단', 'hp', '내구도'], ['cut', '절단반', 'atk', '공격'], ['heat', '용접조', 'ult', '필살기 속도']]) { const v = n[k] >= 7 ? .3 : n[k] >= 4 ? .16 : 0; if (v) { o[key] += v; o.list.push(`${name} ${n[k]} · ${tip} +${Math.round(v * 100)}%`); } }
  if (Math.min(n.hit, n.cut, n.heat) >= 2) { o.spd += .15; o.list.push('혼성 부대 · 공격 속도 +15%'); }
  return o;
}
export const SEATS = [[-2.9, 1.9], [0, 1.9], [2.9, 1.9], [-2.9, 4.3], [0, 4.3], [2.9, 4.3]]; // 앞줄 셋, 뒷줄 셋
export const ORDERS = { focus: { name: '집중 공격', tip: '가장 센 적 하나를 다 같이 때린다' }, fix: { name: '응급 수리', tip: '모두 내구도 25% 회복' }, rush: { name: '총공격', tip: '5초 동안 공격 속도 +70%' } };
export class War {
  constructor(mine, foes, on = () => { }, rnd = Math.random) {
    this.on = on; this.rnd = rnd; this.t = 0; this.over = null; this.used = {}; this.rush = 0; this.focus = null; this.units = [];
    for (const [side, list] of [[0, mine], [1, foes]]) { const y = synergy(list.map(x => x.bot)); for (const { bot, seat, k = 1, boss } of list) this.units.push(this.unit(bot, side, seat, k, boss, y)); }
  }
  unit(bot, side, seat, k, boss, y) {
    const [x, z] = SEATS[seat], legs = legsOf(bot), P = bot.parts, hp = maxHp(bot) * 2.7 * k * y.hp * (boss ? 2.6 : 1) * (legs == 'tread' ? 1.2 : legs == 'spider' ? 1.1 : 1) * (P.body.id == 'titan' ? 1.15 : 1);
    return { bot, side, seat, boss, x: side ? -x : x, z: side ? -z : z, hp, max: hp, k: k * y.atk * (boss ? 1.25 : 1) * (legs == 'quad' ? 1.08 : 1) * (P.head.id == 'tri' ? 1.12 : 1), arms: [P.armR, P.armL], turn: 0, cd: .3 + this.rnd() * .5, stun: 0, bleed: 0, en: 0, enK: y.ult * (P.head.id == 'visor' ? 1.2 : P.head.id == 'core' ? 1.45 : 1), spd: y.spd * (P.body.id == 'cooler' ? 1.2 : 1), v: 1.9 * LEGS[legs].v, legs, head: P.head.id, body: P.body.id, kind: kindOf(bot), weak: weakOf(bot), dealt: 0, tgt: null, think: 0 };
  }
  alive(side) { return this.units.filter(u => u.hp > 0 && u.side === side); }
  hpOf(side) { let a = 0, b = 0; for (const u of this.units) if (u.side === side) { a += Math.max(0, u.hp); b += u.max; } return a / b; }
  order(k) {
    if (this.used[k] || this.over) return false; this.used[k] = 1; const foes = this.alive(1);
    if (k == 'focus') { const f = foes.sort((a, b) => b.k * atkOf(b.arms[0]) - a.k * atkOf(a.arms[0]))[0]; this.focus = f; this.focusT = 6; for (const u of this.alive(0)) u.tgt = f; this.on('focus', { u: f }); }
    if (k == 'fix') for (const u of this.alive(0)) { u.hp = Math.min(u.max, u.hp + u.max * .25); u.bleed = 0; this.on('fix', { u }); }
    if (k == 'rush') { this.rush = 5; this.on('rush'); } return true;
  }
  pick(u) {
    if (u.side === 0 && this.focus && this.focus.hp > 0 && this.focusT > 0) return this.focus; const e = this.alive(1 - u.side); if (!e.length) return null;
    const far = u.arms.some(p => p.id == 'hook' || p.id == 'rail'); let best = null, bs = 1e9;
    for (const f of e) { let s = Math.hypot(f.x - u.x, f.z - u.z); if (far) s = f.hp / f.max * 4 + s * .2; else { if (f.body == 'armor' || f.body == 'titan') s -= 2.2; if (u.legs == 'wheel') s = 8 - Math.abs(f.z) + Math.abs(f.x - u.x) * .4; } if (s < bs) { bs = s; best = f; } } return best;
  }
  hurt(f, d, u, type, raw) {
    if (f.hp <= 0) return 0; if (!raw && (f.head == 'dome' && this.rnd() < .15 || f.legs == 'hover' && this.rnd() < .1)) { this.on('dodge', { u: f }); return 0; }
    let good = 0; if (!raw) { if (type === f.weak[0]) { d *= 1.4; good = 1; } else if (type === f.weak[1]) { d *= .7; good = -1; } if (f.body == 'armor') d *= .75; if (f.body == 'spike' && u.hp > 0) u.hp = Math.max(1, u.hp - d * .16); if (this.ulting && f.head == 'mask') d *= .5; }
    let crit = false; if (!raw && u.head == 'cage' && this.rnd() < .2) { d *= 2; crit = true; } d *= .92 + this.rnd() * .16;
    f.hp -= d; u.dealt += d; f.en = Math.min(100, f.en + 4 * f.enK); this.on('hurt', { u: f, by: u, d, good, crit }); if (f.hp <= 0) { f.hp = 0; this.on('down', { u: f, by: u }); } return d;
  }
  near(f, r) { return this.units.filter(o => o !== f && o.hp > 0 && o.side === f.side && Math.hypot(o.x - f.x, o.z - f.z) < r); }
  attack(u, f) {
    const p = u.arms[u.turn], P = PARTS[p.id], type = TYPE[p.id], d = atkOf(p) * W[p.id] * u.k * (this.focus === f && this.focusT > 0 && u.side === 0 ? 1.3 : 1); this.on('hit', { u, f, id: p.id, arm: u.turn });
    this.hurt(f, d, u, type, p.id == 'drill' || p.id == 'rail'); u.en = Math.min(100, u.en + (p.id == 'piston' ? 11 : 9 + P.time * 4) * u.enK);
    if (p.id == 'hammer') for (const o of [f, ...this.near(f, 1.7)]) { if (o !== f) this.hurt(o, d * .4, u, type); o.stun = Math.max(o.stun, o.legs == 'boots' ? .2 : .55); }
    if (p.id == 'claw' && f.legs != 'quad' && f.legs != 'spider' && !f.boss) { const l = Math.hypot(f.x - u.x, f.z - u.z) || 1; if (l > 1.3) { f.x += (u.x - f.x) / l * .8; f.z += (u.z - f.z) / l * .8; } f.stun = Math.max(f.stun, .3); }
    if (p.id == 'magnet' && f.legs != 'quad' && f.legs != 'spider' && !f.boss) { const l = Math.hypot(f.x - u.x, f.z - u.z) || 1; if (l > 1.6) { f.x += (u.x - f.x) / l * 1.2; f.z += (u.z - f.z) / l * 1.2; } f.stun = Math.max(f.stun, .4); }
    if (p.id == 'leech') u.hp = Math.min(u.max, u.hp + d * .35); if (p.id == 'blade') for (const o of this.near(f, 1.6)) this.hurt(o, d * .55, u, type);
    if (p.id == 'rail') { const L = Math.hypot(f.x - u.x, f.z - u.z) || 1, a = (f.x - u.x) / L, b = (f.z - u.z) / L; for (const o of this.near(f, 9)) { const x = o.x - u.x, z = o.z - u.z; if (x * a + z * b > 0 && Math.abs(x * b - z * a) < .8) this.hurt(o, d * .7, u, type, 1); } }
    if (p.id == 'saw') f.bleed += d * .75; if (p.id == 'flame') { f.bleed += d * .4; for (const o of this.near(f, 1.9)) { this.hurt(o, d * .6, u, type); o.bleed += d * .2; } }
    if (p.id == 'shock') { const o = this.near(f, 3)[0]; if (o) { this.on('chain', { a: f, b: o }); this.hurt(o, d * .55, u, type); } }
    u.cd = P.time * 1.75 / (u.spd * (u.side === 0 && this.rush > 0 ? 1.7 : 1)); u.turn = 1 - u.turn;
  }
  ult(u, f) {
    u.en = 0; const d = (atkOf(u.arms[0]) + atkOf(u.arms[1])) * u.k; let hit = [];
    if (u.kind == 'hit') hit = this.units.filter(o => o.side !== u.side && o.hp > 0 && Math.hypot(o.x - u.x, o.z - u.z) < 3.1); else if (u.kind == 'cut') hit = this.units.filter(o => o.side !== u.side && o.hp > 0 && Math.hypot(o.x - u.x, o.z - u.z) < 2.6);
    else { const L = Math.hypot(f.x - u.x, f.z - u.z) || 1, a = (f.x - u.x) / L, b = (f.z - u.z) / L; hit = this.units.filter(o => { if (o.side === u.side || o.hp <= 0) return false; const x = o.x - u.x, z = o.z - u.z; return x * a + z * b > 0 && Math.abs(x * b - z * a) < 1; }); this.on('ult', { u, f, kind: 'heat', a, b }); }
    if (u.kind != 'heat') this.on('ult', { u, f, kind: u.kind }); if (!hit.length) hit = [f]; this.ulting = 1;
    for (const o of hit) { this.hurt(o, d * (u.kind == 'hit' ? .75 : u.kind == 'cut' ? .85 : 1.15), u, u.kind); if (u.kind == 'hit') o.stun = Math.max(o.stun, o.legs == 'boots' ? .5 : 1.1); if (u.kind == 'cut') o.bleed += d * .5; } u.cd = .7; this.ulting = 0;
  }
  step(dt) {
    if (this.over) return; this.t += dt; this.rush = Math.max(0, this.rush - dt); this.focusT = Math.max(0, (this.focusT || 0) - dt); const live = this.units.filter(u => u.hp > 0);
    for (const u of live) {
      if (u.hp <= 0) continue; if (u.bleed > 0) { const b = Math.min(u.bleed, dt * (3 + u.bleed * .35)); u.bleed -= b; u.hp -= b; if (u.hp <= 0) { u.hp = 0; this.on('down', { u }); continue; } }
      if (u.body == 'nano') u.hp = Math.min(u.max, u.hp + u.max * .012 * dt); u.cd -= dt; if (u.stun > 0) { u.stun -= dt; u.move = 0; continue; } u.think -= dt; if (!u.tgt || u.tgt.hp <= 0 || u.think <= 0) { u.tgt = this.pick(u); u.think = 1.1; } const f = u.tgt; if (!f) continue;
      const dx = f.x - u.x, dz = f.z - u.z, l = Math.hypot(dx, dz) || .01, r = ROLE[u.arms[u.turn].id].r + .4 + (f.boss || u.boss ? .6 : 0); u.move = 0;
      if (l > r) { const v = u.v * dt; u.x += dx / l * v; u.z += dz / l * v; u.move = 1; } else if (u.cd <= 0) { if (u.en >= 100) this.ult(u, f); else this.attack(u, f); }
      for (const o of live) if (o !== u && o.hp > 0) { const x = u.x - o.x, z = u.z - o.z, q = Math.hypot(x, z) || .01, m = 1.6 + (o.boss || u.boss ? .6 : 0); if (q < m) { const s = (m - q) * .5 * Math.min(1, dt * 9); u.x += x / q * s; u.z += z / q * s; o.x -= x / q * s; o.z -= z / q * s; } }
      u.x = Math.max(-4.3, Math.min(4.3, u.x)); u.z = Math.max(-5.2, Math.min(5.4, u.z));
    }
    const a = this.alive(0).length, b = this.alive(1).length; if (!a || !b || this.t > 75) { this.over = !b || a && this.hpOf(0) > this.hpOf(1) ? 'win' : 'lose'; this.on(this.over); }
  }
}
// 영토: 구역마다 다섯 곳. 다 차지하면 끝없이 세지는 전면전이 이어진다
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LAND = [['매표소', '비상계단', '기계실', '환기구', '주차장 금고'], ['고물 언덕', '타이어 산', '분해장', '크레인 밑', '압착기 제어실'], ['석탄 창고', '냉각탑', '압연실', '용광로 입구', '고로 심장부'], ['어시장', '빈 컨테이너', '하역장', '등대', '크레인 조종석'], ['로비', '환풍구', '헬기장', '전광판', '회장실']];
export const landName = s => s < 25 ? LAND[s / 5 | 0][s % 5] : `전면전 ${s - 24}`;
export const zoneAt = s => s < 25 ? s / 5 | 0 : s % 5;
export function stage(s) {
  const r = seeded(s * 7919 + 13), z = zoneAt(s), boss = s % 5 == 4, n = Math.min(6, s < 2 ? 2 : s < 5 ? 3 : s < 10 ? 4 : s < 17 ? 5 : 6) - (boss ? 1 : 0), k = .66 * Math.pow(1.04, s), foes = [], front = [1, 0, 2], back = [4, 3, 5];
  const mk = i => { const f = ZONES[z].foes[i], g = Math.min(3, (s / 11 + r() * .7) | 0), parts = {}; for (const q of SLOTS) { parts[q] = part(f.parts[q], q[0] == 'a' ? g : Math.min(1, g), 1, f.color); const L = f.look, v = q == 'head' ? L.face : q == 'body' ? L.torso : L.shoulder; if (v) parts[q].look = v; if (q == 'body') parts[q].legs = L.legs; } return { ...f, no: String(i + 1), parts, style: {} }; };
  if (boss) foes.push({ bot: mk(4), seat: 1, k: k * .8, boss: 1 }); let a = 0, b = 0; if (boss) a = 1;
  for (let i = 0; i < n; i++) { const bot = mk(r() * 4 | 0), far = FAR.some(w => bot.parts.armR.id == w || bot.parts.armL.id == w), fr = far ? b >= 3 : a < 3; foes.push({ bot, seat: fr ? front[a++] : back[b++], k: k / Math.pow(1.16, Math.min(3, (s / 11) | 0)) }); }
  return { s, z, boss, foes, name: landName(s), pay: Math.round(180 * (1 + s * .4) * (boss ? 2 : 1) / 10) * 10, parts: boss ? 3 : 2, medal: boss ? 1 : 0 };
}
export const landIncome = n => Math.round(n * 5 * (1 + n * .06));
