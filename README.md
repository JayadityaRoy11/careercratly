# CareerCratly.AI

Career workspace built for **Data Science & AI/ML students in India**: resume checks tuned to Indian recruiters, DS/AI job discovery across Indian portals, multi-platform learning recommendations, personalised email alerts, English/हिंदी UI, and interview practice.

**Target roles:** Data Analyst · Data Scientist · Machine Learning Engineer · AI Engineer · Generative AI Engineer · MLOps Engineer

> Transparent scoring. No accounts. No scraping of LinkedIn or Naukri. Demo jobs are labeled and are not live vacancies.

---

## Overview

Students and early-career professionals often cannot see *why* a resume matches a target role or what to improve next. CareerCratly.AI:

1. Uploads a PDF/DOCX resume  
2. Extracts skills with a taxonomy matcher (spaCy PhraseMatcher)  
3. Computes an explainable **Resume Match Score** against a target role  
4. Returns deep section / keyword / bullet / project / roadmap analysis  
5. Searches jobs through a provider aggregator (mock demo by default)  
6. Recommends courses and project resources for missing skills  
7. Offers text-based interview Q&A evaluation (camera optional; no biometric scoring)

---

## Key features

| Area | What is implemented |
|------|---------------------|
| Resume upload | PDF/DOCX (≤ 5 MB), text extraction |
| Skill extraction | Taxonomy + aliases via spaCy PhraseMatcher |
| Resume Match Score | Weighted, deterministic, explicitly **not** a proprietary ATS |
| Deep intelligence | Sections, keywords, bullets, projects, improvement roadmap |
| Job portal | Filters, source status, demo listings, resume↔job match |
| Providers | LinkedIn / Naukri adapters report `not_configured` without credentials; mock always available |
| Learning | Course catalog + project/research links |
| Interview prep | Role/difficulty questions + keyword/structure scoring |
| Frontend | Responsive React SPA, adaptive 3D hero, tabbed analysis dashboard |
| India ATS check | 10 transparent checks: +91 mobile, GitHub/LinkedIn/Kaggle, CGPA/percentage, internships, NPTEL/Coursera/cloud certs, quantified ML metrics, hackathons, summary, 1–2 page length, no DOB/marital status/declaration. Worth 15% of the score |
| Indian job portals | One-click searches on Naukri, Internshala, LinkedIn, Indeed India, foundit, Instahyre, Wellfound, Cutshort, Google Jobs (deep links, no scraping) + optional live **Adzuna India** API |
| Learning | ~90 curated DS/AI courses from 30 providers (Udemy, Great Learning, NPTEL, Coursera, Kaggle, DeepLearning.AI, Hugging Face, fast.ai, Simplilearn, upGrad, CampusX/Krish Naik Hindi…) + search links on Udemy/Coursera/Great Learning/edX/NPTEL/YouTube-Hindi |
| Alerts | First-visit sign-up (name, email, +91 mobile, explicit consent). After resume analysis an alert with matched jobs, portal searches, courses and a resume tip is sent automatically, then every `NOTIFY_INTERVAL_HOURS`. Email via SMTP; without SMTP alerts are shown in-app (preview). Unsubscribe deletes all stored data |
| Language | English / हिंदी toggle for the UI (backend analysis text stays English) |

---

## Screenshots

_Add screenshots after capturing the running UI:_

| Screen | Placeholder |
|--------|-------------|
| Landing | `docs/screenshots/landing.png` |
| Resume analysis | `docs/screenshots/resume-analysis.png` |
| Job portal | `docs/screenshots/job-portal.png` |

---

## Architecture

```mermaid
flowchart TB
  Browser[Browser React SPA] -->|HTTP JSON / multipart| API[FastAPI /api]
  API --> Services[Services]
  Services --> Store[(In-memory resume store)]
  Services --> Data[(JSON catalogs)]
  Services --> Agg[JobAggregator]
  Agg --> Mock[MockJobProvider]
  Agg --> LI[LinkedInJobProvider]
  Agg --> NK[NaukriJobProvider]
  LI -.->|partner posting APIs only; search not public| ExtLI[LinkedIn]
  NK -.->|only if NAUKRI_API_URL + KEY| ExtNK[Naukri feed]
```

**Rule:** provider secrets stay on the backend. The browser only calls FastAPI (`VITE_API_BASE_URL`).

---

## Technology stack

### Frontend (`src/`, `public/`, `index.html`)
- React 19, TypeScript, Vite 8  
- React Router 7, Zustand, Axios  
- Tailwind CSS 4, Motion, Lenis  
- Three.js + React Three Fiber (hero)

### Backend (`app/`, `tests/`)
- Python 3.11+, FastAPI, Uvicorn  
- pdfplumber, python-docx  
- spaCy, scikit-learn  
- httpx (optional Naukri feed)  
- pytest  

---

## Project structure

Frontend and backend live side by side in one folder. Each tool only looks at its own files:
Vite/TypeScript use `src/`, Python/pytest use `app/` and `tests/`, and a single `.env` configures both.

```
project/
├── README.md
├── .env.example              # one env file for both apps (copy to .env)
├── .gitignore
│
├── src/                      # ── FRONTEND (React + TypeScript) ──
│   ├── App.tsx, main.tsx
│   ├── pages/                # Landing, Resume, Jobs, Interview, Alerts, About
│   ├── components/           # 3D, resume dashboard, onboarding, layout, UI
│   ├── i18n/                 # English / Hindi strings
│   ├── services/, lib/api.ts # API client
│   ├── store/                # Zustand (session, prefs)
│   ├── data/                 # roles, locations, providers
│   └── types/
├── public/                   # static assets
├── index.html
├── package.json, package-lock.json
├── vite.config.ts, tsconfig*.json, tailwind.config.js, .oxlintrc.json
│
├── app/                      # ── BACKEND (FastAPI) ──
│   ├── main.py
│   ├── api/                  # HTTP routes (resume, jobs, courses, subscribers, …)
│   ├── core/                 # config, errors, middleware
│   ├── schemas/, models/
│   ├── services/             # parsing, ATS + India checks, portals, alerts
│   ├── providers/            # jobs (mock, Adzuna, Naukri, LinkedIn), courses, research
│   └── data/                 # skills, roles, jobs, courses, interview JSON
├── tests/                    # pytest suite
├── legacy/                   # unwired auth/DB experiment (not active)
├── uploads/                  # local resume uploads (gitignored)
├── requirements.txt, requirements-dev.txt, pyproject.toml, pytest.ini
├── Dockerfile, docker-compose.yml, .dockerignore   # API image
│
└── scripts/
    └── generate_report_pdf.py
```

Generated / local-only (gitignored): `.venv/`, `node_modules/`, `dist/`, `*.db`, `.env`.

---

## Prerequisites

- **Node.js** 20+ and npm  
- **Python** 3.11 or 3.12 (spaCy 3.8.x; avoid 3.14 if wheels are unavailable)  
- Windows PowerShell, macOS, or Linux terminal  
- Optional: Docker (backend `docker compose`)

---

## Installation

Run everything from the project folder.

```powershell
# Backend (Python)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Frontend (Node)
npm install

# One env file for both
copy .env.example .env
```

> spaCy may download a small model on first skill-extractor use depending on your environment. If extraction fails on first run, follow the spaCy error message to install the required package.

---

## Environment variables

### Frontend values in `.env`

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend origin, e.g. `http://localhost:8000` |

Only non-secret values belong in `VITE_*` (they are exposed to the browser).

### Backend values in `.env`

| Variable | Description |
|----------|-------------|
| `APP_NAME` | OpenAPI title (`CareerCratly.AI`) |
| `ENVIRONMENT` | `development` enables permissive CORS |
| `API_PREFIX` | Default `/api` |
| `UPLOAD_DIR` / `MAX_RESUME_SIZE_BYTES` | Upload storage limits |
| `JOB_PROVIDER` / `COURSE_PROVIDER` / `PROJECT_PROVIDER` | Provider selection |
| `LINKEDIN_*` | Partner credentials (job **search** still unavailable publicly) |
| `NAUKRI_API_KEY` / `NAUKRI_API_URL` | Optional official feed only |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | Free key from developer.adzuna.com for live India listings |
| `DATABASE_PATH` | SQLite file for subscribers + alert history (`careercratly.db`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | Email delivery. Gmail: `smtp.gmail.com`, port 587, an App Password. Empty = preview mode |
| `NOTIFY_INTERVAL_HOURS` / `NOTIFY_SCHEDULER_ENABLED` | Alert frequency and background scheduler switch |
| `PUBLIC_APP_URL` | Frontend URL used in unsubscribe links |

Copy examples to `.env` locally. **Never commit `.env` files.**

---

## Run (development)

Use **two terminals**, both in the project folder.

### Terminal 1 — API

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

- API: http://127.0.0.1:8000
- Swagger: http://127.0.0.1:8000/docs

### Terminal 2 — UI

```powershell
npm run dev
```

- App: http://localhost:5173/ (Vite may pick 5174 if busy)

### Docker (API only)

```powershell
docker compose up --build
```

---

## API endpoints (summary)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | Liveness |
| POST | `/api/resume/upload` | Upload PDF/DOCX |
| POST | `/api/resume/analyze` | Match score + intelligence |
| GET | `/api/jobs` | List jobs |
| GET | `/api/jobs/search` | Filtered search |
| GET | `/api/jobs/sources` | Provider status |
| POST | `/api/jobs/match` | Rank jobs vs resume |
| GET | `/api/courses/recommend` | Courses for skills/gaps |
| GET | `/api/projects/resources` | Project/research links |
| GET | `/api/interview/questions` | Question bank |
| POST | `/api/interview/evaluate` | Score a text answer |
| GET | `/api/jobs/portals` | Search links for Indian job portals |
| POST | `/api/subscribers` | Sign up (name, email, phone, consent) |
| PATCH | `/api/subscribers/{id}/profile` | Save role/skills/gaps for personalisation |
| POST | `/api/subscribers/{id}/notify` | Build and send an alert now |
| GET | `/api/subscribers/{id}/notifications` | Alert history |
| DELETE | `/api/subscribers/{id}` | Unsubscribe and delete data |

Interactive docs: `/docs`.

---

## Testing & quality

```powershell
# Backend
pytest -q

# Frontend
npm run lint
npm run build
```

---

## Security considerations

- No passwords. A subscriber's random UUID (kept in the browser) is their access key to the alerts page; treat it as a prototype-level control
- Personal data (name, email, phone) is collected only with explicit consent and can be deleted from **My Alerts** (in the spirit of India's DPDP Act 2023)  
- Uploaded files stay under `uploads/` and are not publicly served as static files  
- Provider API keys must remain server-side  
- Job adapters do **not** scrape LinkedIn/Naukri or bypass ToS  
- External job links use `noopener noreferrer`  
- Interview evaluation is text-based only (no emotion/face scoring)  

---

## Known limitations

- Resume store is **in-memory** (lost on API restart)  
- LinkedIn has no public general-purpose job-search API for this product  
- Naukri is live only with an approved feed URL + key  
- Demo jobs are static JSON  
- Scoring is explainable/heuristic, not a commercial ATS  
- `legacy/` is historical and unwired  

---

## Documentation

- Detailed report: [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md)  
- Optional PDF generator: `python scripts/generate_report_pdf.py` (requires `reportlab` in the backend venv)

---

## Contributing

This is an academic prototype. If you fork it:

1. Keep secrets out of git  
2. Prefer extending providers behind `JobProvider` rather than scraping  
3. Keep the Resume Match Score transparent and labeled  

---

## License

No license file is included in this repository yet. Add a `LICENSE` if you choose an open-source license before publishing.

---

## Publishing checklist (GitHub)

- [ ] Confirm no `.env`, `*.db`, `uploads/*`, or `node_modules` will be committed  
- [ ] Initialize git **only when you are ready** (`git init` is intentionally not run by this cleanup)  
- [ ] Create the GitHub repo, add `origin`, then push  
- [ ] Replace the old remote contents only with a deliberate force strategy **you** approve  
- [ ] Add screenshots under `docs/screenshots/` if desired  
- [ ] Choose and add a `LICENSE` if required by your course/org  
