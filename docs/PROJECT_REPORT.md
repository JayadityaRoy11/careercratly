# CareerCratly.AI - Detailed Project Report

**Project Name:** CareerCratly.AI (v0.2.0)
**Domain:** Career Intelligence, Resume Scoring, Job Discovery & Interview Preparation for Data Science and AI/ML Students in India
**Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Three.js (Frontend) | FastAPI + Python 3.11+ + spaCy + scikit-learn + SQLite (Backend)
**Report Date:** November 27, 2026

---

## 1. Executive Summary

CareerCratly.AI is a full-stack career-readiness workspace built specifically for Data Science and AI/ML students and early-career professionals in India. It addresses a common gap in existing career tools: candidates rarely see why a resume scores well or poorly for a specific DS/AI role, what concrete Indian recruiter signals are missing, or which upskilling steps and job portals align with their current profile.

The platform brings together six core capabilities inside a single-folder workspace:

- **Explainable Resume Analysis:** Uploads PDF or DOCX resumes (<= 5 MB), extracts canonical skills via spaCy PhraseMatcher, and computes a deterministic 0-100 Resume Match Score explicitly labeled as an explainable heuristic rather than a proprietary corporate ATS rank.
- **India-Specific Recruiter Checks:** Evaluates 10 transparent hiring signals commonly screened by Indian campus placement teams and tech recruiters (e.g., +91 mobile number, GitHub/LinkedIn/Kaggle links, CGPA/percentage, internships, NPTEL/Coursera/cloud certifications, quantified ML metrics, hackathons, summary, 1-2 page length, and absence of unnecessary personal declarations).
- **Deep Resume Intelligence:** Produces section-by-section reviews, bullet-point quality diagnostics, project signal checks, keyword gap placement advice, 9-dimension alignment scores, and a 3-tier improvement roadmap.
- **Job Discovery & Portal Deep-Links:** Aggregates jobs across a provider interface (Adzuna India live API, optional official Naukri feed, LinkedIn status adapter, and 18 static demo DS/AI listings) without HTML scraping, plus one-click search deep-links across 9 Indian job portals.
- **Learning & Project Recommendations:** Recommends up to 4 diverse courses per missing skill from a curated catalog of 92 DS/AI courses across 30+ providers (including NPTEL/SWAYAM, Coursera, Udemy, Great Learning, DeepLearning.AI, Hugging Face, Kaggle Learn, and Hindi YouTube channels), alongside project/research search links.
- **Interview Practice & Personalised Alerts:** Offers text-based technical interview Q&A with deterministic scoring (plus optional client-side camera preview) and SQLite-backed bilingual (English / Hindi) job and learning alert digests via SMTP or in-app preview.

**Target Roles Supported:**
- Data Analyst (`data_analyst`)
- Data Scientist (`data_scientist`)
- Machine Learning Engineer (`machine_learning_engineer`)
- AI Engineer (`ai_engineer`)
- Generative AI Engineer (`generative_ai_engineer`)
- MLOps Engineer (`mlops_engineer`)

---

## 2. System Architecture & Technology Stack

Frontend and backend coexist in the repository root and share a single `.env` file (`.env.example`). Vite/TypeScript operate on `src/`, `public/`, and `index.html`, while Python/FastAPI operate on `app/` and `tests/`.

```mermaid
flowchart TB
  Browser[React 19 SPA / Vite] -->|HTTP JSON & Multipart| API[FastAPI /api]
  API --> MW[RequestLoggingMiddleware & AppError Handlers]
  API --> Services[Core Services]
  Services --> Store[(InMemoryResumeStore + uploads/)]
  Services --> SQLite[(SQLite: careercratly.db)]
  Services --> Data[(JSON Catalogs: app/data/)]
  Services --> Agg[JobAggregator]
  Agg --> Adzuna[AdzunaJobProvider - India API]
  Agg --> Naukri[NaukriJobProvider - Official Feed]
  Agg --> LI[LinkedInJobProvider - Status Only]
  Agg --> Mock[MockJobProvider - 18 Demo Jobs]
  Services --> Courses[MockCourseProvider - 92 Courses]
  Services --> Research[StaticProjectResourceProvider]
  Services --> Scheduler[Asyncio Digest Scheduler + SMTP]
```

### Technology Stack Breakdown

| Layer | Technologies & Versions | Primary Files |
|---|---|---|
| Frontend Core | React 19.2.4, TypeScript ~6.0.2, Vite 8.2.0, React Router 7.18.2 | `package.json`, `src/App.tsx` |
| Frontend State & HTTP | Zustand 5.0.15 (localStorage persistence), Axios 1.19.0, Sonner 2.0.8 | `src/store/session.ts`, `src/store/prefs.ts`, `src/lib/api.ts` |
| Styling, Motion & 3D | Tailwind CSS 4.3.3, Motion 13.3.0, GSAP 3.15.0, Lenis 1.3.26, Three.js 0.186.0, R3F 9.7.0 | `src/components/3d/HeroCanvas.tsx`, `src/index.css` |
| Backend Framework | Python 3.11+, FastAPI 0.115.12, Uvicorn 0.34.3, Pydantic 2.10.6, pydantic-settings 2.8.1 | `app/main.py`, `app/core/config.py`, `requirements.txt` |
| Document Parsing & NLP | pdfplumber 0.11.5, python-docx 1.1.2, spaCy 3.8.4 (PhraseMatcher), scikit-learn 1.6.1 (TF-IDF) | `app/services/resume_parser.py`, `app/services/skill_extractor.py`, `app/services/ats_analyzer.py` |
| Persistence & Messaging | Standard-library sqlite3, httpx 0.28.1, Python smtplib + EmailMessage | `app/services/subscribers.py`, `app/services/notifications.py` |
| Containerization | Docker (python:3.11-slim) & Docker Compose (API on port 8000) | `Dockerfile`, `docker-compose.yml` |

> **Legacy Directory Note:** The `legacy/` folder preserves an earlier authenticated SQLAlchemy + Alembic + JWT prototype (`legacy/README.md`). It is excluded from packaging in `pyproject.toml` and is not imported by the active `app/` runtime.

---

## 3. Repository Structure

| Path | Role |
|---|---|
| `app/main.py` | FastAPI application factory, CORS, middleware, exception handlers, lifespan startup/shutdown |
| `app/api/` | Modular route handlers: `health.py`, `resume.py`, `jobs.py`, `courses.py`, `projects.py`, `interview.py`, `subscribers.py`, `router.py` |
| `app/core/` | `config.py` (Settings), `exceptions.py` (AppError JSON formatting), `logging.py`, `middleware.py`, `openapi.py`, `urls.py` (safe HTTP URL checks) |
| `app/services/` | Business logic for parsing, storage, skill extraction, ATS & India checks, deep intelligence, job matching, portals, courses, interviews, subscribers, and email digests |
| `app/providers/` | Pluggable adapters for jobs (`adzuna.py`, `naukri.py`, `linkedin.py`, `mock.py`, `aggregator.py`), courses (`mock.py`), and project research (`static.py`) |
| `app/data/` | Curated JSON catalogs (`skills.json`, `roles.json`, `jobs.json`, `courses.json`, `projects.json`, `interview.json`, `job_roles.json`) and `loader.py` |
| `app/schemas/`, `app/models/` | Pydantic request/response schemas and domain enums (`WorkMode`, `EmploymentType`) |
| `src/pages/` | Lazy-loaded SPA views: Landing, ResumeAnalyzer, JobPortal, InterviewPrep, Alerts, About, NotFound |
| `src/components/` | `AnalysisDashboard.tsx` (10 tabs), `UploadDropzone.tsx`, `ScoreRing.tsx`, `WelcomeModal.tsx`, `Navbar.tsx`, `HeroCanvas.tsx` |
| `src/i18n/` | Client-side English and Hindi translation dictionary (`strings.ts`, `index.ts`) |
| `tests/` | Pytest suite (`test_resume.py`, `test_analysis.py`, `test_jobs.py`, `test_courses.py`, `test_interview.py`, `test_niche_features.py`) |
| `scripts/generate_report_pdf.py` | ReportLab script that converts `docs/PROJECT_REPORT.md` to `docs/PROJECT_REPORT.pdf` |

---

## 4. Backend Modules & Core Algorithms

### 4.1 Resume Ingestion, Validation & Storage
- **Upload Stream Limits (`app/services/resume_upload.py`):** Reads uploaded files in 64 KB chunks and aborts immediately with HTTP 413 (`payload_too_large`) if the file exceeds `MAX_RESUME_SIZE_BYTES` (5 MB). Filenames are sanitized against path traversal and null bytes.
- **Format & Magic-Byte Parsing (`app/services/resume_parser.py`):**
  - **PDF:** Verifies `%PDF` magic bytes and extracts text + page count + metadata via `pdfplumber`.
  - **DOCX:** Verifies `PK\x03\x04` magic bytes and extracts paragraphs and table cells via `python-docx`.
  - Rejects unsupported types with HTTP 415 (`unsupported_type`) and empty or unreadable/scanned files with HTTP 422 (`empty_text`, `corrupt_file`).
- **Dual Storage (`app/services/resume_store.py`, `app/services/storage.py`):** Parsed text, page count, and metadata are stored in a thread-safe `InMemoryResumeStore` keyed by UUID. Raw uploaded bytes are persisted under `uploads/` via `LocalStorageService` (with an `S3StorageService` interface placeholder for future cloud storage).

### 4.2 NLP Skill Extraction (`SpacyPhraseMatcherExtractor`)
Implemented in `app/services/skill_extractor.py` against `app/data/skills.json` (196 canonical DS/AI and engineering skills with aliases):
- Multi-character standard terms are indexed in spaCy's `English()` `PhraseMatcher` with `attr="LOWER"`.
- Short terms (`len <= 2`, e.g., `R`, `Go`, `ML`, `AI`) and terms with special characters (`#+/.`, e.g., `C++`, `CI/CD`, `scikit-learn` aliases) are compiled as boundary-safe regular expressions (`(?<![\w+#])...(?![\w+#])`) to prevent false-positive substring matches.
- Matched aliases are normalized back to canonical skill names and returned sorted.

### 4.3 Explainable Resume Match Score (`ats_analyzer.py`)
`analyze_resume_against_role()` computes a deterministic score from 0 to 100 across six weighted dimensions:

```
Score = round(
    35 * required_skill_coverage
  + 15 * preferred_skill_coverage
  + 10 * keyword_relevance_tfidf
  + 15 * experience_project_relevance
  + 10 * section_completeness
  + 15 * india_hiring_standards
)
```

- **Required Skill Coverage (35%):** Ratio of target role `required_skills` found in extracted skills.
- **Preferred Skill Coverage (15%):** Ratio of target role `preferred_skills` found in extracted skills.
- **Keyword Relevance (10%):** Scikit-learn `TfidfVectorizer(lowercase=True, ngram_range=(1, 2))` cosine similarity between resume text and the role's required + preferred + optional skill corpus.
- **Experience & Project Relevance (15%):** Combines pattern checks (`\d+ years/yrs`, `intern/project/built/developed/deployed`) at 55% with normalized word count (`min(1.0, words / 250)`) at 45%.
- **Section Completeness (10%):** Presence of 4 core sections (`education`, `experience`, `skills`, `projects`).
- **India Hiring Standards (15%):** Weighted score from `run_india_checks()`.
- **Partial Matches:** Uses a `RELATED_SKILLS` adjacency dictionary (e.g., `PyTorch` <-> `TensorFlow`/`Deep Learning`, `RAG` <-> `LangChain`/`Vector Databases`, `PostgreSQL` <-> `SQL`/`MySQL`) to highlight transferable skills when exact target skills are missing.

### 4.4 India-Specific Recruiter Checks (`india_checks.py`)
Evaluates 10 transparent checks tailored to Indian campus placements and DS/AI fresher screening:

| Check ID | Signal Evaluated | Weight | Scoring Rule & Recruiter Rationale |
|---|---|---|---|
| `contact` | Email + Indian mobile number | 1.0 | 0.5 email + 0.5 `+91` 10-digit mobile (`[6-9]\d{9}`) |
| `links` | GitHub / LinkedIn / Kaggle links | 1.5 | 0.5 GitHub + 0.25 LinkedIn + 0.25 Kaggle/HF/portfolio |
| `academics` | Degree with CGPA / percentage | 1.5 | 0.5 degree keyword + 0.5 CGPA/SGPA/percentage (flags Class X/XII if present) |
| `internships` | Internship / industry experience | 1.5 | `min(1.0, mentions / 2)` for intern/trainee/apprentice |
| `certifications` | NPTEL, Coursera, Kaggle, cloud | 1.0 | `min(1.0, unique_signals / 2)` across NPTEL, SWAYAM, Coursera, AWS/Azure/GCP, etc. |
| `ml_results` | Quantified ML results | 1.5 | `min(1.0, metrics / 3)` for accuracy, F1, AUC, RMSE, latency, or `%` |
| `achievements` | Hackathons, Kaggle, papers, CP | 0.75 | `min(1.0, signals / 2)` for SIH, hackathons, IEEE/Springer, GSoC, LeetCode |
| `summary` | Short summary / objective | 0.5 | 1.0 if summary/objective/profile heading is present |
| `length` | 1 page (fresher) or max 2 pages | 0.75 | 1.0 if `pages <= 2` (PDF) or `250 <= words <= 900` (DOCX); else 0.4-0.5 |
| `personal_details` | No unnecessary personal details | 0.5 | 1.0 unless DOB, marital status, father's name, religion, or declaration is found |

### 4.5 Deep Resume Intelligence (`resume_intelligence.py`)
Generates structured, actionable diagnostics without fabricating metrics (`metric_policy` explicitly forbids inventing numbers):
- **Section Splitter & Reviewer:** Evaluates 7 sections (`summary`, `experience`, `projects`, `education`, `skills`, `certifications`, `achievements`) for presence, word depth, and domain signals.
- **Bullet Analyzer:** Audits up to 12 bullets across Experience and Projects for action verbs (`built`, `developed`, `trained`, `deployed`), numeric outcomes, and weak openers (`worked on`, `responsible for`, `helped with`).
- **Project Block Analyzer:** Inspects up to 6 project blocks for problem statement, method/pipeline, dataset/corpus, numeric result, and deployment signals.
- **9-Dimension Alignment & Roadmap:** Scores 9 alignment dimensions (keyword match, required/preferred coverage, experience, projects, sections, achievements, education, certifications) and prioritizes fixes into `high`, `medium`, and `optional` roadmap columns.

### 4.6 Job Aggregation, Matching & Indian Portal Deep-Links
- **JobAggregator (`app/providers/jobs/aggregator.py`):** Merges results from configured providers and deduplicates by job ID, capped at `MAX_JOBS=50`:
  - `AdzunaJobProvider`: Calls Adzuna's official India endpoint (`api.adzuna.com/v1/api/jobs/in/search/1`) when `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` are set, extracting skills from descriptions automatically.
  - `NaukriJobProvider`: Queries an authorized feed URL (`NAUKRI_API_URL` + `NAUKRI_API_KEY`); otherwise reports `not_configured`.
  - `LinkedInJobProvider`: Reports `not_configured` because LinkedIn provides partner Job Posting APIs rather than a public job-search API.
  - `MockJobProvider`: Always available fallback serving 18 curated DS/AI listings in `app/data/jobs.json`, clearly tagged `is_demo: true`.
- **Resume-to-Job Matching (`app/services/job_matcher.py`):** Ranks filtered jobs by `round(100 * (0.85 * coverage + 0.15 * min(1.0, overlap / max(len(job_skills), 1))))`.
- **Indian Job Portal Deep-Links (`app/services/job_portals.py`):** Builds clean search URLs (normalizing city aliases such as `Bengaluru -> bangalore`, `Gurugram -> gurgaon`, `Delhi NCR -> delhi-ncr`) for 9 portals: **Naukri.com, Internshala, LinkedIn Jobs, Indeed India, foundit, Instahyre, Wellfound, Cutshort, and Google Jobs**.

### 4.7 Courses, Project Resources & Interview Evaluation
- **Course Recommender (`app/services/course_recommender.py`, `app/providers/courses/mock.py`):** Matches missing skills against 92 curated courses in `app/data/courses.json`, sorting free and English courses first while enforcing provider diversity (max 1 course per provider before repeating, up to 4 per skill). Appends search links for Udemy, Coursera, Great Learning, edX, NPTEL, and YouTube (Hindi).
- **Project Resources (`app/providers/research/static.py`):** Returns curated topic links from `app/data/projects.json` (6 topic packs) or generates search URLs across Google Scholar, arXiv, Papers with Code, Kaggle, and GitHub.
- **Interview Analyzer (`app/services/interview_analyzer.py`):** Serves role/difficulty (`easy`, `medium`, `hard`) questions from `app/data/interview.json` (7 packs) and scores typed answers deterministically: `0.5 * keyword_coverage + 0.3 * technical_relevance + 0.2 * structure_score`.

### 4.8 Subscriber Store & Personalised Digest Scheduler
- **SQLite Persistence (`app/services/subscribers.py`):** Stores `subscribers` and `notifications` (cascade delete) in `careercratly.db`. Validates email format and normalizes Indian phone numbers to `+91XXXXXXXXXX`.
- **Digest Engine (`app/services/notifications.py`):** Generates bilingual (`en` / `hi`) plain-text and HTML alerts containing the top 5 resume-matched jobs, 4 portal links, top course recommendations for up to 3 skill gaps, top resume improvement tip, and an unsubscribe URL. Sends via `smtplib` when `SMTP_HOST` is configured, or saves with `status="preview"` for in-app inspection. Runs automatically on first resume analysis, on manual trigger (`/notify`), and via the background `notification_scheduler` coroutine every `NOTIFY_INTERVAL_HOURS` (default 24h, disabled in `test` environment).

---

## 5. REST API Endpoints

All routes are exposed under `/api` with interactive Swagger (`/docs`) and ReDoc (`/redoc`) documentation:

| Group | Method & Endpoint | Description |
|---|---|---|
| Health | `GET /api/health` | Returns `{"status": "ok"}` |
| Resume | `POST /api/resume/upload` | Upload PDF/DOCX (<= 5 MB), returns `resume_id`, text, page count, extracted skills |
| Resume | `POST /api/resume/analyze` | Score resume against `target_role`; returns match score, India checks & intelligence |
| Jobs | `GET /api/jobs` | List jobs from active providers + demo listings |
| Jobs | `GET /api/jobs/search` | Filter jobs by `role`, `location`, `work_mode`, `employment_type`, `experience_level`, `source`, `skills` |
| Jobs | `GET /api/jobs/sources` | Report status (`connected`, `demo`, `not_configured`) for all 4 job providers |
| Jobs | `GET /api/jobs/portals` | Generate search links for 9 Indian job portals |
| Jobs | `POST /api/jobs/match` | Rank jobs against an uploaded `resume_id` |
| Courses | `GET /api/courses/recommend` | Recommend courses + explore links for `skills` or `resume_id` + `target_role` |
| Projects | `GET /api/projects/resources` | Return research, dataset, and GitHub links for a project `topic` |
| Interview | `GET /api/interview/questions` | Fetch question bank filtered by `role` and `difficulty` |
| Interview | `POST /api/interview/evaluate` | Deterministically evaluate a text interview answer |
| Subscribers | `POST /api/subscribers` | Subscribe with name, email, +91 mobile, language, and explicit `consent: true` |
| Subscribers | `GET /api/subscribers/{sub_id}` | Fetch subscriber profile and email delivery mode (`smtp` or `preview`) |
| Subscribers | `PATCH /api/subscribers/{sub_id}/profile` | Update role/location/skills/score; sends first-analysis digest automatically |
| Subscribers | `POST /api/subscribers/{sub_id}/notify` | Build and dispatch/preview an immediate digest |
| Subscribers | `GET /api/subscribers/{sub_id}/notifications` | Retrieve alert history for the subscriber |
| Subscribers | `DELETE /api/subscribers/{sub_id}` | Unsubscribe and delete subscriber + notification history |

---

## 6. Frontend Architecture & User Experience

Built as a lazy-loaded React 19 SPA (`src/App.tsx`) wrapped in a shared `Layout` (`Navbar`, `Background`, `SmoothScroll`, `WelcomeModal`) and persisted with two Zustand stores (`careercratly-session` and `careercratly-prefs`):

1. **First-Visit Consent Onboarding (`WelcomeModal.tsx`):** Collects name, email, `+91` phone, preferred language (`en`/`hi`), and explicit consent before saving to SQLite. Automatically bypassed on `?unsubscribe=` links.
2. **Landing Page (`LandingPage.tsx` & `HeroCanvas.tsx`):** Showcases the 5-step workflow, Indian DS/AI role cards with typical LPA bands, learning providers, and an adaptive Three.js 3D hero (`CareerCore` + `ParticleField`) that reduces particle count, DPR, and animation loop on mobile, tablet, and `prefers-reduced-motion`.
3. **Resume Analyzer (`ResumeAnalyzerPage.tsx` & `AnalysisDashboard.tsx`):** Drag-and-drop PDF/DOCX uploader, preset/custom target role selector, automatic course/project loading, subscriber profile syncing, and a **10-tab dashboard**: `Summary`, `India`, `Sections`, `Skills`, `Keywords`, `Experience`, `Projects`, `Alignment`, `Learning`, and `Roadmap`.
4. **Job Portal (`JobPortalPage.tsx`):** Displays the 9 Indian portal search cards, provider status badges, multi-facet filters, and one-click resume match ranking.
5. **Interview Prep (`InterviewPrepPage.tsx`):** Role/difficulty question browser, text answer evaluator with 4 metric bars (`Technical Relevance`, `Keyword Coverage`, `Structure`, `Clarity`), and optional local WebRTC camera/mic preview (`getUserMedia`, zero biometric/facial scoring).
6. **My Alerts (`AlertsPage.tsx`):** Displays saved profile stats, delivery mode (`SMTP` vs `In-App Preview`), manual "Send Alert Now" trigger, digest history cards, and one-click data deletion.

---

## 7. Data Catalogs & Verification Results

### Curated Knowledge Assets (`app/data/`)

| File | Entries | Contents |
|---|---|---|
| `skills.json` | 196 | Canonical DS/AI/engineering skills and matching aliases |
| `courses.json` | 92 | Curated courses across 30+ platforms (English & Hindi, free & paid) |
| `jobs.json` | 18 | Static demo DS/AI/MLOps/GenAI job and internship listings across Indian cities |
| `interview.json` | 7 | Role-specific + default question packs (`easy`, `medium`, `hard`) with expected keywords |
| `job_roles.json` | 8 | Role metadata definitions |
| `roles.json` | 6 | Target role skill matrices (`required`, `preferred`, `optional`), certifications & project themes |
| `projects.json` | 6 | Curated research paper, dataset, and GitHub repository links by project theme |

### Build & Test Verification (Observed November 27, 2026)

- **Frontend Lint (`npm run lint` / `oxlint`):** Passed with **0 errors and 1 warning** across 44 files (`79ms`). Warning in `src/components/resume/ScoreRing.tsx:9:7` (`react(set-state-in-effect)` when `reduced` motion is active).
- **Frontend Type-Check & Build (`npm run build` / `tsc -b && vite build`):** **Passed** in `1.19s` (2,860 modules bundled to `dist/`). Vite reported a >500 kB chunk notice for `HeroCanvas` (`922.74 kB` minified / `245.01 kB` gzip) due to Three.js/R3F.
- **Backend Test Suite (`pytest`):** Could **not** be executed in the current terminal environment because `.venv` points to an absent Python binary (`spyder-6\python.exe`) and system Python 3.12 does not have `pytest` installed globally. By code inspection, `tests/` contains 6 test modules covering health, PDF/DOCX parsing, deterministic scoring, job filtering/matching, courses/projects, interview scoring, India checks, portal links, and subscriber/digest APIs.

---

## 8. Security, Limitations & Engineering Recommendations

### Security & Privacy Controls
- Explicit consent gate required before storing subscriber PII (`name`, `email`, `phone`), paired with full cascade deletion from the Alerts page (aligned with India's DPDP Act 2023 principles).
- All provider API keys (`ADZUNA_*`, `NAUKRI_*`, `LINKEDIN_*`, `SMTP_*`) stay strictly server-side; only `VITE_API_BASE_URL` reaches the browser.
- External URLs from providers and catalogs are validated with `is_safe_http_url()` and rendered with `rel="noopener noreferrer"`.
- Uploaded resumes are written to `uploads/` and are not exposed via static file serving.

### Known Limitations & Recommended Next Steps
1. **Persist Resumes Across Restarts:** Move parsed resume records from `InMemoryResumeStore` into SQLite (`careercratly.db`) so cached browser sessions (`useSessionStore`) do not encounter 404 errors after backend restarts.
2. **Harden Subscriber Access Control:** Replace bare UUID subscriber access with signed tokens or session verification before deploying beyond local/academic use.
3. **Repair Local Python Environment:** Recreate `.venv` using the installed Python 3.12 interpreter (`python -m venv .venv --clear && pip install -r requirements.txt`) so `uvicorn` and `pytest -q` run cleanly.
4. **Frontend Polish:** Fix the `ScoreRing.tsx` `set-state-in-effect` warning by deriving the displayed value during render when reduced motion is preferred, and configure Vite `manualChunks` for `three` / `@react-three/*` to optimize bundle splitting.

