# 쇳밥

고철 로봇을 싸움 붙이고, 이긴 로봇의 부품을 뜯어 다는 지하 격투장 타이쿤. 빌드 과정이 없는 정적 웹페이지입니다.

- 주소: https://sjlee0235.github.io/soetbap/
- 실행: 이 폴더를 아무 정적 서버로 열면 됩니다. (예: `python3 -m http.server`)
- `js/rules.js` 규칙과 수치, `js/game.js` 진행과 화면, `js/view.js` 3D 장면, `js/bot.js` 로봇, `js/looks.js` 로봇 생김새, `js/style.js` 꾸미기 목록, `js/log.js` 플레이 기록, `js/props.js` 배경, `js/sound.js` 소리
- 3D는 three.js 0.187.0(MIT)을 CDN에서 불러옵니다. 그림과 소리는 모두 코드로 만듭니다.
- 저장은 브라우저 localStorage(`soetbap-v1`)에만 남습니다.
