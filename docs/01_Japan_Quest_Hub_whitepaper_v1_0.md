# [종합 백서] Japan Quest Hub Ecosystem Whitepaper (v1.0)
> **Subtitle:** Zero-Cost 일본 멀티소스 데이터 파이프라인과 촉각적 모션 UX를 결합한 차세대 멀티 앱 생태계 구축 전략  
> **Ecosystem Apps:** `Pick-N-Go Tokyo` · `Weekend Quest!` · `GrantDeck Japan` · `DropWallet Japan`  
> **Architecture:** Single Shared Supabase Hub (PostgreSQL + PostGIS + `pg_cron` + SSO) + Serverless Crawlers (GitHub Actions) + Next.js / Flutter PWA (Vercel)  
> **Document Date:** 2026-12-15  
>
> **▶ DropWallet 착수 시 필수 후속 문서:**  
> [`docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md`](./07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md)  
> — GrantDeck 개발 완료 현황 · 공유 Hub 가드 · UI/UX 시행착오 방지 체크리스트 (2026-12-18)

---

## 1. Executive Summary (경영 요약 및 생태계 비전)

### 1.1 탄생 배경: 두 개의 강력한 DNA 결합
본 백서는 각기 다른 영역에서 검증된 두 프로젝트의 핵심 역량을 하나의 플랫폼 생태계(**Japan Quest Hub**)로 통합하고, 이를 기반으로 전혀 다른 도메인의 신규 상용급 PWA 2종(**GrantDeck Japan**, **DropWallet Japan**)을 설계·구축하기 위한 마스터 청사진입니다.

| 기반 프로젝트 | 핵심 DNA (강점) | 생태계 내 역할 |
| :--- | :--- | :--- |
| **Pick-N-Go Tokyo** | **Zero-Cost 일본 데이터 파이프라인 & 공간 AI**<br>• Config-Driven 수집(`crawl_sources`), `robots.txt` 준수, NFKC 중복 병합<br>• 도쿄 49개 지역(23구+26시) PostGIS 반경 10km 검색 & GSI 무료 지오코딩<br>• OSM + Google Maps URL 하이브리드 지도 & Gemini 다중 루트(후보 1~5)<br>• 공개형 파이프라인 관제(`crawl_logs`, `SystemStatusScreen`) | **백엔드·데이터·관제 허브 엔진** |
| **Weekend Quest!** | **촉각적 모션 UX & 게이미피케이션 표준**<br>• Headspace × Revolut 밝은 크림 톤 & 7장 카드 지갑 덱(드래그 재정렬·초기화)<br>• 5대 시그니처 모션(가챠 룰렛, 액체 파도 다이얼, 틴더 스와이프, 티켓 찢기 & 고무 도장, 이스터에그 리워드 박스)<br>• 3개 화면 완전 분리(`mobile_portrait` / `mobile_landscape` / `desktop`) & 0ms 3국어 전환 | **프론트엔드·모션·게이미피케이션 표준 엔진** |

### 1.2 전략적 확장: 5대 융합 컨셉 검토 및 최종 2종 선정
두 DNA를 결합해 여행 앱의 틀을 벗어난 5가지 신규 도메인(**GrantDeck**, **PulseDeck**, **DropWallet**, **CivicQuest**, **BloomQuest**)을 도출하였으며, **일본 내 공개 데이터의 풍부함과 한국인(창업가·여행객·거주자)의 높은 수요**를 고려해 아래 2개 프로젝트를 최우선 독립 앱으로 선정했습니다.
1. **GrantDeck Japan:** 일본 정부·지자체·공공기관의 보조금(`補助金`), 조성금(`助成金`), 공모전, 스타트업 지원사업을 PDF 원문 근거와 함께 큐레이션하는 창업·커리어 퀘스트 앱.
2. **DropWallet Japan:** 일본 전역(도쿄 49개 구·시 중심)의 기간 한정 팝업스토어, 캐릭터 콜라보, 스니커즈 드롭, 편의점 신상 및 복잡한 입장 규칙(`事前抽選`·`整理券`·`先着順`)을 실시간 추적하는 드롭 헌팅 앱.

---

## 2. 기반 자산 분석 (업로드 자료 종합)

### 2.1 Pick-N-Go Tokyo / Japan 플랫폼 자산
* **목적 및 포트폴리오 가치:** 일본인 팀원들에게 Cursor·Antigravity 등 AI 개발 에이전트로 상용급 멀티소스 수집·관제·서비스 앱을 구축할 수 있음을 입증하는 비영리 Zero-Cost 플랫폼.
* **데이터 수집·정제·파기 표준:**
  * **수집 채널:** PR TIMES RSS, Google News JP RSS, 공식 홈페이지 JSON-LD(`@type: Event`), 공공 오픈데이터 API.
  * **컴플라이언스 (`compliance.py`):** 도메인별 `robots.txt` 자동 검증 및 `Crawl-delay`(최소 1.5초) 준수.
  * **다중 소스 중복 제거 (`deduplicator.py`):** 일본어 전각/반각 정규화(NFKC) 및 괄호 말머리(`【東京】` 등) 제거 후 동일 날짜·지역 내 제목 유사도 기반 공식 출처 우선(`SOURCE_PRIORITY`) 병합.
  * **슬라이딩 윈도우 (`pg_cron`):** 초기 60일 데이터 적재, 3일 주기 업데이트, 종료 3일 경과 이벤트 및 72시간 경과 Guest 계정 자동 영구 삭제.
* **하이브리드 지도 비용 최적화:** 기본 지도·마커·반경 10km 원형 오버레이는 무료 OpenStreetMap(`flutter_map` / `leaflet`), 길찾기 및 다중 경유지 경로는 무료 Google Maps 공식 URL 스킴(`https://www.google.com/maps/dir/?api=1&...`) 활용.

### 2.2 Weekend Quest! 모션·UX 표준 자산
* **디자인 철학:** 어두운 다크 모드 대신 햇살이 드는 주말 아침 같은 밝은 캔버스(`#FAF7F2`) 위에 촉각적(Tactile) 스프링 물리를 적용.
* **3개 화면 완전 분리 아키텍처:** CSS 미디어 쿼리에만 의존하지 않고 `mobile_portrait`(Default, `390×780`), `mobile_landscape`(좌 40%/우 60%, `760×450`), `desktop`(좌측 사이드바 + 3열 `@dnd-kit/sortable` 그리드, `1160×760`)를 독립 컴포넌트 폴더로 분리하고 비즈니스 로직은 공용 훅(`src/hooks/`)으로 통합.
* **핵심 모션 라이브러리:** Micro feedback `0.15–0.2s`, Spring(`stiffness 300–440`, `damping 18–30`), `prefers-reduced-motion` 대응, 터치 타겟 `>= 44px`, 모든 모션을 개별 테스트하는 `Animation Lab` 내장.

---

## 3. 공용 인프라 아키텍처 (Japan Quest Hub)

### 3.1 3개 앱 단일 Supabase DB 공유 전략
`Pick-N-Go Tokyo`, `GrantDeck Japan`, `DropWallet Japan` 3개 독립 앱이 **1개의 Supabase 프로젝트**를 공유하는 멀티테넌트 허브 구조입니다.

* **핵심 이점:**
  1. **무료 플랜 한계 돌파 & 일시 중지 방지:** Supabase 무료 플랜의 프로젝트 수 제한(2개)을 우회해 3개 앱을 운영하며, DropWallet의 고빈도 봇 트래픽이 DB 자동 일시 중지(1주 미활동)를 원천 차단.
  2. **원소스 멀티유즈(1회 수집 → 다중 분배):** `PR TIMES` 등 공통 소스를 1회만 수집해 `crawl_sources.target_apps` 배열(`['pickngo', 'dropwallet']` 등)에 따라 각 앱 테이블로 분기 적재.
  3. **통합 SSO 및 크로스 프로모션:** `app_users` 공유로 한 번의 로그인(이메일/전화번호/Google OAuth/Guest 72h)으로 3개 앱의 `xp_total`, `level`, `badges`를 통합 관리.
* **4대 안전 운영 원칙:**
  1. **테이블 소유권 분리:** 공용 테이블(`tokyo_areas`, `app_users`, `crawl_sources`, `crawl_logs`, `unsplash_photo_cache`)과 앱 전용 테이블(`events`/`saved_routes`, `grants`/`grant_revisions`/`user_grant_passports`, `drops`/`drop_user_reports`/`user_drop_passports`, `user_my_info_vault`)을 엄격히 분리.
  2. **OAuth 멀티 도메인 & 통합 브랜드:** Supabase Auth Redirect URLs에 3개 앱의 Vercel 도메인을 모두 등록하고, Google OAuth 동의 화면 앱 이름을 통합 브랜드명(`Japan Quest Hub`)으로 설정.
  3. **무료 플랜 용량(500MB DB / 5GB Egress) 방어:** Supabase Storage에 이미지를 저장하지 않고, `pg_cron`으로 `crawl_logs`(14일), 종료된 `events`·`drops`(3일), 마감된 `grants`(7일), Guest 계정(72시간)을 자동 파기.
  4. **Row Level Security(RLS):** 카탈로그·관제 테이블은 공개 읽기, 개인 프로필·여권·마이 정보는 `auth.uid()` 기반 본인 접근만 허용.

### 3.2 Unsplash 무료 API 24시간 분산 캐싱 전략 (Pexels 대체)
Pexels API 무료 서비스 중단에 대응하여 **Unsplash 무료 정책(시간당 50회 요청 제한)**을 안전하게 극대화하는 공용 이미지 파이프라인을 구축합니다.

1. **공용 캐시 테이블 (`public.unsplash_photo_cache`):** 앱 클라이언트 접속 시 Unsplash API를 직접 호출하지 않고, 메모리 캐시 → Supabase 캐시 테이블을 1차 조회(API 호출 0회).
2. **24시간 이상 분산 프리페칭 (Staggered Harvesting):** GitHub Actions 크론을 앱별로 30분 어긋나게 배치하여 시간당 소비량을 15~20회 이내로 통제.
   * GrantDeck 수집기: 매 짝수 시 정각 (`0 */2 * * *`), 1회 5~8개 키워드 수집
   * DropWallet 수집기: 매 짝수 시 30분 (`30 */2 * * *`), 1회 5~8개 키워드 수집
3. **라이선스 및 폴백 준수:** 이미지 재호스팅 금지(`images.unsplash.com` 핫링크 URL 사용), `avg_color`/`blur_hash` 블러업 적용, 모든 이미지에 `"Photo by [Name] on Unsplash"` UTM 출처 링크 표기, 키 미설정·한도 초과 시 그라데이션+아이콘 플레이스홀더로 무에러 폴백.

---

## 4. 전역 UX, HUD, 언어 및 보안 표준

신규 개발하는 **GrantDeck Japan**과 **DropWallet Japan**에 공통 적용되는 필수 규칙입니다.

1. **100% 영문 코드베이스:** 모든 파일명, 폴더명, 코드, DB 식별자, 주석, 커밋 메시지는 영어로 작성.
2. **3개 국어 즉시 전환 및 순환 순서:**
   * 기본 언어는 **일본어(`ja`)**.
   * 토글 클릭 시 **`日本語 (ja) → English (en) → 한국어 (ko) → 日本語 (ja)`** 순서로 0ms 즉시 순환 (`npm run check:i18n`으로 3개 JSON 키 일치 검증).
3. **6초 인트로 동영상 (S00) 전용 HUD:**
   * **최상단 좌측:** 작은 사운드 On/Off 아이콘 (**디폴트: Off / Muted**).
   * **최하단 우측:** **`Skip`** 버튼 (모든 언어 모드에서 반드시 영문 `"Skip"` 고정).
4. **전역 최상단 우측 로그아웃 아이콘:**
   * 인트로(S00), 로그인, 신규 회원 가입 화면을 **제외한 모든 화면**의 최상단 우측에 작은 로그아웃 아이콘 고정 배치.
5. **'마이 정보 (My Info)' vs '마이 페이지 (My Page)' 엄격 분리:**
   * **마이 정보 (`My Info` — 로그인 회원 전용, Guest 미노출):** 진입 전 **비밀번호 재확인(Password Re-Verification)** 보안 게이트 통과 필수. ① 개인정보 및 이력서·응모 프로필 보관함, ② 탐색한 정보·기업·기관 히스토리, ③ 저장한 일정 캘린더 및 마감/오픈 알람 제공.
   * **마이 페이지 (`My Page`):** 가입 정보 보기·수정, 로그인 ID 확인, 비밀번호 변경, 닉네임(별명) 보기·수정.

---

## 5. 신규 프로젝트 상세 청사진

### 5.1 [Project 1] GrantDeck Japan (일본 보조금·조성금·공모전 큐레이터)
* **고유 바이브:** **Sunlit Editorial & Tactile Stationery** — 크림 페이퍼(`#FAF7F2`), 딥 네이비(`#1E293B`), 에메랄드 인증 도장(`#0D9488`), 차분하고 묵직한 서류·도장 스프링 물리(`damping: 26–30`).
* **데이터 신뢰성 고도화 5대 장치:**
  1. **공식 포털 연동:** J-Grants(디지털청), J-Net21, ミラサポplus, JETRO, Tokyo Startup, 도쿄 49개 구·시 창업지원 페이지.
  2. **PDF 공고문 파서 (`pdf_extractor.py`):** `PyMuPDF`로 `公募要領` PDF 내 `応募資格`, `補助率・上限額`, `公募期間` 섹션만 추출.
  3. **환각 차단 원문 근거 (`evidence_quote_ja`):** 한국어 요약 바로 아래에 일본어 공고문 원문 발췌와 공식 PDF 링크를 병기.
  4. **일본 특화 자격 태깅:** `補助金`(심사·후불) vs `助成金`(요건 충족), `foreigner_eligible`(외국인·해외법인 가능 여부), JST 분 단위 마감(`TIMESTAMPTZ`).
  5. **예산 소진 조기 마감 감시 (`status_poller.py`):** 매일 1회 `公募終了`·`受付終了`·`予算上限` 키워드를 체크해 `budget_exhausted` 상태 전환 및 `grant_revisions` 기록.
* **핵심 화면 흐름:** `S00 6초 인트로` → `S01 7장 에디토리얼 지갑 + 히든 공고 가챠` → `S02 로그인/가입 & 3D 사업자 자격 플립(법인/개인, 일본거주/해외, 업력, 규모)` → `S03 서류 준비도 리퀴드 다이얼(10~100%) + 마감 칩` → `S04 쉬머 로딩` → `S05 공고 스와이프(지원액·외국인여부·D-Day)` → `S06 브리핑 리포트(원문 근거) & 티켓 찢기(CHALLENGE ACCEPTED 도장 + +150 XP + 역산 체크리스트)`.

### 5.2 [Project 2] DropWallet Japan (일본 한정판 드롭·팝업스토어 헌터)
* **고유 바이브:** **Tokyo Street-Pop Metallic & Kinetic Ticket Booth** — 화이트 데이라이트(`#FAF7F2`), 홀로그램 메탈릭 포일(네온 코랄·일렉트릭 블루·민트), 경쾌하고 탄력 있는 아케이드 스프링 물리(`stiffness: 360–440, damping: 18–22`).
* **데이터 신선도 고도화 5대 장치:**
  1. **고빈도 수집 (`hot_crawler.py`):** PR TIMES(`ポップアップ`·`期間限定`·`数量限定`), Fashion Press, FASHIONSNAP, Hypebeast JP를 1~3시간 주기(`0 */2 * * *`)로 수집하되, `If-None-Match`(ETag) 기반 HTTP `304 Not Modified` 스킵으로 비용 최소화.
  2. **일본 입장 규칙 구조화:** `事前抽選`(사전추첨), `先着順`(선착순), `整理券`(현장정리권), `事前予約`(사전예약), `自由入場`(자유입장) 배지화 및 JST 분 단위 오픈 시각(`release_at`).
  3. **실시간 품절 감시 (`stock_poller.py`):** 오픈 당일·진행 중 드롭의 `完売`·`売り切れ`·`在庫切れ`·`予約終了`·`整理券配布終了` 키워드 폴링.
  4. **Pick-N-Go 하이브리드 지도 & 1~5 동선 통합:** GSI 무료 지오코딩 + `get_drops_within_radius`(10km PostGIS) + 무료 OSM 지도 + Google Maps 다중 경유지 URL + Gemini AI 팝업 루트(후보 1~5).
  5. **크라우드소싱 품절 제보 (+20 XP):** 상세 카드의 `[품절/정리권 마감 제보]` 버튼으로 유저 3건 이상 제보 시 DB 트리거(`trg_drop_soldout_report`)가 자동으로 `sold_out` 전환.
* **핵심 화면 흐름:** `S00 6초 인트로` → `S01 7장 홀로그램 메탈릭 지갑 + 실시간 카운트다운 티커 + 럭키 드롭 가챠` → `S02 로그인/가입 & 3D 헌터 성향 플립(오프라인/온라인, 오픈런/예약, 가성비/하이엔드, 23구/교외)` → `S03 예산·지름신 리퀴드 다이얼 + Google Schedule 기간 선택` → `S04 쉬머 스캔` → `S05 드롭 스와이프(입장규칙·재고·거리)` → `S06 드롭 도시에 + OSM/구글맵 동선(1~5) + 품절 제보(+20 XP) + 티켓 찢기(COPPED! 도장 + +150 XP)`.

---

## 6. 메뉴 화면 디자인 바이블 & Google Flow 비주얼 전략

두 앱의 전체 화면(6초 인트로 → 로비 → 로그인/회원가입 → 핵심 메뉴 → 마이 정보 → 마이 페이지 → 로그아웃)과 3×3 아이콘 시트, 앱 런처 아이콘을 **Google Flow (Veo / Imagen)**에서 일관되게 생성하기 위해 3가지 차별화된 비주얼 컨셉을 정립했습니다.

| 컨셉 | 비주얼 키워드 | 추천 적용 방향 |
| :--- | :--- | :--- |
| **Concept A: Sunlit Tactile Neo-Clay** | 크림 배경(`#FAF7F2`), 3D 클레이 아이콘, Revolut 메탈릭 카드, 부드러운 햇살 | Weekend Quest의 친근한 촉각적 감성을 정통으로 계승할 때 |
| **Concept B: Tokyo Neo-Editorial Glass** | 스노우 화이트(`#F8FAFC`), 투명 프로스트 글래스, 스미잉크(`#0F172A`), 인디고 포인트 | **GrantDeck Japan**의 높은 신뢰감·비즈니스 매거진 감성에 최적 |
| **Concept C: Retro-Pop Tokyo Ticket** | 바닐라 페이퍼(`#FFFBEB`), 일본 전철 티켓·가챠 캡슐, 팝 코랄(`#FF4D6D`), 2px 아웃라인 | **DropWallet Japan**의 시부야·하라주쿠 팝업·컬렉터 감성에 최적 |

---

## 7. AI 에이전트 기반 개발 방법론 및 실행 로드맵

### 7.1 Agent-Native 저장소 및 Cursor 단계별 실행 표준
각 프로젝트는 루트에 `AGENTS.md`와 `.cursor/rules/*.mdc`를 배치하여 AI 에이전트가 공용 Supabase 보호 규칙, 영문 코드베이스, `ja → en → ko → ja` 언어 순환, 3개 화면 분리, Unsplash 24시간 분산 캐싱 규칙을 영구 준수하도록 강제합니다.

* **Step 1 (기반 구축):** 전역 규칙 영속화, Next.js + Serwist PWA 세팅, Zustand 상태머신, 3개 국어 JSON + `check:i18n`, 3개 레이아웃 셸 구축.
* **Step 2A (인트로 & 로비 코어):** S00 6초 인트로(사운드 Off / 영문 `Skip`), 전역 상단 우측 로그아웃 HUD, Edge-Snapping 플로팅 메뉴, 7장 카드 지갑(재정렬·초기화), Feature 1 가챠 룰렛.
* **Step 2B (인증 & 탐색 흐름):** 로그인/회원가입/Guest 72h, 3D 플립 카드, Feature 2 리퀴드 배터리 다이얼, Shimmer 로딩, Feature 4 틴더 스와이프 매칭.
* **Step 2C (상세·보안·게이미피케이션):** S06 패럴랙스 보고서 & Feature 3 티켓 찢기(고무 도장 + Confetti + `+150 XP`), 비밀번호 재확인 기반 `My Info`, `My Page`, `SystemStatusScreen`, Feature 5 이스터에그 리워드 박스, `Animation Lab`.
* **Step 3 (실연동 & 배포):** 공용 Supabase Auth/DB/RPC 연동, Unsplash 24시간 분산 수집기(`unsplash_staggered_harvester.py`), Gemini API 라우트, Python 크롤러(PDF 파서 / ETag 304 & 품절 감시), Playwright 3개 뷰포트(`390×780`, `760×450`, `1160×760`) E2E QA 후 Vercel 프로덕션 배포.

### 7.2 산출물 문서 인덱스 (생성 완료)
1. `grantdeck_japan_prd.md` — GrantDeck Japan 상세 개발 기획서
2. `dropwallet_japan_prd.md` — DropWallet Japan 상세 개발 기획서
3. `grantdeck_japan_design_bible.md` — GrantDeck Japan 디자인 바이블 및 상세서
4. `dropwallet_japan_design_bible.md` — DropWallet Japan 디자인 바이블 및 상세서
5. `menu_screen_design_bible_google_flow.md` — 3가지 컨셉 메뉴 화면 디자인 바이블 & Google Flow 영문 프롬프트 통합본
6. `grantdeck_cursor_master_prompt.md` — GrantDeck Japan Cursor 개발 진행 마스터 프롬프트
7. `dropwallet_cursor_master_prompt.md` — DropWallet Japan Cursor 개발 진행 마스터 프롬프트
8. `japan_quest_hub_whitepaper.md` — **본 종합 백서 (Master Whitepaper v1.0)**