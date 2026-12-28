# GrantDeck Japan 개발 백서

## 기획부터 채용 파이프라인까지, 다음 프로젝트를 위한 개발 기록

| 항목 | 내용 |
| --- | --- |
| 프로젝트 | GrantDeck Japan |
| 운영 성격 | 비영리 PWA |
| 저장소 | GitHub `byki6768/grantdeckjapan` |
| 서비스 주소 | https://grantdeckjapan.vercel.app |
| 데이터베이스 | Japan Quest Hub · Supabase `pickngojapan` (`tkbgiirndrzozjyhszmg`) |
| 개발 기간 | 2026-12-16 ~ 2026-12-28 |
| 기준 커밋 | `c100396` |
| 작성일 | 2026-12-28 |

이 백서는 GrantDeck Japan을 어떻게 기획하고 만들었는지, 현재 무엇이 구현되어 있는지, 개발 중 어떤 문제를 겪었는지를 한 문서에 정리합니다. 다음 프로젝트를 시작할 때 구조와 절차를 참고하는 용도로 작성했습니다.

---

## 목차

1. 프로젝트 개요
2. 개발 원칙
3. 개발 과정
4. 기술 스택과 아키텍처
5. 화면과 사용자 흐름
6. 디자인 시스템
7. 다국어와 레이아웃
8. 인증, 세션, 게이미피케이션
9. 데이터베이스
10. API
11. 보조금 수집 파이프라인
12. 채용 수집 파이프라인
13. 외부 서비스 연동
14. 배포와 운영
15. 테스트와 품질 관리
16. 시행착오와 교훈
17. 현재 상태와 남은 과제
18. 다음 프로젝트를 위한 가이드
19. 부록

---

## 1. 프로젝트 개요

GrantDeck Japan은 일본의 보조금(`補助金`), 조성금(`助成金`), 공모전, 지자체 지원사업, 채용 정보를 찾아볼 수 있는 모바일 중심 PWA입니다.

- **대상 사용자:** 일본에서 창업하거나 사업을 운영하는 사람, 외국인 창업자, 구직자, 채용 담당자
- **지원 언어:** 일본어(기본), 영어, 한국어
- **핵심 경험:** 카드 선택 → 자격 확인 → 준비도 입력 → 매칭 → 스와이프 탐색 → 리포트 → 여권 기록
- **채용 경험:** 카드 선택 → 프로필 확인 → 공고 목록·필터 → 상세 → 공식 채용 페이지로 이동
- **생태계:** Pick-N-Go Tokyo, DropWallet Japan과 하나의 Supabase 프로젝트(Japan Quest Hub)를 공유합니다.

### 1.1 비영리 운영과 데이터 수집 철학

GrantDeck Japan은 비영리로 운영됩니다. 데이터를 제공하는 기관과 기업에 최소한의 부담만 주면서 장기간 안정적으로 데이터를 모으는 것이 목표입니다.

- 신선도나 수집량보다 데이터 소스 보호를 우선합니다.
- 실시간 수집 대신 약 30일에 걸쳐 코퍼스를 천천히 쌓고, 이후 낮은 빈도로 유지합니다.
- 수집 제한은 문서에만 두지 않고 코드로 강제합니다.
- 사용자 화면은 저장된 DB만 읽습니다. 사용자가 늘어도 원본 사이트로 가는 요청은 늘지 않습니다.

---

## 2. 개발 원칙

| 원칙 | 적용 방식 |
| --- | --- |
| 공유 DB 보호 | 공유 테이블, 자체 테이블, 타 앱 테이블을 구분하고 자체 테이블만 변경 |
| 영어 코드베이스 | 파일명, 코드, SQL, 주석, 커밋은 영어. 비영어 기획 문서는 `docs/` |
| Mock-first | 목 데이터로 화면을 먼저 만들고, 로컬 확인 후 실제 데이터 연결 |
| 단계별 진행 | 기획 문서를 단계로 나누고 각 단계를 확인한 뒤 다음 단계 진행 |
| 규칙의 코드화 | 프로젝트 규칙을 `AGENTS.md`와 `.cursor/rules/`에 기록 |
| 커밋 신원 확인 | 커밋 전에 GitHub ID와 이메일을 확인하고 전역 Git 설정은 바꾸지 않음 |

---

## 3. 개발 과정

### 3.1 기획 문서 준비

개발 전에 다음 문서를 준비했습니다.

| 문서 | 역할 |
| --- | --- |
| `01_Japan_Quest_Hub_whitepaper_v1_0.md` | 공유 허브와 멀티 앱 생태계 구상 |
| `02_grantDeckjapan_디자인 바이블 및 디자인 상세서.md` | 비주얼 콘셉트 |
| `03_grantDeckjapan_상세 개발 기획서.md` | 기능과 개발 범위 |
| `04_grantDeckjapan_메뉴 화면 디자인 바이블.md` | 화면별 디자인 |
| `05_grantDeckjapan_cursor용 프롬프트.md` | 단계별 개발 지시서 |
| `06_supabase_sql_unsplash.md` | Unsplash 캐시 테이블 SQL |

### 3.2 초기 구현 단계

`05` 문서의 단계에 따라 구현했습니다.

| 단계 | 내용 |
| --- | --- |
| Step 1 | 프로젝트 세팅, 공유 Supabase 규칙, 전역 표준, Unsplash 캐시 |
| Step 2A | 6초 인트로, 카드 지갑 로비, 가챠, 플로팅 메뉴 |
| Step 2B | 로그인·회원가입·게스트, 3D 자격 플립, 준비도 다이얼, 스와이프 |
| Step 2C | 리포트와 티켓 찢기, My Info, My Page, 관제 화면, Animation Lab |
| Step 3 | Supabase 연동, Unsplash 수집기, Gemini, Python 봇, 배포 |

### 3.3 변경 이력

| 날짜 | 커밋 | 내용 |
| --- | --- | --- |
| 12-16 | `1e42a08` | Step 1~3 초기 구현 |
| 12-16 | `3ce929b` | Supabase 권한 수정, 금고·여권 CRUD 연결 |
| 12-16 | `8d5f66f` | 배포 대상 정리, Gemini 모델 순환 |
| 12-17 | `0e20a3f` | 세션 유지, 정사각형 PWA 아이콘 |
| 12-17 | `0bc53fa` | 런처 아이콘 광학 중앙 정렬 |
| 12-17 | `8ac6d7a` | 관동 지역 매칭 확장, 수집·API 예산 도입 |
| 12-18 | `5b95e6b` | Actions 시크릿 누락 대응 |
| 12-18 | `26bdfa4` | 존재하지 않는 `crawl_sources.etag` 조회 제거 |
| 12-18 | `06b23fb` | J-Grants 수집 URL을 robots 허용 경로로 변경 |
| 12-18 | `535e6d4` | J-Grants 초당 10회 상한을 모든 공식 사이트에 적용 |
| 12-18 | `4043a6e` | 채용 카드, 카드별 자격 프로필, 레이아웃·FAB 수정 |
| 12-18 | `90efcb4` | 관동 2차 도시 확장, 기존 데이터 재사용 우선 |
| 12-28 | `44ada23` | 저부담 채용 수집 파이프라인(ATS, JSON-LD) |
| 12-28 | `c100396` | 채용 전용 화면과 일일 수집 스케줄러 |

### 3.4 채용 기능 확장 과정

채용 기능은 `09_grantdeckjapan_update for cursor.md`를 기준으로 진행했습니다.

1. **현황 분석:** 기존 코드와 요구사항의 충돌을 먼저 확인했습니다.
2. **결정:** 공유 수집 테이블을 바꾸지 않고 전용 테이블을 만들기로 했고, 60초 이상 간격과 채용 전용 화면을 확정했습니다.
3. **문서 개정:** 결정 사항과 비영리 저부담 정책을 요구사항 문서에 반영했습니다.
4. **DB와 ATS 수집기:** 마이그레이션, 모델, Greenhouse·Lever 수집기를 구현했습니다.
5. **JSON-LD 수집기:** 기업 채용 페이지의 구조화 데이터를 수집하도록 확장했습니다.
6. **화면과 스케줄러:** 채용 전용 화면과 하루 1회 자동 실행을 추가했습니다.

---

## 4. 기술 스택과 아키텍처

### 4.1 기술 스택

| 영역 | 기술 |
| --- | --- |
| 프레임워크 | Next.js 16.5 (App Router), React 19.3, TypeScript |
| 스타일 | Tailwind CSS 4 |
| 모션·UI | Framer Motion, Lucide, dnd-kit, canvas-confetti |
| 상태 | Zustand 5 |
| 검증 | Zod 4 |
| DB·인증 | Supabase (`@supabase/supabase-js`, ORM 없음) |
| AI | Google Gemini (`@google/genai`) |
| 이미지 | Unsplash |
| PWA | Serwist |
| 수집 | Python, httpx, PyMuPDF, supabase-py |
| 스케줄 | GitHub Actions, pg_cron |
| 배포 | Vercel (`hnd1` 도쿄 리전) |
| 테스트 | Playwright, Python unittest |

### 4.2 전체 구조

```text
[사용자 브라우저 / PWA]
  AppShell ── Zustand ScreenId 상태머신
    ├─ 레이아웃: mobile_portrait | mobile_landscape | desktop
    ├─ HUD: TopHud, FloatingMenu
    └─ 화면 컴포넌트
          │
          ▼
[Next.js Route Handlers]
  /api/quest  /api/jobs  /api/areas  /api/photo
  /api/passport  /api/passport/tear  /api/vault  /api/auth/sync-profile
          │
          ▼
[Supabase · Japan Quest Hub]
  공유 테이블 + GrantDeck 전용 테이블
          ▲
          │
[GitHub Actions · Python 봇]
  grantdeck-bot (보조금)   jobs-bot (채용)   unsplash harvester (사진)
          ▲
          │ 저속·직렬 요청
[공식 기관 사이트 · 공개 ATS API · 기업 채용 페이지 · Unsplash]
```

### 4.3 폴더 구조

```text
src/
  app/            페이지, API 라우트, 전역 CSS
  components/     기능별 화면과 HUD
  layouts/        세 가지 레이아웃(표현 전용)
  hooks/          레이아웃 판별, i18n, 카드 순서, 채용 데이터
  lib/            도메인 로직과 서비스 헬퍼
  store/          Zustand 전역 상태
  i18n/           ja.json, en.json, ko.json
bots/
  grantdeck-bot/  보조금 수집기
  jobs-bot/       채용 수집기
scripts/          i18n 검사, 아이콘 생성, Unsplash 수집기
supabase/migrations/
.github/workflows/
e2e/              Playwright 테스트
docs/             기획·설계 문서
public/           PWA 아이콘, 인트로, manifest
```

---

## 5. 화면과 사용자 흐름

### 5.1 화면 상태머신

URL 라우팅 대신 단일 페이지에서 `ScreenId` 상태로 화면을 전환합니다. 상태는 `src/store/useAppStore.ts`, 전환은 `src/components/AppShell.tsx`가 담당합니다.

```text
intro ──(6초 | Skip)──> lobby
                          │
                          ├─ login | signup | guestGate
                          │
                          └─ eligibilityFlip
                               ├─ 보조금: readinessDial → aiLoading → swipeDeck
                               │          → grantReport → grantPassport
                               └─ 채용:   jobs (목록 · 필터 · 상세)

플로팅 메뉴: myInfoGate → myInfo | myPage | grantPassport | badges
             systemStatus | animationLab
```

### 5.2 화면 목록

| ScreenId | 기능 |
| --- | --- |
| `intro` | 인트로 영상, 사운드 기본 꺼짐, 영문 `Skip` |
| `lobby` | 카드 지갑, 드래그로 순서 변경 및 초기화 |
| `login`, `signup` | 이메일·전화 ID·Google 로그인 |
| `guestGate` | 닉네임만으로 게스트 진입 |
| `eligibilityFlip` | 카드별 3D 플립 질문, AI 카드는 목적 선택 선행 |
| `readinessDial` | 준비도 다이얼, 마감·지역 필터 |
| `aiLoading` | 매칭 진행 화면 |
| `swipeDeck` | 매칭 결과 스와이프와 저장 |
| `grantReport` | 원문 근거, 체크리스트, 티켓 찢기 |
| `jobs` | 채용 공고 목록, 필터, 상세, 공식 사이트 지원 |
| `myInfoGate`, `myInfo` | 회원 전용 개인 정보 금고 |
| `myPage` | 계정 정보와 닉네임 |
| `grantPassport`, `badges` | 여권, 뱃지, XP |
| `systemStatus` | 보조금 수집 현황 |
| `animationLab` | 모션 개별 확인 |

### 5.3 로비 카드

| 순서 | ID | 내용 |
| --- | --- | --- |
| 1 | `gacha` | AI 추천. 구인·구직·사업자 중 목적 선택 |
| 2 | `jobs` | 채용·구인 정보 |
| 3 | `startup` | 창업 보조금 |
| 4 | `it_dx` | IT·DX 보조금 |
| 5 | `foreigner` | 외국인·해외 법인 지원 |
| 6 | `contest` | 공모전·피치 |
| 7 | `employment` | 고용·인재 조성금 |

데스크톱 카드 정렬은 dnd-kit, 모바일은 Framer Motion `Reorder`를 사용합니다. `sanitizeCardOrder`는 카드 구성이 바뀌어도 저장된 순서를 복구합니다.

### 5.4 카드별 자격 프로필

`src/lib/eligibility/profilesByCategory.ts`가 카드와 AI 목적에 따라 서로 다른 플립 질문을 제공합니다.

- AI 카드에서 구인 또는 구직을 고르면 채용 경로로, 사업자를 고르면 보조금 경로로 이동합니다.
- 화면을 `elig-${category}-${intent}` 키로 다시 마운트해 이전 카드의 상태가 남지 않게 합니다.
- `beginQuestFlow`는 새 탐색을 시작할 때 AI 목적을 초기화합니다.

### 5.5 HUD 규칙

| 화면 | 사운드 | Skip | 로그아웃 | 플로팅 메뉴 |
| --- | --- | --- | --- | --- |
| 인트로 | 좌상단, 기본 꺼짐 | 우하단 영문 `Skip` | 없음 | 없음 |
| 로그인·회원가입 | 없음 | 없음 | 없음 | 없음 |
| 그 외 화면 | 없음 | 없음 | 우상단 | 표시 |

---

## 6. 디자인 시스템

콘셉트는 **Sunlit Editorial & Tactile Stationery**입니다. 햇살 아래 서류와 도장을 다루는 듯한 차분한 느낌을 지향합니다.

| 토큰 | CSS 변수 | 값 |
| --- | --- | --- |
| 배경 | `--canvas` | `#FAF7F2` |
| 아이보리 | `--sunlit-ivory` | `#FFF6E8` |
| 민트 | `--mint-trust` | `#ECFDF5` |
| 표면 | `--pure-surface` | `#FFFFFF` |
| 본문 | `--primary-ink` | `#1E293B` |
| 보조 본문 | `--muted-ink` | `#64748B` |
| 주요 액션 | `--trust-emerald` | `#0D9488` |
| 강조 | `--stamp-gold` | `#D97706` |

- **폰트:** Plus Jakarta Sans, Noto Sans JP, 한국어 Pretendard 폴백
- **모션:** `paperSpring`(320/28), `stampSpring`(340/26), 마이크로 피드백 0.18초, 보상 연출 0.5~2.0초
- **접근성:** 터치 영역 44px 이상, `prefers-reduced-motion` 존중
- **모션 관리:** 20개 시그니처 모션을 `docs/motion_coverage_matrix.md`로 추적하고 Animation Lab에서 확인합니다.

---

## 7. 다국어와 레이아웃

### 7.1 다국어

- 기본 언어는 일본어이며 `ja → en → ko → ja` 순서로 즉시 전환됩니다.
- 언어 버튼에는 다음에 전환될 언어가 표시됩니다.
- `src/i18n/`의 세 JSON 파일은 각각 314개 키를 가지며 `npm run check:i18n`으로 키 일치를 검사합니다.
- 금액과 날짜는 `Intl`로 언어에 맞게 표시하고, 날짜는 JST 기준입니다.

### 7.2 세 가지 레이아웃

| 조건 | 레이아웃 | 구성 |
| --- | --- | --- |
| 너비 700px 미만 또는 세로형 | `mobile_portrait` | 최대 430px 단일 열 |
| 너비 700~1099px이고 가로형 | `mobile_landscape` | 미리보기 40% + 본문 60% |
| 너비 1100px 이상 | `desktop` | 좌측 사이드바 + 본문 |

- 서버 렌더링은 `mobile_portrait`로 시작해 hydration 불일치를 피합니다.
- 사용자가 수동으로 레이아웃을 골라도 현재 화면 크기에 맞지 않으면 적용하지 않습니다.
- 레이아웃 파일은 표현만 담당하고, 로직은 `hooks`, `lib`, `store`에 둡니다.

---

## 8. 인증, 세션, 게이미피케이션

### 8.1 인증과 세션

| 항목 | 구현 |
| --- | --- |
| 사용자 유형 | `none`, `guest`, `member` |
| 로그인 수단 | 이메일, 전화 ID, Google OAuth |
| 전화 ID | SMS 인증 없이 ID로만 사용하며 내부적으로 합성 이메일로 변환 |
| 게스트 | 닉네임 입력, DB상 72시간 만료 |
| 프로필 동기화 | `/api/auth/sync-profile`이 `app_users`에 `origin_app='grantdeck'`으로 저장 |
| 화면 세션 | `sessionStorage`에 탭 수명 동안 유지 |
| 자격 성향 | `localStorage`의 `grantdeck.profile_traits`에 저장 |

My Info는 회원만 접근하며 비밀번호 재확인 화면을 거칩니다. 게스트가 접근하면 잠금 안내 모달이 표시됩니다. My Page는 계정 설정 화면으로 분리되어 있습니다.

### 8.2 게이미피케이션

- 리포트에서 티켓을 찢으면 여권에 기록되고 XP를 받습니다.
- 레벨은 XP 500마다 1씩 오릅니다.
- 서버 XP 지급은 `award_user_xp` RPC가 처리합니다.
- 뱃지: `Grant Pioneer`, `Neat Organizer`(카드 재정렬 3회), `Curious Founder`(메뉴 5회), `Grant Seeker`(가챠)
- 여권 항목마다 준비 체크리스트가 있습니다.
- My Info에서 마감 알림 시점(D-7, D-3, D-1, 3시간 전)을 설정할 수 있습니다.

---

## 9. 데이터베이스

### 9.1 테이블 소유권

| 구분 | 대상 | 규칙 |
| --- | --- | --- |
| 공유 | `tokyo_areas`, `app_users`, `crawl_sources`, `crawl_logs`, `unsplash_photo_cache`, `award_user_xp` | 읽기와 신중한 쓰기, 파괴적 변경 금지 |
| GrantDeck 보조금 | `grants`, `grant_revisions`, `user_grant_passports`, `user_my_info_vault` | 자체 관리 |
| GrantDeck 채용 | `job_crawl_sources`, `jobs`, `job_crawl_logs` | 자체 관리 |
| 타 앱 | `events`, `saved_routes`, `drops`, `drop_user_reports`, `user_drop_passports` | 접근·변경 금지 |

### 9.2 주요 테이블

| 테이블 | 역할 | 주요 컬럼 |
| --- | --- | --- |
| `app_users` | 공유 사용자 | `nickname`, `is_guest`, `expires_at`, `xp_total`, `level`, `badges`, `profile_traits`, `origin_app` |
| `tokyo_areas` | 지역 마스터 | `code`, `prefecture_code`, `name_ja/en/ko`, `picker_visible` |
| `crawl_sources` | 공유 수집 소스 | `source_key`, `target_url`, `target_apps`, `next_crawl_at`, `fail_count_day` |
| `crawl_logs` | 공유 수집 로그 | `status`, `fetched_count`, `inserted_count`, `target_app` |
| `grants` | 보조금 | 3개 언어 제목·요약, `category_key`, `max_amount_jpy`, `application_deadline_at`, `topic_keys`, `etag` |
| `grant_revisions` | 보조금 변경 이력 | `change_type`, 이전·이후 상태와 마감일 |
| `user_grant_passports` | 사용자 여권 | `user_id`, `grant_id`, `xp_awarded`, `checklist` |
| `user_my_info_vault` | 개인 정보 금고 | `user_id`, `app_name`, `founder_bio`, `corporate_info`, `resume_docs` |
| `unsplash_photo_cache` | 사진 캐시 | `query_key`, `regular_url`, `photographer_name`, `avg_color` |
| `job_crawl_sources` | 채용 수집 소스 | `source_type`, `target_identifier`, `assume_japan`, `next_crawl_at`, `crawl_cursor` |
| `jobs` | 정규화된 채용 공고 | `prefecture`, `city`, `salary_type`, `employment_type`, `apply_url`, `valid_through` |
| `job_crawl_logs` | 채용 수집 로그 겸 요청 예산 장부 | `status`, `request_count`, `jobs_upserted`, `jobs_deactivated` |

### 9.3 마이그레이션 원칙

- 추가형 변경만 사용하고 `IF NOT EXISTS`로 재실행에 대비합니다.
- 모든 테이블에 RLS를 켭니다.
- 공개 카탈로그는 읽기만 허용하고, 쓰기는 `service_role`만 수행합니다.
- 채용 테이블은 활성 `jobs`만 공개 조회할 수 있고, 소스와 로그는 외부에 공개하지 않습니다.
- 종료된 보조금은 pg_cron 작업 `cleanup-closed-grants-7days`가 매일 정리합니다.
- 마이그레이션은 파일로 먼저 작성하고 확인 후 공유 DB에 적용합니다.

---

## 10. API

| 경로 | 메서드 | 역할 | 제한(분당/IP) |
| --- | --- | --- | --- |
| `/api/quest` | POST | 보조금 매칭과 Gemini 재정렬 | 20 |
| `/api/jobs` | GET | 채용 공고 조회와 필터 | 60 |
| `/api/areas` | GET | 관동 지역 목록 | 60 |
| `/api/photo` | GET, POST | 사진 조회 | 60 |
| `/api/passport` | GET, DELETE | 여권 조회·삭제 | 60 / 30 |
| `/api/passport/tear` | POST | 여권 기록과 XP 지급 | 30 |
| `/api/vault` | GET, PUT, DELETE | 개인 정보 금고 | 60 / 40 / 20 |
| `/api/auth/sync-profile` | POST | 사용자 프로필 동기화 | 40 |

공통 패턴은 다음과 같습니다.

- 입력은 Zod 또는 허용 목록으로 검증합니다.
- 응답에 `mode`(`live`, `mock`, `gemini`, `local-fallback`)를 포함합니다.
- 키가 없으면 목 데이터로 대체해 화면이 멈추지 않게 합니다.
- 요청 제한은 인스턴스 메모리 기반입니다.

### 10.1 보조금 매칭

`src/lib/grants/questMatch.ts`가 카테고리, 준비도, 마감, 지역, 외국인 지원 여부, 토픽으로 점수를 매겨 상위 12건을 고릅니다. Gemini가 응답하면 그 순서로 재정렬합니다. 결과가 없으면 범위를 넓히거나 목 데이터를 사용합니다.

### 10.2 채용 조회

`/api/jobs`는 도도부현, 고용 형태, 급여 유형, 원격 여부로 필터링하고 20건씩 반환합니다. 만료된 공고는 제외하며 결과를 5분간 캐시합니다. DB가 연결된 상태에서 공고가 없으면 빈 목록을 그대로 반환하고, 목 공고는 DB 설정이 없을 때만 사용합니다.

---

## 11. 보조금 수집 파이프라인

위치: `bots/grantdeck-bot/`

### 11.1 구성

| 파일 | 역할 |
| --- | --- |
| `crawl_policy.py` | 간격, 배치 크기, 실패 예산 |
| `polite_fetch.py` | 요청 간격 제어 |
| `compliance.py` | robots.txt 확인과 요청 헤더 |
| `deduplicator.py` | URL·제목 중복 제거 |
| `pdf_extractor.py` | 공고문 PDF에서 자격·기간·금액 추출 |
| `listing_ingest.py` | 수집 대상 선점 후 보조금 저장 |
| `status_poller.py` | 기존 공고 상태 변화 감지 |
| `seed_sources_and_grants.py` | 전국 단위 소스와 기준 데이터 |
| `seed_kanto_sources.py` | 관동 1·2차 소스 등록 |
| `kanto_coverage_report.py` | 도시·토픽별 공백 분석 |

### 11.2 수집 정책

| 항목 | 값 |
| --- | --- |
| 공통 상한 | 초당 10회 이하(J-Grants 기준을 모든 호스트에 적용) |
| 실제 간격 | 요청 사이 60초 이상, 최대 90초 무작위 지연 |
| 1회 배치 | 소스 1개, 목록 4페이지, 신규 3건 이하 |
| 상태 확인 | 하루 12건 이하 |
| 재수집 주기 | 같은 소스 24~36시간 이후 |
| 실패 재시도 | UTC 하루 6회 이하, 1시간 이상 간격 |

### 11.3 지역 확장

1차로 도쿄·가나가와·치바·사이타마와 주요 도시를 등록하고, 2차로 11개 도시를 추가했습니다. 새 소스를 추가하기 전에 상위 지역이나 전국 데이터가 이미 해당 토픽을 다루는지 확인해 불필요한 수집을 줄였습니다.

---

## 12. 채용 수집 파이프라인

위치: `bots/jobs-bot/`

### 12.1 운영 원칙

- **링크 연결 전용:** 앱 안에서 이력서를 받지 않고 원본 채용 페이지로 연결합니다.
- **수집 대상 한정:** 공개 ATS API와 기업 공식 채용 페이지의 JSON-LD만 사용합니다.
- **대형 포털 제외:** 리크나비, 마이나비, doda, Indeed, LinkedIn 등은 코드에서 차단합니다.
- **저장 최소화:** 본문은 최대 400자 발췌만 저장합니다.
- **우회 금지:** 프록시나 IP 교체를 사용하지 않습니다.

### 12.2 구성

| 파일 | 역할 |
| --- | --- |
| `policy.py` | 완화할 수 없는 수집 제한 |
| `fetcher.py` | 직렬 요청, robots 확인, 조건부 요청 |
| `normalize.py` | 일본어 정규화, 지역·급여·고용 형태 파싱 |
| `ats.py` | Greenhouse, Lever 어댑터 |
| `jsonld.py` | JobPosting JSON-LD와 sitemap 파싱 |
| `jsonld_crawl.py` | 커서 기반 순환 수집 |
| `store.py` | Supabase 저장소와 메모리 저장소 |
| `summarizer.py` | 선택형 요약 인터페이스(기본 꺼짐) |
| `run_ats.py`, `run_jobs.py` | 실행 진입점 |
| `Dockerfile` | 도쿄 리전 등 별도 배포용 컨테이너 |

### 12.3 저부담 정책

| 항목 | 기본값 | 한계 |
| --- | --- | --- |
| 요청 간격 | 60초 + 30~90초 무작위 지연 | 60초 미만 불가 |
| 실행당 소스 | 2개 | 최대 4개 |
| 24시간 요청 수 | 12회 | 최대 24회 |
| 소스별 주기 | 24시간 | 24시간 미만 불가(DB 제약 포함) |
| 소스별 실패 | 하루 3회, 1시간·2시간 후 다음 날 | 최대 3회 |
| JSON-LD 공고 페이지 | 방문당 3개 | 최대 5개 |
| JSON-LD 목록 재확인 | 7일 | 고정 |
| JSON-LD 공고 재방문 | 14일 | 고정 |

추가 보호 장치:

- `robots.txt` 요청도 간격과 예산에 포함합니다.
- `robots.txt`가 404/410일 때만 제한 없음으로 보고, 그 외 오류는 수집을 중단합니다.
- `Crawl-delay`가 더 길면 그 값을 따릅니다.
- 429/503이면 `Retry-After`를 따르고 실행을 멈추며 이후 실행도 대기합니다.
- 401/403/404/410 또는 robots 거부 시 해당 소스를 7일간 쉽니다.
- 리다이렉트를 자동으로 따라가지 않습니다.
- `ETag`, `Last-Modified` 조건부 요청으로 변경이 없으면 본문을 받지 않습니다.
- 소스를 원자적으로 선점해 중복 실행을 막습니다.
- 비영리 앱임을 밝히는 `User-Agent`를 사용합니다.

### 12.4 정규화

| 항목 | 처리 |
| --- | --- |
| 문자 | NFKC 정규화, HTML 제거 |
| 지역 | 47개 도도부현 코드와 시구정촌 분리 |
| 일본 공고 판별 | 근무지, 오피스, 국가 코드, 메타데이터만 사용. 본문 지명은 사용하지 않음 |
| 급여 | 연봉·월급·일급·시급 구분, `万`·`千`·`億` 환산, 수당 문구 제외 |
| 고용 형태 | `full_time`, `contract`, `part_time`, `intern`, `other` |
| 중복 제거 | `(source_type, external_id)`와 `canonical_url`. 추적 파라미터만 제거 |
| 변경 감지 | `content_hash`가 바뀐 공고만 갱신 |
| 만료 | ATS는 정상 수집 후 사라진 공고, JSON-LD는 404/410 또는 마감일 경과 시 비활성화 |
| 보관 | 비활성 공고와 로그는 30일 후 삭제 |

### 12.5 채용 화면

- 진입점은 로비 채용 카드와 AI 카드의 구인·구직 경로입니다.
- 모바일은 목록과 상세를 전환하고, 데스크톱은 두 영역을 나란히 표시합니다.
- 지원 링크는 `https`만 허용하고 `target="_blank" rel="noopener noreferrer"`로 엽니다.
- 로딩, 빈 목록, 필터 결과 없음, 오류 상태를 각각 제공합니다.

---

## 13. 외부 서비스 연동

### 13.1 Unsplash

- 조회 순서는 메모리 캐시 → `unsplash_photo_cache` → Unsplash API입니다.
- 이미지는 재호스팅하지 않고 `images.unsplash.com` 주소를 사용합니다.
- `Photo by [Name] on Unsplash` 출처와 UTM 파라미터를 표시합니다.
- API 호출은 롤링 1시간당 45회 이하입니다.
- 키가 없거나 한도에 도달하면 그라데이션 대체 이미지를 보여줍니다.
- `scripts/unsplash_staggered_harvester.py`가 2시간마다 약 6개 키워드를 채웁니다.

### 13.2 Gemini

- `/api/quest`에서 보조금 순위를 재정렬하는 선택 기능입니다.
- 여러 모델을 순환하며 실패하면 다음 모델로 순차 전환합니다.
- 모두 실패하면 로컬 매칭 결과를 사용합니다.

---

## 14. 배포와 운영

### 14.1 환경 변수

| 변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 주소 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 공개 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | 서버·봇 전용 쓰기 키 |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODELS` | Gemini 설정 |
| `UNSPLASH_ACCESS_KEY` | Unsplash 키 |

### 14.2 스케줄

| 워크플로 | cron(UTC) | 역할 |
| --- | --- | --- |
| `grantdeck_kanto_ingest.yml` | `20 * * * *` | 보조금 수집 |
| `grantdeck_status_poller.yml` | `15 2 * * *` | 보조금 상태 확인 |
| `unsplash_harvester.yml` | `0 */2 * * *` | 사진 캐시 수집 |
| `grantdeck_jobs_ingest.yml` | `45 19 * * *` | 채용 수집(매일 04:45 JST) |

GitHub Actions 시크릿은 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UNSPLASH_ACCESS_KEY`입니다. 시크릿이 없으면 워크플로는 경고만 남기고 건너뜁니다.

### 14.3 배포 절차

1. `npm run check:i18n`, `npm run build`, 관련 테스트를 실행합니다.
2. 확인한 GitHub ID와 이메일을 환경 변수로 지정해 커밋합니다.
3. 해당 계정 권한으로 `main`에 푸시합니다.
4. Vercel이 자동 배포하며, 커밋 상태와 서비스 응답을 확인합니다.

여러 GitHub 계정을 쓰는 환경에서는 활성 `gh` 계정이 저장소 소유자와 다를 수 있습니다. 이때는 전역 설정을 바꾸지 않고 해당 푸시에만 소유자 계정 인증을 사용합니다.

### 14.4 PWA

- `public/manifest.json`과 Serwist 서비스 워커를 사용합니다.
- 서비스 워커는 프로덕션 빌드에서만 생성됩니다.
- 앱 아이콘은 `scripts/generate-app-icons.py`로 만듭니다.

---

## 15. 테스트와 품질 관리

| 검사 | 명령 | 범위 |
| --- | --- | --- |
| 다국어 키 | `npm run check:i18n` | 세 언어 키 일치 |
| 타입·빌드 | `npx tsc --noEmit`, `npm run build` | 타입과 프로덕션 빌드 |
| 린트 | `npm run lint` | 코드 규칙 |
| E2E | `npm run test:e2e` | 390×780, 760×450, 1160×760 |
| 채용 수집기 | `python -m unittest discover -s bots/jobs-bot/tests` | 오프라인 28개 테스트 |

- 채용 E2E는 API 응답을 가로채 실제 데이터와 무관하게 목록, 필터, 빈 상태, 오류를 검증합니다.
- 수집기는 메모리 저장소와 가짜 HTTP 전송으로 외부 요청 없이 검증합니다.
- 실제 소스 확인은 제한 간격을 지킨 채 소수 소스에만 수행합니다.

---

## 16. 시행착오와 교훈

### 16.1 화면

| 문제 | 원인 | 해결 |
| --- | --- | --- |
| 좁은 화면에서 레이아웃 깨짐 | 수동 레이아웃 설정이 우선 적용됨 | 700px 미만은 세로 레이아웃 강제 |
| 플로팅 메뉴 클릭 불가 | overflow 컨테이너 안에 배치 | 셸 바깥 형제로 이동 |
| 게스트 화면에서 이동 불가 | 플로팅 메뉴 숨김 | 게스트 화면에서도 표시 |
| 두 번째 진입 시 이전 자격 메뉴 노출 | 상태 초기화 누락과 별도 모달 분기 | 시작 시 초기화, 재마운트 키, 단일 진입 경로 |
| 모든 카드가 같은 질문 | 공통 프로필 재사용 | 카드별 프로필 정의 |
| 새 화면이 중간부터 보임 | 이전 화면 스크롤 유지 | 진입 시 맨 위로 이동 |
| 고정 상세 패널의 버튼이 가려짐 | 패널이 화면보다 김 | 최대 높이와 내부 스크롤 적용 |

### 16.2 데이터와 수집

| 문제 | 원인 | 해결 |
| --- | --- | --- |
| Actions 반복 실패 | 시크릿 누락 | 시크릿 등록, 누락 시 경고 후 건너뛰기 |
| 수집 쿼리 오류 | 없는 컬럼 조회 | 실제 스키마 확인 후 쿼리 작성 |
| J-Grants 수집 차단 | robots 금지 경로 | 허용 경로 사용, 거부 시 실패 예산 소모 안 함 |
| 일부 요청이 제한 우회 | 상태 확인기가 별도 HTTP 사용 | 공통 fetcher로 통합 |
| 기존 fetcher를 채용에 재사용 불가 | 응답 잘림, 자동 리다이렉트, robots 오류 시 허용 | 채용 전용 fetcher 분리 |
| 수당을 급여로 인식 | `月額` 같은 일반 표현 | 급여 표현 한정, 수당 문맥 제외 |
| 가짜 마감일 | 플랫폼이 수년 뒤 날짜를 자동 생성 | 2년 넘는 마감일은 무시 |
| 범위 밖 페이지 요청 오류 | PostgREST `PGRST103` | 빈 결과로 처리 |

### 16.3 운영

| 문제 | 교훈 |
| --- | --- |
| 배포 계정이 어긋남 | GitHub, Vercel, Supabase 계정을 프로젝트 시작 시 문서화 |
| Supabase MCP가 다른 조직에 연결됨 | 마이그레이션 전에 연결된 조직과 프로젝트 확인 |
| `gh` 활성 계정이 달라 푸시 거부 | 푸시 시 저장소 소유자 계정 사용 |
| E2E 첫 실행 시간 초과 | 개발 서버 첫 컴파일 지연을 고려 |

---

## 17. 현재 상태와 남은 과제

### 17.1 데이터 현황 (2026-12-28)

| 항목 | 수량 |
| --- | --- |
| 보조금(`grants`) | 8 |
| 보조금 변경 이력 | 10 |
| 보조금 수집 소스 | 22 |
| 보조금 수집 로그 | 48 |
| 활성 채용 공고 | 127 |
| 채용 수집 소스 | 8 |
| Unsplash 캐시 | 12 |
| 지역 마스터 | 145 |

### 17.2 남은 과제

**보안**

1. 개인 데이터 API(`/api/vault`, `/api/passport`, `/api/auth/sync-profile`)가 요청에 담긴 사용자 ID를 그대로 신뢰합니다. 서버에서 로그인 세션을 검증하고 그 세션의 사용자 ID를 사용해야 합니다.
2. 로그인 실패 시 목 사용자로 진행하는 폴백이 운영 환경에도 남아 있습니다. 개발 환경에서만 허용해야 합니다.
3. My Info 비밀번호 재확인이 실제 비밀번호를 검증하지 않습니다. Supabase 재인증으로 바꿔야 합니다.

**데이터**

4. 보조금 수집 로그 48건 중 44건이 `jgrants_portal:robots_disallow`입니다. J-Grants 수집 경로를 다시 점검해야 합니다.
5. 보조금 데이터가 8건으로 적어 목 데이터 의존도가 높습니다.
6. 채용 샘플 소스 8곳 중 일부는 실제 수집으로 확인하지 않았습니다.
7. 많은 채용 공고에 급여 정보가 없습니다.

**기능**

8. 리포트의 공식 링크가 J-Grants 포털로 고정되어 있어 공고별 원문 링크로 바꿔야 합니다.
9. Gemini 기본 모델 목록에 지원이 종료된 모델이 포함되어 있습니다.
10. 채용 프로필에서 고른 근무 형태가 아직 목록 정렬에 반영되지 않습니다.
11. 관제 화면은 보조금 수집만 보여줍니다.
12. `GachaModal`은 현재 진입 경로가 없습니다.
13. 레이아웃이 바뀌면 화면 내부 상태가 초기화됩니다.
14. 요청 제한과 캐시가 인스턴스 메모리에 있어 서버리스 환경에서는 공유되지 않습니다.
15. 기존 코드에 일부 린트 오류가 남아 있습니다.

**법적 검토**

16. 채용 정보 링크 서비스는 운영 전에 관련 법률 검토를 받는 것이 좋습니다.

---

## 18. 다음 프로젝트를 위한 가이드

### 18.1 재사용할 것과 새로 설계할 것

| 재사용 권장 | 프로젝트마다 새로 설계 |
| --- | --- |
| 공유 DB 소유권 규칙 | 도메인 데이터 모델 |
| 화면 상태머신과 AppShell | 화면 구성과 사용자 흐름 |
| 세 가지 레이아웃 판별 | 비주얼 콘셉트와 모션 성격 |
| HUD와 플로팅 메뉴 규칙 | 카드와 질문 내용 |
| 다국어 구조와 키 검사 | 수집 소스와 파서 |
| 저부담 수집기 구조 | 수집 주기와 보관 기간 |
| 목 우선 개발과 단계별 확인 | 인증 방식과 보안 요구 수준 |

### 18.2 권장 진행 순서

1. **기획:** 목적, 사용자, 운영 성격, 데이터 출처를 정합니다.
2. **계정 확정:** GitHub, Vercel, Supabase 계정을 기록합니다.
3. **규칙 등록:** `AGENTS.md`와 프로젝트 규칙에 불변 원칙을 적습니다.
4. **골격:** 상태머신, 레이아웃, 다국어, HUD를 만듭니다.
5. **목 화면:** 목 데이터로 핵심 흐름을 완성하고 세 화면 크기에서 확인합니다.
6. **DB:** 자체 테이블을 설계하고 확인 후 적용합니다.
7. **인증:** 처음부터 서버 측 세션 검증을 적용합니다.
8. **수집기:** 오프라인 테스트와 함께 만들고 소수 소스로 실제 확인합니다.
9. **배포:** 환경 변수와 시크릿을 등록하고 배포합니다.
10. **운영 점검:** 수집 로그와 데이터 증가량을 주기적으로 확인합니다.

### 18.3 수집기 설계 체크리스트

- [ ] 수집이 허용된 출처인지 확인
- [ ] robots.txt 확인, 오류 시 수집 중단
- [ ] 모든 요청을 하나의 간격 제어기로 통과
- [ ] 환경 변수로 완화할 수 없는 상한·하한
- [ ] 실행 간에도 유지되는 일일 요청 예산
- [ ] 조건부 요청과 변경 감지
- [ ] 실패 시 점증 대기, 차단 시 장기 휴식
- [ ] 실패나 비정상 응답에서 기존 데이터 보존
- [ ] 필요한 필드만 저장하고 보관 기간 설정
- [ ] 오프라인 테스트와 dry-run 제공
- [ ] 스케줄 중복 실행 방지

### 18.4 출시 전 체크리스트

- [ ] 다국어 키 일치
- [ ] 프로덕션 빌드 성공
- [ ] 세 화면 크기 E2E 통과
- [ ] 개인 데이터 API의 서버 측 인증
- [ ] 운영 환경에서 목 인증 폴백 비활성화
- [ ] RLS와 권한 확인
- [ ] 시크릿이 저장소에 포함되지 않음
- [ ] 스케줄 작업 1회 이상 성공
- [ ] 수집 로그에 반복 실패가 없음
- [ ] 빈 상태와 오류 상태 확인

### 18.5 AI 에이전트와 협업하는 방법

- 요구사항을 단계와 확인 지점이 있는 문서로 제공합니다.
- 구현 전에 현황 분석과 충돌 사항을 먼저 보고받습니다.
- 결정한 내용은 요구사항 문서와 에이전트 규칙에 다시 기록합니다.
- 공유 DB 변경, 커밋, 배포는 명시적으로 승인합니다.
- 각 단계마다 실제 화면이나 실행 결과로 검증합니다.

---

## 19. 부록

### 19.1 주요 명령

```bash
npm install
npm run dev
npm run build
npm run check:i18n
npm run test:e2e

python -m unittest discover -s bots/jobs-bot/tests
python bots/jobs-bot/run_jobs.py --dry-run
python bots/jobs-bot/run_jobs.py
```

### 19.2 관련 문서

| 문서 | 내용 |
| --- | --- |
| `AGENTS.md` | 에이전트용 핵심 규칙 |
| `.cursor/rules/grantdeck-standards.mdc` | 프로젝트 표준 |
| `README.md` | 설치와 배포 |
| `docs/01` ~ `docs/06` | 초기 기획과 디자인 |
| `docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md` | DropWallet 인계 가이드 |
| `docs/08_Universal_App_Development_Standard.md` | 범용 앱 개발 표준 |
| `docs/09_grantdeckjapan_update for cursor.md` | 채용 파이프라인 요구사항 |
| `docs/screen_flow.md`, `docs/motion_coverage_matrix.md` | 화면 흐름과 모션 목록 |
| `bots/grantdeck-bot/README.md`, `bots/jobs-bot/README.md` | 수집기 사용법 |

`docs/07`과 `docs/08`은 채용 파이프라인 추가 전에 작성되었으므로, 최신 상태는 이 문서를 기준으로 합니다.
