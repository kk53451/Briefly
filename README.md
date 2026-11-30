# Briefly

이 브랜치의 Kotlin/Compose Android 구현과 빌드·실기기 검증 방법은 [네이티브 Android 안내](native-android/README.md)에 있습니다.

> **2026-10-29 원본 보존 정리:** 이 브랜치에는 저장소 분리 전의 코드·디자인·검증 기록을 보존합니다. 후속 마이그레이션은 별도 저장소에서 진행합니다. [Git 정리 범위와 검증](docs/maintenance/original-repository-cleanup-2026-10-29.md), [노트북 서버 계획](docs/plans/briefly-home-laptop-server-2026-10-28.md)을 참고하세요. 아래 설치 안내는 기존 구현 기준입니다.

모바일·웹 통합을 위한 [Expo 기술 검증 클라이언트](client/README.md)가 `client/`에 추가되었습니다. 확정 디자인 0.3의 샘플 회차를 읽고 같은 구간의 실제 음성을 재생합니다. 아래 Python/Flutter 실행 안내는 기존 제품 기준입니다.

> 디자인 리비전을 이어가는 다음 세션은 [HANDOFF.md](HANDOFF.md)를 먼저 읽어 주세요. 확정 BI, 최신 시안, 실행·검증 방법과 Git 보관 상태를 정리했습니다.

한국어 뉴스를 모아 주요 이슈를 정리하고, 두 진행자가 대화하는 팟캐스트로 만드는 개인 프로젝트입니다.
Python 배치가 콘텐츠를 생성해 Supabase에 저장하고, Flutter 앱이 기사·브리핑·오디오를 읽습니다.
오전·오후 브리핑을 생성하는 구조이며, 정기 실행은 사용자가 별도로 등록합니다.

- **뉴스 피드**: 정치·경제·사회·문화·국제·IT/과학 6개 카테고리의 기사와 주요 헤드라인
- **통합 브리핑**: 정치·경제·국제의 주요 토픽을 엮은 대본과 오디오. 목표 분량은 8~10분
- **모바일 앱**: 뉴스 탐색·검색·기사 상세·팟캐스트 재생, Kakao/Google 로그인과 게스트 모드

[구조](#구조) · [설치](#설치) · [실행](#실행) · [검증](#검증) · [문제 해결](#문제-해결) · [보존 자료](#현재-범위와-보존-자료)

## 구조

`backend/`는 한 번 실행한 뒤 종료하는 **로컬 배치 CLI**입니다.
앱은 Supabase를 직접 사용하므로 별도의 Briefly HTTP 서버를 실행할 필요가 없습니다.

```mermaid
flowchart LR
    N[네이버 뉴스] --> B["backend/ · Python 배치"]
    B -->|기사·헤드라인·대본| D[(Supabase Postgres)]
    B -->|팟캐스트 오디오| S[Supabase Storage]
    D --> F["flutter/ · 모바일 앱"]
    S --> F
    A[Supabase Auth] --> F
```

배치는 다음 순서로 동작합니다.

1. 네이버 기사 수집 → KURE-v1 임베딩 → 중복 제거 → UMAP/HDBSCAN 클러스터링
2. 토픽 순위와 대표 기사를 `news_cards`에 저장하고, 로컬 Gemma4(llama.cpp 기본, Ollama 선택)로 헤드라인을 생성해 `headlines`에 저장
3. 하드뉴스 3분야의 주요 토픽으로 OpenAI 대본 생성 → NotebookLM 오디오 생성 → `podcasts`와 Storage에 저장

대본에는 기사 출처 태그를 사용하며, 숫자 대조와 문장 후처리를 수행합니다.
Discord 알림과 Grafana Loki 계측은 선택적으로 연결할 수 있습니다.

| 구성 | 주요 기술 |
|---|---|
| 수집·분석 | Python 3.12, httpx, BeautifulSoup, sentence-transformers, UMAP, HDBSCAN |
| 생성 | KURE-v1, llama.cpp Gemma 4 E4B (Ollama 선택), OpenAI `gpt-5.4`, `notebooklm-py` |
| 데이터·인증 | Supabase Postgres, Storage, Auth |
| 앱 | Flutter, Riverpod, go_router, just_audio |

```text
Briefly/
├── backend/
│   ├── app/tasks/scheduler.py    # 배치 진입점
│   ├── app/services/            # 수집·분석·생성·저장
│   ├── app/db/migrations/       # DB 초기화·변경 SQL
│   ├── test/                   # 수동 검증 CLI와 fixtures/
│   ├── .env.example
│   └── requirements.txt
├── flutter/
│   ├── lib/                    # 앱 화면·상태·데이터 조회
│   ├── android/                # Android 프로젝트
│   ├── ios/                    # iOS 프로젝트
│   ├── .env.example
│   └── pubspec.yaml
└── docs/                       # 디자인·실험·과거 구현 기록
```

## 설치

### 준비할 것

| 실행 범위 | 필요한 환경 |
|---|---|
| 공통 | Git, 본인 소유의 Supabase 프로젝트 |
| 배치 | Python 3.12, llama.cpp 또는 Ollama, 모델을 저장할 디스크 공간. GPU 사용 권장 |
| 대본 생성 | OpenAI API 키와 모델 사용 권한 |
| 오디오 생성 | NotebookLM을 사용할 Google 계정과 브라우저 로그인. 정확한 재생 길이 추출을 위해 FFmpeg의 `ffprobe` 권장 |
| 앱 | [Flutter SDK](https://docs.flutter.dev/install), Dart `>=3.11.5 <4.0.0`을 만족하는 버전 |
| Android | JDK 17, Android SDK와 에뮬레이터 또는 실제 기기. `flutter doctor -v`로 도구 확인 |
| iOS | macOS, Xcode, 시뮬레이터 또는 실제 기기 |

이미 콘텐츠가 있는 Supabase에 앱만 연결하려면 Python·Ollama·생성용 API 키 없이 Flutter 설정부터 진행할 수 있습니다.
새 프로젝트에는 콘텐츠가 없으므로 기사·오디오를 보려면 배치를 실행해야 합니다.
OpenAI 호출과 외부 서비스 사용에는 계정별 비용·한도가 적용됩니다.

### 1. 저장소 받기

```bash
git clone https://github.com/kk53451/Briefly.git
cd Briefly
```

### 2. Supabase 준비

**새 프로젝트**의 SQL Editor에서 [마이그레이션 폴더](backend/app/db/migrations/)의 다음 파일을 순서대로 실행합니다.
기존 DB에서는 적용 이력을 먼저 확인하세요. 초기 스키마와 일부 ALTER 문은 반복 실행용이 아닙니다.

1. [0001_init_schema.sql](backend/app/db/migrations/0001_init_schema.sql)
2. [0002_rls_policies.sql](backend/app/db/migrations/0002_rls_policies.sql)
3. [0003_storage_bucket.sql](backend/app/db/migrations/0003_storage_bucket.sql)
4. [0005_rename_frequencies_to_podcasts.sql](backend/app/db/migrations/0005_rename_frequencies_to_podcasts.sql)
5. [0007_add_podcast_title_and_covered_keywords.sql](backend/app/db/migrations/0007_add_podcast_title_and_covered_keywords.sql)
6. [0008_add_podcast_duration_sec.sql](backend/app/db/migrations/0008_add_podcast_duration_sec.sql)
7. [0009_add_news_cards_hero_image.sql](backend/app/db/migrations/0009_add_news_cards_hero_image.sql)
8. [0010_add_news_cards_keywords.sql](backend/app/db/migrations/0010_add_news_cards_keywords.sql)

`0004`와 `0006`은 이전 오디오 정리 작업입니다. `storage.objects`를 SQL로 직접 삭제하는 구현이어서 이 기본 설치 순서에서는 제외합니다.
오디오 보관 기간 자동화는 [Storage API를 사용하는 방식](https://supabase.com/docs/guides/storage/management/delete-objects)으로 별도 보완해야 합니다.

그다음 Data API를 활성화하고 `public` 스키마가 노출 대상인지 확인한 뒤, 다음 권한을 적용합니다.
[테이블 접근 권한과 RLS](https://supabase.com/docs/guides/api/securing-your-api)는 함께 필요합니다. RLS 정책은 위의 `0002`에 있습니다.

```sql
grant usage on schema public to anon, authenticated, service_role;

grant select on public.news_cards, public.headlines, public.podcasts
  to anon, authenticated;
grant select, insert, update on public.news_cards, public.headlines, public.podcasts
  to service_role;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
```

설치 후 데이터 구조는 다음과 같습니다.

| 테이블·버킷 | 용도 |
|---|---|
| `news_cards` | 대표 기사, 카테고리, 날짜·슬롯, 순위, 이미지, 본문·키워드 |
| `headlines` | 카테고리별 브리핑. 헤드라인 배열은 `items`에 저장 |
| `podcasts` | 날짜·슬롯별 통합 브리핑. `script`, `audio_path`, `title`, `duration_sec`, `covered_keywords` |
| `profiles` | 가입 시 생성되는 프로필, 관심사, 온보딩 완료 여부 |
| `bookmarks` | 북마크용 테이블. 앱 저장 기능 연결은 미완성 |
| `briefly-audio` | 공개 오디오 버킷. `{date}/briefing_AM.mp3` 또는 `briefing_PM.mp3` 저장 |

앱은 `audio_path`로 Storage 공개 URL을 만듭니다. 기본 버킷은 `briefly-audio`입니다.
다른 이름을 사용하려면 버킷·Storage 정책을 준비하고 backend와 Flutter의 `SUPABASE_AUDIO_BUCKET`을 같은 값으로 지정하세요.

로그인 기능을 사용하려면 다음도 설정합니다.

- Supabase Auth에서 사용할 [Kakao](https://supabase.com/docs/guides/auth/social-login/auth-kakao)·[Google](https://supabase.com/docs/guides/auth/social-login/auth-google) provider를 활성화하고 OAuth 앱 정보를 등록합니다.
- Supabase의 허용 redirect URL에 `briefly://auth-callback`을 추가합니다. Kakao 개발자 콘솔의 redirect URI에는 Supabase가 표시하는 `https://<project-ref>.supabase.co/auth/v1/callback`을 사용합니다.
- Google 네이티브 로그인은 플랫폼별 앱 식별자·인증서·클라이언트 ID 설정도 필요합니다. 앱의 기본 식별자는 `com.briefly.briefly`입니다.

### 3. 백엔드 준비

저장소 루트에서 아래 **OS에 맞는 블록 하나**를 실행합니다. 기존 `.env`가 있다면 복사 단계를 생략하세요.

**Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
cp .env.example .env
```

이후 명령은 활성화된 가상환경과 `backend/` 디렉터리를 기준으로 합니다.
CUDA를 사용할 경우 [PyTorch 설치 안내](https://pytorch.org/get-started/locally/)에서 GPU·드라이버에 맞는 패키지를 먼저 설치하세요.

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

`requirements.txt`에서 현재 코드와 호환되는 `notebooklm-py[browser]==0.8.5`, `openai==1.109.1`, `supabase==2.33.0`을 지정합니다.
Windows·Python 3.12·CPU 환경의 검증 버전을 그대로 설치하려면
`python -m pip install -r requirements-windows-cpu.lock.txt`를 사용하세요.
이 lockfile은 CUDA·다른 OS용이 아닙니다. 해당 환경에서는 위의 `requirements.txt`와 하드웨어에 맞는 PyTorch를 사용하세요.

[backend/.env.example](backend/.env.example)을 참고해 `backend/.env`에 값을 입력합니다.

| 변수 | 용도 |
|---|---|
| `SUPABASE_URL` | 사용할 프로젝트의 `https://<project-ref>.supabase.co` 주소 |
| `SUPABASE_SERVICE_ROLE_KEY` | 배치 쓰기용 **legacy `service_role` JWT 키** |
| `SUPABASE_AUDIO_BUCKET` | 기본 `briefly-audio`. Flutter와 같은 버킷 |
| `HEADLINE_PROVIDER` | 기본 `llama_cpp`. 기존 Ollama 사용 시 `ollama` |
| `LLAMA_CPP_BASE_URL`, `LLAMA_CPP_MODEL` | 기본 `http://127.0.0.1:8080/v1`, `gemma4-e4b`. 서버의 `--alias`와 일치해야 함 |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Ollama 선택 시 `http://localhost:11434`, `gemma4:e4b-it-q4_K_M` |
| `OPENAI_API_KEY` | 대본 생성·평가에 사용하는 키 |
| `OPENAI_MODEL`, `OPENAI_JUDGE_MODEL` | 기본 예시 `gpt-5.4`. 계정에서 사용할 모델로 설정 |
| `DISCORD_WEBHOOK_URL`, `DISCORD_PIPELINE_WEBHOOK_URL` | 선택: 오류·진행 알림. 미설정 시 알림 생략 |
| `GRAFANA_LOKI_URL`, `GRAFANA_LOKI_USER`, `GRAFANA_LOKI_TOKEN` | 선택: 세 값이 모두 있을 때 Loki 계측 활성화. URL은 `/loki/api/v1/push`를 뺀 호스트 주소 |
| `GRAFANA_LOKI_ENV` | 선택: Loki 환경 라벨. 기본 `prod`, 검증 환경은 `smoke` 등으로 지정 |

현재 [백엔드 키 검증](backend/app/utils/supabase_client.py)은 JWT 형식만 받습니다.
따라서 이 코드에서는 `sb_secret_...` 대신 legacy `service_role` 키를 사용합니다. 키 종류는 [Supabase API 키 안내](https://supabase.com/docs/guides/getting-started/api-keys)를 참고하세요.
이 키는 백엔드에만 두고 Flutter `.env`에는 넣지 마세요.

**로컬 모델 준비**

기본 llama.cpp 실행 방법은 아래 [수집·요약 실행 안내](#실제-뉴스-수집요약만-실행-llamacpp)를 따릅니다.
아래는 `backend/.env`에 `HEADLINE_PROVIDER=ollama`를 지정한 경우의 설치 방법입니다.

[Ollama](https://docs.ollama.com/quickstart)를 설치하고 실행한 뒤, 코드에서 사용하는 모델을 받습니다.

```bash
ollama pull gemma4:e4b-it-q4_K_M
ollama list
```

Ollama 서버가 실행 중이 아니라면 별도 터미널에서 `ollama serve`를 실행합니다.
주소와 모델명은 `backend/.env`의 `OLLAMA_BASE_URL`, `OLLAMA_MODEL`로 바꿀 수 있습니다.
KURE-v1 임베딩 모델은 첫 사용 시 내려받으며, CUDA 사용 여부는 `python -c "import torch; print(torch.cuda.is_available())"`로 확인할 수 있습니다.
`konlpy`와 JVM은 Python 배치의 필수 의존성이 아닙니다. Okt를 설치하지 않으면 정규식 토크나이저로 동작합니다.

**오디오 생성용 로그인**

```bash
python -m playwright install chromium
notebooklm login
```

브라우저에서 Google 로그인 후 NotebookLM 메인 화면까지 이동하면 인증이 자동 저장됩니다(0.8.5의 기본 로그인 경로는 Enter 입력 불필요).
Windows에서 Google이 자동 브라우저 로그인을 거부하고 네이버 웨일을 사용하려면 [웨일 재로그인 안내](docs/notebooklm-setup.md)를 따르세요.
인증 저장 후 `python -m notebooklm auth check --test --passive`로 실제 연결을 확인합니다.
배치를 실행할 OS 사용자 계정에서 진행하세요. Linux에서 브라우저 시스템 라이브러리가 부족하면 `python -m playwright install-deps chromium`이 추가로 필요할 수 있습니다.
`notebooklm-py`는 비공식 클라이언트이며, 인증이 만료되면 다시 로그인해야 합니다. [프로젝트 설치 안내](https://github.com/teng-lin/notebooklm-py/blob/main/docs/installation.md)
오디오를 생략하는 `--skip-podcast` 또는 `--skip-script` 실행에는 이 로그인 단계가 필요하지 않습니다.
오디오 길이 추출에 사용할 `ffprobe -version`도 확인하세요. 없으면 `mutagen`으로 대체하지만 일부 NotebookLM 오디오의 길이를 읽지 못할 수 있습니다.

### 4. Flutter 준비

**새 터미널의 저장소 루트**에서 시작합니다.

```bash
cd flutter
flutter doctor -v
flutter pub get
```

**Android Java와 SDK 확인**

현재 Gradle 8.14 / Android Gradle Plugin 8.11.1 조합에서는 **JDK 17**을 사용하세요.
Flutter는 Android Studio 내장 Java를 먼저 선택할 수 있으므로 `java -version`뿐 아니라 `flutter doctor -v`의 Java 경로를 확인합니다.
Java 25는 현재 wrapper와 호환되지 않습니다. [Gradle Java 호환 표](https://docs.gradle.org/current/userguide/compatibility.html)

```bash
# 설치한 JDK 17의 실제 경로로 교체. 이 설정은 해당 사용자의 모든 Flutter 프로젝트에 적용됨
flutter config --jdk-dir="<JDK-17-설치-경로>"
flutter doctor --android-licenses
flutter doctor -v
```

Android 라이선스는 표시된 내용을 확인하고 직접 동의합니다. SDK Command-line Tools가 없으면 Android Studio의 SDK Manager에서 먼저 설치하세요.

`flutter/.env.example`을 `flutter/.env`로 복사합니다. PowerShell은 `Copy-Item .env.example .env`, macOS/Linux는 `cp .env.example .env`를 사용합니다.
기존 `.env`가 있으면 덮어쓰지 말고 확인하세요. 템플릿의 placeholder는 **본인의 Supabase 값으로 교체**합니다.

| 변수 | 용도 |
|---|---|
| `SUPABASE_URL` | 백엔드와 같은 프로젝트 URL |
| `SUPABASE_ANON_KEY` | 앱용 publishable 키 또는 legacy anon 키 |
| `SUPABASE_AUDIO_BUCKET` | 기본 `briefly-audio`. 백엔드와 같은 버킷 |
| `GOOGLE_WEB_CLIENT_ID` | Google 로그인용 Web 클라이언트 ID |
| `GOOGLE_IOS_CLIENT_ID` | iOS Google 로그인용 클라이언트 ID. Android만 개발할 때는 생략 가능 |

`.env`는 앱 asset에 포함됩니다. 서버 비밀 키를 넣으면 앱에 함께 배포됩니다.
Kakao 딥링크와 오디오 백그라운드 설정은 이미 플랫폼 파일에 있으며, 자세한 위치는 [Flutter 안내](flutter/README.md)에 있습니다.
iOS Google 로그인에는 `.env` 외에 `Info.plist`의 **Google `REVERSED_CLIENT_ID` URL scheme**도 등록해야 합니다. 현재 저장소에는 Kakao용 `briefly` scheme만 들어 있습니다.

## 실행

### 실제 뉴스 수집·요약만 실행 (llama.cpp)

`app.tasks.news_summary`는 네이버 수집 → KURE-v1 임베딩 → 중복 제거 → 기존 UMAP/HDBSCAN·토픽 랭킹 → Gemma 4 E4B 헤드라인·요약까지 실행합니다.
기본 범위는 6개 분야, 분야당 최대 120개 기사 상세 요청, 상위 3개 토픽입니다.
같은 클러스터에서 대표 기사와 KURE 코사인 유사도 0.75 이상인 기사를 선별하고, 언론사를 중복하지 않는 최대 3개 본문 발췌를 요약에 사용합니다.
이 기준은 사건 일치의 보장은 아니므로 원문 출처와 함께 결과를 검토하세요.
원문·출처·토픽·요약은 `backend/outputs/news_summary_*/`에 저장합니다. 이 명령은 DB 저장, 대본·오디오 생성, 외부 알림을 호출하지 않습니다.

먼저 [llama.cpp Windows Vulkan 실행 파일](https://github.com/ggml-org/llama.cpp/releases)과
[Google 공식 Gemma 4 E4B QAT Q4_0 GGUF](https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf)를 준비합니다.
텍스트 요약에는 `gemma-4-E4B_q4_0-it.gguf`만 필요합니다.
별도 터미널에서 서버를 실행하세요. 아래 GPU 레이어 24 설정은 GTX 980 Ti 6GB에서 사용한 값입니다.

```powershell
& <llama-server.exe 경로> -m <gemma-4-E4B_q4_0-it.gguf 경로> --alias gemma4-e4b --host 127.0.0.1 --port 8080 -c 8192 -np 1 -ngl 24 --reasoning off --jinja -fa off
```

`backend/.env` 설정:

```dotenv
HEADLINE_PROVIDER=llama_cpp
LLAMA_CPP_BASE_URL=http://127.0.0.1:8080/v1
LLAMA_CPP_MODEL=gemma4-e4b
```

`backend/`의 가상환경에서:

```powershell
python -X utf8 -m app.tasks.news_summary
# 경제만 실행하거나 범위를 조절할 때
python -X utf8 -m app.tasks.news_summary --categories economy --max-articles 120 --top-n 3
```

메모리가 부족하면 수집·분석과 모델 실행을 분리합니다. `run-dir`는 첫 수집 때 새 경로여야 합니다.

```powershell
python -X utf8 -m app.tasks.news_summary --stage collect --run-dir outputs/my-news-run
python -X utf8 -m app.tasks.news_summary --stage analyze --run-dir outputs/my-news-run
# 위 llama-server를 시작한 다음
python -X utf8 -m app.tasks.news_summary --stage summarize --run-dir outputs/my-news-run
```

`articles.json`은 수집 원문, `topics.json`은 분석 결과, `summaries.json`은 생성 결과·출처·시간,
`summary.txt`는 읽기용 요약입니다. 날짜는 KST이며 `--date YYYYMMDD`로 수집 날짜를 지정할 수 있습니다.
이 날짜는 네이버 목록 요청 기준입니다. 목록에 전날 기사가 섞일 수 있으며, 실제 발행 시각 범위는 결과에 별도로 기록합니다.
모델 응답이 비어 있거나 JSON 형식이 잘못되면 종료 코드 1을 반환합니다. 정상 완료는 `summaries.json`의 `status: complete`로 확인합니다.
이전 Ollama 실행을 유지하려면 `HEADLINE_PROVIDER=ollama`로 지정하세요.

### 백엔드

이미 `news_summary`로 수집한 자료를 팟캐스트로 이어가려면 `app.tasks.podcast_from_summary`를 사용합니다.
수집을 반복하지 않고 기존 `script_service`의 프롬프트·출처 태그·숫자 검증·후처리와 `notebooklm_service`를 호출합니다.
아래 `outputs/my-news-run`을 실제 수집 결과 폴더로 바꾸세요. 각 단계의 결과는 해당 폴더의 `podcast/`에 남습니다.

```powershell
python -X utf8 -m app.tasks.podcast_from_summary --run-dir outputs/my-news-run --stage prepare
python -X utf8 -m app.tasks.podcast_from_summary --run-dir outputs/my-news-run --stage script --script-engine llama_cpp
python -X utf8 -m app.tasks.podcast_from_summary --run-dir outputs/my-news-run --stage audio
python -X utf8 -m app.tasks.podcast_from_summary --run-dir outputs/my-news-run --stage store
```

대본은 기본 OpenAI 엔진을 사용하며 `--script-engine llama_cpp`로 로컬 Gemma를 선택할 수 있습니다.
대본 프롬프트는 개별 요약보다 길어 llama-server의 컨텍스트를 `-c 32768` 이상으로 준비하세요.
`script` 후에는 `script_with_sources.txt`와 원문을 대조해 사실관계·전망 표현·이슈별 분량을 검토하세요.
숫자·화자 형식 검사는 의미상의 오류를 모두 검출하지 못합니다. 방송 대본은 개별 기사 요약과 별도 파일입니다.
`prepare --exclude-topic politics:2`처럼 지정하면 검토한 중복 토픽을 방송에서 제외할 수 있습니다.
`audio`는 인증 확인·갱신, 실제 생성·다운로드, MP3 포맷 정규화, 전체 디코딩과 길이 검증까지 수행합니다.
`store`는 기존 `save_podcast`로 저장하고 DB 대본·길이 및 Storage 파일 해시를 다시 확인합니다.
같은 날짜·슬롯을 교체하는 경우 기존 행과 오디오를 로컬에 먼저 백업합니다. 저장만 실패하면 `--stage store`로 재개합니다.

`backend/`에서 가상환경을 활성화한 상태로 실행합니다.
아래 명령은 실제 기사를 수집하고 Supabase에 데이터를 저장합니다. 같은 날짜·슬롯의 콘텐츠는 갱신될 수 있습니다.

```bash
# 처음에는 경제 피드만 생성해 수집·모델·DB 연결 확인
python -X utf8 -m app.tasks.scheduler --categories economy --skip-script

# 전체 6개 카테고리 피드 + 통합 대본, 오디오 생략
python -X utf8 -m app.tasks.scheduler --time-slot morning --skip-podcast

# 전체 피드 + 통합 대본 + 오디오
python -X utf8 -m app.tasks.scheduler --time-slot morning
python -X utf8 -m app.tasks.scheduler --time-slot afternoon
```

| 옵션 | 동작 |
|---|---|
| `--time-slot morning` / `afternoon` | 오전/오후 지정. 생략하면 KST 정오를 기준으로 자동 선택 |
| `--categories economy politics` | 수집할 카테고리 제한. 선택한 하드뉴스로 브리핑도 생성될 수 있음 |
| `--skip-script` | 피드만 생성. 대본·오디오 생략 |
| `--skip-podcast` | 대본까지 생성. 오디오 생략 |

정치·경제·국제는 브리핑 대상이며, 사회·문화·IT/과학은 피드만 생성합니다.
실행 결과 JSON·대본·오디오는 `backend/outputs/`, 임베딩 캐시는 `backend/data/embedding_cache/`에 저장됩니다.
상세 옵션은 `python -X utf8 -m app.tasks.scheduler --help`에서 확인할 수 있습니다.

### 앱

`flutter/`에서 실행합니다.

```bash
flutter devices
flutter run -d <device-id>
```

새 DB는 배치가 콘텐츠를 저장하기 전까지 빈 화면을 표시할 수 있습니다. 홈·오늘 화면은 KST 날짜 기준 데이터를 사용합니다.
현재 플랫폼은 Android/iOS이며, 웹 프로젝트는 포함되어 있지 않습니다.
Android APK는 `flutter build apk --release`로 만들 수 있지만, 현재 release 설정은 debug 서명을 사용하므로 배포 전 서명 구성이 필요합니다.

### 정기 실행

`scheduler.py` 자체에는 상시 대기하는 타이머가 없습니다. 수동 실행을 확인한 뒤 cron 또는 작업 스케줄러에 등록합니다.
아래는 **시간대가 Asia/Seoul인 Linux 호스트**의 사용자 crontab 예시입니다. `/home/you/Briefly`를 실제 절대 경로로 바꾸고 `backend/logs/`를 먼저 만드세요.

```cron
0 5 * * * cd /home/you/Briefly/backend && /home/you/Briefly/backend/venv/bin/python -X utf8 -m app.tasks.scheduler --time-slot morning >> /home/you/Briefly/backend/logs/pipeline.log 2>&1
0 16 * * * cd /home/you/Briefly/backend && /home/you/Briefly/backend/venv/bin/python -X utf8 -m app.tasks.scheduler --time-slot afternoon >> /home/you/Briefly/backend/logs/pipeline.log 2>&1
```

Windows 작업 스케줄러에서는 프로그램을 `backend\venv\Scripts\python.exe`의 절대 경로로,
인수를 `-X utf8 -m app.tasks.scheduler --time-slot morning` 또는 `afternoon`으로,
시작 위치를 `backend`의 절대 경로로 지정합니다. 실행 계정에서 Ollama와 NotebookLM 인증을 사용할 수 있어야 합니다.

## 검증

배치의 `test/`는 외부 서비스와 모델을 사용하는 **수동 검증 CLI 모음**입니다.
처음에는 `backend/`에서 도움말로 실행 환경을 확인하세요.

```bash
python -m pip check
python -X utf8 -m app.tasks.scheduler --help
python -X utf8 -m test.generate_integrated_briefing_dryrun --help
python -X utf8 -m test.transcribe_and_evaluate --help
```

외부 호출 없이 대본 검증 CLI의 실패 처리를 확인하는 회귀 테스트는 `python -X utf8 -m unittest test.test_dryrun_exit`로 실행합니다.

저장된 뉴스 샘플로 대본만 생성하려면 다음을 실행합니다. 로컬 임베딩과 OpenAI 호출이 발생하고 결과는 `test/results/`에 저장됩니다.

```bash
python -X utf8 -m test.generate_integrated_briefing_dryrun --time-slot morning
```

오디오 재생성·전사·DB 쓰기 스모크 테스트의 영향과 추가 의존성(`faster-whisper`, `ffprobe`)은 [검증 도구 안내](backend/test/README.md)에 정리했습니다.
앱 정적 분석은 `flutter/`에서 `flutter analyze`로 실행합니다. 앱 동작을 검증하는 Dart 자동 테스트는 아직 없습니다.

이번 설치·실행 점검의 환경, 성공한 항목과 외부 연결 차단 사항은 [설치 검증 기록](docs/setup-validation.md)에 정리했습니다.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| `No module named app` 또는 `.env`를 못 찾음 | `backend/`에서 실행했는지, 가상환경이 활성화됐는지 확인 |
| `SUPABASE_SERVICE_ROLE_KEY` 형식 오류 | backend에 legacy JWT 키를 넣었는지 확인. 현재 검증기는 `sb_secret_...`를 받지 않음 |
| DB에서 `permission denied` / `42501` | Data API 노출과 테이블 GRANT, RLS 정책 확인 |
| 앱에 기사가 없음 | 앱·배치가 같은 프로젝트를 사용하는지, 오늘 KST 날짜의 `news_cards`·`headlines`가 있는지 확인 |
| Ollama 연결 실패 또는 모델 없음 | 서버 실행 여부, `ollama list`, `.env`의 `OLLAMA_BASE_URL`·`OLLAMA_MODEL` 확인 |
| Supabase `ConnectError` / 호스트를 찾을 수 없음 | `.env`의 프로젝트 URL과 프로젝트 가동 상태를 확인. 주소가 DNS에서 조회되지 않으면 DB 권한 점검 전에 복구 필요 |
| Android 빌드가 `25.0.2` / Java 버전 오류로 실패 | `flutter doctor -v`로 선택된 JDK 확인 후 JDK 17 지정 |
| `Some Android licenses not accepted` | `flutter doctor --android-licenses`로 내용 확인 후 직접 동의 |
| 임베딩이 매우 느림 | PyTorch CUDA 사용 여부와 첫 모델 다운로드 상태 확인 |
| 대본만 있고 오디오가 없음 | `--skip-podcast` 사용 여부, NotebookLM 재로그인, 생성·업로드 오류 로그 확인 |
| OpenAI `429` / `credit_balance_exhausted` | API 프로젝트의 크레딧·사용 한도 확인. 모델 조회 성공만으로 생성 가능 여부를 판단할 수 없음 |
| 모델 교체 후 임베딩 차원 오류 | 현재 캐시 키에 모델명이 포함되지 않으므로 기존 임베딩 캐시를 별도로 보관한 뒤 새로 생성 |
| 로그인 후 앱으로 돌아오지 않음 | Supabase redirect URL과 플랫폼 OAuth 설정, Google 클라이언트 ID 확인 |

## 현재 범위와 보존 자료

현재 구현에는 뉴스 피드·통합 대본·오디오 생성과 앱 조회·재생 흐름이 있습니다.
북마크 저장, 프로필 활동 지표, 배포 서명과 자동 테스트는 추가 작업이 필요합니다.
기사 수집 시간 윈도우는 `BRIEFING_WINDOW_ENABLED = False`로 꺼져 있고, 지정 슬롯은 브리핑 라벨과 저장 구분에 사용합니다.

- [문서 목록](docs/README.md)
- [디자인 원본과 화면 기록](docs/design/README.md)
- [실험·평가 기록](docs/research/README.md)
- [과거 구조와 기술 선택](docs/history/README.md)
- [DEPRECATED 구현·보존 태그·복구 방법](docs/DEPRECATED.md)

현재 `backend/`는 Supabase 배치입니다. 과거 FastAPI 서버와 React Native·Next.js 구현은 보존 태그에서 확인할 수 있습니다.
과거 문서의 코드·지표·명령은 작성 당시의 기록입니다.

## 라이선스

MIT License.
