# 돌이사이트 Android 앱

이 프로젝트는 GitHub Pages의 돌이사이트 웹앱을 Android System WebView 안에서 실행하는 Android 앱입니다. 현재 구현은 Chrome Trusted Web Activity(TWA)가 아니라 네이티브 WebView 래퍼입니다.

- Package: com.rockey.doldolsite
- Start URL: https://rockey-jason.github.io/doldol-site/
- targetSdk: 36
- minSdk: 23
- Network: `android.permission.INTERNET` 및 `ACCESS_NETWORK_STATE`
- Dori Life 원본 텍스처: 웹사이트의 `assets/dori-life/dori-official.webp`에서 첫 온라인 실행 시 로드
- App icon: 원본 `rockeysite-icon-3.png`를 Android drawable-nodpi 리소스로 공유해 런처·적응형 아이콘·Android 12+ 시작 화면에서 동일하게 사용
- App version: 1.2.2 (versionCode 6)
- Offline: 앱 셸과 버전이 지정된 Dori Life 텍스처를 서비스 워커 Cache Storage에 저장 (Android WebView 서비스 워커 지원은 API 24 이상)

## 1. Android Studio 없이 GitHub에서 서명 키 만들기

서명 키는 앱 업데이트 때마다 동일한 키가 필요하므로 처음 한 번만 생성합니다. Android Studio, PowerShell, 프로젝트 열기, 개인용 토큰은 필요하지 않습니다.

### 처음 한 번만 등록할 GitHub Secret

저장소 Settings → Secrets and variables → Actions → New repository secret에서 다음 하나만 등록합니다.

- `DOLDOL_KEYSTORE_PASSWORD`: 비밀번호 관리자가 생성한 32자 이상의 무작위 비밀번호

이 비밀번호는 서명 키 암호화와 APK 서명에 함께 사용됩니다. 안전한 비밀번호 관리자에 별도로 보관하고, 채팅이나 코드에 붙여 넣지 않습니다. 공개 저장소에 암호문만 보관하므로 짧거나 추측하기 쉬운 비밀번호를 사용하면 안 됩니다.

## 2. GitHub Actions에서 키 생성 실행

1. 이 PR이 `main`에 반영된 후 저장소의 Actions 탭을 엽니다.
2. **Set up Doldol Android Signing Key**를 선택합니다.
3. Run workflow를 누르고 확인 체크를 선택합니다.
4. 성공하면 Actions가 JKS를 생성하고 AES-256-GCM과 scrypt로 암호화한 `android/doldol-upload-keystore.jks.enc` 파일만 저장소에 커밋합니다.
5. 원본 JKS는 작업이 끝나면 실행 환경에서 삭제됩니다. 암호문은 비밀번호 없이는 복호화할 수 없으며 Actions Artifact로 업로드되지 않습니다.
6. 키 생성이 끝나면 정식 APK/AAB 빌드와 GitHub Release 게시를 자동으로 시작하므로 별도로 빌드 workflow를 실행할 필요가 없습니다.
7. 암호문 파일이 이미 존재하면 기존 키를 절대 덮어쓰지 않도록 설정 작업이 중단됩니다.

**중요:** 이 설정 작업은 딱 한 번만 실행합니다. 기존 암호문 파일이나 서명 키를 삭제하거나 새 키로 교체하면 기존 앱 업데이트와 호환되지 않을 수 있습니다.

## 3. 자동 빌드

서명 키 설정 workflow가 Build Doldol Android App workflow를 자동 실행하면:

1. GitHub Secret 비밀번호로 암호화 JKS를 임시 복원
2. release APK/AAB 서명
3. JKS의 실제 SHA-256 인증서 지문 계산
4. .well-known/assetlinks.json 자동 생성
5. 변경된 assetlinks.json을 GitHub에 자동 커밋
6. release APK/AAB를 Actions Artifact로 업로드
7. 작업 종료 후 임시 JKS 삭제

즉, SHA-256을 직접 복사해서 코드에 하드코딩하지 않아도 됩니다.

## 4. 중요한 Google Play 주의사항

Google Play App Signing을 사용하면 Play가 사용하는 앱 서명 인증서와 업로드에 사용하는 upload key 인증서가 서로 다를 수 있습니다.

Play Console에서 앱 서명 인증서의 SHA-256을 확인한 뒤, 실제 Play 설치 앱까지 TWA 검증을 확실하게 하려면 해당 지문도 assetlinks.json에 추가해야 합니다.

현재 자동화는 저장소의 release/upload keystore 지문을 자동 반영합니다. Play Console에서 App Signing certificate SHA-256을 확인한 후에는 그 지문을 두 번째 값으로 추가하는 단계를 진행해야 합니다.

## 5. 앱 아이콘 및 시작 화면

런처 아이콘과 Android 12 이상 시스템 시작 화면은 `rockeysite-icon-3.png` 원본 비트맵을 사용합니다. 동일한 원본 Blob을 `drawable-nodpi/dori_original_icon.png`라는 전용 리소스 이름으로 연결해 손상된 구형 JPG 리소스가 선택되지 않도록 합니다. Android 11 이하의 시작 창은 브랜드 네이비 배경을 사용하며, 사이트 첫 화면은 원본 앱 이미지를 표시합니다.

## 6. Android 테스트 빌드 확인

GitHub Actions의 `Build Doldol Android App`은 Android 프로젝트뿐 아니라 Dori Life HTML, 원본 텍스처, 서비스 워커 캐시가 변경될 때도 debug APK를 다시 만듭니다.

기기에서 확인할 항목:
1. 인터넷 연결 상태에서 앱을 실행하고 Dori Life에 진입합니다.
2. 원본 코기 이미지가 표시되고 호흡·눈 깜빡임·걷기 등 캔버스 애니메이션이 재생되는지 확인합니다.
3. 앱을 완전히 종료한 뒤 비행기 모드를 켭니다.
4. 앱을 다시 열고 Dori Life에 진입해 원본 텍스처와 애니메이션이 유지되는지 확인합니다.

이 수동 기기 확인은 GitHub Actions의 APK 컴파일 성공과 별개입니다. 에뮬레이터 또는 실제 Android 기기에서 확인하기 전에는 실기기 검증 완료로 표시하지 않습니다.

## 7. 최종 출시 흐름

    upload keystore 생성
            ↓
    GitHub Secrets 등록
            ↓
    Actions release AAB 빌드
            ↓
    SHA-256 자동 계산
            ↓
    .well-known/assetlinks.json 자동 반영
            ↓
    Play Console AAB 업로드
            ↓
    Play App Signing 인증서 SHA-256 확인
            ↓
    assetlinks.json에 Play 서명 지문 추가
            ↓
    TWA 전체화면 검증

현재 workflow는 debug APK/AAB와 release APK/AAB를 모두 생성합니다.
`android/doldol-upload-keystore.jks.enc`는 AES-256-GCM 암호문만 저장합니다. 원본 JKS는 빌드/설정 실행 중에만 임시 복원되며 artifact로 업로드되지 않습니다.


## 홈 화면 위젯 테스트 빌드

GitHub Actions의 `doldolsite-android` artifact에 포함된 `app-debug.apk`는 `com.rockey.doldolsite.debug` 패키지로 빌드됩니다. 정식 앱(`com.rockey.doldolsite`)과 별도로 설치되므로, 기존 앱의 데이터나 로그인을 제거하지 않고 위젯을 시험할 수 있습니다. 정식 배포 APK/AAB는 원래 패키지 ID를 유지합니다.

위젯 테스트:
1. 디버그 APK 설치 후 앱을 열고 돌이사이트에 로그인합니다.
2. 로키 캘린더 페이지에서 표시할 캘린더를 선택합니다.
3. 홈 화면을 길게 누르고 위젯 메뉴에서 돌이사이트 디버그 앱의 로키 캘린더 또는 돌이신문 위젯을 추가합니다.
4. 위젯의 새로고침 아이콘을 눌러 즉시 데이터를 확인합니다.


## 로키 캘린더 홈 화면 위젯

로키 캘린더 위젯은 이번 달의 6주 달력과 날짜별 일정 표시(금색 점), 아래쪽 향후 7일 일정 목록을 함께 보여줍니다. 날짜 칸을 누르면 앱의 해당 날짜가 선택된 캘린더 화면으로 이동합니다. 위젯 크기를 늘리면 아래 일정 목록에 더 많은 항목이 표시됩니다.

Samsung One UI에서는 앱 설치 후 홈 화면 빈 곳을 길게 누르고 **위젯**을 열어 **돌이사이트**를 선택하면 `로키 캘린더 위젯`과 `돌이신문 위젯`이 각각 표시됩니다. 두 위젯은 AndroidManifest의 공개 AppWidgetProvider 수신기와 `APPWIDGET_UPDATE` 등록, `home_screen` 카테고리, 개별 provider XML, 위젯 미리보기 레이아웃을 통해 런처 목록에 노출됩니다. 앱 첫 실행의 빠른 추가 요청을 거절하거나 나중에 위젯을 다시 추가할 때도 이 위젯 목록에서 선택할 수 있습니다.


## 웹사이트에서 Android 앱 설치 및 위젯 자동 추가

- Android 브라우저의 **Android 설치 안내** 버튼은 먼저 같은 사이트의 `android-install.html` 안내 페이지를 엽니다. 여기에서 최신 GitHub Release APK, 서명·SHA-256 기록, 실제 APK에 병합된 권한 보고서를 확인할 수 있습니다.
- **Android 위젯 앱** 버튼은 `doldolsite://install-widgets` 앱 링크를 엽니다. 앱이 이미 설치되어 있으면 앱으로 이동해 아직 없는 위젯 추가 요청을 시작하고, 앱이 없으면 동일한 설치 안내 페이지로 돌아옵니다.
- 새 설치 후 앱을 처음 열면 로키 캘린더 위젯 추가를 요청하고, 승인하면 돌이신문 위젯 추가 요청이 이어집니다.
- Android 런처의 시스템 확인은 반드시 사용자가 승인해야 합니다. Android 8.0(API 26) 이상이며 현재 런처가 빠른 위젯 추가를 지원할 때 자동 요청이 가능합니다. 미지원 기기에서는 홈 화면의 위젯 메뉴를 사용해야 합니다.
- Android 브라우저의 설치 버튼은 먼저 `android-install.html` 안내 페이지를 엽니다. 안내 페이지는 `releases/latest/download` 주소를 사용하므로 매 버전마다 사이트 스크립트에 APK 버전을 수동으로 고정할 필요가 없습니다.
- 네이티브 위젯 브리지는 `addJavascriptInterface` 대신 AndroidX `WebMessageListener`를 사용합니다. `https://rockey-jason.github.io`의 최상위 문서와 사이트 경로에서 온 메시지만 처리하며, 기능 미지원 WebView에서는 브리지를 노출하지 않습니다.
- Release 검증 단계는 `aapt dump permissions`로 APK 최종 병합 권한을 기록하고, 이 앱에서 필요하지 않은 SMS·연락처·통화·카메라·위치·마이크·전체 파일 접근 등의 민감 권한이 포함되면 빌드를 실패시킵니다.

정식 APK 배포 시 빌드 워크플로는 `DOLDOL_KEYSTORE_PASSWORD` 하나로 저장소의 암호문을 복원하고 서명합니다. 원본 JKS는 저장소나 Actions Artifact에 올리지 않습니다. 서명과 SHA-256은 출처·무결성 기록이며, 악성코드 판정이나 Google Play Protect의 안전 인증은 아닙니다. 외부 APK의 브라우저 경고가 계속 나타날 수 있고 Family Link 설치 제한은 보호자가 승인해야 합니다.


## Google Play 정식 배포 준비

정식 Google Play 등록 절차는 [`GOOGLE_PLAY_RELEASE.md`](./GOOGLE_PLAY_RELEASE.md)를 확인합니다. 현재 앱은 Google Play에 등록되었다고 표시하지 않으며, Android 브라우저 설치 버튼은 검증 안내 페이지로 연결됩니다. 실제 스토어 등록과 테스트 트랙 확인이 끝나기 전에는 Google Play 설치를 지원한다고 안내하지 않습니다. 빌드 workflow는 서명된 `doldolsite-android.aab`를 GitHub Release에도 게시합니다.
