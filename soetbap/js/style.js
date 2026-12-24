// 꾸미기 목록과 값. c는 돈, m은 훈장. 없으면 공짜
export const STYLE = {
  color: { name: '도색', kind: 'color', items: { '#b9481a': 0, '#7a1712': 0, '#3f6076': 0, '#56786a': 0, '#c8901a': 0, '#77736a': 0, '#1f2226': 200, '#e6e2d8': 200, '#28406a': 200, '#2f7a5a': 200, '#6a2f7a': 300, '#d0402a': 300, '#d8d23a': 300, '#e07a9a': 300, '#3aa0c0': 300, '#c79a2e': 600 } },
  sub: { name: '보조색', kind: 'color', none: 1, items: { '#c9ced2': 0, '#22252a': 0, '#c8901a': 0, '#7a1712': 0, '#e6e2d8': 100, '#ff6b1f': 100, '#3aa0c0': 200, '#d8d23a': 200, '#2f7a5a': 200, '#6a2f7a': 200, '#e07a9a': 200, '#c79a2e': 400 } },
  pat: { name: '무늬', none: 1, items: { half: ['반반', 0], race: ['경주 줄', 0], hazard: ['위험 줄', 200], check: ['바둑판', 250], camo: ['위장', 300], splat: ['페인트 자국', 300], tiger: ['호랑이', 450], flame: ['불꽃', 600] } },
  fin: { name: '마감', items: { '': ['고철', 0], matte: ['무광', 150], clean: ['새 차', 300], chrome: ['도금', 900] } },
  emb: { name: '문양', none: 1, items: { star: ['별', 0], bolt: ['번개', 100], gear: ['톱니', 100], fang: ['이빨', 200], skull: ['해골', 300], crown: ['왕관', 500] } },
  eye: { name: '눈빛', kind: 'color', items: { '#ffc46b': 0, '#ff2a1c': 0, '#8fe0ff': 100, '#7dff8a': 100, '#c77dff': 200, '#ffffff': 200, '#ff6ad0': 200, '#ffd24a': 200 } },
  top: { name: '머리 장식', none: 1, items: { helmet: ['안전모', 0], mohawk: ['볏', 300], horns: ['뿔', 500], siren: ['경광등', 500], crest: ['초승달', 900], crown: ['왕관', 0, 5] } },
  back: { name: '등 장식', none: 1, items: { flag: ['깃발', 200], tanks: ['연료통', 400], saw: ['등 톱날', 600], crane: ['갈고리팔', 700], wings: ['고철 날개', 0, 4], spines: ['등 가시', 800], cannon: ['어깨 대포', 0, 5], halo: ['후광', 0, 8] } },
  legs: { name: '다리', items: { '': ['두 다리', 0], boots: ['장화', 400], tread: ['무한궤도', 900], wheel: ['외바퀴', 1000], quad: ['네 다리', 1200], spider: ['거미 다리', 0, 4], hover: ['부유 장치', 0, 6] } },
};
export const priceOf = (cat, k) => { const v = STYLE[cat].items[k]; return Array.isArray(v) ? { c: v[1], m: v[2] || 0 } : { c: v || 0, m: 0 }; };
export const labelOf = (cat, k) => { const v = STYLE[cat].items[k]; return Array.isArray(v) ? v[0] : ''; };
