// 군주의 장부 — 게임 데이터 (수치·이름·문구). 규칙은 engine.js, 값은 여기서 고친다.

// 영지 레벨별 기본 방어력·공격력·하루 세금·전리품 가치
export const LEVELS = {
  1: { def: 12, atk: 4, income: 12, loot: 40 },
  2: { def: 24, atk: 8, income: 24, loot: 80 },
  3: { def: 42, atk: 13, income: 40, loot: 150 },
  4: { def: 66, atk: 19, income: 60, loot: 260 },
  5: { def: 100, atk: 26, income: 85, loot: 450 },
};

export const RULES = {
  startGold: 260,
  spread: 0.04,            // 상인 매입·매도 차이 (사는 값 +4%, 파는 값 −4%)
  battleExp: 4,            // 승률 = 공^k / (공^k + 방^k)
  neutralBase: 1.35,       // 자유 부족 수비대 = 기본 방어 × (1.35 + 0.015 × 날)
  neutralGrow: 0.015,
  mercPPP: 4.5,            // 용병 전투력 1당 평균 가격
  mercGrow: 0.06,          // 하루마다 용병 전투력 +6% (고용이 하루 3명으로 묶여 있어 후반 성장을 여기서 낸다)
  mercOffers: 5,
  stockGrow: 0.1,          // 상인 재고 하루마다 +10%
  lotChance: 0.42,         // 보석·공예품 매물이 들어올 확률
  revert: 0.12,            // 시세가 기준값으로 돌아가려는 힘
  eventPower: 1.25,        // 사건이 시세를 움직이는 세기 (EVENTS의 fx에 곱한다)
  specialChance: 0.2,      // 매물 한 명이 특수 용병일 확률
  specialPrice: 1.6,       // 특수 용병 값 배율 (전투력 1당)
  legendChance: 0.15,      // 특수 용병 자리에 전설 용병이 대신 올 확률 (5일째부터)
  mercLimit: 3,            // 하루에 모집할 수 있는 용병 수 (모든 나라 같음)
  // ── 성안 살림 (국가 운영) ──
  startFood: 30,
  startMood: 60,
  foodMax: 100,            // 창고 건물 없이 식량은 여기까지 모인다
  eat: 1,                  // 백성·용병 한 명이 하루에 먹는 식량
  peopleTax: 2,            // 백성 한 명이 매일 내는 세금 (용병 제외)
  peopleOffers: 3,         // 하루 백성 지원자 수 (용병 5 + 백성 3 = 8)
  talentChance: 0.15,      // 백성 지원자가 특기를 갖고 올 확률
  talentPrice: 1.8,        // 특기 백성 모집비 배율
  moodHome: 60,            // 민심이 돌아가려는 값
  moodDrift: 2,            // 하루에 moodHome 쪽으로 움직이는 양
  priestMoodMax: 4,        // 사제로 오르는 민심 하루 최대치
  plagueFrom: 6,           // 이날부터 역병·흉년이 올 수 있다
  plagueChance: 0.04,      // 나라마다 하루에 역병이 들 확률
  plagueDays: 2,
  plagueDeath: 0.08,       // 역병 중 한 사람이 하루에 죽을 확률
  priestCure: 0.02,        // 사제 한 명이 줄이는 역병 사망 확률 (최소 plagueMin)
  plagueMin: 0.02,
  famineChance: 0.04,      // 하루에 흉년이 들 확률 (내 나라만)
  famineDays: 2,           // 흉년 동안 농부 생산이 절반
  deathCap: 0.25,          // 하루에 죽는 사람은 전체의 25%까지
  precious: 0.5,           // 특기 백성·특수 용병이 죽을 사람으로 뽑힐 확률 배율
  barracksPerLand: 2,      // 병영 용병 상한: 영지 하나당 +2
  foodPerWheat: 5,         // 식량 값: 밀 한 자루 = 식량 5
  aiUpkeep: 1,             // 적국 용병 한 명이 하루에 먹는 식량을 금화로 (적국은 농부 대신 금화로 먹인다)
};

// 민심에 따른 세금 배율 (위에서부터 처음 맞는 줄)
export const MOOD_TAX = [
  { min: 80, mult: 1.15, label: '태평' },
  { min: 50, mult: 1.0, label: '평온' },
  { min: 30, mult: 0.8, label: '술렁임' },
  { min: 10, mult: 0.6, label: '불만' },
  { min: -Infinity, mult: 0.4, label: '분노' },
];
// 민심이 바뀌는 일
export const MOOD_FX = { starve: -10, death: -2, defend: 5, conquer: 3, capital: 10, lost: -8, plague: -3 };

// 성안 건물 (1차는 자리가 정해진 5개, 금화로 레벨만 올린다. 하루에 하나만)
export const BUILDINGS = [
  { id: 'house', name: '민가', what: '백성 상한 (용병 제외)', cap: [10, 16, 24], cost: [0, 120, 260], unit: '명' },
  { id: 'barracks', name: '병영', what: '용병 상한 (영지 하나당 +2)', cap: [10, 20, 32], cost: [0, 150, 320], unit: '명' },
  { id: 'farm', name: '농지', what: '농부 자리', cap: [4, 7, 11], cost: [0, 80, 180], unit: '명', job: 'farmer' },
  { id: 'attic', name: '밀정의 다락방', what: '밀정 자리', cap: [2, 4, 7], cost: [0, 100, 240], unit: '명', job: 'spy' },
  { id: 'chapel', name: '예배당', what: '사제 자리', cap: [1, 2, 4], cost: [0, 90, 200], unit: '명', job: 'priest' },
];
export const BUILDING = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

// 백성 직업 (용병은 MERC_CLASSES)
export const JOBS = [
  { id: 'farmer', name: '농부', what: '식량 +4', price: 25, food: 4, building: 'farm' },
  { id: 'spy', name: '밀정', what: '밀정 보고의 개수와 정확도를 올린다', price: 60, building: 'attic' },
  { id: 'priest', name: '사제', what: '민심 +1/일, 역병 사망 확률 −2%p', price: 45, building: 'chapel' },
];
export const JOB = Object.fromEntries(JOBS.map((j) => [j.id, j]));
export const JOB_RANDOM = [['farmer', 0.5], ['spy', 0.25], ['priest', 0.25]];

// 특기 백성: 백성 지원자 한 명마다 15% 확률. 같은 특기는 겹치지 않는다
export const TALENTS = [
  { id: 'bounty', job: 'farmer', name: '풍년손', desc: '식량 +4 대신 +8' },
  { id: 'irrigate', job: 'farmer', name: '물길꾼', desc: '농지의 다른 농부 모두 +1 (겹치지 않음)' },
  { id: 'keen', job: 'spy', name: '귀밝은 자', desc: '밀정 보고 하나가 늘 정확하다' },
  { id: 'shadow', job: 'spy', name: '그림자', desc: '적국 침범 보고에 노리는 병력까지 적는다' },
  { id: 'healer', job: 'priest', name: '치유사', desc: '역병 사망 확률 절반' },
  { id: 'preacher', job: 'priest', name: '설교자', desc: '민심 +1 대신 +3/일' },
];
export const TALENT = Object.fromEntries(TALENTS.map((t) => [t.id, t]));
export const PEOPLE_NAMES = [
  '한스', '모드', '엘린', '토마', '베르타', '오토', '리사', '카를', '안나', '프리다',
  '요한', '마리', '게르트', '일제', '루돌프', '클라라', '페터', '소피', '야콥', '엘제',
  '빌렘', '로테', '아르노', '헤드비히', '콘라트', '미나', '파울', '로자', '에밀', '도라',
];

// 밀정 보고: 밀정 수에 따른 보고 개수와 등급 (찌라시 네 등급을 그대로 쓴다)
export const SPY_TABLE = [
  { min: 7, n: 4, grade: 'top' },
  { min: 5, n: 3, grade: 'high' },
  { min: 3, n: 3, grade: 'mid' },
  { min: 2, n: 2, grade: 'mid' },
  { min: 1, n: 2, grade: 'low' },
  { min: 0, n: 1, grade: 'low' },
];
export const REPORT_TOPICS = [
  { id: 'market', name: '시세', icon: 'coins', what: '내일 시세를 움직일 사건의 단서' },
  { id: 'enemy', name: '적국 침범', icon: 'eye', what: '어느 적국이 내 어느 영지를 노리는지' },
  { id: 'merc', name: '특수 용병 소문', icon: 'sword', what: '내일 지원자 중 특수·전설 용병' },
  { id: 'omen', name: '나라 조짐', icon: 'scroll', what: '역병이나 흉년이 다가오는지' },
];

export const DIFFICULTY = {
  easy:   { name: '견습 군주', aiIncome: 0.7, aiThreshold: 0.86, grace: 5, aiAttacks: 1, aiStart: 0.8, score: 0.7 },
  normal: { name: '군주',     aiIncome: 1.1, aiThreshold: 0.76, grace: 4, aiAttacks: 1, aiStart: 1.0, score: 1 },
  hard:   { name: '폭군',     aiIncome: 1.35, aiThreshold: 0.68, grace: 4, aiAttacks: 2, aiStart: 1.2, score: 1.4 },
  blood:  { name: '피의 맹세', aiIncome: 1.85, aiThreshold: 0.64, grace: 3, aiAttacks: 2, aiStart: 1.35, score: 1.9 },
};

export const KINGDOMS = {
  P: { name: '은빛 사자 왕국', short: '은사자', color: '#4a8fe0', dark: '#23508f', light: '#8cc4f8', capital: 0 },
  A: { name: '붉은 매 왕국', short: '붉은 매', color: '#d84a4a', dark: '#82243a', light: '#f8907a', capital: 4, aggro: 1.5, atkShare: 0.55, bank: 0.10 },
  B: { name: '검은 늑대 공국', short: '검은 늑대', color: '#8a62c8', dark: '#43296e', light: '#c0a0f0', capital: 7, aggro: 1.0, atkShare: 0.5, bank: 0.12 },
  C: { name: '황금 뱀 술탄국', short: '황금 뱀', color: '#e2b23a', dark: '#8a5a1a', light: '#f8e08a', capital: 9, aggro: 0.8, atkShare: 0.42, bank: 0.22 },
  N: { name: '자유 부족', short: '자유 부족', color: '#a08a78', dark: '#5a4440', light: '#d8c0a8' },
};
export const RIVALS = ['A', 'B', 'C'];

// 지도: 288×192 도트 좌표
export const TERRITORIES = [
  { id: 0, name: '은사자성', owner: 'P', level: 4, x: 45, y: 150, loot: ['armor', 'banner'] },
  { id: 1, name: '버들마을', owner: 'P', level: 1, x: 93, y: 162, loot: ['fur'] },
  { id: 2, name: '회색언덕', owner: 'N', level: 1, x: 30, y: 111, loot: ['fur', 'tooth'] },
  { id: 3, name: '개울목', owner: 'N', level: 2, x: 81, y: 123, loot: ['fur', 'tooth'] },
  { id: 4, name: '붉은매성', owner: 'A', level: 5, x: 36, y: 27, loot: ['crown', 'banner', 'armor'] },
  { id: 5, name: '매사냥터', owner: 'A', level: 2, x: 81, y: 36, loot: ['armor', 'fur'] },
  { id: 6, name: '서리고개', owner: 'N', level: 2, x: 30, y: 69, loot: ['fur', 'giantbone'] },
  { id: 7, name: '늑대성', owner: 'B', level: 5, x: 252, y: 24, loot: ['crown', 'banner', 'armor'] },
  { id: 8, name: '검은숲', owner: 'B', level: 2, x: 207, y: 39, loot: ['armor', 'fur'] },
  { id: 9, name: '황금뱀성', owner: 'C', level: 5, x: 252, y: 156, loot: ['crown', 'banner', 'armor'] },
  { id: 10, name: '모래샘', owner: 'C', level: 2, x: 204, y: 165, loot: ['armor', 'tooth'] },
  { id: 11, name: '고블린굴', owner: 'N', level: 1, x: 144, y: 168, loot: ['tooth', 'fur'] },
  { id: 12, name: '풍차벌판', owner: 'N', level: 2, x: 78, y: 78, loot: ['fur', 'tooth'] },
  { id: 13, name: '옛 왕도', owner: 'N', level: 4, x: 144, y: 105, loot: ['relic', 'armor'] },
  { id: 14, name: '은광산맥', owner: 'N', level: 3, x: 162, y: 45, loot: ['rune', 'tooth'] },
  { id: 15, name: '호숫가', owner: 'N', level: 2, x: 186, y: 126, loot: ['fur', 'tooth'] },
  { id: 16, name: '거인무덤', owner: 'N', level: 3, x: 120, y: 57, loot: ['giantbone', 'relic'] },
  { id: 17, name: '안개늪', owner: 'N', level: 1, x: 258, y: 75, loot: ['tooth', 'fur'] },
  { id: 18, name: '별빛항구', owner: 'N', level: 3, x: 213, y: 87, loot: ['relic', 'fur'] },
  { id: 19, name: '드워프요새', owner: 'N', level: 4, x: 264, y: 120, loot: ['rune', 'giantbone'] },
];

export const LINKS = [
  [0, 1], [0, 2], [0, 3], [1, 3], [1, 11], [2, 3], [2, 6], [3, 12], [3, 13], [3, 11],
  [4, 5], [4, 6], [5, 6], [5, 12], [5, 16], [6, 12], [7, 8], [7, 17], [8, 14], [8, 18], [8, 17],
  [9, 10], [9, 19], [10, 11], [10, 15], [10, 19], [11, 13], [11, 15], [12, 16], [12, 13],
  [13, 16], [13, 14], [13, 15], [13, 18], [14, 16], [14, 18], [15, 18], [15, 19], [17, 18], [17, 19], [18, 19],
];

// 투자 품목
export const ITEMS = [
  // 정기 품목 (상인이 매일 재고를 가지고 온다)
  { id: 'wheat', name: '밀', cat: '농산물', base: 12, vol: 0.06, stock: 56, icon: 'wheat' },
  { id: 'wine', name: '포도주', cat: '농산물', base: 30, vol: 0.07, stock: 28, icon: 'wine' },
  { id: 'wool', name: '양모', cat: '농산물', base: 20, vol: 0.06, stock: 50, icon: 'wool' },
  { id: 'iron', name: '철광석', cat: '원자재', base: 36, vol: 0.06, stock: 22, icon: 'ore' },
  { id: 'timber', name: '목재', cat: '원자재', base: 15, vol: 0.06, stock: 50, icon: 'log' },
  { id: 'salt', name: '소금', cat: '원자재', base: 24, vol: 0.06, stock: 34, icon: 'salt' },
  // 간혹 들어오는 매물
  { id: 'ruby', name: '루비', cat: '보석', base: 180, vol: 0.1, special: true, icon: 'gem', tint: 'ruby' },
  { id: 'sapphire', name: '사파이어', cat: '보석', base: 150, vol: 0.1, special: true, icon: 'gem', tint: 'sapphire' },
  { id: 'emerald', name: '에메랄드', cat: '보석', base: 220, vol: 0.1, special: true, icon: 'gem', tint: 'emerald' },
  { id: 'cup', name: '드워프 세공 술잔', cat: '공예품', base: 110, vol: 0.08, special: true, icon: 'cup' },
  { id: 'cloak', name: '엘프 은실 망토', cat: '공예품', base: 140, vol: 0.08, special: true, icon: 'cloak' },
  { id: 'musicbox', name: '마법 오르골', cat: '공예품', base: 95, vol: 0.08, special: true, icon: 'box' },
  // 전리품 (출정로만 얻고, 팔기만 가능)
  { id: 'fur', name: '야만족 모피', cat: '전리품', base: 22, vol: 0.07, loot: true, icon: 'fur' },
  { id: 'tooth', name: '고블린 금니', cat: '전리품', base: 16, vol: 0.07, loot: true, icon: 'tooth' },
  { id: 'giantbone', name: '거인의 뼈', cat: '전리품', base: 60, vol: 0.07, loot: true, icon: 'bone' },
  { id: 'rune', name: '드워프 룬석', cat: '전리품', base: 75, vol: 0.07, loot: true, icon: 'rune' },
  { id: 'relic', name: '옛 왕도의 성물', cat: '전리품', base: 120, vol: 0.07, loot: true, icon: 'relic' },
  { id: 'armor', name: '기사단 갑옷', cat: '전리품', base: 45, vol: 0.07, loot: true, icon: 'armor' },
  { id: 'banner', name: '왕실 문장 깃발', cat: '전리품', base: 90, vol: 0.07, loot: true, icon: 'banner' },
  { id: 'crown', name: '적국의 왕관', cat: '전리품', base: 400, vol: 0.07, loot: true, icon: 'crown' },
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const GOODS = ITEMS.filter((i) => !i.special && !i.loot);
export const SPECIALS = ITEMS.filter((i) => i.special);

// 시장 사건. fx: 품목 id 또는 'cat:분류' → 로그 변화량 (0.35 ≈ +42%, −0.30 ≈ −26%)
// rumors: 밀정 보고(시세) 문구 (간접적인 단서). news: 다음 날에 밝혀지는 실제 소식.
export const EVENTS = [
  { id: 'drought', news: '북부 평원에 가뭄이 들었다', fx: { wheat: 0.35, wine: 0.12 }, rumors: [
    '방앗간 집 아들이 요즘 물레방아가 멈춰 서서 할 일이 없다며 투덜대더군.',
    '북쪽 마을 사제들이 기우제 제물 살 돈을 꾸러 다닌다지 뭔가.',
    '올봄엔 개구리 울음소리를 한 번도 못 들었다고 노인들이 수군대더라.' ] },
  { id: 'harvest', news: '들판마다 대풍년이 들었다', fx: { wheat: -0.32 }, rumors: [
    '농부들이 곳간이 모자라 헛간까지 새로 짓는다고 목수를 찾더군.',
    '올해는 참새 떼도 배가 불러서 허수아비를 본 척도 안 한다지.' ] },
  { id: 'blight', news: '남쪽 포도밭에 흰가루병이 번졌다', fx: { wine: 0.42 }, rumors: [
    '남쪽 포도밭 아낙들이 잎사귀에 하얀 가루가 핀다며 울상이더군.',
    '술집 주인이 요즘 지하 창고 문에 자물쇠를 하나 더 달았다던데.' ] },
  { id: 'vintage', news: '포도가 넘치도록 열렸다', fx: { wine: -0.32 }, rumors: [
    '포도 밟을 처녀들을 구한다는 방이 마을마다 붙었더라고.',
    '술통 만드는 장인이 주문이 밀려 잠을 못 잔다고 하소연하더군.' ] },
  { id: 'wedding', news: '왕실 혼례가 열렸다', fx: { wine: 0.22, 'cat:보석': 0.28, 'cat:공예품': 0.18 }, rumors: [
    '왕궁 재단사가 비단 치수를 재러 백작 영애 댁에 드나든다지.',
    '성당 종지기가 종 줄을 새로 갈고 있더군. 큰 종 울릴 날이 머지않았대.' ] },
  { id: 'sheepplague', news: '양떼에 역병이 돌았다', fx: { wool: 0.42 }, rumors: [
    '목동들이 개를 풀어 놓고 술만 마신다더군. 돌볼 녀석들이 줄었다나.',
    '언덕 너머 풀밭에 까마귀 떼가 유난히 많이 내려앉더라.' ] },
  { id: 'winter', news: '혹독한 한파가 몰려왔다', fx: { wool: 0.26, timber: 0.3 }, rumors: [
    '다람쥐들이 도토리를 평소의 두 배는 모은다고 사냥꾼이 그러더군.',
    '철새들이 보름이나 일찍 남쪽으로 떠났다네.' ] },
  { id: 'collapse', news: '산맥의 큰 광산이 무너졌다', fx: { iron: 0.45 }, rumors: [
    '산 아래 마을에 드워프들 장례 행렬이 길게 이어졌다더군.',
    '광부 조합 깃발이 반쯤 내려가 있더라. 무슨 일인지 다들 쉬쉬해.' ] },
  { id: 'newvein', news: '은광산맥에서 새 광맥이 터졌다', fx: { iron: -0.3 }, rumors: [
    '드워프 술꾼들이 요즘 외상값을 한꺼번에 갚았다지 뭔가.',
    '곡괭이 자루가 동났다고 목공소가 바쁘다더군. 다들 산으로 간다나.' ] },
  { id: 'armsrace', news: '왕국들이 군비 경쟁에 나섰다', fx: { iron: 0.25, timber: 0.15 }, rumors: [
    '병영 근처 여관마다 신병들이 바글바글하다더군.',
    '갑옷 장인이 제자를 셋이나 새로 들였다던데.' ] },
  { id: 'spirit', news: '숲 정령이 노해 벌목이 금지됐다', fx: { timber: 0.42 }, rumors: [
    '나무꾼들이 숲 어귀에서 하얀 사슴을 봤다며 도끼를 내려놨다지.',
    '드루이드들이 숲 경계마다 새 표식을 박고 다니더군.' ] },
  { id: 'flood', news: '상류 둑이 터져 통나무가 떠내려왔다', fx: { timber: -0.3, wheat: 0.14 }, rumors: [
    '강물이 흙빛이 됐다고 뱃사공들이 배를 묶어 두더군.',
    '하류 마을 아이들이 강가에서 공짜 장작을 줍느라 신났다지.' ] },
  { id: 'pirates', news: '해적이 소금 상선을 약탈했다', fx: { salt: 0.42 }, rumors: [
    '항구 술집에 외눈 선장들이 새 금귀걸이를 하고 나타났다지.',
    '생선 장수들이 절임 통을 못 채운다고 한숨이야.' ] },
  { id: 'saltmine', news: '사막 너머에서 소금 광산이 열렸다', fx: { salt: -0.3 }, rumors: [
    '사막 너머 하얀 언덕에서 낙타 대상이 줄지어 온다더군.',
    '술탄의 서기가 새 통행세 장부를 만들었다던데, 하얀 짐에 매기는 거라나.' ] },
  { id: 'herring', news: '청어 떼가 몰려와 절임 수요가 폭발했다', fx: { salt: 0.3 }, rumors: [
    '어부들이 그물을 두 겹으로 기우고 있더군. 큰 떼가 온다나.',
    '갈매기들이 항구 쪽 하늘을 새까맣게 덮었다지.' ] },
  { id: 'gemfashion', news: '귀부인들 사이에 보석 장신구가 유행했다', fx: { 'cat:보석': 0.4 }, rumors: [
    '백작 부인이 무도회에서 반지를 열 개나 꼈다지. 손가락이 모자랐다나.',
    '보석 세공사가 요즘 저울을 새로 샀대. 금고도 하나 더 들였고.' ] },
  { id: 'fakegems', news: '위조 보석 소동이 벌어졌다', fx: { 'cat:보석': -0.36 }, rumors: [
    '유리 공방 굴뚝에서 밤새 연기가 피어오르더군. 창문 낼 집도 없는데 말이야.',
    '감정사들이 요즘 돋보기를 두 개씩 들고 다닌다지.' ] },
  { id: 'magefair', news: '마탑에서 마법 박람회가 열렸다', fx: { 'cat:공예품': 0.36 }, rumors: [
    '마탑에서 부엉이 편지가 사방으로 날아가더군. 큰손님들을 부른다나.',
    '여관마다 뾰족 모자 손님 예약이 꽉 찼대.' ] },
  { id: 'craftglut', news: '공방 도제들이 한꺼번에 독립했다', fx: { 'cat:공예품': -0.3 }, rumors: [
    '도제들이 한꺼번에 장인 시험에 붙었다지 뭔가. 축하 술값만 한 달 치야.',
    '시장 골목에 새 공방 간판이 줄줄이 걸리더라.' ] },
  { id: 'collector', news: '괴짜 공작이 전리품을 사들였다', fx: { 'cat:전리품': 0.45 }, rumors: [
    '괴짜 공작이 사냥 트로피 걸 벽이 남아돈다고 투덜댔다지.',
    '왕도의 박물관장이 금화 자루를 들고 길을 나섰다더군.' ] },
  { id: 'peace', news: '평화 협정 소문에 무기 수요가 식었다', fx: { iron: -0.2, 'cat:전리품': -0.25 }, rumors: [
    '국경 수비대가 투구를 벗어 두고 낚시를 다닌다지.',
    '전령들이 흰 깃발을 단 마차를 호위하더군.' ] },
  { id: 'festival', news: '수확 축제가 열렸다', fx: { wine: 0.25, wheat: 0.1 }, rumors: [
    '광대들이 공 저글링 연습하느라 광장이 시끄럽더군.',
    '빵집마다 커다란 화덕을 새로 들인다던데.' ] },
  { id: 'strike', news: '상인 길드가 파업했다', fx: { wheat: 0.15, wine: 0.15, wool: 0.15, iron: 0.15, timber: 0.15, salt: 0.15 }, rumors: [
    '길드 회관 문에 굵은 쇠사슬이 걸렸더군.',
    '짐꾼들이 광장에 모여 앉아 주먹밥만 먹고 있다지.' ] },
  { id: 'granary', news: '왕실이 비축 곡물을 풀었다', fx: { wheat: -0.26 }, rumors: [
    '왕실 창고지기가 쥐덫을 잔뜩 사 갔다더군. 문 열 일이 생겼다나.',
    '성문 앞에 빈 자루를 든 행렬이 늘어설 거라던데.' ] },
  { id: 'dye', news: '직물 공방이 호황을 맞았다', fx: { wool: 0.3 }, rumors: [
    '염색공들 손톱이 쪽빛으로 물들어 빠질 날이 없대.',
    '베틀 소리가 밤늦게까지 그치질 않더군.' ] },
];
export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
export const CALM_RUMORS = [
  '요즘 장터가 조용하다고 소매치기들이 불평하더군.',
  '이번 철엔 별일 없을 거라고 점쟁이가 하품을 하더라.',
];

// 보고 등급: 밀정 수에 따라 정해진다 (SPY_TABLE). trust = 보고가 맞을 확률
export const RUMOR_GRADES = [
  { id: 'low', name: '하급', weight: 0.36, base: 6, grow: 0.4, trust: 0.6 },
  { id: 'mid', name: '중급', weight: 0.32, base: 18, grow: 1.2, trust: 0.78 },
  { id: 'high', name: '상급', weight: 0.22, base: 38, grow: 2, trust: 0.92 },
  { id: 'top', name: '특급', weight: 0.1, base: 90, grow: 5, trust: 1 },
];
export const ENEMY_FEEL = [
  { label: '적음', lines: ['{T}엔 병사가 거의 없다더군. 성벽만 덩그러니래.', '{T} 수비대는 술판만 벌인다지. 셀 사람도 몇 없대.'] },
  { label: '보통', lines: ['{T} 수비대가 제법 된다지. 만만히 볼 곳은 아니래.', '{T} 성벽 위에 창끝이 꽤 보이더군.'] },
  { label: '많음', lines: ['{T}는 창끝이 숲을 이룰 만큼 바글바글하다더군.', '{T} 병영 굴뚝이 밤낮으로 연기를 뿜는대. 병사가 넘친다나.'] },
];

// 일반 용병: 기술 없음. 날이 지날수록 센 종류가 열린다
// 특수 용병: 매물 한 명마다 20% 확률로 나온다 (한 번에 여러 명도 가능). 값이 비싸지만 기술이 있고 지도에서 모습이 다르다
// 전설 용병: 특수 용병 자리에 5일째부터 가끔(15%) 대신 나온다
export const MERC_CLASSES = [
  { id: 'militia', name: '민병', min: 4, max: 7, unlock: 1 },
  { id: 'spear', name: '창병', min: 7, max: 11, unlock: 1 },
  { id: 'archer', name: '궁수', min: 8, max: 13, unlock: 1 },
  { id: 'sword', name: '검사', min: 11, max: 17, unlock: 2 },
  { id: 'pike', name: '장창병', min: 15, max: 23, unlock: 4 },
  { id: 'crossbow', name: '석궁병', min: 19, max: 29, unlock: 6 },
  { id: 'cavalry', name: '창기병', min: 25, max: 38, unlock: 9 },
  { id: 'veteran', name: '백전노장', min: 32, max: 48, unlock: 12 },
  { id: 'heavy', name: '중갑 철퇴병', min: 40, max: 60, unlock: 15 },
  { id: 'dwarf', name: '드워프 도끼병', min: 12, max: 18, unlock: 1, special: true, skill: 'bulwark' },
  { id: 'elf', name: '엘프 궁사', min: 12, max: 19, unlock: 1, special: true, skill: 'volley' },
  { id: 'knight', name: '기사', min: 18, max: 28, unlock: 3, special: true, skill: 'command' },
  { id: 'mage', name: '전투 마법사', min: 22, max: 34, unlock: 5, special: true, skill: 'siege' },
  { id: 'griffin', name: '그리폰 기수', min: 30, max: 44, unlock: 8, special: true, skill: 'wings' },
  { id: 'ogre', name: '오우거', min: 40, max: 58, unlock: 11, special: true, skill: 'rage' },
  { id: 'dragon', name: '용기사', min: 95, max: 125, unlock: 5, special: true, legend: true, skill: 'dread' },
  { id: 'archmage', name: '대마법사', min: 85, max: 115, unlock: 5, special: true, legend: true, skill: 'ward' },
  { id: 'titan', name: '거인 투사', min: 105, max: 140, unlock: 5, special: true, legend: true, skill: 'unbroken' },
];
export const MERC = Object.fromEntries(MERC_CLASSES.map((m) => [m.id, m]));

// 특수 용병의 기술. 같은 종류의 효과는 겹치지 않고 가장 큰 것만 적용된다 (자기 자신에게만 붙는 효과는 각자 따로).
// selfAtk/selfDef: 출정·방어 때 자신 +x · squad [n, x]: n명 이상이 함께 출정하면 자신 +x · lead: 함께 출정하는 다른 용병 +x
// wall: 출정 때 적 영지 기본 방어 −x · fear: 출정 때 적 주둔 병력 −x · aura: 방어 때 같은 영지 아군 모두 +x · survive: 져도 살아남는다
export const SKILLS = {
  bulwark: { name: '철벽', icon: 'shield', desc: '수비할 때 자신의 전투력 +50%', fx: { selfDef: 0.5 } },
  volley: { name: '일제 사격', icon: 'bow', desc: '3명 이상이 함께 출정하면 자신의 전투력 +50%', fx: { squad: [3, 0.5] } },
  command: { name: '지휘', icon: 'banner', desc: '함께 출정하는 다른 용병 모두 전투력 +15%', fx: { lead: 0.15 } },
  siege: { name: '성벽 파괴', icon: 'fire', desc: '출정할 때 적 영지의 기본 방어력 −20%', fx: { wall: 0.2 } },
  wings: { name: '비행 퇴각', icon: 'wing', desc: '싸움에 져도 죽지 않고 날아서 돌아온다', fx: { survive: true } },
  rage: { name: '광폭', icon: 'fist', desc: '출정할 때 자신의 전투력 +40%', fx: { selfAtk: 0.4 } },
  dread: { name: '용의 공포', icon: 'fire', desc: '출정할 때 적 수비대 −30%, 자신 +20%', fx: { fear: 0.3, selfAtk: 0.2 } },
  ward: { name: '수호 결계', icon: 'shield', desc: '수비할 때 같은 영지 아군 모두 +30%, 출정할 때 성벽 −25%', fx: { aura: 0.3, wall: 0.25 } },
  unbroken: { name: '불굴', icon: 'fist', desc: '수비할 때 자신 +30%, 싸움에 져도 살아남는다', fx: { selfDef: 0.3, survive: true } },
};
export const skillOf = (cls) => (MERC[cls]?.skill ? SKILLS[MERC[cls].skill] : null);
export const MERC_NAMES = [
  '브란', '토르길', '엘무트', '카야', '로웬', '바르크', '이솔데', '군나르', '펠릭스', '마르타',
  '디트리히', '세렌', '하랄', '오드', '리베카', '울프', '아스트리드', '그레타', '케인', '닐스',
  '보리스', '에다', '피핀', '라그나', '실바', '토비아스', '윈', '헬가', '조린', '아벨',
];

export const MERCHANTS = [
  { id: 'hamel', name: '행상 하멜', line: '어서 오시오, 군주님. 이번 수레도 꽉 찼소!', lot: 1.0, bias: null, mercBias: null, art: 'hamel' },
  { id: 'grom', name: '드워프 상인 그롬', line: '흠, 돌 보는 눈은 드워프가 최고지. 보석 들여가쇼.', lot: 1.25, bias: '보석', mercBias: 'dwarf', art: 'grom' },
  { id: 'lysel', name: '엘프 상인 리셀', line: '숲의 축복을. 손재주 좋은 물건이 들어왔답니다.', lot: 1.25, bias: '공예품', mercBias: 'elf', art: 'lysel' },
  { id: 'kasim', name: '사막 대상 카심', line: '모래 바람을 뚫고 왔소. 흥정은 시원하게!', lot: 0.9, bias: null, mercBias: null, stockBonus: 1.3, art: 'kasim' },
];
