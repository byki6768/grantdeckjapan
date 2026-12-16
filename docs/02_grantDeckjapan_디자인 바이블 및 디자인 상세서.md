# [디자인 바이블 및 디자인 상세서] GrantDeck Japan
> **Design Formula:** Headspace (따뜻하고 친근한 격려) × Revolut (세련된 메탈릭 카드 지갑) × Duolingo (도전과 성취의 게이미피케이션)  
> **Default Language & Cycle:** **日本語 (`ja`, Default) → English (`en`) → 한국어 (`ko`) → 日本語 (`ja`)**  
> **Viewport Architecture:** `mobile_portrait` (Default) / `mobile_landscape` / `desktop` 3개 독립 레이아웃

---

## 1. 브랜드 바이브 & 디자인 철학

* **문제 해결형 무드:** 일본 관공서 보조금 사이트의 딱딱하고 위압적인 표·PDF 화면을 완전히 탈피하여, *"일본 창업·진출 지원사업을 찾는 과정이 마치 황금 보물 지도를 펼치는 게임처럼 즐거운 경험"*을 제공합니다.
* **촉각적(Tactile) 인터랙션:** 모든 버튼과 카드는 60fps 스프링 물리(`transform`, `opacity` 중심)로 반응하며, `prefers-reduced-motion` 설정 시 부드러운 페이드 전환으로 우아하게 대체됩니다.
* **신뢰의 시각화:** 밝고 경쾌한 UI 속에서도 공고의 핵심 숫자(최대 지원액, 마감 D-Day)와 일본어 원문 근거(`公募要領` 발췌)는 높은 대비와 명확한 타이포그래피 계층으로 신뢰감을 전달합니다.

---

## 2. 컬러 시스템 (Color Palette)

### 2.1 캔버스, 서피스 & 시맨틱 컬러
| 역할 | HEX 코드 | Tailwind / CSS 용도 |
| :--- | :--- | :--- |
| **Main Canvas** | `#FAF7F2` | 앱 전체 기본 배경 (따뜻한 크림 화이트) |
| **Sunlit Glow** | `#FFF3E0` | 상단 방사형(Radial) 햇살 악센트 |
| **Lavender Mist** | `#F3F0FF` | 하단부 부드러운 파스텔 깊이감 |
| **Pure Surface** | `#FFFFFF` | 보고서, 프로필, 원문 근거 카드 (`shadow: 0 10px 28px rgba(30,41,59,0.07)`) |
| **Primary Ink** | `#1E293B` | 메인 타이틀 및 본문 (Deep Warm Slate) |
| **Muted Ink** | `#64748B` | 보조 설명, 기관명, 메타데이터 |
| **Subsidy Badge (補助金)** | `#0F766E` / `#CCFBF1` | 심사·후불형 보조금 강조 배지 |
| **Grant Badge (助成金)** | `#1D4ED8` / `#DBEAFE` | 요건 충족형 조성금 강조 배지 |
| **Foreigner OK Badge** | `#7C3AED` / `#EDE9FE` | 외국인·해외법인 신청 가능 하이라이트 |
| **Urgent / Budget Alert** | `#DC2626` / `#FEE2E2` | D-7 마감 임박 및 예산 소진 경고 |

### 2.2 7개 Revolut 스타일 지갑 카드 그라데이션
| 번호 | 카테고리 (`Ja` / `En` / `Ko`) | 그라데이션 (`From → To`) | 카드 디테일 |
| :---: | :--- | :--- | :--- |
| `01` | AI黄金ガチャ / AI Grant Gacha / AI 황금 공고 가챠 | `#FF7A2F` → `#FF5E6C` | 골드 EMV 칩 + 부유(Floating) 아이들 모션 |
| `02` | 創業補助金 / Startup Grants / 스타트업·창업 보조금 | `#2EC4B6` → `#1FA2A6` | 실버 EMV 칩 + 포인터 추적 광택(Sheen) |
| `03` | IT・DX導入 / IT & DX Subsidy / IT·DX·AI 도입 보조금 | `#3B9EFF` → `#2563EB` | 글래스 배지 + 비접촉(Wifi) 아이콘 |
| `04` | 外国人・海外法人 / Foreigner Friendly / 외국인·해외법인 특화 | `#8B6DF6` → `#6366F1` | 글로벌 엠블럼 워터마크 |
| `05` | 東京49地域 / Tokyo 49 Areas / 도쿄 49개 구·시 지자체 | `#FFB703` → `#FB8500` | 도쿄 구·시 카운터 배지 |
| `06` | コンテスト・公募 / Contests & Pitch / 피칭 대회·액셀러레이터 | `#FF5E8E` → `#FF8A65` | 트로피 모션 아이콘 |
| `07` | 雇用・人材助成金 / Hiring & HR Grants / 고용·인재·교육 조성금 | `#C68B59` → `#8D5B4C` | 웜 브론즈 메탈릭 텍스처 |

---

## 3. 타이포그래피 & 다국어 토글 규칙 (`Ja → En → Ko → Ja`)

### 3.1 폰트 스택 (3개 국어 균일 가독성)
* **Japanese (Default):** `Noto Sans JP` (`next/font/google`, weight 400/500/700)
* **English & Numbers:** `Plus Jakarta Sans` (`next/font/google`, 지원 금액·D-Day 숫자에 `tabular-nums` 적용)
* **Korean:** `Pretendard` (CDN/로컬 폰트, 일본어·영문과 x-height 밸런스 유지)

### 3.2 언어 토글 HUD 스펙 (필수 순환 규칙)
* **순환 순서:** **`日 (ja, Default)` → `EN (en)` → `한 (ko)` → `日 (ja)`**
* **배치 위치:** 모든 화면 상단 우측 고정 HUD 및 자유 부착형 플로팅 메뉴 내부.
* **오버플로우 방어:** 일본어(한자+가나)와 영어(긴 단어), 한국어 간 텍스트 길이 차이를 흡수하기 위해 버튼·칩은 `min-h-[44px]`, `truncate` 또는 유연한 2줄 래핑을 적용합니다.

---

## 4. 3개 화면 완전 분리 레이아웃 상세 스펙

| 레이아웃 모드 | 기준 뷰포트 | S01 로비 카드 지갑 | S03 다이얼 & S05 스와이프 | S06 상세 보고서 |
| :--- | :--- | :--- | :--- | :--- |
| **`mobile_portrait`** (Default) | `390 × 780` | 7장 수직 겹침 스택(`marginTop: -52px`), `Reorder.Group` 드래그 재정렬 | 세로 단일 컬럼, 엄지손가락 한 손 스와이프 최적화 | 풀블리드 Pexels 패럴랙스 헤더 + 하단 티켓 찢기 |
| **`mobile_landscape`** | `760 × 450` | 좌측 40% 선택 카드 프리뷰 & `[Reset Order]` / 우측 60% 스크롤 리스트 | 좌측 45% 스와이프 덱 / 우측 55% 지원금·자격 요약 패널 | 좌측 이미지·핵심 스펙 고정 / 우측 본문·티켓 스크롤 |
| **`desktop`** | `1160 × 760` | 좌측 고정 내비게이션 사이드바 + 우측 **3열 그리드 (`@dnd-kit/sortable`)** | 중앙 스와이프 덱 + 우측 AI 매칭 근거 사이드 패널 | 매거진 스타일 2컬럼(원문 근거 블록 우측 Sticky) |

---

## 5. 화면별 컴포넌트 및 시그니처 모션 상세 (S01 ~ S06 + 부가)

### S01. 로비 (Revolut Card Wallet & Floating Menu)
* **카드 인터랙션:** 마우스/터치 좌표에 반응하는 `radial-gradient` 다이나믹 광택(Light Sheen), 탭 시 `scale(0.97)` 피드백, `[Reset Order]` 클릭 시 Spring(`stiffness: 320, damping: 26`)으로 01~07 복귀.
* **플로팅 메뉴 (Edge-Snapping):** 6px 이상 이동 시 드래그로 판정, 손을 떼면 좌/우 가장자리로 자석 스냅. 탭 시 Staggered Spring으로 `[언어 순환(日→EN→한)]`, `[레이아웃 전환]`, `[Grant Passport]`, `[System Status]`, `[Animation Lab]` 펼침.
* **Feature 1 — 황금 공고 가챠 (Gacha Spin):** `delay = 45 + progress^3 * 260` 감속 곡선 → 당첨 시 `Spring(stiffness: 420, damping: 22)` 확대 + 화이트 버스트 + 스파클.

### S02. 게스트 로그인 & 3D 자격 플립 카드
* 닉네임 미입력 시 수평 `Shake` 애니메이션(`x: [0, -8, 8, -6, 6, 0]`) + 인라인 안내.
* 4장의 자격 카드(`법인/개인`, `일본거주/해외`, `3년미만/이상`, `소규모/기업`)는 CSS `preserve-3d` & `rotateY(180deg)`로 탭할 때마다 3D 회전.

### S03. 서류 준비도 리퀴드 배터리 다이얼 & 마감 칩
* **Feature 2 — Liquid Wave Dial:** `10% ~ 100%` 슬라이더에 따라 원형 게이지 내부 SVG 파도가 출렁이며 상승, 중앙 캐릭터의 입꼬리(`motion.path`)와 배경 파스텔 톤이 실시간 모핑.
* **마감 칩 5종:** `AI 추천`(Breathing Halo 후광), `D-7 긴급`, `이번 달`, `3개월 이내`, `상시 모집` (Scale Down + Ripple).

### S04. Warm Shimmer AI 매칭 로딩
* 따뜻한 크림 톤(`#FFF8EE`)의 Skeleton 카드 위로 빛이 흐르는 `Warm Shimmer` + 회전하는 골드 엠블럼 아이콘.

### S05. 한 손 공고 스와이프 매칭
* **Feature 3 — Tinder Swipe Physics:** `useMotionValue(x)` → `rotate: [-14deg, 14deg]` 연동. 우측 드래그 시 초록 `APPLY`, 좌측 드래그 시 회색 `PASS` 스탬프 페이드인.
* 데스크톱·접근성 대응을 위해 카드 하단에 `[PASS]` / `[APPLY]` 물리 버튼 병행 배치. 우측 스와이프 시 상단 **Saved Pocket** 배지 바운스.

### S06. 패럴랙스 보고서, 원문 근거 블록 & 티켓 찢기
* **상단 헤더:** Pexels API 이미지(`avgColor` 블러업 플레이스홀더) + 스크롤 연동 Parallax + 포토그래퍼 크레딧(`Photos provided by Pexels`).
* **원문 근거 카드 (Trust Block):** 다국어 요약 바로 아래에 일본어 공고문 원문(`eligibility_quote_ja`, `deadline_quote_ja`)을 인용 박스 형태로 배치하고 공식 PDF 링크 연결.
* **Feature 4 — Tear-to-Start Ticket:** 점선 절취선 위 가위 핸들을 `92%` 이상 밀어 찢으면 티켓이 분리되며 **`CHALLENGE ACCEPTED` 고무 도장(`scale: 2.4→1`, `rotate: -22°→-6°`, `damping: 16`)** 착지 + `canvas-confetti` + `+150 XP` Count Up.

### 부가 화면: Grant Passport · 이스터에그 리워드 박스 · System Status · Animation Lab
* **Feature 5 — Easter Egg Reward Box:** 조건 달성 시 스프링 선물 상자 팝업 → 탭 시 개봉하며 배지 획득.
* **System Status:** `crawl_sources` 및 `crawl_logs`를 KPI 카드(활성 공고 수, 최근 수집 시각, 예산 소진 감지 수)로 시각화.
* **Animation Lab:** 위 모든 모션을 `Replay` 버튼으로 개별 테스트하는 모션 도감.