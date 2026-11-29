# 역전의 방 — 작업 인수인계 (새 대화는 이 파일부터 읽는다)

모바일 2D 도트 투자 게임 **"역전의 방"**. 저장소 `sjlee0235/sjlee0235.github.io`의 `invest-rpg/` 폴더만 다룬다 (사이트 첫 페이지 등 바깥 파일은 건드리지 않는다).
사용자는 약대생이다. **설명은 쉬운 한국어로**, 전문용어는 풀어서 쓴다.

## 1. 지켜야 할 규칙 (사용자 지시)
- 결제·광고 SDK, 서버/DB, 걷는 맵·캐릭터는 만들지 않는다.
- 음악 파일을 **만들지(생성하지) 않는다.** 9차에서 "저작권 문제없는 곡을 찾아 넣어 달라"는 요청이 있었으므로 **찾아서 받는 것은 허용** (라이선스·출처 기록 필수, `docs/audio_sourcing.md`).
- 기획에 없는 규칙을 임의로 추가하거나 기본값을 바꾸지 않는다. 정하지 않은 세부는 합리적인 기본값으로 하고 **README "5. 가정한 규칙"에 번호를 이어 기록**한다 (지금 144번까지, 다음은 145번, 차수별 소제목 "### 21차 (날짜, …)").
- **테스트가 통과하지 않은 채로 "완료"라고 하지 않는다.**
- 게임 데이터에 실존 기업·상표·인물 이름 금지 (팩트체크 문서에만 실명). 대규모 인명 피해 참사, 국내 정치(탄핵·계엄 등)는 시장 뉴스로 쓰지 않는다.
- 플레이 기록(텔레메트리)은 기본 꺼짐(동의해야 기록), 개인 식별 정보 없음. 18차부터 실제로 보낸다: 받는 곳 = 사용자 구글 스프레드시트의 Apps Script 웹 앱(직접 만든 서버 아님), GitHub Pages와 안드로이드 앱(19차, build 칸 `19차-앱`)에서만 전송. `docs/telemetry.md` 9·10장.
- 코드로 그린 임시 그림은 채택하지 않는다(그림은 기획자 디자인). UI(HTML/CSS) 요소는 괜찮다.
- 커밋·PR에 모델 이름을 넣지 않는다. 커밋 끝에는 세션이 알려주는 Co-Authored-By/세션 줄을 붙인다.
- **수정할 때마다 웹 버전(아티팩트)에 바로 반영**한다 (아래 4장).
- `index.html`의 `color-scheme: light dark` 메타와 `style.css`의 color-scheme 줄은 지우지 않는다 (없으면 휴대폰 브라우저의 강제 어두운 테마가 게임 색을 뒤집는다. `only light`는 삼성 인터넷이 무시해서 안 된다, 11차). 삼성 인터넷 다크 모드는 어떤 표시로도 막을 수 없어서, 삼성 인터넷으로 열면 첫 화면에 안내 창을 한 번 띄우고, 설정의 [화면 색이 이상할 때] 버튼(삼성 인터넷에서만 보임)으로 다시 볼 수 있다(17차).
- **.md 문서에 "여는 중괄호 + 퍼센트"나 "여는 중괄호 두 개"를 붙여 쓰지 않는다** (예: 수익률 칸은 `{수익률}%`처럼). GitHub Pages(Jekyll)가 이를 틀 문법(Liquid)으로 읽어 사이트 전체 배포가 실패한다 (PR #2~#4가 이것 때문에 배포되지 않았다, 10차에 발견). `tests/pagesBuild.test.ts`가 검사한다.

## 2. 기술·명령 (작업 폴더: `invest-rpg/`)
- TypeScript 7, Vite 8(`base './'`, publicDir `assets`), Vitest 5, Node 22(.ts 직접 실행), Playwright(크로미움 `/opt/pw-browsers`), 화면은 바닐라 TS (프레임워크 없음).
- `npm run check` (타입 검사 + 테스트 363개) · `npm run e2e` (브라우저 흐름 점검 152개. 설치된 크로미움 버전이 다르면 `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e`, peek·shots도 같음) · `npm run playtest:report -- events.csv` (지인 테스트 기록 보고서) · `npm run shots` (스크린샷 → `shots/`, git 제외)
- `npm run lint:content` (시대 데이터 점검) · `node scripts/checkEra.ts src/data/eras/2010s.json 200` (시대 파일 하나: 구조·가이드·전략별 밸런스) · `node scripts/newsCount.ts` (시대당 뉴스 수) · `npm run sim:carry` (3시대 이월)
- `node scripts/peek.ts "&era=1" "tod:day;tab:trading;shot:a"` (화면 몇 장 빨리 → `shots/peek_a.png`)
- 안드로이드 앱: `npm run build:app` / `npm run app:apk` (시험용 APK) / `npm run app:aab` (플레이스토어용). SDK `/root/android-sdk`, `android/local.properties`, 서명 키는 깃 제외 — `docs/ANDROID_APP.md`. 스팀은 검토만 `docs/STEAM_PLAN.md`
- `npm run build:play` → `play/` (GitHub Pages용 웹 시험판, 디버그 패널 포함: 주소에 `?debug=1` 또는 `#debug`, `&seed=7&fresh=1&nointro=1&era=1`)

## 3. 구조 (자주 고치는 곳)
- 엔진(결정적, 시드): `src/engine/` — `config.ts`(모든 수치 규칙), `game.ts`, `newsEngine.ts`, `publicView.ts`(화면용 공개 뷰), `save.ts`(리플레이+스냅샷)
- 데이터: `src/data/eras/{2000s,2010s,2020s}.json` (시대마다 테마·종목 36, 속보 46~50, 스토리 19~21), `eras/index.ts`(등록), `tutorial.json`, `audio/music.json`·`lpCycle.json`, 점검 `lint.ts`·`validate.ts`
- 화면: `src/ui/app.ts`(흐름·HUD·오버레이), `screens/{trading,livingRoom,workshop,tvShopping}.ts`, `overlays.ts`(튜토리얼·정산·최종/엔딩·설정·확인창·시대 카드), `viewModels.ts`(화면 계산, 테스트 대상), `style.css`(밤/낮 + 시대별 색 토큰), `title.ts`(도트 제목·숫자), `debug.ts`
- 문서: `README.md`(실행·가정한 규칙·밸런스 표), `docs/GAME_DESIGN.md`(전체 기획, 20장 결정 기록), `docs/20x0s_fact_check.md`, `docs/audio_sourcing.md`, `docs/DESIGN_HANDOFF.md`
- 그림: `assets/art/scene/{living|workshop|tv}_{era}_{night|day}_lv{0..7}.png` (130×281 도트, 3배 확대), `assets/art/dog/`(15차 새 그림 48×40, 엎드리기·앉기 그림에 꼬리·발 덧붙임 `art_source/dog_pose_out.py`), `assets/art/lp/`(15차, 방 단계별 3종 × 시대 × 밤낮 × 정지·재생4, 거실 배경 위에 얹음 — 배경에서는 옛 LP를 지움), `assets/art/work/` (13차: 2010·2020년대 작업물 26×41, 작업실 배경은 그 시대만 1칸 — `art.ts`의 `sceneFrames`·`WORK_KIND_BY_ERA`)

## 4. 웹 버전 반영 (매번)
1. `npm run check` · `npm run e2e` 통과 → `npm run build:play`
2. 아티팩트 **https://claude.ai/artifact/Xf4UPG8WthJAboRJehZNat** 갱신: 새 대화에서는 먼저 Artifact `read`(url)로 읽고, 그 페이지 내용(html/head 없이 title·meta·폰트 link·css link·`<div id="app">`·module script)을 `play/index.html`의 새 파일명으로 바꿔 publish. 그림 등 다른 파일은 이미 올라가 있으므로 `files`에는 **바뀐 `assets/index-*.js`, `assets/index-*.css`, `assets/debug-*.js`만 추가하고 옛 이름은 `null`**. (`root`는 작업 폴더 기준: 저장소 최상위면 `invest-rpg/play`, `invest-rpg/` 안이면 `play`. 페이지 파일은 scratchpad에 써도 된다.) 19차부터 도구가 `claude-artifacts`의 `publish_files`(slug `f8429016-31b2-4e54-b8bf-d7c72bbd5f81`): `read_artifact`로 지금 페이지를 읽어 script 파일 이름만 바꾼 index.html을 로컬에 쓰고, 새 `assets/*.js`와 함께 올리고 옛 이름은 `remove`.
3. 커밋·푸시 (지정된 브랜치). GitHub Pages(https://sjlee0235.github.io/invest-rpg/play/)는 **main에 합쳐야** 반영된다 — 합치기는 사용자가 원할 때만. 합친 뒤 GitHub Actions의 "pages build and deployment"가 성공했는지 확인한다(이 작업 환경에서는 github.io 주소에 직접 접속이 막혀 있다).

## 5. 지금 상태 (2026-11-29, 20차까지 — 진행 빠르게, 안드로이드 앱)
- 18차(지인 테스트 플레이 기록 수집)까지 main에 합침(16차까지 PR #12, 17차 PR #13, 18차 PR #14) → GitHub Pages(https://sjlee0235.github.io/invest-rpg/play/)에 반영. 다음 작업도 지정 브랜치에 푸시하고, main 합치기는 사용자가 원할 때.
- 20차(브랜치): 첫 뉴스 1분, 뉴스 간격 2~3분, 이야기 창 10분, 뉴스 크기 2.0% (난이도 유지). README 6장 "20차".
- 19차(브랜치): 첫 뉴스 2분, 안드로이드 앱(Capacitor, `android/`, `capacitor.config.json`, `src/ui/native.ts`), 스팀 검토 문서. 지인 테스트(10/15) 결과와 디자인·재미·출시·수익 검토는 아티팩트 https://claude.ai/artifact/R1GmGYaizJkqfN4LiY4S6u
- 18차: 플레이 기록 전송 (`src/ui/telemetryUploader.ts`, `src/ui/telemetryConfig.ts`의 `TELEMETRY_ENDPOINT` = 시트 웹 앱 주소, `tools/telemetry_apps_script.gs`, `scripts/playtestReport.ts`). 주소가 비어 있으면 기기에 쌓아 두었다가 주소가 생긴 뒤 다음 접속 때 보낸다. **주소 연결함** (사용자 구글 시트 웹 앱, 2026-10-15). 시트 쪽 코드를 고칠 때는 [배포 관리]에서 '새 버전'으로 해야 주소가 그대로다.
- 17차 위치: 무대 밖 흐린 배경 = `app.ts` setBackdrop/layoutBackdrop·`.backdrop`, 작업 '+코인' 글자 금색 = `.fly`, 다크 모드 안내 다시 보기 = 설정 `.samsung-replay`. 아티팩트 = 19차 최신 빌드. GitHub Pages 배포 정상(11차부터).
- 게임 흐름: 첫 화면(이어하기/새로하기) → 튜토리얼 5장(김역전 이야기 → 게임 방법 → 방 꾸미기 → 목표와 엔딩 → 플레이 기록 동의) → 시대 시작 카드 → 3시대(2000→2010→2020년대, 시대당 게임 시간 **1시간 30분**(14차, 이전 2시간)) → 정산 → 최종 요약 + 엔딩.
- 주요 규칙(값은 `config.ts`): 시작 10,000코인, 첫 **1분** 뉴스 없음(20차, 이전 2분·3분) → 첫 뉴스는 opener 잠정 뉴스, **1틱 3초**(10차, 시대 1,800틱), **뉴스 간격 2~3분**(20차, 시대당 약 36개, 이야기 약 9개, 이야기 결과는 10분 안), **뉴스 크기 영향도 1당 2.0%**(20차, 이전 3.0%), 반영: 호재 즉시 75% → 3초 뒤 25% / **악재 즉시 25% → 3초 뒤 60% → 6초 뒤 15%**(10차, 손절용 절충안), 120초 뒤 주가 리포트(영향 종목 모두), 단서 쪽 결과 65%.
- 주식창: [매수]/[매도]를 먼저 고르고 수량·최대(방향 기준) → [매수하기/매도하기]. 내 계좌(현금·보유·평가금액·평단가·손익률, [일괄매도] 확인창). 계좌 바 "2000년대 남은 시간", 배속 버튼 옆 "진행 속도". 패널 사이 틈 없음. 보유 종목 차트에 평단가(가로 점선)·산 시점(세로 점선).
- 거실: **인생 업그레이드**(=인테리어) 0~7단계, 값은 단계마다 오름 2,500·3,750·…·10,000(단계마다 +1,250, 합계 43,750, 14차), 시대 이월. LP(재즈→클래식→힙합→락, 15차 그림: 단계별 3종, 음악이 들리면 재생 애니메이션), 강아지 반응(15차 그림). (시대 달력은 10차에 삭제)
- 작업실: 시대별 작업 — 2000년대 인형 눈 붙이기 / 2010년대 폰 케이스 큐빅 붙이기 / 2020년대 블로그 글쓰기(13차, 디자이너 그림). 3터치 = 1개 = **3 × (1 + 인생 업그레이드 단계)코인**(12차), 100개마다 바로 지급.
- **엔딩**: 마지막 단계 0~2 새드 / 3~6 중립 / 7 해피.
- 종목명: **세련되고 업종에 어울리는 브랜드 + 업종**(16차, 순우리말·외래어 섞음, 예: 너울조선·윤슬디스플레이·볼타전지·메종백화점, 3~7자). 순우리말만 쓴 안은 촌스럽다고 두 번 버림. 실존 기업·상표와 겹치는 말은 피한다.
- 시대 디자인: 색 테마(2000s 금색 / 2010s 민트 / 2020s 네온 핑크), 시대 시작 카드.
- 설정: 언어, 색상, 볼륨, 음소거, 기록 동의, 튜토리얼 다시 보기, (삼성 인터넷만) 다크 모드 안내 다시 보기, 음악 저작권 표시, **저장하고 나가기**.
- 밸런스(시드 200, 14차 90분): 초고속 추종 +63~64%(10차에 넘던 상한 안으로), 나머지 목표 안. 단, **잠정 정방향이 2020년대 +18.6%로 하한(+25%) 아래**(2010년대 +25.0% 하한). 속보 비율 약 51%. 엔딩 난이도는 2시간 때와 같게 맞춤(README 6장 "14차"). 20차(진행 빠르게 + 뉴스 크기 2.0%) 뒤에도 14차와 같은 수준. 잠정 정방향은 2010년대만 +20.8%로 하한 아래(2020년대는 +25.8%로 들어옴), README 6장 "20차".

## 6. 남은 일·결정 대기
- **앱 출시 준비** (`docs/ANDROID_APP.md` 5장): 디자이너 앱 아이콘·대표 그림, 실제 음악, 개인정보처리방침 페이지, 실제 휴대폰 시험, 업로드 키(사용자 보관), Play Console 계정.
- **검토에서 나온 할 일**: 강아지 중간 동작(디자이너), 튜토리얼 따라 하기, 짧은 목표, 기록 버그(order_abandoned·max_button에 화면용 종목 번호가 들어감).
- **플레이 기록 분석**: 지인 기록이 쌓이면 사용자가 시트 CSV를 주고 `npm run playtest:report -- events.csv`로 보고서 → 난이도·사업 모델 판단 (docs/telemetry.md 10장).
- **14차 밸런스**: 잠정 정방향(단서대로 미리 사기)이 하한 아래 (20차 기준 2010년대만 +20.8%). 사용자와 상의해 맞출지 정한다(후보: 2020년대 잠정 뉴스 단서를 더 분명하게, 새 이야기 금지 구간 15분 → 12분).
- **배경음악 곡 파일**: 작업 환경 네트워크 정책이 음원 사이트를 막음(incompetech.com, upload.wikimedia.org, commons.wikimedia.org, musopen.org 등). 사용자가 허용 목록에 넣거나 mp3를 올려 주면 장르별 1곡씩 넣는다 (재즈·힙합·락은 Kevin MacLeod CC BY 4.0 후보, 클래식은 퍼블릭 도메인 녹음). `music.json`의 placeholder 항목 교체 + 증빙 + `npm run lint:audio -- --release`. 재생 흐름(LP 누르면 즉시 전환, 1곡이면 반복)은 완성.
- `docs/GAME_DESIGN.md` 21장 "결정이 필요한 것" (예: D2 테마별 호재/악재 비율 기준).
- 팩트체크 문서의 "중간·확인 필요" 항목 (특히 2020년대 최근 사건).
