# 안드로이드 앱 (19차)

> 웹 게임을 앱 안에 그대로 넣는 방식(Capacitor 8). 게임 코드는 하나이고, 앱은 그 빌드 결과를 휴대폰 안에 담아 실행한다.
> 인터넷이 없어도 게임은 돌아가고(플레이 기록만 나중에 보냄), 휴대폰 화면에 맞춰 세로로 고정된다.

## 1. 구성

| 파일·폴더 | 내용 |
|---|---|
| `capacitor.config.json` | 앱 ID `io.github.sjlee0235.yeokjeon`, 앱 이름 "역전의 방", 게임 빌드 폴더 `dist-app` |
| `android/` | 안드로이드 프로젝트 (Capacitor가 만든 것 + 19차 수정). 빌드 결과·복사된 게임 파일·키는 깃에 올리지 않는다 (`android/.gitignore`) |
| `src/ui/native.ts` | 앱에서만: 휴대폰 뒤로 가기 버튼 = 앱을 끄지 않고 홈으로 보냄 (게임은 원래대로 일시정지·저장) |
| `src/ui/telemetryConfig.ts` | `IS_APP_BUILD`: 앱 빌드면 주소가 localhost여도 플레이 기록을 보내고, 기록의 build 칸이 `19차-앱`, 유입이 `app` |
| `art_source/app_icons_out.py` | 앱 아이콘·시작 화면 (디자이너 강아지 그림을 정수 배로 키워 밤 보라 바탕에 놓음). **디자이너 앱 아이콘을 받으면 교체** |

19차 수정 (Capacitor 기본값에서 바꾼 것): 세로 고정(`screenOrientation="portrait"`), 밝은 테마 + 강제 다크 끔(`values-v29/styles.xml`, 휴대폰 다크 모드가 게임 색을 바꾸지 않게), 시작 화면 바탕 = 게임 바탕색, 버전 이름 `0.19.0`, release 서명 설정(키 파일이 있을 때만).

## 2. 명령 (작업 폴더 `invest-rpg/`)

| 명령 | 하는 일 |
|---|---|
| `npm run build:app` | 앱용 게임 빌드(`dist-app`, 디버그 패널 없음) + 안드로이드 프로젝트에 복사(`cap sync`) |
| `npm run app:apk` | 위 + 시험용 APK → `android/app/build/outputs/apk/debug/app-debug.apk` (휴대폰에 바로 설치 가능) |
| `npm run app:aab` | 위 + 플레이스토어용 AAB → `android/app/build/outputs/bundle/release/app-release.aab` (키가 있으면 서명됨) |

필요한 것: JDK 21, 안드로이드 SDK (`platforms;android-36`, `build-tools;36.1.0`, `platform-tools`), `android/local.properties`에 `sdk.dir=…`(깃 제외).
클라우드 작업 환경에서는 SDK를 `/root/android-sdk`에 받는다 (`dl.google.com` 허용 필요, 19차에 이 저장소 환경에 추가함). Maven Central이 "요청이 너무 많음(429)"으로 거절하면 `./gradlew … --max-workers=1`로 다시 하면 된다.

## 3. 휴대폰에서 시험하기 (APK)

1. `app-debug.apk`를 휴대폰으로 옮긴다 (카카오톡 나에게 보내기, 구글 드라이브 등).
2. 휴대폰에서 파일을 누르면 "출처를 알 수 없는 앱 설치" 허용을 묻는다 → 허용 → 설치.
3. 시험용(debug) 서명이라 플레이스토어 버전과는 따로 깔린다. 플레이스토어 버전을 깔기 전에는 지운다.

## 4. 플레이스토어에 올리기

### 업로드 키 (한 번, 사용자가 보관)

플레이스토어에 올리는 AAB는 **업로드 키**로 서명해야 한다. 키를 잃어버려도 Play Console에서 재설정을 요청할 수 있지만(Play 앱 서명 사용 시), 번거로우니 안전하게 보관한다. **키 파일과 비밀번호는 깃·채팅에 올리지 않는다.**

```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

`android/keystore.properties` (깃 제외):

```
storeFile=/절대/경로/upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

그다음 `npm run app:aab` → 서명된 AAB.

### 올릴 때마다

- `android/app/build.gradle`의 `versionCode`를 1씩 올린다 (같은 번호는 다시 못 올림). `versionName`은 보이는 버전 (예: 0.19.0).
- 앱 ID `io.github.sjlee0235.yeokjeon`은 **처음 올린 뒤 바꿀 수 없다**. 바꾸려면 첫 업로드 전에.

### Play Console 순서 (2026-11 기준, 고객센터 페이지는 작업 환경에서 막혀 확인 못 함 — 등록 전 공식 페이지 확인)

1. 개발자 계정 (개인, 등록비 25달러 한 번, 신분증 확인)
2. 앱 만들기 → 스토어 정보: 이름, 짧은 설명(80자), 긴 설명, 휴대폰 스크린샷, 아이콘 512×512, 대표 그림 1024×500
3. 개인정보처리방침 주소 (플레이 기록을 모으므로 필요), 데이터 보안 양식(앱 활동·기기 정보, 동의한 경우만, 끌 수 있음)
4. 콘텐츠 등급 설문(IARC): 실제 돈이 오가지 않는 모의 투자 (한국 등급도 함께)
5. 비공개 테스트: 새 개인 계정은 테스터 12명 이상이 14일 연속 참여해야 정식 출시 신청 가능 (기억 기준, 확인 필요)
6. 정식 출시 신청 → 심사

안드로이드 개발자 인증(2027년 전 세계): 플레이 앱은 대부분 자동 등록 (developer.android.com 확인, 2026-11).

## 5. 아직 남은 것 (출시 전)

- 디자이너 앱 아이콘·대표 그림 (지금은 강아지 그림 임시)
- 실제 음악 (지금은 임시 소리, `docs/audio_sourcing.md`)
- 개인정보처리방침 페이지
- 실제 안드로이드 휴대폰에서 시험 (작업 환경에는 에뮬레이터가 돌지 않아, 같은 코드를 휴대폰 크기 브라우저(WebView 흉내)로만 확인함)
- 광고: CLAUDE.md 규칙("광고 SDK를 만들지 않는다")을 사용자가 바꾸면 보상형 광고 플러그인을 붙인다
