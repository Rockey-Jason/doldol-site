# 돌이사이트 Android 앱

돌이사이트 Android 앱은 공식 웹사이트를 Android WebView에서 표시하고, 로키 캘린더·돌이신문 홈 화면 위젯을 제공하는 네이티브 앱입니다. 현재 구현은 Chrome Trusted Web Activity(TWA)가 아닌 WebView 래퍼입니다.

## 현재 빌드 정보

- Package ID: `com.rockey.doldolsite`
- 앱 시작 주소: `https://rockey-jason.github.io/doldol-site/`
- 현재 소스 버전: `1.2.3` (`versionCode 7`)
- `minSdk 23` / `targetSdk 36`
- AndroidX WebKit: `1.15.0` (API 23 이상 지원, origin 제한 WebMessageListener 사용)
- WorkManager: `2.11.2`
- 앱 소스 매니페스트가 직접 선언하는 권한: `INTERNET`, `ACCESS_NETWORK_STATE`
- 위젯: `CalendarWidgetProvider`, `NewsWidgetProvider`

최종 스토어 제출 전에는 라이브러리 매니페스트 병합 결과까지 포함한 실제 AAB의 권한 목록을 다시 검토해야 합니다. 소스 매니페스트만으로 최종 권한 목록을 단정하지 않습니다.

## 배포 상태 — 중요

Google Play 등록이 아직 완료되지 않았으며 `android-store-config.json`의 `googlePlayEnabled`는 `false`로 유지합니다.

- 웹사이트에서는 외부 APK 다운로드를 제공하지 않습니다.
- 서명된 APK/AAB는 CI 검증 산출물일 뿐, 사용자 설치용 공개 배포물이 아닙니다.
- 공식 스토어 게시가 확인되기 전에는 APK 설치를 시도하거나 Android 보안 설정을 바꾸지 않습니다.
- Google Play 등록 후 실제 테스트 트랙 설치 페이지가 확인된 경우에만 설치 안내를 스토어로 전환합니다.
- PWA는 브라우저에서 안전하게 사용하는 웹앱이며, 네이티브 Android 홈 화면 위젯을 설치하지 않습니다.

삼성 Auto Blocker는 공식 스토어 밖에서 받은 APK를 차단하도록 설계되어 있습니다. 파일 서명이나 체크섬이 정상이어도 스토어 출처 요건을 대신하지 않습니다.

## 보안 구현

- Android WebView의 `Safe Browsing` 사용 가능 시 활성화
- HTTPS가 아닌 명확한 텍스트 전송 차단 (`usesCleartextTraffic=false`)
- SSL 인증서 오류 시 항상 요청 취소
- WebView 파일 시스템 접근 비활성화
- 제3자 쿠키 차단
- 이전 `addJavascriptInterface` 전역 브리지를 제거하고 AndroidX WebKit `addWebMessageListener`로 교체
- 허용 origin은 `https://rockey-jason.github.io`로 한정하고, 메시지 수신 때 최상위 프레임·origin·현재 앱 경로를 재확인
- 브리지 요청 크기, 요청 ID, 허용 메서드, 캘린더 UUID 형식을 검사
- 세션 토큰이 포함될 수 있는 메시지 내용은 로그로 출력하지 않음
- WebMessageListener가 지원되지 않는 WebView에서는 위험한 구형 브리지로 대체하지 않고 네이티브 위젯 동기화 기능을 제한
- 위젯 세션은 AndroidKeyStore 기반 암호화 저장소를 사용

WebView 브리지는 앱의 동일 출처 페이지를 위한 기능입니다. 페이지의 모든 스크립트가 신뢰된다는 뜻은 아니므로, 새 외부 스크립트나 iframe을 추가할 때는 브리지 노출 범위를 다시 검토해야 합니다.

## 서명 키 관리 및 CI

기존 업로드 키를 유지합니다. 앱 업데이트 경로를 보존하기 위해 서명 키를 새로 만들거나 교체하지 않습니다.

GitHub Actions Secret:
- `DOLDOL_KEYSTORE_PASSWORD`

키 암호문은 `android/doldol-upload-keystore.jks.enc`로 저장하고, 빌드 중에만 임시 복원합니다. 원본 JKS와 비밀번호를 저장소·아티팩트·로그·채팅에 올리지 않습니다. 빌드 종료 시 임시 키 파일을 삭제합니다.

Android 빌드 워크플로는 다음을 수행합니다.
1. JDK 17과 Gradle 8.11.1 설정
2. Android debug/release 빌드
3. release APK 서명과 keystore 인증서 지문 대조
4. AAB 서명과 아카이브 검사
5. SHA-256 체크섬 및 빌드 검증 기록 생성
6. 테스트·검증용 GitHub Actions artifact 업로드
7. 임시 서명 키 삭제

현재 워크플로는 공개 GitHub Release에 APK를 게시하지 않습니다. CI artifact를 일반 사용자 설치 파일로 안내하지 않습니다.

## 위젯

Android 앱에는 다음 위젯이 포함됩니다.
- 로키 캘린더: 월간 달력과 다가오는 일정 표시
- 돌이신문: 최신 돌이신문 항목 표시

위젯은 공식 Android 앱이 설치된 뒤 홈 화면의 위젯 선택기에서 추가합니다. 앱 설치와 위젯 추가는 별도 단계이며, 위젯 고정 요청은 Android 런처의 확인을 받아야 합니다.

## 로컬/CI 검사

주요 검사:
```bash
node scripts/validate-android-widgets.mjs
node scripts/validate-android-device-diagnostics.mjs
node scripts/validate-android-branding.mjs
node scripts/validate-pwa.mjs
bash -n scripts/verify-android-release.sh
```

Android 빌드:
```bash
cd android
./gradlew :app:assembleDebug :app:bundleDebug
```

실제 삼성 기기 확인은 에뮬레이터 테스트와 구분해 기록합니다. 에뮬레이터가 통과해도 Galaxy/One UI 실기기에서 성공했다고 주장하지 않습니다.

## Google Play 정식 배포

스토어 등록과 출시 과정은 [GOOGLE_PLAY_RELEASE.md](./GOOGLE_PLAY_RELEASE.md)를 따릅니다. Play Console은 만 18세 이상 성인만 개발자 계정을 등록·소유할 수 있습니다. 보호자 또는 적법한 성인 게시자가 계정, 신원 확인, 스토어 계약과 앱 게시 승인을 맡아야 합니다. 학생 본인 명의 계정을 만들거나 나이·신원 확인을 우회하지 않습니다.
