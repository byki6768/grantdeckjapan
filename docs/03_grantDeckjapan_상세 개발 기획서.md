# [상세 개발 기획서] GrantDeck Japan
> **Project Code:** `grantdeck-japan`  
> **Ecosystem:** Japan Quest Hub (Pick-N-Go Tokyo · GrantDeck Japan · DropWallet Japan 공용 Supabase DB 공유)  
> **Reference DNA:** Weekend Quest (촉각적 모션 UX · 게이미피케이션) + Pick-N-Go (Zero-Cost 일본 데이터 파이프라인)  
> **Target Audience:** 일본 진출·창업을 준비하는 한국인, 재일 한국인·유학생, 일본 거주 2030 프리랜서·스타트업

---

## 1. 프로젝트 비전 및 핵심 가치

* **기획 배경:** 일본에는 정부·지자체·공공기관이 운영하는 수많은 보조금(`補助金`), 조성금(`助成金`), 피칭 대회, 스타트업 지원 제도가 존재하지만, ① 관공서 특유의 딱딱한 UI, ② 복잡한 일본어 공고문(`公募要領` PDF), ③ 외국인·해외법인 신청 가능 여부 불투명 때문에 한국인이 접근하기 매우 어렵습니다.
* **핵심 가치:** 딱딱한 지원사업 검색기를 **Weekend Quest 스타일의 카드 지갑·가챠·틴더 스와이프·티켓 찢기 게임**으로 재해석하여, **3초 만에 내 자격을 진단하고 재미있게 지원 결심까지 이끄는 게이미피케이션 PWA**를 구현합니다.
* **공용 DB 허브 전략:** `Pick-N-Go Tokyo` 및 `DropWallet Japan`과 **단일 Supabase 프로젝트**를 공유하여, 한 번의 로그인(SSO)으로 3개 앱의 XP·레벨·배지를 통합하고 크롤링·AI 비용을 극대화하여 절감합니다.

---

## 2. 전역 개발 원칙 (Non-Negotiable Standards)

1. **100% 영문 코드베이스:** 모든 폴더명, 파일명, 변수명, 함수명, DB 식별자, 주석, Git 커밋 메시지는 **영어(English)**로만 작성합니다. (비영문 초안은 `src/legacy_non_english/`에 격리)
2. **3개 국어 즉시 전환 (i18n) 및 순환 순서:**
   * `src/i18n/ja.json` (**일본어, Default**), `en.json` (영어), `ko.json` (한국어) 키 구조를 100% 일치시킵니다.
   * 상단 HUD 및 플로팅 메뉴의 언어 토글 순환 순서는 반드시 **`Ja (日) → En (EN) → Ko (한) → Ja (日)`** 순서로 동작하며, Zustand를 통해 새로고침 없이 0ms 즉시 전환됩니다.
3. **3개 화면 완전 분리 아키텍처:** CSS 미디어 쿼리에만 의존하지 않고 비즈니스 로직(`src/hooks/`, `src/lib/`)과 프레젠테이션 레이아웃을 완전히 분리합니다.
   * `src/layouts/mobile_portrait/` (Default, `390×780`)
   * `src/layouts/mobile_landscape/` (좌측 40% 카드 프리뷰 / 우측 60% 지갑·상세 분할, `760×450`)
   * `src/layouts/desktop/` (좌측 고정 사이드바 + 우측 3열 Revolut 그리드, `1160×760`)
4. **Zero-Cost 인프라:** GitHub Actions 크론 배치 + Supabase Free Tier(500MB/5GB 방어 설계) + Google Gemini 2.5 Flash + Pexels API + Vercel 자동 배포.

---

## 3. 디자인 시스템 & Weekend Quest 모션 DNA 이식

### 3.1 컬러 시스템 (Headspace Warm Light × Revolut Metallic)
* **캔버스 & 서피스:** Main Canvas `#FAF7F2` (크림 화이트), Sunlit Glow `#FFF3E0`, Lavender Mist `#F3F0FF`, Pure Surface `#FFFFFF` (`box-shadow: 0 10px 28px rgba(30,41,59,0.07)`), Primary Ink `#1E293B`, Muted Ink `#64748B`.
* **7개 Revolut 스타일 지갑 카드 그라데이션:**
  | 카드 번호 | 카테고리 | 그라데이션 (`From → To`) | 핵심 타겟 공고 |
  | :---: | :--- | :--- | :--- |
  | `01` | **AI 황금 공고 가챠 (Gacha)** | `#FF7A2F` → `#FF5E6C` | 내 조건과 90% 이상 일치하는 숨은 공고 랜덤 추첨 |
  | `02` | **스타트업·창업 보조금** | `#2EC4B6` → `#1FA2A6` | `創業補助金`, 초기 창업 자금·사무실 임차료 지원 |
  | `03` | **IT·DX·AI 도입 보조금** | `#3B9EFF` → `#2563EB` | `IT導入補助金`, 소프트웨어·클라우드·AI 툴 도입비 |
  | `04` | **외국인·해외법인 특화** | `#8B6DF6` → `#6366F1` | JETRO, 시부야 스타트업 비자, 해외 기업 일본 거점 지원 |
  | `05` | **도쿄 49개 구·시 지자체** | `#FFB703` → `#FB8500` | `tokyo_areas`(23구+26시) 구청·시청 지역 밀착형 보조금 |
  | `06` | **피칭 대회·액셀러레이터** | `#FF5E8E` → `#FF8A65` | 상금형 공모전, 글로벌 데모데이, 무상 보육 프로그램 |
  | `07` | **고용·인재·교육 조성금** | `#C68B59` → `#8D5B4C` | 요건 충족 시 지급되는 `助成金`(채용·직무교육·워라밸) |

### 3.2 5대 시그니처 애니메이션 + 재미 요소 (Fun & Juice)
1. **황금 공고 룰렛 (Grant Gacha — S01):**
   * `01` 카드 또는 `[Gacha Spin]` 탭 시 고속 관성 회전(`delay = 45 + progress^3 * 260`) 후 `Spring(stiffness: 420, damping: 22)` 탄성으로 당첨 공고가 튀어 오르며 화이트 버스트 & 스파클 연출.
2. **서류 준비도 배터리 다이얼 (Readiness Liquid Dial — S03):**
   * `10%`(아이디어만 있음) ~ `100%`(법인등기·사업계획서 완비) 다이얼 조절 시 원형 게이지 내부의 **SVG 액체 파도(`animate-liquid-wave`)** 수위와 캐릭터 표정(`motion.path`)이 실시간 모핑.
   * 준비도가 낮으면 심사 문턱이 낮은 공모전·조성금을, 높으면 수천만 엔 규모의 대형 보조금을 자동 우선 배치.
3. **한 손 공고 스와이프 매칭 (Swipe Match — S05):**
   * `useMotionValue(x)` 기반 카드 기울기(`-14deg ~ +14deg`)와 함께 우측 드래그 시 초록색 **`APPLY (도전!)`**, 좌측 드래그 시 회색 **`PASS (패스)`** 스탬프가 투명도 보간으로 등장.
   * 우측 스와이프 시 상단 **찜 포켓(Saved Pocket)** 카운터가 바운스되며 저장.
4. **지원 결심 티켓 찢기 & 고무 도장 (Tear-to-Start — S06):**
   * 상세 보고서 하단 탑승권의 가위 핸들을 절취선을 따라 `92%` 이상 드래그하면 티켓이 두 동강 나며 분리.
   * 동시에 **`CHALLENGE ACCEPTED` 고무 도장(`Rubber Stamp Slam`: `scale 2.4→1`, `rotate -22°→-6°`)**이 찍히고 Confetti 폭죽 + `+150 XP` 카운트업 + **지원 여권(Grant Passport)**에 마감 역산 3단계 체크리스트 자동 생성.
5. **이스터에그 업적 & 선물 상자 언박싱 (Reward Box):**
   * 숨겨진 행동 달성 시 스프링 선물 상자 팝업 등장 → 탭 시 개봉 연출:
     * 카드 지갑 3회 이상 재정렬 → `서류 정리의 달인 (Neat Organizer)`
     * 플로팅 메뉴 5회 연속 탭 → `보조금 헌터 (Grant Explorer)`
     * 가챠 룰렛 첫 실행 → `운명의 창업가 (Fate Founder)`
     * 첫 지원 티켓 찢기 완료 → `일본 진출 개척자 (Japan Pioneer)`
   * **Animation Lab(모션 도감):** 플로팅 메뉴에서 언제든 진입해 앱의 모든 모션을 개별 테스트할 수 있는 쇼케이스 제공.

---

## 4. 화면별 상세 사용자 흐름 (User Flow: S01 ~ S06 + 관제)

```text
[S01 로비: 7장 Revolut 카드 지갑 + 자유 부착 Edge-Snapping 플로팅 메뉴]
   ├── (01) AI 황금 공고 가챠 ──▶ 룰렛 회전 & 당첨 ──┐
   └── (02)~(07) 카테고리 카드 클릭 ────────────────┼──▶ (미로그인 시) [S02 게스트 로그인 & 3D 자격 플립 카드]
                                                    ▼
                                       [S03 준비도 리퀴드 다이얼 & 마감 기간 칩]
                                                    │
                                                    ▼
                                       [S04 Warm Shimmer AI 매칭 로딩]
                                                    │
                                                    ▼
                                  [S05 틴더 스와이프 매칭 (지원금·외국인여부·D-Day)]
                                                    │ (카드 탭 / 찜 포켓 열기)
                                                    ▼
                                [S06 패럴랙스 보고서 (원문 근거 발췌) & 티켓 찢기]
                                                    │ (티켓 찢기 완료)
                                                    ▼
                           [고무 도장 + Confetti + +150 XP + Grant Passport 체크리스트]
```

* **S02 3D 자격 프로필 플립 카드 (4장):** CSS `preserve-3d` / `rotateY(180deg)`로 탭할 때마다 앞뒤 성향 전환 → `app_users.profile_traits` JSONB에 저장.
  1. `법인 (法人)` ↔ `개인사업자 / 예비창업 (個人・創業前)`
  2. `일본 현지 거주 (日本在住)` ↔ `한국 / 해외 법인 (韓国・海外)`
  3. `업력 3년 미만 (初期)` ↔ `업력 3년 이상 (成長期)`
  4. `1인 / 소규모 팀` ↔ `5인 이상 기업`
* **S06 환각 방지 원문 근거 블록:** 다국어 AI 요약 바로 아래에 일본어 공고문 원문 발췌(`eligibility_quote_ja`, `deadline_quote_ja`)와 공식 PDF 다운로드 링크를 배치해 신뢰성을 100% 담보합니다.

---

## 5. 일본 안정적 DB 탐색 & 공용 Supabase 수집 파이프라인

### 5.1 검증된 일본 공식 데이터 소스 (`crawl_sources`)
1. **J-Grants (디지털청 보조금 전자신청 시스템):** 일본 전국·도쿄 보조금의 표준 모집 기간·상한액·공모요령 데이터.
2. **J-Net21 (중소기업기반기구):** 지자체별·분야별 지원사업 및 조성금 통합 카탈로그.
3. **ミラサポplus (경제산업성 중소기업 지원 포털):** IT도입보조금, 지속화보조금 등 핵심 제도 공식 안내.
4. **JETRO (일본무역진흥기구) & Tokyo Startup / Shibuya Startup Support:** 외국계 기업 및 외국인 창업가 전용 지원 프로그램.
5. **도쿄 49개 구·시 공식 홈페이지:** 기존 `tokyo_areas` 마스터 테이블(23구 + 26시)과 매핑되는 지자체별 창업·상공 지원 페이지.

### 5.2 Python 수집 봇 고도화 모듈 (`grant-bot/`)
* **`pdf_extractor.py`:** `PyMuPDF(fitz)`를 사용해 `公募要領` PDF에서 `応募資格`(지원 자격), `補助率・上限額`(보조율·상한액), `公募期間`(접수 마감 시각) 섹션만 추출해 Gemini 2.5 Flash에 전달.
* **`evidence_verifier.py`:** Gemini Structured Outputs 스키마에 `eligibility_quote_ja`와 `deadline_quote_ja`를 강제하고, 원문에 없는 조건은 `null`로 처리해 AI 환각을 원천 차단.
* **`budget_status_poller.py`:** 매일 1회(`cron: '0 22 * * *'`, JST 07:00) 활성 공고 URL의 `ETag`/본문을 경량 체크해 `公募終了`, `受付終了`, `予算上限に達したため` 키워드 감지 시 `grants.status`를 즉시 `budget_exhausted`로 전환하고 `grant_revisions`에 변경 이력 기록.

---

## 6. 공용 Supabase DB 연동 구조 (`Japan Quest Hub`)

별도의 DB를 구축하지 않고 공용 Supabase 허브의 테이블과 RPC를 그대로 사용합니다.
* **공용 테이블:** `app_users`(통합 SSO, `xp_total`, `level`, `badges`, `profile_traits`), `tokyo_areas`(도쿄 49개 구·시), `crawl_sources`(`target_apps`에 `'grantdeck'` 포함), `crawl_logs`.
* **전용 테이블:** `grants`(지원사업 마스터), `grant_revisions`(조기 마감·일정 변경 이력), `user_grant_passports`(찢어진 티켓·체크리스트·획득 XP).
* **공용 RPC & 자동화:** `award_user_xp()` 함수로 티켓 찢기 시 `+150 XP` 및 배지를 원자적으로 부여하며, `pg_cron`으로 Guest 계정 72시간 삭제 및 마감 7일 경과 공고 자동 정리를 수행합니다.

---

## 7. 단계별 개발 로드맵 (Cursor 실행 기준)

* **Phase 1 (수집 파이프라인):** `crawl_sources`에 일본 공식 소스 등록 → `pdf_extractor.py` 및 `budget_status_poller.py` 구현 → 초기 60일 치 일본 지원사업 적재 및 `SystemStatusScreen` 검증.
* **Phase 2 (로비 & 게이밍 코어):** Next.js + Serwist PWA 세팅 → 3개 레이아웃 분리(`mobile_portrait`, `mobile_landscape`, `desktop`) → `Ja → En → Ko → Ja` 언어 토글, 7장 Revolut 카드 지갑, Edge-Snapping 플로팅 메뉴, 황금 공고 가챠, 3D 자격 플립 카드 구현.
* **Phase 3 (매칭 & 패럴랙스 티켓):** 준비도 리퀴드 배터리 다이얼(S03) → Gemini API 매칭 엔드포인트(`/api/grant-match`) → 틴더 스와이프(S05) → Pexels 패럴랙스 보고서 & 티켓 찢기 + 고무 도장 + `award_user_xp` 연동(S06).
* **Phase 4 (이스터에그 & 배포):** 4종 이스터에그 리워드 박스, `Grant Passport`, `Animation Lab` 완성 → `check:i18n` 및 Playwright 3개 뷰포트 QA → Vercel 프로덕션 배포 및 공용 Supabase OAuth Redirect URL 연결.