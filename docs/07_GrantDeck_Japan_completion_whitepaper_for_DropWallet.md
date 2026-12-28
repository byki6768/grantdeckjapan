# GrantDeck Japan 개발 완료 백서  
## DropWallet Japan 공유 허브 · UI/UX 시행착오 방지 가이드

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md` |
| **대상 독자** | `dropwalletjapan` 설계·구현·에이전트 개발자 |
| **허브** | Japan Quest Hub · Supabase `pickngojapan` (`tkbgiirndrzozjyhszmg`) |
| **GrantDeck 프로덕션** | https://grantdeckjapan.vercel.app · GitHub `byki6768/grantdeckjapan` |
| **문서 기준일** | 2026-12-18 |
| **관련 선행 문서** | `docs/01_Japan_Quest_Hub_whitepaper_v1_0.md`, `AGENTS.md`, `docs/screen_flow.md` |

---

## 0. 이 백서의 목적 (필독)

이 문서는 GrantDeck Japan의 **“무엇을 만들었는지”**보다, DropWallet Japan을 같은 Supabase 허브에서 만들 때:

1. **절대 깨뜨리면 안 되는 공유 자산**을 한눈에 고정하고,
2. GrantDeck에서 이미 겪은 **레이아웃·FAB·자격 플립·로비 카드·수집 정책**의 시행착오를 반복하지 않으며,
3. **재사용해도 되는 표준**과 **앱마다 달라야 하는 영역**을 명확히 가르기 위해 작성했습니다.

> DropWallet은 GrantDeck의 화면을 복붙하는 프로젝트가 아닙니다.  
> **허브 규칙 + HUD/i18n/레이아웃 계약 + 수집 예의**는 공유하고,  
> **바이브·도메인 테이블·카드 덱·플립 질문·지도/드롭 UX**는 독립 제품으로 설계하십시오.

---

## 1. Executive Summary — 완료 상태 한 줄 요약

| 영역 | 상태 | DropWallet에 주는 의미 |
| --- | --- | --- |
| 화면 상태머신·핵심 퀘스트 루프 | **완료(상용 PWA)** | 동일 SPA 패턴 재사용 가능 |
| 3분리 레이아웃 + SSR 안전 | **완료(교훈 다수)** | 그대로 이식하되 함정 목록 준수 |
| 공유 Hub CRUD / SSO / XP | **동작·가드 문서화** | `drops*`만 소유, 타 앱 테이블 금지 |
| Unsplash 캐시·봇 | **동작** | 크론 시각을 GrantDeck과 **어긋나게** |
| 공식 사이트 수집(30일 코퍼스) | **정책·봇 완료, 코퍼스 성장 중** | DropWallet은 더 잦은 주기여도 **≤10/s·≥60s** 준수 |
| 목(mock) 폴백 | **의도적 유지** | 오프라인·키 부재 시에도 UI 데모 가능 |
| 일부 보안/가챠 경로 | **의도적 단순·미연결** | My Info 비밀번호는 클라이언트 게이트; 가챠 모달은 현재 로비에서 미사용 |

**스택(검증됨):** Next.js App Router · TypeScript · Tailwind · Framer Motion · Zustand · Lucide · Serwist PWA · Supabase · Vercel · GitHub Actions · Gemini(선택) · Unsplash.

---

## 2. DropWallet이 절대 지켜야 할 Hub 계약

### 2.1 단일 프로젝트, 소유권 분리

| 구분 | 테이블 / RPC | DropWallet 행동 |
| --- | --- | --- |
| **공유 (읽기·신중 쓰기)** | `tokyo_areas`, `app_users`, `crawl_sources`, `crawl_logs`, `unsplash_photo_cache`, RPC `award_user_xp` | 스키마 DROP/파괴적 마이그레이션 금지. `app_users` upsert 시 `origin_app` 구분. |
| **GrantDeck 전용** | `grants`, `grant_revisions`, `user_grant_passports`, `user_my_info_vault` (`app_name='grantdeck'`) | **읽기조차 불필요하면 건드리지 말 것.** |
| **Pick-N-Go 전용** | `events`, `saved_routes`, … | **절대 금지.** |
| **DropWallet 전용(예정)** | `drops`, `drop_user_reports`, `user_drop_passports`, (필요 시 vault에 `app_name='dropwallet'`) | GrantDeck이 이미 “NEVER touch”로 보호 중. **당신 소유로만** 마이그레이션. |

### 2.2 수집 로그·소스 필터 (복사해서 쓸 규칙)

```text
crawl_sources  : 'dropwallet' = ANY(target_apps)
crawl_logs     : target_app = 'dropwallet'
```

GrantDeck는 동일 규칙에 `'grantdeck'`을 씁니다. **한 소스에 여러 앱을 넣을 수는 있으나**, 로그는 앱별로 분리하십시오.

### 2.3 무료 플랜·용량 방어 (공통)

- 이미지 **재호스팅 금지** → `images.unsplash.com` 핫링크 + 캐시 테이블.
- Guest **72h** (`app_users.expires_at`) — UI 세션과 DB 수명을 혼동하지 말 것 (GrantDeck UI는 `sessionStorage` 탭 수명).
- 종료/만료 데이터 `pg_cron` 정리 정책은 허브 백서(`docs/01_…`)를 따름. DropWallet 드롭은 **신선도**가 중요해도 DB에 무한 적재하지 말 것.

### 2.4 Auth Redirect

Supabase Auth Redirect URL에 DropWallet Vercel 도메인을 **추가**만 하고, 기존 GrantDeck/Pick-N-Go URL을 지우지 말 것. Google 동의 화면 브랜드는 **Japan Quest Hub** 유지 권장.

---

## 3. 제품으로 “완료”된 GrantDeck 기능 맵

### 3.1 화면 상태머신 (단일 페이지)

소유: `src/store/useAppStore.ts` · 라우팅: `src/components/AppShell.tsx` · 문서: `docs/screen_flow.md`

```text
intro
  └─(6s | Skip)→ lobby
                   ├─ login | signup | guestGate
                   └─(카드 탭)→ eligibilityFlip → readinessDial → aiLoading
                                   → swipeDeck → grantReport → (tear) grantPassport

Floating menu: myInfoGate→myInfo | myPage | grantPassport | badges | systemStatus | animationLab
```

### 3.2 로비 카드 덱 (현재 가시 순서)

`gacha(AI)` → `jobs` → `startup` → `it_dx` → `foreigner` → `contest` → `employment`

- **AI 카드:** 자격 플립 전에 **구인 / 구직 / 사업자** 의도 선택 → 이후 프로필 플립.
- **Jobs 카드:** 채용·구인 + 지역 채용박람회 목/매칭 포함.
- 카드마다 **서로 다른** 자격 플립 카피 (`src/lib/eligibility/profilesByCategory.ts`).
- 레거시 `tokyo_local`은 순서에서 제외(호환용 잔존).

### 3.3 API (목 폴백 포함)

| Route | 역할 |
| --- | --- |
| `POST /api/quest` | 로컬 매칭 + Gemini 재정렬(선택) |
| `GET/POST /api/photo` | 메모리 → `unsplash_photo_cache` → Unsplash(≤45/hr) |
| `GET /api/areas` | `tokyo_areas` |
| `POST /api/passport/tear` | 여권 upsert + `award_user_xp` |
| `GET/PUT/DELETE /api/vault` | My Info 금고 |
| `POST /api/auth/sync-profile` | `app_users` upsert (`origin_app='grantdeck'`) |

### 3.4 봇·스케줄

| Workflow | 역할 |
| --- | --- |
| `grantdeck_kanto_ingest.yml` | 시간당 정중한 리스팅 수집 |
| `grantdeck_status_poller.yml` | 일 1회 상태/예산 키워드 |
| `unsplash_harvester.yml` | 2시간마다 Unsplash 캐시 |

핵심 정책 파일: `bots/grantdeck-bot/crawl_policy.py`, `polite_fetch.py`, `compliance.py`.

---

## 4. UI / UX 디자인 시스템 — DropWallet이 공유·변형할 기준

### 4.1 GrantDeck 바이브 (복제 대상이 아님 — **대비**용)

**Sunlit Editorial & Tactile Stationery**

| 토큰 | 값 | 의미 |
| --- | --- | --- |
| Canvas | `#FAF7F2` | 햇살 종이 |
| Ivory | `#FFF6E8` | 카드 속지 |
| Mint | `#ECFDF5` | 신뢰/성공 |
| Surface | `#FFFFFF` | 플립·모달 |
| Ink | `#1E293B` / `#64748B` | 본문 / 보조 |
| Emerald | `#0D9488` | CTA·도장 |
| Stamp gold | `#D97706` | 보상·강조 |

**DropWallet 권장 바이브 (허브 백서 확정안):**  
**Tokyo Street-Pop Metallic & Kinetic Ticket Booth** — 동일 캔버스 계열을 쓰더라도 **홀로그램 포일·네온 코랄·일렉트릭 블루**, 스프링은 **더 탄력적** (`stiffness 360–440`, `damping 18–22`). GrantDeck의 **묵직한 서류 감성**과 시각적으로 분리해야 크로스 프로모션 시 브랜드 혼동을 막습니다.

### 4.2 모션·터치 (공유 가능)

| 규칙 | GrantDeck 실값 | DropWallet 권고 |
| --- | --- | --- |
| 기본 용수철 | stiffness 300–340 / damping 26–30 (`paperSpring` 320/28) | 아케이드면 stiffness↑ damping↓ |
| 마이크로 | 0.15–0.2s | 동일 |
| 보상 | 0.5–2.0s | 동일 상한 |
| 터치 | ≥44px | **필수 공유** |
| `prefers-reduced-motion` | 전역 존중 | **필수 공유** |

파일: `src/lib/motion/presets.ts`, `src/app/globals.css`.

### 4.3 타이포 (공유)

Plus Jakarta Sans + Noto Sans JP, 한국어 Pretendard 폴백. **코드·커밋·SQL은 100% 영어.**

### 4.4 HUD 계약 (세 앱 공통 — 변경 금지에 가깝다)

| 화면 | Sound | Skip | Logout | FAB |
| --- | --- | --- | --- | --- |
| Intro | 좌상단, **기본 OFF** | 우하단 **영문 `Skip` 고정** | 없음 | 없음 |
| Login / Sign-up | — | — | 없음 | 없음 |
| 그 외 전부 | — | — | **우상단** | 표시 (`guestGate` 포함) |

- **My Info:** 회원만 + **비밀번호 재확인 게이트**. Guest에게 메뉴로 유인하지 말 것(락 모달).
- **My Page:** 가입정보·ID·비밀번호·닉네임. My Info와 **절대 합치지 말 것.**

### 4.5 i18n 계약 (공유)

- 기본 `ja`
- 토글 순환: **`ja → en → ko → ja`** (0ms, Zustand)
- HUD에는 **다음** 언어 라벨 표시 (ja 화면에서 `En` …)
- `npm run check:i18n`으로 키 패리티 강제

---

## 5. UI/UX 시행착오 레슨 — DropWallet이 처음부터 피할 것

이 섹션이 본 백서의 **실무 핵심**입니다.

### 5.1 레이아웃 3분리 + SSR

**올바른 구조**

- `src/layouts/mobile_portrait|mobile_landscape|desktop/` → **프레젠테이션만**
- 로직·상태 → `src/hooks/`, `src/lib/`, `src/store/`

**함정과 해결 (GrantDeck에서 실제 버그로 확인)**

| 함정 | 증상 | 해결 |
| --- | --- | --- |
| 좁은 폭에서 landscape/desktop 강제 | 깨진 포트레이트 UI | `width < 700`이면 **무조건 portrait** (`useResolvedLayoutMode`) |
| SSR 초기값 ≠ 클라 | hydration mismatch | SSR 기본 **portrait** |
| FAB를 overflow 클립 안에 둠 | FAB 클릭 불가·잘림 | FAB를 셸 **밖** sibling으로 (`AppShell`) |
| `overflow-x-hidden` + portal 혼용 | 히트 테스트 실패 | fixed sibling + 일반 `onClick` 우선 |
| 레이아웃 모드 순환 | 폰에서 desktop 노출 | `layoutModesForViewport`로 **가능한 모드만** 순환 |

**E2E 기준 뷰포트:** 390×780 / 760×450 / 1160×760.

### 5.2 Floating Action Button (전역 메뉴)

- Intro / Login / Sign-up만 숨김. **`guestGate`에서는 반드시 표시** (내비 데드엔드 방지).
- 드래그 vs 탭: **8px 임계값** + click suppress.
- 화면 전환 시 메뉴 자동 접기.
- 좌·우 엣지 스냅 + `visualViewport` / orientation 대응.
- 터치: `touchAction: 'none'`, 아이콘 `pointer-events-none`.

### 5.3 로비 카드 덱

- 카드 탭 = **항상 해당 카드의 자격/성향 플로우**로 진입 (중간 모달로 새지 않게).
- GrantDeck: AI 카드가 가챠 모달을 열던 경로는 **의도적으로 끊음** — 두 번째 진입 시 예전 메뉴가 남는 버그의 원인이었음.
- `sanitizeCardOrder`: 카드 세트 변경 시 localStorage 순서가 깨지지 않게.
- Desktop = `@dnd-kit` 그리드, Mobile = Framer `Reorder` — **라이브러리 이원화 유지**가 안전.

### 5.4 자격/성향 플립 (DropWallet의 “헌터 성향”에 대응)

**반드시 복사할 패턴**

1. 화면 remount key: `elig-${category}-${intent}` — 이전 카드 트리 잔존 방지.
2. 퀘스트 시작 시 intent/선택 상태 **리셋** (`beginQuestFlow`).
3. 카테고리별 **다른** 플립 카피 테이블 (`profilesByCategory` 패턴).
4. AI/특수 카드만 **선행 의도 질문** → 그다음 플립.
5. `selectedCategory` 없으면 lobby로 바운스.

**하지 말 것:** 모든 카드에 동일한 “법인/개인/거주” 레거시 4장만 재사용.

### 5.5 디자인 과밀 방지 (프론트 규칙과 정합)

GrantDeck/에이전트 프론트 규칙과 맞춘 DropWallet 권고:

- 첫 뷰포트는 **하나의 구성** (대시보드처럼 통계·칩 난립 금지).
- 브랜드/제품명이 히어로급 신호.
- 카드는 **상호작용 컨테이너일 때만**.
- 기본 스택(Inter/Roboto) 지양; 앱 고유 타이포·컬러 변수 명시.
- AI 기본 미학(보라 그라데이션, 크림+테라코타 세리프 등)에 안주하지 말 것 — DropWallet은 **스트리트 팝**으로 차별화.

---

## 6. 데이터·수집 정책 — “30일 천천히, 이후 유지”

### 6.1 철학

GrantDeck 목표는 **실시간 뉴스 피드를 이기는 것**이 아니라,  
**약 30일 코퍼스를 예의 바르게 쌓아 분석하고, 이후 낮은 빈도로 유지**하는 것입니다.

DropWallet은 드롭 특성상 **더 잦은 폴링**이 필요하더라도:

- **J-Grants 문서 기준 ≤10 req/s**를 **모든 공식 호스트의 공통 상한**으로 적용하고,
- 실제 운영은 **요청 간 ≥60초(+jitter)** 로 운용하며 (GrantDeck `PoliteFetcher`),
- 실패 시 **UTC일 ≤6회, 간격 ≥1시간**,
- `robots.txt` 캐시 + 동일 rate gate,
- Unsplash **rolling hour ≤45**.

### 6.2 DropWallet 전용으로 바꿔야 하는 것

| GrantDeck | DropWallet |
| --- | --- |
| `grants` HTML 리스팅·키워드 | 팝업/드롭 RSS·ETag·재고 키워드 |
| `status_poller` 공모 종료 | `stock_poller` 완매/정리권 종료 |
| 시간당 1 소스 | 1–3시간 주기 가능하나 **배치 크기·간격은 예의 유지** |
| Unsplash cron `0 */2` | **`30 */2`** 등으로 GrantDeck와 시각 분산 |

### 6.3 J-Grants 교훈

- `robots.txt`가 `/`를 막고 `/index.html`만 허용 → **시드 URL을 허용 경로로**.
- `robots_disallow`는 일시 장애가 아님 → **fail budget을 태우지 말고** 길게 defer.
- 존재하지 않는 컬럼(`crawl_sources.etag` 등) select 금지 — etag는 도메인 테이블에.

---

## 7. 인증·세션 — 공유 패턴 / 주의

| 항목 | GrantDeck 구현 | DropWallet 권고 |
| --- | --- | --- |
| Auth kinds | `none` / `guest` / `member` | 동일 모델 |
| Guest 72h | DB `expires_at` + 카피 | 동일; UI는 탭 세션과 분리 설명 |
| Phone | ID만 (SMS Phone provider 불필요) | 동일 가능 |
| My Info | 비밀번호 재확인(데모/`demo` 포함) | **프로덕션에서는 Supabase re-auth 강화** 권장 |
| 목 폴백 | Auth/DB 실패 시에도 로컬 진행 | 데모엔 유용, 출시 전 플래그로 끄기 |

---

## 8. DropWallet 착수 체크리스트 (그대로 인쇄)

### A. Hub (Day 0)

- [ ] DropWallet 전용 테이블만 마이그레이션 (GrantDeck/Pick-N-Go 테이블 ALTER 금지)
- [ ] `crawl_sources`에 `dropwallet` target 등록
- [ ] Auth Redirect에 DropWallet 도메인 추가
- [ ] GitHub Actions 시크릿: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UNSPLASH_ACCESS_KEY`
- [ ] Unsplash 하베스터 크론을 GrantDeck와 **30분 어긋나게**

### B. 앱 골격 (Week 1)

- [ ] `ScreenId` 상태머신 + `AppShell` 스위치
- [ ] 3 레이아웃 폴더 + `useResolvedLayoutMode` (700/1100 규칙 포함)
- [ ] FAB를 overflow 밖 sibling으로
- [ ] i18n ja/en/ko + `check:i18n`
- [ ] Intro Skip 영문 / sound default OFF / Logout 규칙

### C. UX 차별화 (Week 1–2)

- [ ] Street-Pop 토큰을 CSS 변수로 정의 (GrantDeck emerald 서류톤과 분리)
- [ ] 7장 지갑 + **헌터 성향 플립**(카드별 카피)
- [ ] 선행 의도 질문이 필요하면 AI/특수 카드에만
- [ ] remount key + beginQuest 시 상태 리셋

### D. 데이터 (Week 2–)

- [ ] mock-first → localhost → live
- [ ] `PoliteFetcher`급 rate gate (≤10/s 상한, ≥60s 운용)
- [ ] System Status 화면으로 `crawl_logs` 가시화

### E. 금지

- [ ] `events` / `grants` / `saved_routes` 스키마 변경
- [ ] Pexels
- [ ] 공식 사이트 버스트 크롤
- [ ] My Info와 My Page 통합
- [ ] Intro에 Logout

---

## 9. 완료도 매트릭스 (GrantDeck 2026-12-18)

| 모듈 | 완료 | 비고 |
| --- | --- | --- |
| Intro / Lobby / Auth / Guest | ✅ | |
| 카드별 eligibility + AI intent | ✅ | 2회차 잔존 버그 수정 반영 |
| Readiness / AI loading / Swipe / Report / Tear | ✅ | |
| Passport / Badges / XP RPC | ✅ | mock grant UUID  constrains 주의 |
| My Info gate / Vault API | ✅ | 비밀번호는 강화 여지 |
| My Page | ✅ | |
| System Status / Animation Lab | ✅ | |
| Areas API / Kanto seed | ✅ | |
| Polite ingest + status poller + Unsplash harvest | ✅ | 코퍼스 양은 시간 경과로 성장 |
| GachaModal UI | ⚠️ | 컴포넌트 존재, 로비 진입 경로에서는 미사용 |
| 실서버 Auth 강제 | ⚠️ | mock-fallback 의도적 |
| PDF 공고문 딥파서 전면 가동 | 🟡 | 모듈 존재, 코퍼스와 함께 확장 |
| DropWallet 테이블 | ❌ | GrantDeck 범위 밖 (보호만 함) |

---

## 10. 추천 읽기 순서 (DropWallet 팀)

1. 이 문서 (`07_…`) — **허브 가드 + UX 함정**
2. `docs/01_Japan_Quest_Hub_whitepaper_v1_0.md` — 생태계 비전·DropWallet 청사진
3. `AGENTS.md` / `.cursor/rules/grantdeck-standards.mdc` — 에이전트 불변 규칙
4. `docs/screen_flow.md` + `src/components/AppShell.tsx` — 화면 배선
5. `src/hooks/useResolvedLayoutMode.ts` + `FloatingMenu.tsx` — 레이아웃/FAB
6. `src/lib/eligibility/profilesByCategory.ts` — 카드별 플립 패턴
7. `bots/grantdeck-bot/crawl_policy.py` + `polite_fetch.py` — 수집 예의
8. `docs/02_…` / `04_…` — 비주얼 바이블 (컨셉 프롬프트; **코드 토큰이 최종 진실**)

---

## 11. 한 문단 결론

GrantDeck Japan은 Japan Quest Hub 위에서 **보조금·조성금·채용 탐색 PWA**로서 핵심 퀘스트 루프, 3분리 레이아웃, 공유 SSO/XP, Unsplash·정중 수집 파이프라인까지 상용 배포 가능한 상태입니다. DropWallet Japan은 같은 허브의 **드롭 헌팅** 제품으로, **테이블 소유권과 HUD/i18n/레이아웃/수집 예의는 GrantDeck에서 검증된 계약을 그대로 따르고**, 시각 언어·카드 질문·지도/재고 UX는 Street-Pop으로 완전히 독립시키면, 공유 DB 사고와 UI 시행착오를 동시에 줄일 수 있습니다.

---

*End of white paper · Maintainer reference: GrantDeck `main` @ 2026-12-18 (`byki6768/grantdeckjapan`).*
