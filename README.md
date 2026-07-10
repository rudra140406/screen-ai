# AI Recruitment Intelligence

A deep candidate analysis platform that goes beyond keyword matching. Upload resumes, create job postings, and run AI-powered analysis that evaluates candidates across multiple dimensions — skill match, experience relevance, cultural fit, growth potential, behavioral signals, and hidden potential.

## Features

### Resume Upload & Parsing
- Drag-and-drop interface supporting PDF, DOC, DOCX, and TXT files
- Automatic extraction of structured candidate data: name, contact info, skills, work experience, education, projects, certifications, and languages
- Behavioral signal detection: leadership indicators, collaboration patterns, innovation signals, and promotion evidence
- Hidden potential detection: side projects with real impact, startup resourcefulness, non-traditional backgrounds, cross-domain transferability
- Upload history tracking with batch summaries

### AI Candidate Analysis
- **7-dimensional scoring engine:**
  - Skill match (with synonym/fuzzy matching)
  - Experience relevance (years + role alignment)
  - Cultural fit (behavioral requirements alignment)
  - Growth potential (adaptability + hidden potential bonus)
  - Behavioral alignment (leadership, collaboration, innovation signals)
  - Semantic similarity (cross-domain term overlap)
  - Contextual fit (experience threshold + company overlap)
- Configurable per-job weights for skill, experience, cultural, and potential dimensions
- Percentile rankings and recommendation tiers (strong match, good match, potential, weak match, not recommended)
- Interview focus area generation based on detected gaps

### XLSX Export
- One-click export of ranked candidate analysis to a multi-sheet Excel workbook
- **Sheet 1 — Ranked Candidates:** Full summary with all scores, recommendations, matched/missing skills, strengths, concerns, hidden potential insights, and AI reasoning
- **Sheet 2 — Score Breakdown:** Raw numeric scores per dimension for charting and further analysis
- **Sheet 3 — Detailed Insights:** One row per individual insight (hidden potential, concern, interview focus) for filtering and pivoting
- Auto-fitted column widths, file named `AI_Analysis_<JobTitle>_<date>.xlsx`

### Candidate Management
- Searchable candidate pool (by name, skill, or job title)
- "via resume" badges for candidates added through upload
- Per-candidate cards showing current role, summary, top skills, education, and growth potential score
- Manual refresh to pull latest data

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript |
| Build | Vite 5 |
| Styling | Tailwind CSS 3 |
| Database | Supabase (PostgreSQL) |
| Export | SheetJS (xlsx) |
| AI Engine | Custom heuristic scoring engine (client-side) |

## Getting Started

The dev server runs automatically. To build for production:

```bash
npm run build
```

## Database Schema

Four tables with Row Level Security (RLS) enabled — single-tenant (no auth), policies scoped to `anon, authenticated`:

| Table | Purpose |
|-------|---------|
| `candidates` | Parsed candidate profiles with skills, experience, education, projects, behavioral signals, and AI scores |
| `jobs` | Open positions with required/preferred skills, experience requirements, cultural factors, and scoring weights |
| `resume_files` | Upload tracking — batch ID, filename, parse status, linked candidate ID |
| `candidate_analyses` | Persisted analysis results per candidate per job (JSONB) |

## How the AI Scoring Works

The `CandidateAnalyzer` evaluates each candidate against a job using weighted multi-dimensional scoring:

```
overall_score = skill_match × skill_weight
              + experience_relevance × experience_weight
              + cultural_fit × cultural_weight
              + growth_potential × potential_weight
```

**Skill matching** uses synonym-aware fuzzy matching (e.g., "ReactJS" matches "React", "K8s" matches "Kubernetes") and separates required vs. preferred skills with a 70/30 weighting.

**Hidden potential detection** looks for:
- Side projects with quantified impact (stars, users, downloads)
- Startup/founding engineer experience
- Non-CS backgrounds with strong technical skills (learning agility)
- Cross-domain transferable skills
- Rapid promotion signals
- Bootcamp graduates with substantial portfolios

## Project Structure

```
src/
├── App.tsx                      # Main app shell, routing, all views
├── main.tsx                     # React entry point
├── index.css                    # Tailwind + component classes
├── components/
│   └── ResumeUploadView.tsx     # Upload UI, parsing pipeline, history
├── lib/
│   ├── supabase.ts              # Supabase client singleton
│   ├── exportXlsx.ts            # XLSX export utility (3-sheet workbook)
│   └── ai/
│       ├── types.ts             # Candidate, Job, AnalysisResult interfaces
│       ├── candidateAnalyzer.ts # Multi-dimensional scoring engine
│       └── resumeParser.ts      # Heuristic resume text parser
└── vite-env.d.ts                # Vite env type declarations
```

## Usage Flow

1. **Upload resumes** — Navigate to "Upload Resumes", drop files, click "Start Processing"
2. **Review candidates** — The app auto-navigates to the Candidates tab showing parsed profiles
3. **Load sample data** — If starting fresh, click "Load Sample Data" on the Jobs tab to populate 4 candidates and 3 jobs
4. **Run analysis** — Click "Run AI Analysis" on any job to rank all candidates
5. **Export results** — Click "Export XLSX" to download the ranked analysis as an Excel file

## License

MIT
