// 군주의 장부 — 군주·칙령·알현·왕실 과제·작전·계급 자료. 규칙은 engine.js가 읽어 쓴다.
//
// 효과(fx) 이름은 모두 같은 표를 쓴다 (군주 + 칙령 + 왕조 유산을 더한 값이 st.m에 들어간다)
//  atk 출정 공격 · def 수비 · neutral 자유 부족 상대 공격 · siege 적국 상대 공격 · income 세금
//  food 하루 식량 · mood 하루 민심 · hire 용병 모집비 할인 · build 건물값 할인 · recruit 새 용병 전투력
//  star 특수 용병 확률 · survive 출정 실패 때 한 명씩 살아 돌아올 확률 · loot 전리품 · barracks/house 상한
//  spies 밀정 덤 · plague 역병 사망 감소 · steam 기세 한 단계 힘 · spread 거래 수수료 할인 · xp 승리 덤
//  bounty 점령할 때마다 금화 · reroll 지원자 다시 부르기 할인 · redraw 칙령 다시 뽑기 횟수 · careful 신중 작전 손해 없음

export const FX_KEYS = ['atk', 'def', 'neutral', 'siege', 'income', 'food', 'mood', 'hire', 'build', 'recruit', 'star', 'survive', 'loot',
  'barracks', 'house', 'spies', 'plague', 'steam', 'spread', 'xp', 'bounty', 'reroll', 'redraw', 'careful'];

// ── 군주: 새 게임을 시작할 때 고른다 ───────────────────────────────
export const LORDS = [
  { id: 'lion', name: '로언', title: '기사왕', art: 'lordLion', line: '깃발은 앞에서 드는 것이다.',
    desc: ['검사 한 명과 함께 시작', '기세 한 단계 힘 +1%p'], fx: { steam: 0.01 }, start: { merc: ['sword', 12] } },
  { id: 'coin', name: '벨로', title: '상인왕', art: 'lordCoin', line: '전쟁도 결국 셈이지.',
    desc: ['시작 금화 +60', '거래 수수료 절반', '용병 모집비 −6%'], fx: { spread: 0.5, hire: 0.06 }, start: { gold: 60 } },
  { id: 'saint', name: '이렌', title: '성녀왕', art: 'lordSaint', line: '굶는 이가 없어야 나라다.',
    desc: ['사제 한 명과 함께 시작', '하루 민심 +1 · 식량 +3', '시작 식량 +15'], fx: { mood: 1, food: 3 }, start: { person: 'priest', food: 15 }, unlock: 'realm8' },
  { id: 'shade', name: '카인', title: '그림자왕', art: 'lordShade', line: '이긴 싸움만 시작한다.',
    desc: ['밀정 2명이 더 있는 셈', '신중한 작전의 공격 손해 없음'], fx: { spies: 2, careful: 1 }, start: {}, unlock: 'firstFall' },
  { id: 'drake', name: '리안', title: '용의 후예', art: 'lordDrake', line: '하늘도 내 영지다.',
    desc: ['특수 용병 확률 +8%p', '출정 공격 +5%', '시작 금화 −40'], fx: { star: 0.08, atk: 0.05 }, start: { gold: -40 }, unlock: 'unify' },
];
export const LORD = Object.fromEntries(LORDS.map((l) => [l.id, l]));

// ── 칙령: 군주 레벨이 오를 때마다 3장 중 1장 ───────────────────────
// tier c 일반 · r 희귀 · l 전설. max = 겹쳐 고를 수 있는 횟수
export const EDICTS = [
  { id: 'forge', tier: 'c', icon: 'sword', name: '담금질 명령', desc: '출정 공격력 +7%', fx: { atk: 0.07 }, max: 3 },
  { id: 'bulwark', tier: 'c', icon: 'shield', name: '성벽 보강', desc: '모든 영지의 수비 +12%', fx: { def: 0.12 }, max: 3 },
  { id: 'mint', tier: 'c', icon: 'coins', name: '화폐 주조', desc: '하루 세금 +10%', fx: { income: 0.1 }, max: 3 },
  { id: 'granary', tier: 'c', icon: 'wheat', name: '곳간 규율', desc: '매일 식량 +4', fx: { food: 4 }, max: 3 },
  { id: 'feast', tier: 'c', icon: 'wine', name: '작은 잔치', desc: '매일 민심 +2', fx: { mood: 2 }, max: 2 },
  { id: 'drillyard', tier: 'c', icon: 'armor', name: '신병 훈련소', desc: '새로 모집하는 용병 전투력 +10%', fx: { recruit: 0.1 }, max: 3 },
  { id: 'haggle', tier: 'c', icon: 'gold', name: '흥정의 기술', desc: '용병 모집비 −10%', fx: { hire: 0.1 }, max: 2 },
  { id: 'masons', tier: 'c', icon: 'rune', name: '석공 조합', desc: '건물값 −25%', fx: { build: 0.25 }, max: 2 },
  { id: 'tents', tier: 'c', icon: 'banner', name: '막사 확충', desc: '병영 상한 +4', fx: { barracks: 4 }, max: 2 },
  { id: 'settle', tier: 'c', icon: 'log', name: '이주 장려', desc: '민가 상한 +4 · 매일 식량 +1', fx: { house: 4, food: 1 }, max: 2 },
  { id: 'horn', tier: 'r', icon: 'horn', name: '퇴각 나팔', desc: '출정에 실패해도 한 명마다 40% 확률로 살아 돌아온다', fx: { survive: 0.4 }, max: 2 },
  { id: 'pillage', tier: 'r', icon: 'box', name: '약탈 허가장', desc: '전리품 +60%', fx: { loot: 0.6 }, max: 2 },
  { id: 'pioneer', tier: 'r', icon: 'scroll', name: '개척령', desc: '자유 부족을 칠 때 공격 +18%', fx: { neutral: 0.18 }, max: 1 },
  { id: 'ram', tier: 'r', icon: 'log', name: '공성추 설계도', desc: '적국 영지를 칠 때 공격 +13%', fx: { siege: 0.13 }, max: 2 },
  { id: 'mentor', tier: 'r', icon: 'cloak', name: '노병의 가르침', desc: '이길 때마다 승리를 하나 더 센다 (계급이 빨리 오른다)', fx: { xp: 1 }, max: 1 },
  { id: 'comet', tier: 'r', icon: 'gem', tint: 'sapphire', name: '별똥별의 밤', desc: '특수 용병이 올 확률 +10%p', fx: { star: 0.1 }, max: 2 },
  { id: 'whisper', tier: 'r', icon: 'eye', name: '속삭임의 그물', desc: '밀정이 2명 더 있는 셈으로 친다', fx: { spies: 2 }, max: 2 },
  { id: 'fervor', tier: 'r', icon: 'flame', name: '열광의 행진', desc: '기세 한 단계 힘 +2%p', fx: { steam: 0.02 }, max: 1 },
  { id: 'broker', tier: 'r', icon: 'cup', name: '왕실 거간', desc: '거래 수수료 절반 · 모집비 −5%', fx: { spread: 0.5, hire: 0.05 }, max: 1 },
  { id: 'medic', tier: 'r', icon: 'salt', name: '왕실 의원', desc: '역병 사망 −50% · 매일 민심 +1', fx: { plague: 0.5, mood: 1 }, max: 1 },
  { id: 'seal', tier: 'l', icon: 'crown', name: '황금 인장', desc: '하루 세금 +25%', fx: { income: 0.25 }, max: 1 },
  { id: 'wyrm', tier: 'l', icon: 'tooth', name: '용의 맹약', desc: '출정 공격 +14% · 수비 +14%', fx: { atk: 0.14, def: 0.14 }, max: 1 },
  { id: 'phoenix', tier: 'l', icon: 'phoenix', name: '불사조 깃발', desc: '출정에 실패해도 한 명마다 80% 확률로 살아 돌아온다', fx: { survive: 0.8 }, max: 1 },
  { id: 'glory', tier: 'l', icon: 'relic', name: '정복자의 위엄', desc: '영지를 빼앗을 때마다 금화 +45', fx: { bounty: 45 }, max: 1 },
  { id: 'summon', tier: 'l', icon: 'bone', name: '영웅의 부름', desc: '지금 바로 특수 용병 한 명이 합류한다', fx: {}, now: { merc: 'special' }, max: 2 },
];
export const EDICT = Object.fromEntries(EDICTS.map((e) => [e.id, e]));
export const TIER_NAME = { c: '일반', r: '희귀', l: '전설' };
export const TIER_WEIGHT = { c: 68, r: 27, l: 5 };

// 명성: 군주 레벨 n → n+1에 드는 명성
export const fameNeed = (lv) => 7 + 4 * lv;
export const FAME = { day: 1, conquer: 2, perLevel: 1, capital: 10, defend: 4, visit: 1 };

// ── 알현: 낮마다 찾아오는 손님과 갈림길 ─────────────────────────────
// 선택지 o: { t 버튼, cost 치르는 것, out [{ p 확률, say 결과 글, ...효과 }] }
// 효과·비용: gold food mood fame steam merc('any'|'special') person(직업) item[품목,수] train(전원 승리 +n) best(가장 센 용병 전투력 +비율)
//            lose('merc') truce(찾아온 나라의 오늘 밤 침공 취소) reveal(국경 적 수비대 공개). 금화는 날이 갈수록 커진다.
export const VISITS = [
  { id: 'refugee', who: 'farmer', name: '피난민 무리', text: '전쟁에 집을 잃은 사람들이 성문 앞에 모였습니다. “일은 무엇이든 하겠습니다.”', o: [
    { t: '받아들인다', cost: { food: 10 }, out: [{ p: 1, person: 'farmer', mood: 4, say: '농부 한 가족이 새로 자리를 잡았습니다.' }] },
    { t: '빵을 나눠 보낸다', cost: { food: 5 }, out: [{ p: 1, mood: 2, fame: 2, say: '길 떠난 이들이 군주의 이름을 노래합니다.' }] },
    { t: '돌려보낸다', out: [{ p: 1, mood: -4, say: '성문이 닫히자 광장이 조용해졌습니다.' }] } ] },
  { id: 'duel', who: 'sword', name: '떠돌이 검객', text: '“나를 이기면 평생 당신 칼이 되겠소. 대신 내기 돈은 거시오.”', o: [
    { t: '결투를 받는다', cost: { gold: 30 }, out: [{ p: 0.6, merc: 'any', fame: 2, say: '한 합에 칼이 날아갔습니다. 검객이 무릎을 꿇습니다.' }, { p: 0.4, say: '검객이 돈주머니를 챙겨 사라졌습니다.' }] },
    { t: '술 한잔 산다', cost: { gold: 10 }, out: [{ p: 1, fame: 3, say: '검객이 주막마다 군주 이야기를 퍼뜨립니다.' }] },
    { t: '사양한다', out: [{ p: 1, say: '검객이 어깨를 으쓱하고 떠났습니다.' }] } ] },
  { id: 'wolves', who: 'farmer', name: '겁에 질린 목동', text: '“늑대 떼가 양을 물어 갑니다! 어떻게 좀 해 주십시오!”', o: [
    { t: '용병을 보낸다', out: [{ p: 0.7, fame: 4, item: ['fur', 3], say: '늑대를 몰아내고 모피까지 얻었습니다.' }, { p: 0.3, mood: -3, say: '늑대는 숲으로 숨었고 양은 돌아오지 않았습니다.' }] },
    { t: '덫을 산다', cost: { gold: 15 }, out: [{ p: 1, mood: 4, say: '덫이 효과를 봤습니다. 목장이 다시 평화롭습니다.' }] },
    { t: '스스로 지키라 한다', out: [{ p: 1, food: -6, mood: -1, say: '양 몇 마리를 더 잃었습니다.' }] } ] },
  { id: 'taxman', who: 'hamel', name: '세리장', text: '“금고를 채울 좋은 때입니다, 폐하. 말씀만 하시지요.”', o: [
    { t: '특별 세금을 걷는다', out: [{ p: 1, gold: 65, mood: -9, say: '금고는 무거워졌고 백성의 눈빛은 차가워졌습니다.' }] },
    { t: '빚을 탕감한다', cost: { gold: 30 }, out: [{ p: 1, mood: 10, fame: 1, say: '광장에 만세 소리가 울립니다.' }] },
    { t: '그대로 둔다', out: [{ p: 1, say: '세리장이 장부를 덮었습니다.' }] } ] },
  { id: 'chest', who: 'kasim', name: '사막 행상', text: '“자물쇠가 녹슬어 나도 못 연 궤짝이오. 운을 시험해 보겠소?”', o: [
    { t: '사서 연다', cost: { gold: 25 }, out: [{ p: 0.45, gold: 90, say: '금화가 쏟아집니다!' }, { p: 0.3, item: ['ruby', 1], say: '천 조각 사이에서 붉은 보석이 굴러 나왔습니다.' }, { p: 0.25, say: '모래와 거미뿐이었습니다.' }] },
    { t: '구경만 한다', out: [{ p: 1, say: '행상이 다음 성으로 떠났습니다.' }] } ] },
  { id: 'wedding', who: 'priest', name: '혼례를 앞둔 두 집안', text: '“폐하께서 축복해 주시면 온 마을의 자랑이 될 것입니다.”', o: [
    { t: '성대한 잔치를 연다', cost: { food: 8 }, out: [{ p: 1, mood: 9, say: '밤늦도록 북소리가 그치지 않았습니다.' }] },
    { t: '축하금을 보낸다', cost: { gold: 20 }, out: [{ p: 1, mood: 5, fame: 1, say: '신랑 신부가 성을 향해 절을 올립니다.' }] },
    { t: '바쁘다고 전한다', out: [{ p: 1, mood: -2, say: '사람들이 서운한 얼굴로 돌아갔습니다.' }] } ] },
  { id: 'smith', who: 'dwarf', name: '늙은 대장장이', text: '“평생 마지막 칼을 벼렸소. 가장 센 자에게 쥐여 주시오.”', o: [
    { t: '값을 치른다', cost: { gold: 45 }, out: [{ p: 1, best: 0.2, say: '가장 강한 용병이 새 칼을 받았습니다. 전투력 +20%.' }] },
    { t: '식량과 바꾼다', cost: { food: 14 }, out: [{ p: 1, best: 0.12, say: '투박하지만 튼튼한 칼입니다. 전투력 +12%.' }] },
    { t: '필요 없다', out: [{ p: 1, say: '대장장이가 칼을 천에 도로 쌌습니다.' }] } ] },
  { id: 'general', who: 'veteran', name: '은퇴한 장군', text: '“요즘 병사들은 창 쥐는 법도 모르더군. 하루만 맡겨 보시오.”', o: [
    { t: '훈련을 맡긴다', cost: { gold: 35 }, out: [{ p: 1, train: 1, say: '용병 모두가 승리 한 번만큼 노련해졌습니다.' }] },
    { t: '전술을 묻는다', out: [{ p: 1, reveal: 1, fame: 1, say: '장군이 국경 지도에 적의 수비대를 적어 넣었습니다.' }] },
    { t: '차나 한잔 한다', out: [{ p: 1, mood: 1, say: '옛 전쟁 이야기가 길어졌습니다.' }] } ] },
  { id: 'envoy', who: 'cavalry', name: '적국의 사절', foe: true, text: '“공물을 보내면 오늘 밤은 칼을 거두겠소.”', o: [
    { t: '공물을 보낸다', cost: { gold: 35 }, out: [{ p: 1, truce: 1, say: '사절이 돌아갔습니다. 그 나라는 오늘 밤 쳐들어오지 않습니다.' }] },
    { t: '사절을 꾸짖는다', out: [{ p: 1, fame: 3, mood: 3, say: '백성들이 성벽 위에서 환호합니다.' }] } ] },
  { id: 'smuggler', who: 'spy', name: '강가의 밀수꾼', text: '“세금을 안 낸 포도주가 좀 있소. 눈만 감아 주면 싸게 넘기지.”', o: [
    { t: '몰래 산다', cost: { gold: 40 }, out: [{ p: 0.75, item: ['wine', 5], say: '포도주 다섯 통이 창고로 들어왔습니다.' }, { p: 0.25, mood: -5, say: '소문이 새어 물건도 못 받고 체면만 구겼습니다.' }] },
    { t: '붙잡는다', out: [{ p: 1, gold: 20, mood: 2, say: '벌금을 물리고 풀어 주었습니다.' }] } ] },
  { id: 'bard', who: 'elf', name: '음유시인', text: '“폐하의 노래를 짓고 싶습니다. 어떤 노래로 할까요?”', o: [
    { t: '용맹한 행진곡', cost: { gold: 12 }, out: [{ p: 1, steam: 1, say: '병사들이 흥얼거립니다. 기세가 한 단계 올랐습니다.' }] },
    { t: '따뜻한 자장가', cost: { gold: 12 }, out: [{ p: 1, mood: 6, say: '굴뚝마다 연기가 부드럽게 오릅니다.' }] },
    { t: '노래는 됐다', out: [{ p: 1, say: '시인이 류트를 메고 길을 떠났습니다.' }] } ] },
  { id: 'thief', who: 'militia', name: '빵 도둑', text: '“아이가 굶어서 그랬습니다…” 경비병이 소년의 팔을 붙들고 있습니다.', o: [
    { t: '용서하고 빵을 준다', cost: { food: 4 }, out: [{ p: 1, mood: 5, say: '소년이 울면서 웃었습니다.' }] },
    { t: '심부름꾼으로 들인다', cost: { gold: 18 }, out: [{ p: 1, person: 'spy', say: '발 빠른 소년이 밀정이 되었습니다.' }] },
    { t: '법대로 한다', out: [{ p: 1, food: 4, mood: -5, say: '빵은 되찾았지만 광장이 술렁입니다.' }] } ] },
  { id: 'egg', who: 'lysel', name: '숲의 조련사', text: '“따뜻한 알입니다. 무엇이 나올지는… 저도 모릅니다.”', o: [
    { t: '알을 산다', cost: { gold: 60 }, out: [{ p: 0.5, merc: 'special', say: '알이 깨지자 그 주인을 자처하는 특수 용병이 나타났습니다!' }, { p: 0.5, food: 12, say: '아주 커다란 닭이었습니다. 식량 +12.' }] },
    { t: '숲에 돌려놓으라 한다', out: [{ p: 1, fame: 2, say: '조련사가 깊이 고개를 숙였습니다.' }] } ] },
  { id: 'mine', who: 'grom', name: '드워프 광부', text: '“버려진 갱도에서 반짝이는 걸 봤소. 버팀목 값만 대 주시오.”', o: [
    { t: '크게 투자한다', cost: { gold: 50 }, out: [{ p: 0.6, gold: 125, say: '은맥이 터졌습니다!' }, { p: 0.4, say: '갱도가 무너져 아무것도 건지지 못했습니다.' }] },
    { t: '조금만 투자한다', cost: { gold: 20 }, out: [{ p: 0.85, item: ['iron', 4], say: '철광석 한 수레를 캐 왔습니다.' }, { p: 0.15, say: '돌덩이뿐이었습니다.' }] },
    { t: '위험하다', out: [{ p: 1, say: '광부가 투덜거리며 돌아갔습니다.' }] } ] },
  { id: 'deserter', who: 'pike', name: '적국의 탈영병', foe: true, text: '“이제 그 깃발 아래서는 못 싸우겠습니다. 받아 주십시오.”', o: [
    { t: '받아들인다', out: [{ p: 0.7, merc: 'any', say: '탈영병이 우리 깃발 앞에 맹세했습니다.' }, { p: 0.3, gold: -30, say: '첩자였습니다! 금고에서 금화가 사라졌습니다.' }] },
    { t: '정보만 듣는다', out: [{ p: 1, reveal: 1, say: '국경 수비대의 수를 낱낱이 들었습니다.' }] } ] },
  { id: 'archery', who: 'archer', name: '활터 주인', text: '“활쏘기 대회를 열면 온 나라가 모일 겁니다!”', o: [
    { t: '상금을 건다', cost: { gold: 28 }, out: [{ p: 1, fame: 5, mood: 3, say: '과녁 한가운데에 화살이 꽂히고 함성이 터졌습니다.' }] },
    { t: '직접 활을 든다', out: [{ p: 0.5, fame: 5, say: '명중! 백성들이 모자를 던졌습니다.' }, { p: 0.5, mood: -2, say: '화살이 양배추에 꽂혔습니다. 모두 못 본 척했습니다.' }] },
    { t: '다음에 하자', out: [{ p: 1, say: '활터 주인이 아쉬워합니다.' }] } ] },
  { id: 'prophet', who: 'archmage', name: '눈먼 점술가', text: '“별이 흔들립니다. 무엇을 듣고 싶으십니까?”', o: [
    { t: '전쟁의 별', cost: { gold: 15 }, out: [{ p: 1, reveal: 1, steam: 1, say: '적의 수비대가 별자리처럼 환히 보입니다.' }] },
    { t: '백성의 별', cost: { gold: 15 }, out: [{ p: 1, mood: 5, fame: 1, say: '좋은 말만 골라 해 주었습니다.' }] },
    { t: '미신이다', out: [{ p: 1, say: '점술가가 빙긋 웃으며 사라졌습니다.' }] } ] },
  { id: 'miller', who: 'farmer', name: '방앗간 주인', text: '“올해는 밀이 남습니다. 사시겠습니까, 파시겠습니까?”', o: [
    { t: '남는 밀을 산다', cost: { gold: 18 }, out: [{ p: 1, food: 16, say: '곳간에 자루가 쌓입니다.' }] },
    { t: '곳간을 연다', cost: { food: 12 }, out: [{ p: 1, gold: 34, say: '방앗간이 좋은 값을 쳐 주었습니다.' }] },
    { t: '지금은 됐다', out: [{ p: 1, say: '방앗간 주인이 모자를 고쳐 썼습니다.' }] } ] },
  { id: 'monk', who: 'priest', name: '순례 사제', text: '“이 성에 잠시 머물 자리가 있겠습니까?”', o: [
    { t: '머물 방을 준다', cost: { gold: 20 }, out: [{ p: 1, person: 'priest', mood: 2, say: '사제가 예배당에 짐을 풀었습니다.' }] },
    { t: '축복을 부탁한다', out: [{ p: 1, mood: 3, say: '성벽 위로 종소리가 퍼집니다.' }] } ] },
];
export const VISIT = Object.fromEntries(VISITS.map((v) => [v.id, v]));
export const VISIT_CHANCE = 0.72;

// ── 왕실 과제: 늘 세 개. 이루면 상을 받고, 다음 날 새 과제가 온다 ──────
// kind: 'count' 받은 뒤부터 센다(기준은 st.stats) · 'have' 지금 값
export const QUESTS = [
  { id: 'conquer', icon: 'banner', kind: 'count', stat: 'conquered', name: (n) => `영지 ${n}곳 빼앗기`, goal: (d) => (d > 14 ? 3 : 2), gold: 45, fame: 4 },
  { id: 'defend', icon: 'shield', kind: 'count', stat: 'defended', name: (n) => `침범 ${n}번 막아 내기`, goal: () => 1, gold: 40, fame: 5, from: 5 },
  { id: 'lands', icon: 'crown', kind: 'have', val: (st, E) => E.ownedBy(st, 'P').length, name: (n) => `영지 ${n}곳 다스리기`, goal: (d, v) => v + 2, max: 18, gold: 40, fame: 4 },
  { id: 'hire', icon: 'sword', kind: 'count', stat: 'hired', name: (n) => `용병 ${n}명 모집`, goal: () => 4, gold: 30, fame: 2 },
  { id: 'special', icon: 'gem', kind: 'count', stat: 'specials', name: () => '특수 용병 1명 모집', goal: () => 1, gold: 35, fame: 4 },
  { id: 'folk', icon: 'wool', kind: 'have', val: (st) => st.people.length, name: (n) => `백성 ${n}명 모으기`, goal: (d, v) => v + 3, max: 26, gold: 30, fame: 3 },
  { id: 'build', icon: 'rune', kind: 'count', stat: 'upgraded', name: (n) => `건물 ${n}번 올리기`, goal: () => 1, gold: 35, fame: 3, ok: (st) => Object.values(st.build).some((v) => v < 3) },
  { id: 'mood', icon: 'wine', kind: 'have', val: (st) => st.mood, name: (n) => `민심 ${n} 이상`, goal: (d, v) => Math.min(90, Math.max(70, v + 10)), max: 90, gold: 30, fame: 4 },
  { id: 'food', icon: 'wheat', kind: 'have', val: (st) => st.food, name: (n) => `식량 ${n} 모으기`, goal: (d, v) => Math.min(90, Math.max(50, v + 20)), max: 90, gold: 25, fame: 3 },
  { id: 'trade', icon: 'coins', kind: 'count', stat: 'tradeGain', name: (n) => `거래로 ${n}금 벌기`, goal: (d) => 30 + 10 * Math.floor(d / 4), gold: 20, fame: 4 },
  { id: 'steam', icon: 'flame', kind: 'have', val: (st) => st.streak, name: (n) => `기세 ${n}단계 만들기`, goal: (d, v) => Math.min(5, Math.max(2, v + 2)), max: 5, gold: 35, fame: 4 },
  { id: 'rank', icon: 'armor', kind: 'count', stat: 'rankups', name: (n) => `용병 ${n}명 진급시키기`, goal: () => 2, gold: 35, fame: 4 },
  { id: 'army', icon: 'cloak', kind: 'have', val: (st, E) => E.armyPower(st), name: (n) => `전투력 ${n} 넘기기`, goal: (d, v) => Math.ceil((v * 1.4 + 15) / 10) * 10, gold: 35, fame: 3 },
  { id: 'loot', icon: 'box', kind: 'count', stat: 'lootSold', name: (n) => `전리품 ${n}금어치 팔기`, goal: (d) => 60 + 15 * Math.floor(d / 3), gold: 20, fame: 3 },
  { id: 'visit', icon: 'scroll', kind: 'count', stat: 'visits', name: (n) => `알현 손님 ${n}명 맞이하기`, goal: () => 2, gold: 20, fame: 3 },
];
export const QUEST = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const QUEST_SLOTS = 3;

// ── 출정 작전 ──────────────────────────────────────────────────────
export const TACTICS = [
  { id: 'front', name: '정공', desc: '보통 공격. 지면 출정대 전원 전사.', mul: 1 },
  { id: 'charge', name: '돌격', desc: '공격 +15%. 이겨도 가장 약한 한 명은 전사한다 (2명 이상일 때).', mul: 1.15 },
  { id: 'careful', name: '신중', desc: '공격 −12%. 져도 절반은 살아 돌아온다.', mul: 0.88 },
];
export const TACTIC = Object.fromEntries(TACTICS.map((t) => [t.id, t]));
// 진군의 북: 때를 맞춰 치면 그날 새벽 출정 공격이 오른다
export const DRUM = [0, 0.04, 0.08];
export const STEAM_MAX = 5, STEAM_POW = 0.03;

// ── 용병 계급: 이긴 싸움 수로 오른다 (모든 나라 같음) ─────────────────
export const RANKS = [
  { name: '신참', wins: 0, mul: 1 },
  { name: '숙련', wins: 1, mul: 1.08 },
  { name: '정예', wins: 3, mul: 1.18 },
  { name: '용장', wins: 6, mul: 1.32 },
  { name: '영웅', wins: 10, mul: 1.5 },
];

// ── 왕조 (판과 판 사이에 이어지는 것) ─────────────────────────────────
export const LEGACY = [
  { id: 'vault', icon: 'gold', name: '조상의 금고', desc: (n) => `시작 금화 +${20 * n}`, cost: [2, 4, 6], start: (n) => ({ gold: 20 * n }) },
  { id: 'pantry', icon: 'wheat', name: '깊은 곳간', desc: (n) => `시작 식량 +${10 * n}`, cost: [1, 2, 3], start: (n) => ({ food: 10 * n }) },
  { id: 'blade', icon: 'sword', name: '가보로 내려온 검', desc: (n) => `출정 공격 +${3 * n}%`, cost: [3, 5, 8], fx: (n) => ({ atk: 0.03 * n }) },
  { id: 'walls', icon: 'shield', name: '선대의 성벽', desc: (n) => `수비 +${4 * n}%`, cost: [2, 4, 6], fx: (n) => ({ def: 0.04 * n }) },
  { id: 'guard', icon: 'armor', name: '늙은 근위병', desc: (n) => `시작할 때 검사 ${n}명 더`, cost: [4, 7], start: (n) => ({ guards: n }) },
  { id: 'oracle', icon: 'eye', name: '운명의 눈', desc: (n) => `칙령을 고를 때마다 ${n}번 다시 뽑기`, cost: [5, 9], fx: (n) => ({ redraw: n }) },
  { id: 'heralds', icon: 'scroll', name: '발 빠른 전령', desc: (n) => `새 지원자 부르는 값 −${30 * n}%`, cost: [3, 5], fx: (n) => ({ reroll: 0.3 * n }) },
  { id: 'charter', icon: 'crown', name: '왕가의 칙서', desc: () => '칙령 한 장을 고르고 시작', cost: [10], start: () => ({ draft: 1 }) },
];
export const LEGACY_BY = Object.fromEntries(LEGACY.map((l) => [l.id, l]));

// 업적: 처음 이룰 때 왕관 조각을 준다. test(st, E, meta)
export const DEEDS = [
  { id: 'first', name: '첫 깃발', desc: '영지 하나를 빼앗는다', crowns: 1, test: (st) => st.stats.conquered >= 1 },
  { id: 'realm8', name: '넓은 들', desc: '영지 8곳을 다스린다', crowns: 2, test: (st, E) => E.ownedBy(st, 'P').length >= 8 },
  { id: 'firstFall', name: '무너진 왕좌', desc: '적국 하나를 멸망시킨다', crowns: 3, test: (st) => Object.values(st.ai).some((a) => !a.alive) },
  { id: 'unify', name: '대륙 통일', desc: '세 적국을 모두 무너뜨린다', crowns: 5, test: (st) => st.result === 'win' },
  { id: 'tyrant', name: '폭군의 왕관', desc: '폭군 난이도로 통일한다', crowns: 6, test: (st) => st.result === 'win' && (st.diff === 'hard' || st.diff === 'blood') },
  { id: 'blood', name: '피의 맹세', desc: '피의 맹세 난이도로 통일한다', crowns: 10, test: (st) => st.result === 'win' && st.diff === 'blood' },
  { id: 'steam5', name: '멈추지 않는 행진', desc: '기세 5단계에 오른다', crowns: 2, test: (st) => st.streak >= 5 },
  { id: 'hero', name: '노래로 남은 이름', desc: '용병 한 명을 영웅으로 키운다', crowns: 2, test: (st) => st.mercs.some((m) => (m.rank || 0) >= 4) },
  { id: 'legend', name: '전설과의 계약', desc: '전설 용병을 거느린다', crowns: 2, test: (st) => st.mercs.some((m) => ['dragon', 'archmage', 'titan'].includes(m.cls)) },
  { id: 'edict8', name: '법을 세운 왕', desc: '한 판에 칙령 8장을 내린다', crowns: 2, test: (st) => st.edicts.length >= 8 },
  { id: 'loved', name: '사랑받는 군주', desc: '민심 95에 이른다', crowns: 2, test: (st) => st.mood >= 95 },
  { id: 'crowd', name: '북적이는 성', desc: '백성 20명을 모은다', crowns: 2, test: (st) => st.people.length >= 20 },
  { id: 'rich', name: '넘치는 금고', desc: '금화 1,000을 손에 쥔다', crowns: 2, test: (st) => st.gold >= 1000 },
  { id: 'shield5', name: '철의 성벽', desc: '한 판에 침범을 5번 막는다', crowns: 2, test: (st) => st.stats.defended >= 5 },
  { id: 'under', name: '기적의 새벽', desc: '성공 확률 40% 아래의 출정을 이긴다', crowns: 2, test: (st) => st.stats.miracles >= 1 },
  { id: 'drum', name: '북의 달인', desc: '한 판에 북을 5번 딱 맞춘다', crowns: 1, test: (st) => st.stats.drums >= 5 },
  { id: 'merciful', name: '굶는 이 없이', desc: '굶주림으로 아무도 잃지 않고 통일한다', crowns: 3, test: (st) => st.result === 'win' && st.stats.starved === 0 },
  { id: 'swift', name: '번개 같은 정복', desc: '25일 안에 통일한다', crowns: 4, test: (st) => st.result === 'win' && st.turn <= 25 },
];
export const DEED = Object.fromEntries(DEEDS.map((d) => [d.id, d]));

// 오늘의 왕국: 날짜마다 같은 지도 운과 특별 규칙 하나 (왕조 유산은 쓰지 않는다)
export const FATES = [
  { id: 'harvest', name: '풍년의 해', desc: '매일 식량 +5, 대신 하루 세금 −10%', fx: { food: 5, income: -0.1 } },
  { id: 'starfall', name: '별이 쏟아지는 해', desc: '특수 용병 확률 +20%p, 대신 모집비 +15%', fx: { star: 0.2, hire: -0.15 } },
  { id: 'gilded', name: '황금의 해', desc: '하루 세금 +20%, 대신 매일 민심 −2', fx: { income: 0.2, mood: -2 } },
  { id: 'iron', name: '철의 해', desc: '수비 +25%, 대신 출정 공격 −6%', fx: { def: 0.25, atk: -0.06 } },
  { id: 'fire', name: '불의 해', desc: '출정 공격 +14%, 대신 수비 −15%', fx: { atk: 0.14, def: -0.15 } },
  { id: 'plunder', name: '약탈의 해', desc: '전리품 2배, 대신 하루 세금 −20%', fx: { loot: 1, income: -0.2 } },
  { id: 'veterans', name: '노병의 해', desc: '승리를 하나 더 센다, 대신 병영 상한 −3', fx: { xp: 1, barracks: -3 } },
];
export const FATE = Object.fromEntries(FATES.map((f) => [f.id, f]));
