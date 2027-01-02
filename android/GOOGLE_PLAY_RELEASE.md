# Google Play 정식 배포 준비 및 승인 절차

## 현재 상태

- Google Play 등록: **미완료**
- 사이트 설정: `android-store-config.json`의 `googlePlayEnabled: false`
- 공개 설치 경로: 외부 APK 배포 중단
- Android 앱 버전: `1.2.3` (`versionCode 7`)
- Package ID: `com.rockey.doldolsite`
- 업로드 대상: CI에서 서명·검증된 `doldolsite-android.aab`
- 현재 앱 형태: Android WebView 래퍼 + 로키 캘린더/돌이신문 위젯 (TWA가 아님)

실제 Google Play의 테스트 트랙 또는 공개 스토어 페이지에서 올바른 게시자와 패키지 ID가 보이고 다운로드가 가능한지 확인하기 전에는 `googlePlayEnabled`를 `true`로 변경하지 않습니다.

## 계정 소유 및 보호자 승인

Google Play Console 개발자 계정은 **만 18세 이상**이어야 등록할 수 있습니다. 계정 소유자는 본인의 이름·신원 정보와 Google의 계약 절차를 직접 관리해야 하며, 계정 소유권을 임의로 빌리거나 나이 확인을 우회해서는 안 됩니다.

따라서 성인 보호자 또는 적법한 성인 게시자가 계정 소유, 신원 확인, 결제·계약, 스토어 등록 및 출시 승인을 맡아야 합니다. 학생은 보호자 승인 아래 앱 설명·테스트 자료·버그 검증을 준비할 수 있지만 개발자 계정의 연령 요건을 대신 충족할 수는 없습니다.

공식 안내:
- [Play Console 개발자 계정 시작하기](https://support.google.com/googleplay/android-developer/answer/6112435)
- [개발자 계정 정보 및 연령 확인](https://support.google.com/googleplay/android-developer/answer/13634888)

## 새 개인 개발자 계정의 테스트 요건

Google의 현재 정책에 따르면 2023년 11월 13일 이후 생성된 새 개인 개발자 계정은 프로덕션 출시를 신청하기 전에 비공개 테스트에 최소 12명의 테스터가 14일 연속 참여해야 합니다. 계정 종류나 앱 심사 과정에 따라 추가 요건이 적용될 수 있습니다.

공식 안내: [새 개인 개발자 계정의 테스트 요건](https://support.google.com/googleplay/android-developer/answer/14151465)

## AAB 제출 전 확인 목록

1. CI에서 만들어진 AAB가 현재 `versionCode 7` / `versionName 1.2.3`인지 확인
2. AAB 서명 검증과 아카이브 무결성 검사 통과 확인
3. 앱의 최종 병합 Manifest에서 모든 권한 검토
4. 개인정보처리방침, 스토어 설명, 지원 연락처, 앱 아이콘 및 실제 스크린샷 준비
5. 앱의 계정·캘린더·신문 데이터 처리 방식에 맞춰 Data safety 양식과 콘텐츠 등급을 정확히 작성
6. Android App Bundle 및 Play App Signing 설정 검토
7. 내부/비공개 테스트를 통해 로그인, 위젯, 데이터 동기화, 접근성 및 오류 처리를 실기기에서 확인
8. 필요한 테스트 요건과 심사를 통과한 뒤 성인 계정 소유자가 프로덕션 출시를 신청

저장소에 있는 업로드 키는 기존 앱 업데이트 호환성을 위해 그대로 유지합니다. Play App Signing 인증서와 업로드 키 인증서는 다를 수 있으므로, Play Console에 표시된 실제 앱 서명 인증서 지문을 별도로 확인해야 합니다.

## 사이트 설치 버튼 전환 조건

다음 조건을 모두 확인한 후에만 `android-store-config.json`을 변경합니다.

- Google Play 테스트 또는 공개 트랙에 앱이 실제 등록됨
- Play Store의 설치 URL이 해당 앱 ID로 열림
- 스토어의 앱 이름·게시자·아이콘·버전이 돌이사이트 앱과 일치
- 성인 계정 소유자가 게시 및 정책 검토를 승인
- 테스트 기기에서 스토어 설치, 업데이트, 로그인, 위젯 동작을 확인

조건이 충족되기 전에는 `googlePlayEnabled: false`를 유지하고 웹앱 사용만 안내합니다.

## 보안 경계

APK 서명, SHA-256 체크섬, GitHub 빌드 출처 증명은 산출물의 무결성과 생성 경로를 추적하는 수단입니다. 이 자료는 악성코드 판정, Google Play Protect 승인, Google Play 심사 통과를 보장하지 않습니다.

외부 APK 설치를 위해 사용자의 Auto Blocker, Play Protect 또는 '이 출처 허용' 설정을 끄도록 요구하지 않습니다. 스토어 심사 전까지 직접 APK 배포를 재개하지 않습니다.
