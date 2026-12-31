// 문제 데이터 암호화/복호화 도구 (Node 18+)
//
//   VAULT_CODE='입장코드' node tools/vault.mjs decrypt   # data/vault.json → src-data/<파트>.js, vault-syn.json → synth.json, vault-herb.json → herb.json
//   (src-data/ 의 파일을 수정하거나 새 파트 파일 추가)
//   VAULT_CODE='입장코드' node tools/vault.mjs encrypt   # src-data/*.js → data/vault.json, synth.json → vault-syn.json(gzip), herb.json → vault-herb.json(gzip)
//
// src-data/ 는 평문이므로 .gitignore 로 커밋되지 않는다. 입장 코드는 저장소에 적지 않는다.
// 코드를 바꾸려면: 기존 코드로 decrypt → 새 코드로 encrypt.
import { webcrypto as crypto } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src-data');
const OUT = path.join(ROOT, 'data', 'vault.json');
const SYN_SRC = path.join(SRC, 'synth.json');
const SYN_OUT = path.join(ROOT, 'data', 'vault-syn.json');
const HERB_SRC = path.join(SRC, 'herb.json');
const HERB_OUT = path.join(ROOT, 'data', 'vault-herb.json');
const BIO_SRC = path.join(SRC, 'biochem.json');
const BIO_OUT = path.join(ROOT, 'data', 'vault-bio.json');
const PC_SRC = path.join(SRC, 'pharmaceutics.json');
const PC_OUT = path.join(ROOT, 'data', 'vault-pc.json');
const AN_SRC = path.join(SRC, 'analysis.json');
const AN_OUT = path.join(ROOT, 'data', 'vault-an.json');
const PL_SRC = path.join(SRC, 'pharmacol.json');
const PL_OUT = path.join(ROOT, 'data', 'vault-pl.json');
const IM_SRC = path.join(SRC, 'immuno.json');
const IM_OUT = path.join(ROOT, 'data', 'vault-im.json');
const MB_SRC = path.join(SRC, 'micro.json');
const MB_OUT = path.join(ROOT, 'data', 'vault-mb.json');
const PP_SRC = path.join(SRC, 'patho.json');
const PP_OUT = path.join(ROOT, 'data', 'vault-pp.json');
const SO_SRC = path.join(SRC, 'social.json');
const SO_OUT = path.join(ROOT, 'data', 'vault-so.json');
const ITER = 250000;

const cmd = process.argv[2];
const code = String(process.env.VAULT_CODE || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
if (!['encrypt', 'decrypt'].includes(cmd) || !code) {
  console.error("사용법: VAULT_CODE='입장코드' node tools/vault.mjs encrypt|decrypt");
  process.exit(1);
}

const b64 = (u8) => Buffer.from(u8).toString('base64');
async function keyFor(salt, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function seal(bytes, file, gzip) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = gzip ? zlib.gzipSync(bytes, { level: 9 }) : bytes;
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(salt, ITER), body);
  const v = { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  if (gzip) v.z = 'gzip';
  fs.writeFileSync(file, JSON.stringify(v) + '\n');
}
async function open(file) {
  const v = JSON.parse(fs.readFileSync(file, 'utf8'));
  let buf;
  try {
    buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(v.iv, 'base64') },
      await keyFor(Buffer.from(v.salt, 'base64'), v.iter), Buffer.from(v.ct, 'base64'));
  } catch (e) { console.error('코드가 맞지 않습니다'); process.exit(1); }
  buf = Buffer.from(buf);
  return v.z === 'gzip' ? zlib.gunzipSync(buf) : buf;
}

if (cmd === 'encrypt') {
  const ctx = { window: { QUIZ_DATA: {} } };
  vm.createContext(ctx);
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f });
  const data = ctx.window.QUIZ_DATA;
  for (const [id, d] of Object.entries(data)) {
    if (!Array.isArray(d.ox) || !Array.isArray(d.mcq)) throw new Error(id + ': ox/mcq 배열이 없습니다');
    d.mcq.forEach((q, i) => { if (q.c.length !== 5 || !(q.a >= 0 && q.a < 5)) throw new Error(`${id} mcq #${i} 형식 오류`); });
    console.log(`${id}: O,X ${d.ox.length} / 5지선다 ${d.mcq.length}`);
  }
  await seal(new TextEncoder().encode(JSON.stringify(data)), OUT, false);
  console.log('→ data/vault.json 저장 완료');
  if (fs.existsSync(SYN_SRC)) {
    const syn = JSON.parse(fs.readFileSync(SYN_SRC, 'utf8'));
    syn.drugs.forEach((d, i) => { if (!d.name || !d.svg || !d.head || d.near.length < 4) throw new Error('합성학 #' + i + ' 형식 오류'); });
    (syn.rxns || []).forEach((m, i) => { if (!m.name || !m.ko || !m.svg || !m.cond || !m.cat || !Array.isArray(m.near) || m.near.length < 4) throw new Error('합성학 반응 #' + i + ' 형식 오류'); });
    await seal(new TextEncoder().encode(JSON.stringify(syn)), SYN_OUT, true);
    console.log(`합성학: 약물 ${syn.drugs.length}개 / Named reaction ${(syn.rxns || []).length}종 → data/vault-syn.json 저장 완료`);
  }
  if (fs.existsSync(HERB_SRC)) {
    const hb = JSON.parse(fs.readFileSync(HERB_SRC, 'utf8'));
    for (const p of hb.parts) {
      const d = hb.data[p.id];
      if (!d || !d.ox.length || !d.blank.length) throw new Error('생약학 ' + p.id + ': 문제가 없습니다');
      d.blank.forEach((q, i) => { if (q.c.length !== 5 || !(q.a >= 0 && q.a < 5)) throw new Error(`생약학 ${p.id} 빈칸 #${i} 형식 오류`); });
      console.log(`생약학 ${p.id}: O,X ${d.ox.length} / 빈칸 넣기 ${d.blank.length}`);
    }
    await seal(new TextEncoder().encode(JSON.stringify(hb)), HERB_OUT, true);
    console.log('→ data/vault-herb.json 저장 완료');
  }
  if (fs.existsSync(BIO_SRC)) {
    const bc = JSON.parse(fs.readFileSync(BIO_SRC, 'utf8'));
    bc.mcq.forEach((q, i) => { if (q.c.length !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5) throw new Error(`생화학 5지선다 #${i} 형식 오류`); });
    bc.ox.forEach((q, i) => { if (typeof q.a !== 'boolean') throw new Error(`생화학 O,X #${i} 형식 오류`); });
    const bps = new Set((bc.blankParts || []).map((p) => p.id));
    (bc.blank || []).forEach((q, i) => { if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !bps.has(q.part)) throw new Error(`생화학 빈칸채우기 #${i} 형식 오류`); });
    for (const p of bc.blankParts || []) console.log(`생화학 빈칸채우기 ${p.id} ${p.name}: ${bc.blank.filter((q) => q.part === p.id).length}`);
    const btids = new Set(bc.topics.map((t) => t.id));
    (bc.struct || []).forEach((m, i) => { if (!m.name || !m.ko || !m.svg || !Array.isArray(m.near) || m.near.length < 4 || !btids.has(m.topic)) throw new Error(`생화학 구조식 #${i} 형식 오류`); });
    await seal(new TextEncoder().encode(JSON.stringify(bc)), BIO_OUT, true);
    console.log(`생화학: O,X ${bc.ox.length} / 5지선다 ${bc.mcq.length} / 빈칸채우기 ${(bc.blank || []).length} / 구조식 ${(bc.struct || []).length} → data/vault-bio.json 저장 완료`);
  }
  if (fs.existsSync(PC_SRC)) {
    const pc = JSON.parse(fs.readFileSync(PC_SRC, 'utf8'));
    const tids = new Set(pc.topics.map((t) => t.id));
    const pids = new Set(pc.parts.map((p) => p.id));
    pc.mcq.forEach((q, i) => { if (q.c.length !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !tids.has(q.topic) || !pids.has(q.part)) throw new Error(`약제학 5지선다 #${i} 형식 오류`); });
    pc.ox.forEach((q, i) => { if (typeof q.a !== 'boolean' || !tids.has(q.topic) || !pids.has(q.part)) throw new Error(`약제학 O,X #${i} 형식 오류`); });
    for (const p of pc.parts) {
      const nm = pc.mcq.filter((q) => q.part === p.id).length, no = pc.ox.filter((q) => q.part === p.id).length;
      if (nm < 10 || no < 20) throw new Error(`약제학 ${p.id}: 문제 수 부족`);
      console.log(`약제학 ${p.id} ${p.name}: O,X ${no} / 5지선다 ${nm}`);
    }
    await seal(new TextEncoder().encode(JSON.stringify(pc)), PC_OUT, true);
    console.log('→ data/vault-pc.json 저장 완료');
  }
  if (fs.existsSync(PL_SRC)) {
    const pl = JSON.parse(fs.readFileSync(PL_SRC, 'utf8'));
    const tids = new Set(pl.topics.map((t) => t.id));
    const pids = new Set(pl.parts.map((p) => p.id));
    pl.mcq.forEach((q, i) => { if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !tids.has(q.topic) || !pids.has(q.part)) throw new Error(`약물학 5지선다 #${i} 형식 오류`); });
    pl.ox.forEach((q, i) => { if (typeof q.a !== 'boolean' || !q.exp || !tids.has(q.topic) || !pids.has(q.part)) throw new Error(`약물학 O,X #${i} 형식 오류`); });
    for (const p of pl.parts) {
      const nm = pl.mcq.filter((q) => q.part === p.id).length, no = pl.ox.filter((q) => q.part === p.id).length;
      if (nm < 20 || no < 30) throw new Error(`약물학 ${p.id}: 문제 수 부족 (O,X ${no} / 5지선다 ${nm})`);
      console.log(`약물학 ${p.id} ${p.name}: O,X ${no} / 5지선다 ${nm}`);
    }
    await seal(new TextEncoder().encode(JSON.stringify(pl)), PL_OUT, true);
    console.log('→ data/vault-pl.json 저장 완료');
  }
  if (fs.existsSync(IM_SRC)) {
    const im = JSON.parse(fs.readFileSync(IM_SRC, 'utf8'));
    const tids = new Set(im.topics.map((t) => t.id));
    im.mcq.forEach((q, i) => { if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !q.exp || !tids.has(q.topic)) throw new Error(`면역학 5지선다 #${i} 형식 오류`); });
    im.ox.forEach((q, i) => { if (typeof q.a !== 'boolean' || !q.exp || !tids.has(q.topic)) throw new Error(`면역학 O,X #${i} 형식 오류`); });
    if (im.ox.length < 30 || im.mcq.length < 20) throw new Error(`면역학 문제 수 부족 (O,X ${im.ox.length} / 5지선다 ${im.mcq.length})`);
    console.log(`면역학: O,X ${im.ox.length} / 5지선다 ${im.mcq.length} (주제 ${im.topics.length})`);
    await seal(new TextEncoder().encode(JSON.stringify(im)), IM_OUT, true);
    console.log('→ data/vault-im.json 저장 완료');
  }
  if (fs.existsSync(MB_SRC)) {
    const mb = JSON.parse(fs.readFileSync(MB_SRC, 'utf8'));
    const pids = new Set(mb.parts.map((p) => p.id));
    const tmap = new Map(mb.topics.map((t) => [t.id, t.part]));
    mb.mcq.forEach((q, i) => {
      if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !q.exp) throw new Error(`미생물학 5지선다 #${i} 형식 오류`);
      if (!pids.has(q.part) || tmap.get(q.topic) !== q.part) throw new Error(`미생물학 5지선다 #${i} 파트/주제 오류`);
    });
    mb.parts.forEach((p) => {
      const n = mb.mcq.filter((q) => q.part === p.id).length;
      const per = p.per || 10;
      if (n < per) throw new Error(`미생물학 ${p.id}: 문제 수 부족 (5지선다 ${n} < 출제 ${per})`);
      console.log(`미생물학 ${p.id} ${p.name}: 5지선다 ${n} (1회 ${per}문제)`);
    });
    await seal(new TextEncoder().encode(JSON.stringify(mb)), MB_OUT, true);
    console.log('→ data/vault-mb.json 저장 완료');
  }
  if (fs.existsSync(PP_SRC)) {
    const pp = JSON.parse(fs.readFileSync(PP_SRC, 'utf8'));
    const tmap = new Map(pp.topics.map((t) => [t.id, t.part]));
    pp.mcq.forEach((q, i) => {
      if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !q.exp || tmap.get(q.topic) !== q.part) throw new Error(`병태생리학 5지선다 #${i} 형식 오류`);
    });
    for (const p of pp.parts) console.log(`병태생리학 ${p.name}: 5지선다 ${pp.mcq.filter((q) => q.part === p.id).length}`);
    await seal(new TextEncoder().encode(JSON.stringify(pp)), PP_OUT, true);
    console.log('→ data/vault-pp.json 저장 완료');
  }
  if (fs.existsSync(SO_SRC)) {
    const so = JSON.parse(fs.readFileSync(SO_SRC, 'utf8'));
    const tmap = new Map(so.topics.map((t) => [t.id, t.part]));
    so.mcq.forEach((q, i) => {
      if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !q.exp || tmap.get(q.topic) !== q.part) throw new Error(`사회약학 5지선다 #${i} 형식 오류`);
    });
    for (const p of so.parts) console.log(`사회약학 ${p.name}: 5지선다 ${so.mcq.filter((q) => q.part === p.id).length}`);
    await seal(new TextEncoder().encode(JSON.stringify(so)), SO_OUT, true);
    console.log('→ data/vault-so.json 저장 완료');
  }
  if (fs.existsSync(AN_SRC)) {
    const an = JSON.parse(fs.readFileSync(AN_SRC, 'utf8'));
    const tids = new Set(an.topics.map((t) => t.id)), pids = new Set(an.parts.map((p) => p.id));
    an.mcq.forEach((q, i) => { if (q.c.length !== 5 || new Set(q.c).size !== 5 || !(q.a >= 0 && q.a < 5) || !q.why || q.why.length !== 5 || !tids.has(q.topic) || !pids.has(q.part)) throw new Error(`분석학 5지선다 #${i} 형식 오류`); });
    for (const p of an.parts) console.log(`분석학 ${p.name}: 5지선다 ${an.mcq.filter((q) => q.part === p.id).length}`);
    await seal(new TextEncoder().encode(JSON.stringify(an)), AN_OUT, true);
    console.log('→ data/vault-an.json 저장 완료');
  }
} else {
  const data = JSON.parse(new TextDecoder().decode(await open(OUT)));
  fs.mkdirSync(SRC, { recursive: true });
  for (const [id, d] of Object.entries(data)) {
    const body = 'window.QUIZ_DATA = window.QUIZ_DATA || {};\nwindow.QUIZ_DATA.' + id + ' = ' + JSON.stringify(d, null, 2) + ';\n';
    fs.writeFileSync(path.join(SRC, id + '.js'), body);
    console.log(`src-data/${id}.js (O,X ${d.ox.length} / 5지선다 ${d.mcq.length})`);
  }
  if (fs.existsSync(SYN_OUT)) {
    fs.writeFileSync(SYN_SRC, await open(SYN_OUT));
    console.log('src-data/synth.json (합성학)');
  }
  if (fs.existsSync(HERB_OUT)) {
    fs.writeFileSync(HERB_SRC, await open(HERB_OUT));
    console.log('src-data/herb.json (생약학)');
  }
  if (fs.existsSync(BIO_OUT)) {
    fs.writeFileSync(BIO_SRC, await open(BIO_OUT));
    console.log('src-data/biochem.json (생화학)');
  }
  if (fs.existsSync(PC_OUT)) {
    fs.writeFileSync(PC_SRC, await open(PC_OUT));
    console.log('src-data/pharmaceutics.json (약제학)');
  }
  if (fs.existsSync(AN_OUT)) {
    fs.writeFileSync(AN_SRC, await open(AN_OUT));
    console.log('src-data/analysis.json (분석학)');
  }
  if (fs.existsSync(PL_OUT)) {
    fs.writeFileSync(PL_SRC, await open(PL_OUT));
    console.log('src-data/pharmacol.json (약물학)');
  }
  if (fs.existsSync(IM_OUT)) {
    fs.writeFileSync(IM_SRC, await open(IM_OUT));
    console.log('src-data/immuno.json (면역학)');
  }
  if (fs.existsSync(MB_OUT)) {
    fs.writeFileSync(MB_SRC, await open(MB_OUT));
    console.log('src-data/micro.json (미생물학)');
  }
  if (fs.existsSync(PP_OUT)) {
    fs.writeFileSync(PP_SRC, await open(PP_OUT));
    console.log('src-data/patho.json (병태생리학)');
  }
  if (fs.existsSync(SO_OUT)) {
    fs.writeFileSync(SO_SRC, await open(SO_OUT));
    console.log('src-data/social.json (사회약학)');
  }
}
