# Google Play 배포 준비

## 앱 고정 정보

- Android application ID: `com.rockey.doldolsite`
- 현재 버전: `1.2.1` (versionCode `5`)
- target SDK: `36` (Android 16)
- 업로드 파일: 최신 Android GitHub Release의 `doldolsite-android.aab`
- 앱 서명: 저장소의 기존 암호화 업로드 키를 유지합니다. 키를 새로 만들거나 교체하지 않습니다.

## 설치 버튼 동작

Android 설치 안내 페이지는 브라우저가 제공하는 기기 모델과 OS 버전을 자동 분석합니다. 현재 직접 배포는 Android 6.0(API 23) 이상용 공통 APK를 사용하며, Play Console에 AAB를 게시하면 Google Play가 기기별 최적화 APK 묶음을 구성합니다.

사이트의 Android 설치 버튼은 다음 순서로 동작합니다.

1. 기존 앱이 설치되어 있으면 `doldolsite://install-widgets`를 열어 두 위젯의 추가 요청을 시작합니다.
2. 앱이 설치되어 있지 않고 Google Play 등록이 활성화되어 있으면 공식 Play 스토어 앱 페이지로 이동합니다.
3. 스토어 등록이 아직 끝나지 않았다면 APK를 내려받지 않고 `android-install.html` 안내 페이지를 표시합니다.

실제 등록이 완료되고 공개 또는 테스트 트랙의 설치 페이지가 작동하는 것을 확인한 뒤에만 `android-store-config.json`의 `googlePlayEnabled`를 `true`로 바꿉니다. application ID와 Google Play URL은 변경하지 않습니다.

## 계정 소유 및 출시 절차

Google Play Console 계정은 만 18세 이상인 성인이 본인 명의로 등록하고 소유해야 합니다. 학생 계정으로 등록하거나 다른 사람의 신원을 사용하는 방식은 사용하지 않습니다. 보호자 또는 적법한 성인 앱 게시자가 계정 소유와 신원 확인, 계약 및 게시 승인을 맡아야 합니다.

Google Play의 현재 안내에 따르면 새 개인 개발자 계정(2023년 11월 13일 이후 생성)은 프로덕션 공개 신청 전에 최소 12명의 테스터가 14일 연속 비공개 테스트에 참여해야 합니다. 계정 유형 및 Google의 심사 요구에 따라 추가 절차가 있을 수 있습니다.

게시 담당 성인은 앱 설명, 스크린샷, 개인정보처리방침, 콘텐츠 등급, 데이터 보안 양식 및 앱 접근 권한을 확인하고, Google Play App Signing을 포함한 Play Console 요구사항에 맞춰 AAB를 제출해야 합니다. 사용자 개인정보와 서비스 정책을 검토하지 않은 상태로 공개하지 않습니다.

## 서명 키 주의

기존 `android/doldol-upload-keystore.jks.enc`와 `DOLDOL_KEYSTORE_PASSWORD`를 계속 사용합니다. 업로드 키를 분실하거나 교체하면 앱 업데이트 경로에 문제가 생길 수 있으므로, 성인 계정 소유자가 안전하게 백업·관리해야 합니다. 원본 키나 비밀번호를 채팅, 공개 저장소, 배포 파일에 올리지 않습니다.
