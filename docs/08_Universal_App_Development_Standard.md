# Universal 앱 개발 표준 기획서
## GrantDeck Japan 분석 기반 · 차기 앱(DropWallet 포함) 재사용 표준

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `docs/08_Universal_App_Development_Standard.md` |
| **기준 앱** | GrantDeck Japan (`byki6768/grantdeckjapan`) |
| **프로덕션** | https://grantdeckjapan.vercel.app |
| **허브** | Japan Quest Hub · Supabase `pickngojapan` (`tkbgiirndrzozjyhszmg`) |
| **문서 기준일** | 2026-12-19 |
| **목적** | 다음 앱을 설계·구현할 때 **계약(Contract)·템플릿·함정·체크리스트**로 사용 |
| **관련 문서** | `docs/01_Japan_Quest_Hub_whitepaper_v1_0.md`, `docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md`, `AGENTS.md` |

> 이 문서는 GrantDeck의 화면을 복제하라는 지시가 아니다.  
> **공유해도 되는 표준**과 **앱마다 새로 설계해야 하는 영역**을 분리해, 다음 앱의 시행착오를 줄이는 것이 목적이다.

---

# PART A. GrantDeck Japan 전체 분석

## A1. 제품 정의

GrantDeck Japan은 일본의 보조금(`補助金`), 조성금(`助成金`), 공모·피치, 고용 조성금, 채용·구인, 지역 채용박람회 정보를 **탐색 → 자격 프로필 → 준비도 → AI/로컬 매칭 → 스와이프 → 리포트 → 여권(커밋)** 루프로 큐레이션하는 상용급 PWA다.

**타깃:** 창업가, 외국인 창업자, 구직자, 채용 담당, 중소기업.  
**언어:** 기본 `ja`, 토글 `ja → en → ko → ja`.  
**데이터 철학:** 실시간 뉴스 피드가 아니라 **약 30일 코퍼스를 예의 바르게 쌓고, 이후 유지 분석**.

## A2. 기술 스택 (검증됨)

| 층 | 선택 |
| --- | --- |
| UI | Next.js 16 App Router, React 19, TypeScript, Tailwind 4 |
| 모션 | Framer Motion (paper/stamp/reveal spring) |
| 상태 | Zustand (화면 상태머신 + 세션) |
| i18n | `src/i18n/{ja,en,ko}.json` + `npm run check:i18n` (273 keys 패리티) |
| 백엔드 | Next.js Route Handlers + Supabase (공유 허브) |
| 수집 | Python bots + GitHub Actions |
| AI | Gemini (선택, 로컬 매칭 폴백) |
| 이미지 | Unsplash only, `unsplash_photo_cache`, ≤45/hr |
| PWA | Serwist, `public/manifest.json`, 정사각 런처 아이콘 |
| 배포 | Vercel Production |
| 테스트 | Playwright E2E (390×780 / 760×450 / 1160×760) |

## A3. 아키텍처 한눈에

```text
[PWA Client]
  AppShell (Zustand ScreenId)
    ├─ Layout shells: portrait | landscape | desktop   ← 프레젠테이션만
    ├─ HUD: TopHud + FloatingMenu (FAB는 overflow 밖)
    └─ Screens: intro → lobby → auth → quest loop → account

[Next API]
  /api/quest  /api/photo  /api/areas
  /api/passport  /api/passport/tear  /api/vault  /api/auth/sync-profile

[Supabase Japan Quest Hub]
  Shared: tokyo_areas, app_users, crawl_sources, crawl_logs,
          unsplash_photo_cache, RPC award_user_xp
  GrantDeck-owned: grants, grant_revisions, user_grant_passports, user_my_info_vault
  NEVER: events, saved_routes, drops, drop_user_reports, user_drop_passports

[Bots]
  listing_ingest (hourly, ≤1 source)
  status_poller (daily)
  unsplash harvester (every 2h)
```

## A4. 화면 상태머신 (완료)

소유: `src/store/useAppStore.ts` · 라우팅: `src/components/AppShell.tsx`

```text
intro → lobby
          ├─ login | signup | guestGate
          └─ (카드) eligibilityFlip → readinessDial → aiLoading
                    → swipeDeck → grantReport → (tear) grantPassport (+XP)

FAB/HUD: myInfoGate → myInfo | myPage | grantPassport | badges
         | systemStatus | animationLab
```

| ScreenId | 역할 | 상태 |
| --- | --- | --- |
| `intro` | 인트로, sound OFF, 영문 Skip, Logout 없음 | ✅ |
| `lobby` | 7장 카드 지갑, 드래그 재정렬 | ✅ |
| `login` / `signup` / `guestGate` | 이메일·전화 ID·게스트 | ✅ (목 폴백) |
| `eligibilityFlip` | 카드별 자격/성향 플립, AI는 의도 먼저 | ✅ |
| `readinessDial` | 서류 준비도 + 지역 필터 | ✅ |
| `aiLoading` | 매칭 로딩 | ✅ |
| `swipeDeck` | 매칭 스와이프·저장 | ✅ |
| `grantReport` | 원문 근거 + 티켓 찢기 | ✅ |
| `myInfoGate` / `myInfo` | 회원 + 비밀번호 재확인 + 금고 | ✅ (재인증 강화 여지) |
| `myPage` | 가입정보·닉네임 | ✅ |
| `grantPassport` / `badges` | 여권·뱃지·XP | ✅ |
| `systemStatus` | 수집 관제 | ✅ |
| `animationLab` | 모션 검증 | ✅ |

### 로비 카드 (현재)

`01 AI FIND` → `02 JOBS` → `03 STARTUP` → `04 IT/DX` → `05 GLOBAL` → `06 PITCH` → `07 HR GRANT`

- AI 카드: **구인 / 구직 / 사업자** 선택 후 프로필 플립
- Jobs: 채용·구인 + 지역 채용박람회
- 카드마다 **다른** 자격 플립 카피 (`src/lib/eligibility/profilesByCategory.ts`)
- `GachaModal`은 존재하나 현재 로비 진입 경로에서는 미사용 (AI는 eligibility로 직행)

## A5. 데이터·API 분석

### API 계약 (목 폴백 포함)

| Route | 역할 | 클라이언트 rate |
| --- | --- | --- |
| `POST /api/quest` | 로컬 매칭 + Gemini 재정렬 | 20/min/IP |
| `GET|POST /api/photo` | 메모리 → DB 캐시 → Unsplash | 60/min/IP |
| `GET /api/areas` | `tokyo_areas` (관동) | 60/min/IP |
| `GET|DELETE /api/passport` | 여권 | 있음 |
| `POST /api/passport/tear` | 여권 upsert + `award_user_xp` | 30/min/IP |
| `GET|PUT|DELETE /api/vault` | My Info 금고 | 있음 |
| `POST /api/auth/sync-profile` | `app_users` upsert (`origin_app`) | 40/min/IP |

모든 핵심 API는 키/DB 부재 시 `{ mode: "mock" | "local-fallback" | "live" }` 류로 **UI가 죽지 않게** 설계되어 있다. 이는 **mock-first 워크플로**의 일부다.

### 수집 파이프라인

- `crawl_sources` where `'grantdeck' = ANY(target_apps)`
- 정중 수집: J-Grants ≤10 req/s를 **전 호스트 상한**으로 적용, 실제 ≥60s + jitter
- 실패: UTC일 ≤6회, ≥1시간
- `robots.txt` 캐시 + rate gate
- J-Grants는 `/` 금지 → `/index.html`만 허용 (실제 장애로 확인·수정)
- `crawl_sources.etag`는 존재하지 않음 — etag는 `grants`에만

### 미완료·의도적 단순화

| 항목 | 상태 |
| --- | --- |
| 라이브 코퍼스 양 | 시드 + 점진 수집. 시간당 1소스로 **하루 단위**로 성장 |
| PDF 딥파서 전면 가동 | 모듈 존재, 코퍼스와 함께 확장 |
| My Info 비밀번호 | 클라이언트 게이트 (`demo` 허용) — 출시 강화 후보 |
| Auth mock-fallback | 데모에 유용, 프로덕션 플래그로 끌 여지 |
| 세션 | UI는 `sessionStorage` 탭 수명, DB guest는 72h |

## A6. UX/디자인 분석

**바이브:** Sunlit Editorial & Tactile Stationery  
Canvas `#FAF7F2` · Ivory `#FFF6E8` · Mint `#ECFDF5` · Ink `#1E293B`/`#64748B` · Emerald `#0D9488` · Stamp `#D97706`  
폰트: Plus Jakarta Sans + Noto Sans JP (+ Pretendard KO)  
스프링: paper 320/28, stamp 340/26 · 터치 ≥44px · `prefers-reduced-motion`

**레이아웃**

- 3폴더 분리, SSR 기본 portrait
- `width < 700` → 무조건 portrait
- desktop ≥ 1100
- FAB는 overflow 클립 **밖**

## A7. 운영 분석

| 항목 | 상태 |
| --- | --- |
| GitHub | `byki6768/grantdeckjapan` · Actions secrets 동기화됨 |
| Vercel | Production alias 정상 |
| Ingest Actions | secrets 부재·스키마 불일치 후 복구, 이후 성공 확인 |
| Unsplash harvest / status poller | 시크릿 반영 후 성공 |
| 무료 플랜 방어 | 이미지 핫링크, 작은 배치, fail budget |

## A8. 분석 결론 (다음 앱이 가져갈 것)

**재사용:** 허브 소유권, HUD/i18n, 3레이아웃, FAB, 상태머신, mock-first API, 정중 수집, 게이미피케이션 루프의 **골격**.

**재설계:** 제품 도메인, 카드 덱 의미, 플립 질문, 바이브/모션 성격, 전용 테이블, 수집 소스, 신선도 vs 코퍼스 주기.

---

# PART B. Universal 표준 (차기 앱 기획의 뼈대)

차기 앱 코드명은 `{APP}` , 앱 키는 `{app_key}` (예: `dropwallet`)로 표기한다.

## B0. 불변 원칙 (Non-negotiable)

1. **Hub first** — 공유 테이블을 깨지 않는다. 소유 테이블만 만든다.
2. **100% English codebase** — 파일명, 코드, SQL, 주석, 커밋. 비영어 초안은 `docs/`만.
3. **Mock-first → localhost → production.**
4. **i18n 기본 `ja`**, 순환 `ja → en → ko → ja`, 키 패리티 CI.
5. **3 레이아웃 분리**, SSR은 portrait.
6. **HUD 계약** (Intro/Login/Signup만 Logout 없음, Skip은 영문 고정).
7. **My Info ≠ My Page.** My Info는 회원 + 재확인 게이트.
8. **Unsplash only.** Pexels 금지. 재호스팅 금지.
9. **예의 있는 수집.** 공식 사이트·Gemini·Unsplash를 두드리지 않는다.
10. **커밋 전 GitHub ID/이메일 확인.** global git identity를 바꾸지 않는다.

## B1. 제품 기획 템플릿 (새 앱 킥오프 때 채울 칸)

다음 표를 새 앱 README 상단에 채운 뒤 개발을 시작한다.

| 칸 | GrantDeck 예시 | `{APP}`에 기입 |
| --- | --- | --- |
| Product one-liner | 일본 지원사업 큐레이터 PWA | |
| Domain verbs | 지원·채용·박람회 | |
| Corpus goal | 30일 느린 적재 후 유지 | |
| Freshness need | 낮음~중간 | |
| App key | `grantdeck` | `{app_key}` |
| Owned tables | grants, revisions, passports, vault | |
| Shared tables used | tokyo_areas, app_users, crawl_* | |
| Wallet cards (≤7) | AI, jobs, startup… | |
| Profile flip theme | 자격/성향 | |
| Commit ritual | tear ticket + stamp + XP | |
| Visual vibe | Sunlit Editorial | **반드시 차별화** |
| Motion personality | heavy paper/stamp | |
| Signature motions (3–5) | dial, swipe, tear, stamp | |
| Production URL | grantdeckjapan.vercel.app | |

## B2. 폴더 표준

```text
src/
  app/                 # Next routes, api/*, globals.css, layout.tsx
  components/          # screen + HUD (feature folders)
  layouts/
    mobile_portrait/   # SSR default
    mobile_landscape/
    desktop/
  hooks/               # layout, i18n, card order, motion pref
  lib/                 # domain logic, API helpers, motion, unsplash, gemini
  store/               # Zustand screen machine
  i18n/                # ja.json en.json ko.json
bots/{app}-bot/        # Python crawlers
scripts/               # harvesters, i18n check
supabase/migrations/   # additive only; never drop sibling tables
.github/workflows/     # ingest, poller, unsplash — staggered crons
docs/                  # planning (non-English OK)
public/icons/          # square PWA icons
```

**규칙:** 레이아웃 파일에 fetch/비즈니스 로직을 넣지 않는다.

## B3. 화면 상태머신 표준

모든 Japan Quest Hub PWA는 **단일 페이지 + Zustand `ScreenId`** 를 기본으로 한다.

### 필수 화면 (크로스앱)

```text
intro | lobby | login | signup | guestGate
myInfoGate | myInfo | myPage
systemStatus | animationLab
```

### 퀘스트 루프 (앱마다 이름만 바꿈)

```text
profileFlip → readinessDial → loading → swipeDeck → report → passport
```

GrantDeck 매핑: `eligibilityFlip` → `readinessDial` → `aiLoading` → `swipeDeck` → `grantReport` → `grantPassport`

### 구현 규칙

- `AppShell` switch로만 화면 전환
- Intro는 HUD/FAB 없이 독립 렌더
- 알 수 없는 ScreenId → Placeholder (안전망)
- **플립 화면 remount key** = `category + intent` (이전 카드 트리 잔존 방지)
- 퀘스트 시작 시 intent/선택 상태 리셋
- `selectedCategory` 없으면 lobby 바운스

## B4. HUD · 인트로 표준

| 화면 | Sound | Skip | Logout | FAB |
| --- | --- | --- | --- | --- |
| intro | 좌상단, **기본 OFF** | 우하단 **영문 `Skip`** | 없음 | 없음 |
| login / signup | — | — | 없음 | 없음 |
| 그 외 | — | — | **우상단** | 표시 (**guestGate 포함**) |

추가:

- TopHud 언어 버튼은 **다음 언어** 라벨 (`En` / `Ko` / `Ja`)
- XP/레벨 표시는 선택. 넣을 경우 카운트업 0.5s 전후
- FAB: 드래그 8px 임계, 화면 전환 시 접기, visualViewport 대응
- FAB를 `overflow-x-hidden` 셸 **안**에 넣지 않는다

## B5. 레이아웃 표준

| 상수 | 값 | 의미 |
| --- | --- | --- |
| `PORTRAIT_FORCE_MAX_WIDTH` | 700 | 이 미만은 무조건 portrait |
| `DESKTOP_MIN_WIDTH` | 1100 | desktop 셸 |
| landscape | width≥700 AND width>height | |
| SSR initial | `portrait` | hydration mismatch 방지 |

뷰포트 검증: **390×780 / 760×450 / 1160×760**

레이아웃 순환 FAB는 **현재 뷰포트에서 가능한 모드만** 제안한다.  
수동 landscape/desktop이 폰 세로를 이기게 하지 않는다.

Desktop 로비: `@dnd-kit` 그리드. Mobile: Framer Reorder. 라이브러리 이원화를 유지한다.  
`sanitizeCardOrder`로 카드 세트 변경 시 localStorage 순서를 복구한다.

## B6. i18n 표준

- 기본 `ja`
- 순환: `ja → en → ko → ja`, Zustand 0ms
- 3파일 키 완전 일치, `npm run check:i18n`
- UI 문자열은 JSON만. 컴포넌트에 하드코드 일본어/한국어 금지 (인트로 `Skip` 예외 — **항상 영어**)
- 날짜·통화는 `ja-JP` / JST를 기본 표시 후보로 둔다

## B7. 인증·세션 표준

| 항목 | 표준 |
| --- | --- |
| Auth kinds | `none` \| `guest` \| `member` |
| Guest | 닉네임 게이트, DB `expires_at = now+72h` |
| Phone | **ID-only** 허용. SMS Phone provider 강제하지 않음 |
| Email / Google | 지원. Redirect URL은 **추가만**, 형제 앱 URL 삭제 금지 |
| `app_users` upsert | `origin_app = '{app_key}'` |
| UI session | `sessionStorage` 키 `{app}.session.v1` (탭 수명) — 72h DB와 혼동 금지 |
| Quest entry | 미인증이면 `guestGate`, 인증이면 프로필 플립 |
| My Info | 회원만 + 비밀번호 재확인. Guest는 MemberLock |

출시 전 강화: mock-fallback 플래그, My Info를 Supabase re-auth로.

## B8. 공유 Hub 데이터 표준

### 공유 (읽기·신중 쓰기, DROP 금지)

`tokyo_areas` · `app_users` · `crawl_sources` · `crawl_logs` · `unsplash_photo_cache` · RPC `award_user_xp`

### 앱 소유 (템플릿)

| 역할 | GrantDeck | `{APP}` 예시 이름 |
| --- | --- | --- |
| 코퍼스 본체 | `grants` | `{corpus}` |
| 변경 이력 | `grant_revisions` | `{corpus}_revisions` |
| 유저 커밋/여권 | `user_grant_passports` | `user_{app}_passports` |
| 마이정보 금고 | `user_my_info_vault` (`app_name`) | 동일 테이블, `app_name='{app_key}'` |

### 수집 필터 (필수)

```text
crawl_sources : '{app_key}' = ANY(target_apps)
crawl_logs    : target_app = '{app_key}'
```

### 마이그레이션 규칙

- Additive only (`ADD COLUMN IF NOT EXISTS`)
- 형제 테이블 ALTER/DROP 금지
- 실제 컬럼을 조회 전에 `information_schema`로 확인 (GrantDeck: 없는 `crawl_sources.etag`로 Actions 실패)
- RLS: 카탈로그 공개 읽기, 개인 데이터는 본인만
- 봇 쓰기는 `service_role`만. anon에 INSERT 금지

## B9. API 표준

1. Zod로 body 검증, 실패 시 400
2. IP rate limit (`src/lib/rateLimit.ts` 패턴)
3. 서비스 롤 없으면 **mock/local-fallback**, 500으로 UI를 깨지 않음
4. 개인 API는 인증된 user id 전제
5. 응답에 `mode`를 남겨 관제·디버깅 가능하게

최소 세트:

- match/quest POST
- photo GET/POST (캐시 우선)
- areas GET
- passport + tear (XP RPC)
- vault CRUD
- auth sync-profile

## B10. 수집·API 예의 표준 (30일 코퍼스)

제품 목표가 “실시간”이 아니어도, 드롭처럼 더 잦은 폴링이 필요해도 **상한과 예의를 공유**한다.

| 규칙 | 표준값 |
| --- | --- |
| 공식 호스트 공통 상한 | ≤10 requests/second (J-Grants 기준, 전 호스트 적용) |
| 실제 운용 | ≥60s between **any** official requests + same-host jitter (최대 ~90s) |
| robots.txt | ~1h 캐시, rate gate 경유. 404는 fail-open |
| robots disallow | fail budget 소모 금지, 길게 defer |
| 배치 | GrantDeck: 시간당 ≤1 source, ≤4 pages, ≤3 new rows. 앱이 더 잦아도 **버스트 금지** |
| 실패 | ≤6 retries / UTC day, ≥1 hour apart |
| 성공 주기 | 같은 소스 ≥24–36h |
| Unsplash | ≤45 / rolling hour, 하베스터는 앱마다 **크론 시각 분산** |
| Gemini | 모델 failover 사이 ≥1.5–2.5s, 병렬 버스트 금지 |
| 이미지 | `images.unsplash.com`만, `Photo by [Name] on Unsplash` + UTM |

시크릿이 없으면 Actions는 **실패 메일 대신 skip/warning**. Python 봇은 soft-exit.

## B11. Unsplash 표준

```text
memory cache → unsplash_photo_cache → Unsplash API
한도/키 없음 → gradient + icon, console error 0
attribution + utm_source={app}&utm_medium=referral
```

## B12. 디자인·모션 표준

### 공통 (모든 앱)

- 밝은 캔버스 계열 (`#FAF7F2` 근처) — 다크모드 기본 아님
- 터치 ≥44px
- `prefers-reduced-motion` 전역
- 첫 뷰포트는 하나의 구성 (대시보드 과밀 금지)
- 브랜드가 히어로급 신호
- 카드는 상호작용 컨테이너일 때만
- 기본 스택 Inter/Roboto/Arial 지양
- CSS 변수로 토큰 명시 (`--canvas`, `--primary-ink`, …)

### 앱별 (복제 금지)

| | GrantDeck | 다음 앱 |
| --- | --- | --- |
| Vibe | Sunlit Editorial stationery | **완전히 다른 성격** (DropWallet: Street-Pop Metallic) |
| Spring | 300–340 / 26–30 (묵직) | 제품에 맞게 재설정 |
| Accent | Emerald + stamp gold | 새 액센트 |

Animation Lab을 유지해 시그니처 모션을 개별 검증한다.

## B13. PWA 표준

- `manifest.json`: `display: standalone`, `lang: ja`, square icons 192/512 + maskable
- apple-touch-icon
- Serwist service worker
- 런처 아이콘은 **정사각형** (광학 중앙)

## B14. 품질 게이트

출시 전 필수:

- [ ] `npm run check:i18n`
- [ ] `npm run build`
- [ ] Playwright 3 뷰포트
- [ ] Intro Skip 영문 / sound OFF / Logout 규칙 육안
- [ ] 폰 폭에서 portrait 강제
- [ ] FAB 클릭·드래그
- [ ] 카드 A → 플립 → lobby → 카드 B 시 **이전 플립 메뉴가 남지 않음**
- [ ] AI/특수 카드 2회차도 의도 선택부터
- [ ] `/api/photo`, `/api/quest` 프로덕션 스모크
- [ ] Actions secrets 존재, ingest 1회 성공
- [ ] 형제 테이블 스키마 diff 없음

## B15. 워크플로 표준

1. 문서/목 데이터
2. localhost
3. 공유 DB는 읽기부터, 쓰기는 소유 테이블만
4. 커밋 전 **GitHub ID + email 확인** (이 머신의 global `byki6768`을 바꾸지 않음)
5. 확인된 계정으로 env author만 설정해 commit
6. 사용자가 요청할 때만 push / Vercel

배포: Vercel Production. Deployment Protection이 켜져 있으면 공개 PWA 여부를 명시적으로 결정한다.

## B16. 차기 앱 착수 체크리스트 (인쇄용)

### Day 0 — Hub

- [ ] `{app_key}` 확정
- [ ] 소유 테이블만 마이그레이션
- [ ] `crawl_sources`에 `{app_key}` 등록
- [ ] Auth Redirect URL **추가**
- [ ] Actions secrets 3종
- [ ] Unsplash cron을 기존 앱과 어긋나게

### Week 1 — 골격

- [ ] ScreenId + AppShell
- [ ] 3 layouts + layout resolver (700/1100)
- [ ] FAB sibling
- [ ] i18n 3파일 + check
- [ ] Intro/HUD/Logout 계약
- [ ] guest/member/My Info gate

### Week 1–2 — 제품 UX

- [ ] 독자 바이브 토큰
- [ ] ≤7 카드 지갑
- [ ] 카드별 플립 카피
- [ ] 특수 카드만 선행 의도 질문
- [ ] remount key + quest 시작 리셋
- [ ] 퀘스트 루프 + 커밋 리추얼 + XP

### Week 2+ — 데이터

- [ ] mock corpus
- [ ] PoliteFetcher급 rate gate
- [ ] System Status
- [ ] 30일(또는 제품에 맞는) 적재 목표 문서화

### 금지

- [ ] 형제 앱 테이블 변경
- [ ] Pexels
- [ ] 공식 사이트 버스트
- [ ] My Info + My Page 통합
- [ ] Intro Logout
- [ ] 레이아웃 안에 FAB

## B17. GrantDeck에서 얻은 실패 패턴 (다음 앱이 반복하지 말 것)

1. **좁은 폭에서 desktop/landscape 노출** → 포트레이트 강제
2. **FAB를 overflow 클립/포털에 가둠** → 클릭 불능
3. **AI 카드를 별도 모달로 분기** → 2회차 레거시 플립
4. **intent/category 미리셋** → 카드 간 메뉴 오염
5. **모든 카드에 동일 4플립** → 제품 신뢰 저하
6. **Actions secrets 미설정 + seed exit 1** → 시간마다 실패 메일
7. **없는 컬럼 select**
8. **robots 금지 URL을 시드**
9. **status poller가 rate gate 밖에서 httpx**
10. **UI 세션 수명과 DB guest 72h를 같은 것으로 설명**

---

# PART C. 한 문단 결론

GrantDeck Japan은 Japan Quest Hub 위의 **지원·채용 탐색 PWA**로서, 상태머신·3레이아웃·HUD·공유 SSO/XP·정중 수집·목 폴백까지 상용 배포 가능한 기준 구현이다. 다음 앱은 이 문서의 **PART B 계약**을 복사해 골격을 세우고, **도메인·바이브·카드 질문·전용 테이블만 새로 설계**하면 공유 DB 사고와 UI 시행착오를 동시에 줄일 수 있다.

---

*Universal standard · derived from GrantDeck Japan `main` · 2026-12-19*
