// 안드로이드 앱에서만 쓰는 기능 (19차, npm run build:app). 웹 빌드에는 들어가지 않는다 (main.ts가 앱 빌드일 때만 불러옴).
// - 휴대폰 뒤로 가기 버튼: 앱을 끄지 않고 뒤로 보낸다(홈 화면으로). 화면이 가려지면 게임은 원래대로
//   일시정지·저장된다(visibilitychange). 실수로 눌러 진행이 끊기거나 앱이 닫히지 않게.

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function setupNative(): void {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', () => {
    void App.minimizeApp();
  });
}
