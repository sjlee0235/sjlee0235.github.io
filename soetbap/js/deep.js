// 끝없는 지하 100층. 열 층이 한 구간이고 구간마다 사는 로봇이 다르다
const Z = (name, color, eye, bulk, armR, armL, head, body, traits, line, [legs, torso, face, shoulder, back, sub], size) => ({ name, color, eye, bulk: Math.min(bulk, 1.36), parts: { armR, armL, head, body }, traits, line, look: { legs, torso, face, shoulder, back, sub, ...(size ? { size: [Math.min(1, size[0]), size[1], size[2]] } : {}) } });
// z는 배경 구조물, look은 하늘과 조명. foes 순서: 셋은 일반, 넷째는 5층 문지기, 다섯째는 10층 주인
export const BANDS = [
  { name: '배수로', z: 0, look: { bg: '#06100c', fog: .024, key: '#d8f0c8', cool: '#7fd0a0', rim: '#3aa060', hemi: '#6fae8a' }, foes: [
    Z('양동이', '#5f7a6a', '#d8ff9a', .92, 'fist', 'claw', 'visor', 'plate', [], '새는 물을 받다가 싸움을 배웠다', ['biped', 'barrel', 'lamp', '', '', '#c8b98a']),
    Z('시궁쥐', '#54504a', '#ff8a5a', .88, 'claw', 'claw', 'dome', 'plate', ['hurry'], '불빛이 꺼지면 나타난다', ['quad', 'wedge', 'shark', '', '', '#8a3a2a']),
    Z('맨홀', '#3d4448', '#ffd08a', 1.1, 'hammer', 'fist', 'visor', 'armor', ['plate'], '밟으면 덮는다', ['boots', '', 'gas', 'tire', '', '#c8901a']),
    Z('펌프질', '#2f6a6a', '#9fffe0', 1.1, 'piston', 'piston', 'cage', 'cooler', ['hurry'], '쉬는 법을 잊은 배수펌프', ['tread', 'barrel', 'tv', 'stack', '', '#d9a21b']),
    Z('수문장', '#7a4a2a', '#ffb347', 1.32, 'hammer', 'saw', 'dome', 'armor', ['shell'], '이 문 아래로는 내려간 놈이 없다', ['tread', 'plow', 'horn', 'dome', 'saw', '#2a2d31'])] },
  { name: '막힌 지하철', z: 0, look: { bg: '#0a0a14', fog: .02, key: '#ffeec0', cool: '#a0a8ff', rim: '#ffd23a', hemi: '#8a90c0' }, foes: [
    Z('검표원', '#28406a', '#ffe08a', 1, 'claw', 'fist', 'cage', 'plate', ['twice'], '표가 없으면 팔을 받는다', ['biped', '', 'tv', '', '', '#d8d23a']),
    Z('막차', '#7a1712', '#fff0c0', 1.06, 'piston', 'saw', 'visor', 'cooler', ['hurry'], '한 번 놓치면 끝이다', ['wheel', 'wedge', 'lamp', 'fin', '', '#e6e2d8']),
    Z('선로공', '#c8901a', '#8fe0ff', 1.1, 'drill', 'hammer', 'dome', 'armor', ['plate'], '삼십 년째 같은 못을 박는다', ['boots', 'barrel', 'hawk', 'spike', '', '#22252a']),
    Z('제삼궤조', '#2a2d50', '#7fd4ff', 1.06, 'shock', 'shock', 'dome', 'cooler', ['feint'], '닿으면 그걸로 끝', ['quad', 'wedge', 'insect', 'fin', '', '#7fd4ff']),
    Z('종점', '#4a4e55', '#ff3a2a', 1.38, 'drill', 'piston', 'cage', 'armor', ['shell', 'hurry'], '모든 열차가 여기서 멈췄다', ['tread', 'plow', 'lamp', 'stack', 'tanks', '#d8d23a'])] },
  { name: '버려진 온실', z: 1, look: { bg: '#0c1408', fog: .022, key: '#f0ffc0', cool: '#a0e070', rim: '#d0ff5a', hemi: '#90b060' }, foes: [
    Z('가지치기', '#4a7a3a', '#f0ff7a', .98, 'saw', 'claw', 'visor', 'plate', ['twice'], '웃자란 것은 자른다', ['biped', 'wedge', 'insect', 'fin', '', '#d8d2c4']),
    Z('독버섯', '#8a3a6a', '#d0ff6a', 1.04, 'flame', 'fist', 'dome', 'cooler', ['repair'], '포자가 닿은 곳부터 녹슨다', ['boots', 'barrel', 'gas', 'dome', 'tanks', '#d8d2c4']),
    Z('덩굴손', '#2f5a3a', '#9fffb0', 1.02, 'hook', 'hook', 'cage', 'plate', ['feint'], '천천히, 그러나 반드시 감는다', ['spider', 'wedge', 'insect', '', '', '#a8d060']),
    Z('허수아비', '#b98a4a', '#ff5a1a', 1.08, 'claw', 'flame', 'cage', 'cooler', ['feint', 'twice'], '새도 사람도 쫓는다', ['wheel', 'ribs', 'skull', 'spike', 'flag', '#7a1712']),
    Z('여왕 사마귀', '#5a8a2a', '#ff2a6a', 1.22, 'blade', 'blade', 'cage', 'cooler', ['twice', 'rage'], '온실의 마지막 주인', ['spider', 'wedge', 'insect', 'blade', 'wings', '#e6e2a8'], [1, 1.2, 1.1])] },
  { name: '얼음 창고', z: 3, look: { bg: '#0a1822', fog: .026, key: '#e8f6ff', cool: '#8fd8ff', rim: '#bfeaff', hemi: '#9fd0e8' }, foes: [
    Z('갈빗대', '#b8c4cc', '#8fe0ff', .98, 'hook', 'saw', 'visor', 'plate', ['shell'], '고기 걸이에서 내려왔다', ['biped', 'ribs', 'skull', '', '', '#7a1712']),
    Z('제빙기', '#7fb0c8', '#ffffff', 1.12, 'fist', 'hammer', 'dome', 'armor', ['plate'], '속까지 꽝꽝 얼었다', ['tread', '', 'tv', 'crystal', '', '#e6f4ff']),
    Z('서릿발', '#d8e6ee', '#5ac8ff', 1, 'blade', 'claw', 'cage', 'plate', ['feint', 'hurry'], '숨이 하얗게 보이면 늦었다', ['quad', 'wedge', 'samurai', 'crystal', '', '#3a6a9a']),
    Z('냉동 상어', '#4a7a9a', '#ff4a3a', 1.16, 'leech', 'saw', 'dome', 'nano', ['drain'], '녹은 뒤로 계속 배가 고프다', ['boots', 'wedge', 'shark', 'fin', '', '#d8e6ee']),
    Z('빙하', '#a8d0e6', '#ffffff', 1.44, 'crusher', 'hammer', 'dome', 'armor', ['shell', 'heavy'], '만 년 동안 한 걸음씩 왔다', ['quad', 'plow', 'horn', 'crystal', 'spines', '#2f5f8a'], [1.05, 1.15, 1])] },
  { name: '폐광', z: 2, look: { bg: '#140c06', fog: .024, key: '#ffcf90', cool: '#d0903a', rim: '#ff7a1a', hemi: '#a8794a' }, foes: [
    Z('곡괭이', '#8a5a2a', '#ffd24a', 1.04, 'drill', 'drill', 'visor', 'plate', ['hurry'], '파다 보니 여기까지 왔다', ['boots', 'barrel', 'lamp', 'tire', '', '#22252a']),
    Z('도화선', '#a8321a', '#ffe08a', 1, 'flame', 'gatling', 'cage', 'cooler', ['rage'], '불이 붙은 채로 태어났다', ['wheel', 'barrel', 'gas', 'stack', 'tanks', '#22252a']),
    Z('카나리아', '#d8c23a', '#1affc0', .94, 'leech', 'piston', 'tri', 'plate', ['feint', 'twice'], '울음을 멈추면 도망쳐라', ['quad', 'wedge', 'hawk', 'blade', 'wings', '#e6e2d8']),
    Z('갱도 두더지', '#5a4636', '#ff9a3a', 1.24, 'drill', 'crusher', 'dome', 'spike', ['heavy', 'plate'], '앞은 안 보여도 냄새는 맡는다', ['spider', 'plow', 'horn', 'spike', '', '#c8901a']),
    Z('검은 폐', '#22201e', '#ff5a12', 1.42, 'crusher', 'flame', 'mask', 'spike', ['repair', 'rage'], '광산이 숨 쉴 때마다 일어선다', ['tread', 'orb', 'gas', 'stack', 'tanks', '#ff6b1f'], [1.05, 1.1, 1.1])] },
  { name: '지하 병기창', z: 0, look: { bg: '#100808', fog: .02, key: '#ffd8c8', cool: '#ff8a7a', rim: '#ff2a1a', hemi: '#b07a70' }, foes: [
    Z('탄피', '#a88a3a', '#ff3a2a', 1.02, 'gatling', 'gatling', 'cage', 'plate', ['hurry', 'twice'], '바닥에 구르는 것은 전부 이놈 것', ['biped', 'barrel', 'mono', 'pod', '', '#3a3d2a']),
    Z('철모', '#4a5230', '#d0ff6a', 1.14, 'rail', 'fist', 'mask', 'armor', ['plate'], '명령이 끊긴 줄 모른다', ['boots', '', 'mask', 'dome', 'cannon', '#22252a']),
    Z('기뢰', '#3a3f46', '#ff2a1c', 1.1, 'crusher', 'shock', 'dome', 'spike', ['rage'], '가까이 오면 후회한다', ['hover', 'orb', 'mono', 'spike', '', '#ff4a18']),
    Z('쌍발', '#5a2a22', '#ffe0a0', 1.2, 'rail', 'gatling', 'tri', 'armor', ['feint', 'heavy'], '두 발 안에 끝낸다', ['tread', 'plow', 'mask', 'pod', 'cannon', '#c8901a']),
    Z('원수', '#6a1f1a', '#ffd24a', 1.4, 'rail', 'crusher', 'core', 'titan', ['heavy', 'rage'], '혼자 남아서도 전쟁을 한다', ['quad', 'plow', 'king', 'pod', 'cannon', '#c79a2e'], [1.08, 1.15, 1.1])] },
  { name: '전기 무덤', z: 4, look: { bg: '#0a0820', fog: .017, key: '#e0e0ff', cool: '#8a7aff', rim: '#5ae0ff', hemi: '#8078d0' }, foes: [
    Z('정전', '#1f2440', '#9fc8ff', 1.04, 'shock', 'magnet', 'tri', 'cooler', ['feint', 'drain'], '이놈이 웃으면 불이 나간다', ['hover', 'orb', 'tv', 'crystal', '', '#7fd4ff']),
    Z('유령 신호', '#c8d0e8', '#c77dff', .98, 'blade', 'leech', 'core', 'nano', ['feint', 'twice'], '받으면 안 되는 전화가 온다', ['hover', 'ribs', 'mask', 'fin', 'halo', '#6a4ac0']),
    Z('고압선', '#c8a01a', '#7fe9ff', 1.14, 'magnet', 'shock', 'mask', 'spike', ['shell', 'hurry'], '새는 앉아도 되지만 너는 안 된다', ['spider', 'barrel', 'insect', 'spike', 'spines', '#1f2226']),
    Z('무덤지기', '#3a3a5a', '#ff6ad0', 1.24, 'hook', 'magnet', 'core', 'armor', ['repair', 'heavy'], '꺼진 로봇을 하나씩 묻는다', ['boots', 'ribs', 'skull', 'blade', 'flag', '#a87aff']),
    Z('천둥신', '#4a3aa0', '#fff07a', 1.4, 'magnet', 'shock', 'core', 'nano', ['twice', 'second'], '북을 치면 전기가 돌아온다', ['hover', 'orb', 'horn', 'crystal', 'halo', '#ffd24a'], [1.08, 1.2, 1.1])] },
  { name: '잠긴 수족관', z: 3, look: { bg: '#03121c', fog: .027, key: '#c0fff0', cool: '#30c0d0', rim: '#2a7aff', hemi: '#4aa8b8' }, foes: [
    Z('해파리', '#7ac8d8', '#ff9af0', .98, 'leech', 'shock', 'tri', 'nano', ['drain', 'repair'], '아름다운 것은 만지지 마라', ['hover', 'orb', 'mono', '', 'spines', '#e07ae0']),
    Z('문어발', '#a83a4a', '#ffe08a', 1.16, 'hook', 'claw', 'mask', 'spike', ['twice', 'feint'], '팔은 두 개지만 다리가 여섯이다', ['spider', 'barrel', 'mono', 'tire', '', '#e6c0a0']),
    Z('성게', '#2a1f3a', '#7fffe0', 1.1, 'crusher', 'leech', 'dome', 'spike', ['shell', 'plate'], '안아 주고 싶으면 해 봐라', ['quad', 'orb', 'insect', 'spike', 'spines', '#8a5ad0']),
    Z('작살왕', '#2f5f73', '#ff4a2a', 1.24, 'hook', 'rail', 'tri', 'titan', ['feint', 'heavy'], '물 위에 있던 시절을 잊지 못한다', ['boots', 'wedge', 'king', 'fin', 'cannon', '#c79a2e']),
    Z('심해', '#0f2a3a', '#4affd0', 1.5, 'leech', 'magnet', 'core', 'titan', ['drain', 'second'], '빛을 켜는 순간 너를 본다', ['spider', 'ribs', 'shark', 'spike', 'spines', '#4affd0'], [1.1, 1.2, 1.25])] },
  { name: '검은 신전', z: 4, look: { bg: '#100410', fog: .018, key: '#ffe0f0', cool: '#c060d0', rim: '#ffb02a', hemi: '#a070a0' }, foes: [
    Z('문지방 귀신', '#e6dfd0', '#ff2a4a', 1.06, 'blade', 'blade', 'mask', 'nano', ['feint', 'hurry'], '밟았으니 이제 못 나간다', ['hover', 'ribs', 'mask', 'blade', 'halo', '#7a1720']),
    Z('쇠부처', '#c79a2e', '#ffe9a0', 1.24, 'crusher', 'crusher', 'core', 'titan', ['plate', 'repair'], '가만히 있을 때가 가장 무섭다', ['quad', 'orb', 'king', 'dome', 'halo', '#7a1712']),
    Z('까마귀', '#16161c', '#ffd24a', 1.06, 'gatling', 'blade', 'tri', 'spike', ['twice', 'rage'], '반짝이는 부품만 가져간다', ['wheel', 'wedge', 'hawk', 'blade', 'wings', '#4a2a6a']),
    Z('쌍둥이 달', '#d8d8e8', '#8fa8ff', 1.2, 'rail', 'magnet', 'core', 'nano', ['shell', 'second'], '하나를 부수면 하나가 뜬다', ['hover', 'orb', 'mono', 'crystal', 'halo', '#3a3a8a']),
    Z('대제사장', '#4a0f2a', '#ffcf5a', 1.44, 'magnet', 'blade', 'core', 'titan', ['drain', 'heavy', 'second'], '아래에 있는 것을 깨우려 한다', ['hover', 'ribs', 'king', 'blade', 'halo', '#c79a2e'], [1.1, 1.2, 1.2])] },
  { name: '지구의 심장', z: 2, look: { bg: '#1e0402', fog: .02, key: '#ffd0a0', cool: '#ff6a3a', rim: '#ffe05a', hemi: '#d0603a' }, foes: [
    Z('불씨', '#2a1410', '#ffb02a', 1.1, 'flame', 'blade', 'core', 'nano', ['rage', 'twice'], '꺼뜨리면 두 배로 커진다', ['wheel', 'orb', 'mono', 'crystal', 'tanks', '#ff5a12']),
    Z('맨틀', '#5a1f12', '#ffe08a', 1.34, 'crusher', 'drill', 'mask', 'titan', ['shell', 'plate', 'heavy'], '땅이 흔들리면 이놈이 돌아누운 것이다', ['quad', 'plow', 'horn', 'crystal', 'spines', '#ff7a1a']),
    Z('마지막 병사', '#e6e2d8', '#ff2a1c', 1.18, 'rail', 'blade', 'tri', 'titan', ['feint', 'twice', 'rage'], '이름은 지워졌고 명령만 남았다', ['boots', 'wedge', 'mask', 'blade', 'cannon', '#7a1712']),
    Z('용', '#a01f12', '#ffe05a', 1.36, 'flame', 'crusher', 'core', 'spike', ['rage', 'second', 'heavy'], '심장을 지키는 마지막 비늘', ['spider', 'ribs', 'shark', 'spike', 'wings', '#ffc23a'], [1.1, 1.2, 1.35]),
    Z('태초', '#0e0e12', '#ffffff', 1.55, 'rail', 'magnet', 'core', 'titan', ['drain', 'shell', 'heavy', 'second'], '모든 고철은 이놈의 부스러기다', ['hover', 'orb', 'king', 'blade', 'halo', '#ffd24a'], [1.12, 1.25, 1.2])] },
];
export const FLOORS = 100, bandOf = n => Math.min(9, (n - 1) / 10 | 0);
export const DUSK = '#1b1d24'; // 6~8층에는 앞서 만난 로봇이 검게 칠한 몸으로 다시 나온다
