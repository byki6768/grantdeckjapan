# GrantDeckJapan 앱 업데이트 요청 (일본 구인 데이터 수집 파이프라인 구축)

> 개정: 2026-12-28. 현황 분석 결과와 합의된 결정(별도 수집 테이블, 60초 이상 간격, 채용 전용 화면, Step 2~3 우선 구현)을 반영했습니다.

## 1. 프로젝트 목표 및 배경
**GrantDeckJapan**은 **비영리**로 운영되는 앱입니다. 이 앱에 **일본 구인·구직 데이터를 합법적이고 안정적으로 자동 수집·정규화하여 노출하는 기능**을 추가합니다.
한국에서 별도의 일본 현지 법인이나 유료직업소개업 허가 없이 운영할 수 있도록, **순수 코딩 기반의 어그리게이터(검색·링크 연결) 구조**로 구현합니다.

### 최우선 운영 정책 (반드시 코드로 강제)
데이터를 제공하는 소스에 **최소한의 부담**만 주면서, **장기적으로 데이터를 지속적으로** 가져오는 구조를 목표로 합니다. 신선도나 수집량보다 소스 보호를 우선합니다. 이 정책은 환경변수로 완화할 수 없도록 코드에 하한·상한을 고정합니다.

---

## 2. 필수 준수 사항 (법적·운영 가이드라인)
1. **원문 리다이렉트(Redirect-Only) 원칙:**
   - 사용자가 앱에서 '지원하기' 버튼을 누르면 앱 내부에서 이력서를 받지 않고, 반드시 **원본 일본 기업의 채용 공고 URL(`apply_url`)로 새 탭 이동**하도록 구현합니다.
   - `apply_url`은 `https` URL만 저장하고, 링크에는 `rel="noopener noreferrer"`를 붙입니다.
2. **대형 포털 무단 크롤링 금지:**
   - 리크나비, 마이나비, doda, Indeed, 엔재팬, 비즈리치, Wantedly, LinkedIn 등 대형 구인 포털은 코드의 차단 목록으로 제외합니다.
   - 오직 **① 글로벌 ATS 공개 API**와 **② 개별 기업 공식 채용 페이지의 `JSON-LD`**만 수집합니다.
3. **저부담·지속 가능 수집:**
   - 크롤링 전 `robots.txt` 허용 여부를 확인합니다. 404/410이면 허용하고, 401/403/429/5xx나 네트워크 오류이면 **수집하지 않습니다**.
   - `robots.txt`의 `Crawl-delay`가 더 길면 그 값을 따릅니다.
   - 모든 외부 요청(`robots.txt` 포함) 사이에 **최소 60초 + 30~90초 랜덤 지연**을 둡니다. 병렬 요청은 하지 않습니다.
   - 비영리 앱임을 밝히는 명확한 `User-Agent`를 설정합니다.
   - 같은 소스는 **최소 24시간에 한 번**만 수집합니다.
   - 1회 실행당 소스 수와 하루 전체 요청 수에 고정 상한을 둡니다. (기본: 실행당 2개 소스, 24시간 12회 요청 / 최대: 실행당 4개, 24시간 24회)
   - `ETag` / `Last-Modified` 조건부 요청으로 변경이 없으면 본문을 다시 받지 않습니다.
   - 실패 시 즉시 재시도하지 않습니다. UTC 하루 최대 3회, 1시간 이상 간격으로 점점 늘려 재시도합니다.
   - 429/503이면 `Retry-After`를 따르고 해당 실행을 중단합니다. 401/403이나 `robots.txt` 거부이면 해당 소스를 7일간 쉽니다.
   - 리다이렉트를 자동으로 따라가지 않아 간격 제어를 우회하는 요청이 생기지 않게 합니다.
4. **저장 최소화:**
   - 공고 본문 전체 대신 짧은 발췌(최대 400자)와 원문 링크를 저장합니다.
   - 비활성 공고와 오래된 로그는 30일 후 정리합니다.
5. **법적 확인:** 원문 링크 연결 구조만으로 직업소개 관련 요건이 충족된다고 단정하지 않으며, 운영 전 법률 검토를 권장합니다.

---

## 3. 구현할 데이터 수집 파이프라인 (3단계)

### ① 1순위: 글로벌 ATS 공개 API 연동 (MVP 우선 구현)
인증 키 없이 공개 JSON 데이터를 제공하는 글로벌 ATS의 Public Job Board API를 호출해 일본 근무 공고만 필터링합니다.
- **Greenhouse API:** `https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true`
- **Lever API:** `https://api.lever.co/v0/postings/{company_token}?mode=json`
- 보드 하나당 요청 1회로 목록 전체를 받습니다. 응답이 크기 한도를 넘으면 잘라서 쓰지 않고 실패로 처리합니다.
- **필터링 조건:** `location`, 오피스, 국가 코드, 메타데이터에 `Japan`, `Tokyo`, `Osaka`, `Fukuoka`, `日本`, `東京`, `大阪` 등 일본 지역이 포함된 공고만 선별합니다.
  - `リモート` / `Remote`만으로는 일본 공고로 보지 않습니다. 일본 지역 신호가 함께 있어야 합니다.
  - 본문 전체에서 지명을 찾지 않습니다. 해외 공고가 일본을 언급하는 경우를 막기 위함입니다.
  - 근무지가 `Hybrid`처럼만 적힌 일본 전용 보드는 소스 설정 `assume_japan = true`로 명시합니다. 이 설정은 모호한 근무지에만 적용되며, 해외 지역이 명시된 공고는 제외합니다.
- 수집이 정상적으로 끝났을 때만, 목록에서 사라진 공고를 `is_active = false`로 처리합니다. 실패·304·비정상적으로 빈 응답에서는 기존 공고를 유지합니다.

### ② 2순위: 일본 기업 공식 채용 페이지 `JSON-LD` 크롤링
일본 기업 채용 페이지 HTML 내부에 Google for Jobs 노출용으로 심어진 구조화 데이터만 안정적으로 파싱합니다.
- `<script type="application/ld+json">` 블록 중 `@type: "JobPosting"` 데이터를 우선 추출합니다. `@graph`와 배열 형태도 처리합니다.
- CSS 선택자 의존도를 최소화하고, `sitemap.xml` 또는 지정된 채용 목록 URL을 통해 개별 공고 URL을 탐색합니다.
- 60초 이상 간격 때문에 한 번에 모든 공고를 열 수 없으므로, 커서를 저장해 여러 날에 걸쳐 조금씩 순환 수집합니다.
  - 한 번 방문할 때 공고 페이지는 기본 3개(최대 5개)만 엽니다.
  - 목록·sitemap은 7일에 한 번, 같은 공고 페이지는 14일에 한 번만 다시 확인합니다.
  - 같은 호스트의 링크만 따라가며, ATS 수집과 하루 요청 예산을 함께 사용합니다.
- 재수집 시 **HTTP 404/410** 응답이 오거나 `validThrough`(마감일)가 지난 공고는 DB에서 `is_active = false`로 만료 처리합니다.

### ③ 데이터 정규화 및 중복 제거
수집된 일본어 공고 데이터를 앱에서 검색·필터링하기 좋게 표준화합니다.
- **일본어 전처리:**
  - 전각 문자/숫자를 NFKC로 반각 통일하고, `万`·`千`·`億` 단위를 금액으로 환산합니다 (예: `５００万円` → `5000000`).
  - 급여 단위 분리 (`年収` 연봉 / `月給` 월급 / `日給` 일급 / `時給` 시급)
  - 근무지 행정구역 분리 (`도도부현` / `시구정촌`)
  - 고용 형태 표준화 (정규직, 계약직, 파트타임, 인턴, 기타)
  - (선택) 경량 LLM API를 활용한 한국어/영어 핵심 요약 생성 인터페이스 마련. 기본값은 꺼짐이며, 켜더라도 실행당 호출 수를 제한합니다.
- **중복 제거:** `(source_type, external_id)` 기준으로 `UPSERT`하고, `canonical_url`이 같은 기존 공고가 있으면 그 행에 병합합니다.
  - `external_id`는 `{board_token}:{posting_id}` 형식으로 보드 간 충돌을 막습니다.
  - `canonical_url`은 추적 파라미터만 제거하고 `gh_jid` 같은 공고 식별 파라미터는 유지합니다.

---

## 4. 데이터베이스 스키마 요구사항 (Supabase / PostgreSQL)
기존 `crawl_sources`와 `crawl_logs`는 Japan Quest Hub의 공유 테이블이므로 **변경하지 않습니다.** 채용 파이프라인은 GrantDeck 전용 테이블을 사용합니다.

1. **`job_crawl_sources` (수집 대상 관리)**
   - `id`, `company_name`, `source_type` (`greenhouse` | `lever` | `json_ld`), `target_identifier` (ATS 토큰 또는 URL), `is_active`, `last_crawled_at`
   - 추가: `assume_japan`, `crawl_interval_hours`(24 이상), `next_crawl_at`, `etag`, `last_modified`, `fail_count_day`, `fail_window_start`, `paused_reason`, `crawl_cursor`
2. **`jobs` (정규화된 채용 공고)**
   - `id`, `source_id`, `external_id`, `company_name`, `title`, `location_raw`, `prefecture`, `salary_type`, `salary_min`, `salary_max`, `employment_type`, `description`, `apply_url` (원문 링크), `valid_through`, `is_active`, `created_at`, `updated_at`
   - 추가: `source_type`, `canonical_url`, `city`, `is_remote`, `salary_currency`, `summary_en`, `summary_ko`, `content_hash`, `last_seen_at`
3. **`job_crawl_logs` (수집 실행 및 오류 로그)**
   - `id`, `source_id`, `status` (`success` | `failed` | `skipped` | `not_modified`), `jobs_found`, `jobs_upserted`, `error_message`, `executed_at`
   - 추가: `jobs_deactivated`, `request_count`, `duration_ms`

권한: 공개 읽기는 활성 `jobs`만 허용합니다. 쓰기는 `service_role`만 가능합니다. 마이그레이션은 파일로 먼저 작성하고 확인 후 공유 DB에 적용합니다.

---

## 5. 자동화 및 배포 고려사항
- 하루 1회 자동 실행을 기본으로 하고, 최대 하루 2회를 넘지 않도록 GitHub Actions Cron을 설정합니다. 기존 보조금 수집 워크플로와 실행 시각을 겹치지 않게 하고 `concurrency`로 중복 실행을 막습니다.
- 수집 모듈은 `bots/jobs-bot/`에 독립적으로 구성합니다. 향후 해외 IP를 차단하는 일본 사이트가 발생할 경우를 대비해 **도쿄 리전(`asia-northeast1`)**으로 분리 배포할 수 있도록 컨테이너 설정을 둡니다. 차단을 우회하기 위한 프록시나 IP 교체는 사용하지 않습니다.

---

## 6. 화면 연동 요구사항
- 채용 공고는 보조금용 `grants`와 섞지 않고 **채용 전용 목록·필터·상세 화면**으로 보여줍니다.
- 진입점은 로비의 채용·구인 카드와 AI 카드의 구인·구직 경로입니다.
- 필터: 도도부현, 고용 형태, 급여 유형, 원격 여부.
- 채용 데이터가 없을 때 다른 카테고리의 보조금으로 대체하지 않습니다.
- 기존 i18n(ja/en/ko)과 3분리 레이아웃 규칙을 따릅니다.

---

## 7. Cursor 작업 진행 순서 (Step-by-Step)
한 번에 모든 코드를 덮어쓰지 말고, 아래 순서대로 단계별 확인을 받으며 진행합니다.

1. **Step 1 (현황 분석) — 완료:** Next.js + TypeScript, Supabase(`@supabase/supabase-js`, ORM 없음), Python 수집기 + GitHub Actions 구조를 확인했습니다.
2. **Step 2 (DB 및 모델 설계):** `job_crawl_sources`, `jobs`, `job_crawl_logs` 마이그레이션과 TypeScript 모델을 작성합니다.
3. **Step 3 (MVP 수집기 구현):** Greenhouse 및 Lever 공개 API에서 일본 공고를 수집·정규화해 DB에 `UPSERT`하는 모듈과 테스트용 샘플 기업 리스트를 구현합니다. 오프라인 테스트와 dry-run 모드를 포함합니다.
4. **Step 4 (JSON-LD 크롤러 구현):** 기업 공식 채용 페이지에서 `JobPosting` JSON-LD를 추출하고 만료 공고를 비활성화하는 크롤러 모듈을 구현합니다.
5. **Step 5 (UI 연동 및 스케줄러):** 채용 전용 화면에 공고를 표시하고(필터링 포함), '지원하기' 클릭 시 `apply_url`로 이동하도록 연결한 뒤 자동 실행 스케줄러 설정을 마무리합니다.

**Step 1~5** 구현을 마쳤습니다.
- 화면: 채용·구인 카드 또는 AI 카드의 구인·구직 경로에서 자격 확인 후 채용 전용 화면(`jobs`)으로 이동합니다. 데이터는 `/api/jobs`가 DB에서만 읽습니다.
- 스케줄러: `.github/workflows/grantdeck_jobs_ingest.yml`이 매일 04:45(JST)에 한 번 실행됩니다.
