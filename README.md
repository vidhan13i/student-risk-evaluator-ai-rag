# 🎓 EarlyWarningAI — Faculty Dashboard

> AI-powered student early warning system for faculty to identify at-risk students, generate intervention plans, and send personalized letters — built with **FastAPI + LangGraph + FAISS RAG + Groq LLaMA 3 + React**.

[![Python](https://img.shields.io/badge/Python-3.11-blue?logo=python)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)](https://fastapi.tiangolo.com)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-blueviolet)](https://github.com/langchain-ai/langgraph)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![SQLite](https://img.shields.io/badge/Database-SQLite%20%2F%20PostgreSQL-003B57?logo=sqlite)](https://sqlite.org)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## ✨ Features

- 🔐 **Faculty Authentication** — Register & login with JWT + **bcrypt** hashed passwords
- 📊 **Dashboard** — Risk distribution, class trends, branch analytics, filterable student table
- 👤 **Student Detail** — Assessment trajectory, subject-level charts, SHAP-style XAI
- ⚡ **Intervention Planner** — Risk-level protocols with AI-generated action plans
- 📝 **Letter Generation** — Groq LLaMA 3 formal letters (Warning / Intervention / Progress)
- ➕ **Add Student** — Live risk preview form with sliders and trajectory visualisation
- 🤖 **LangGraph Multi-Agent** — classify → RAG retrieve → intervention plan → generate letter
- 🔍 **Explainable AI (XAI)** — SHAP-inspired feature contribution bars per student
- 💾 **RAG Pipeline** — FAISS + HuggingFace `all-MiniLM-L6-v2` over historical intervention cases
- 🗄️ **SQLite / PostgreSQL** — Production-grade relational data store via SQLAlchemy ORM

---

## 🏗 Architecture

```
React Frontend (port 3000)
        │  Axios + JWT Bearer
        ▼
FastAPI Backend (port 8000)
        │
   ┌────┴─────────────────────────────────────┐
   │                                          │
   ▼                                          ▼
DataAgent                            LangGraph Workflow
• SQLAlchemy ORM queries               classify_risk
• Risk scoring (weighted formula)  →   retrieve_context (RAG)
• Subject-level breakdown          →   low/medium/high handler
• SHAP-style XAI contributions     →   generate_letter (Groq)
• TTL cache (5 min)
   │                                          │
   ▼                                          ▼
SQLite / PostgreSQL              RAG Pipeline (FAISS)
student_risk.db                  HuggingFace all-MiniLM-L6-v2
  ├── students table             historical_interventions.csv
  └── teachers table
```

---

## 🆓 Free APIs Used

| Service | Model | Get Key |
|---------|-------|---------|
| **Groq** | `llama3-8b-8192` | https://console.groq.com |
| **HuggingFace** | `all-MiniLM-L6-v2` (embeddings) | https://huggingface.co/settings/tokens |

---

## 🚀 Quick Start

### 1. Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# → Edit .env: add GROQ_API_KEY and HUGGINGFACE_TOKEN

# Initialise DB + migrate student data from CSV → SQLite
python migrate.py

# Start the API server
uvicorn main:app --reload    # → http://localhost:8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                  # → http://localhost:3000
```

### 3. First Login

Open **http://localhost:3000** — since no teacher accounts exist yet, the page automatically opens in **"Create Account"** mode. Fill in:
- Full name, username, email
- Department + Role
- Password (min 6 characters)

Your account is created with a bcrypt-hashed password and you're logged in immediately.

---

## 🗄️ Database

The app uses **SQLite by default** (zero-config, file-based). Switch to **PostgreSQL** for production by changing one line in `.env`:

```env
# SQLite (default — no setup needed)
DATABASE_URL=sqlite:///./student_risk.db

# PostgreSQL (production)
DATABASE_URL=postgresql://user:password@host:5432/student_risk_db
```

SQLAlchemy ORM handles all queries — no raw SQL anywhere in the codebase.

### One-shot migration

```bash
python migrate.py
```

Reads `data/students.csv` → inserts into `students` table. Safe to re-run (skips existing rows).

---

## 📡 API Reference

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/auth/status` | ❌ | Check if any accounts exist |
| `POST` | `/api/auth/register` | ❌ | Create new faculty account (open) |
| `POST` | `/api/auth/login` | ❌ | Login → returns JWT token |
| `GET` | `/api/auth/me` | ✅ | Get current teacher profile |
| `GET` | `/api/auth/teachers` | ✅ | List all accounts |
| `GET` | `/api/auth/departments` | ❌ | Department + role options |

### Students

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/dashboard` | ❌ | All students with risk scores (cached 5 min) |
| `GET` | `/api/dashboard?risk_level=high` | ❌ | Filter by risk level |
| `GET` | `/api/dashboard?search=priya` | ❌ | Search by name / ID |
| `GET` | `/api/dashboard?branch=Computer+Engineering` | ❌ | Filter by branch |
| `GET` | `/api/student/{id}` | ❌ | Full AI pipeline — LangGraph + RAG + Groq |
| `GET` | `/api/student/{id}/subjects` | ❌ | Per-subject score breakdown |
| `GET` | `/api/student/{id}/risk-explanation` | ❌ | Structured XAI explanation |
| `POST` | `/api/student/{id}/generate-letter` | ❌ | AI letter (type + recipient + context) |
| `POST` | `/api/students/add` | ✅ | Add a new student |
| `PUT` | `/api/student/{id}/note` | ✅ | Update faculty note |
| `DELETE` | `/api/student/{id}` | ✅ Admin | Delete student record |

### System

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | ❌ | Health check + RAG status |
| `GET` | `/api/analytics` | ❌ | Aggregated stats for charts |
| `POST` | `/api/refresh` | ❌ | Clear cache |
| `POST` | `/api/refresh?rebuild_rag=true` | ❌ | Clear cache + rebuild RAG |
| `POST` | `/api/upload` | ❌ | Upload students CSV |
| `GET` | `/docs` | ❌ | Swagger UI |

---

## 📁 Project Structure

```
student-risk-evaluator-ai-rag/
├── backend/
│   ├── main.py                        # FastAPI app, lifespan, middleware, routers
│   ├── database.py                    # SQLAlchemy engine + SessionLocal + init_db
│   ├── migrate.py                     # One-shot CSV → SQLite migration script
│   ├── generate_data.py               # Generates 121 students across 5 branches
│   ├── requirements.txt
│   ├── .env.example
│   ├── render.yaml                    # Render deployment blueprint
│   ├── core/
│   │   ├── config.py                  # Pydantic settings + risk weights + DATABASE_URL
│   │   ├── auth.py                    # JWT + bcrypt (passlib) + SQLAlchemy teacher store
│   │   ├── cache.py                   # TTL in-memory cache
│   │   └── logging.py
│   ├── agents/
│   │   ├── data_agent.py              # ORM-backed risk scoring, XAI, subject breakdown
│   │   ├── rag_pipeline.py            # FAISS + HuggingFace embeddings
│   │   └── langgraph_workflow.py      # Multi-agent: classify → retrieve → letter
│   ├── routes/
│   │   ├── auth.py                    # Register, login, /me, teacher list
│   │   ├── students.py                # Dashboard, student detail, ORM CRUD
│   │   ├── analytics.py               # Branch/semester/risk aggregations
│   │   ├── upload.py                  # CSV upload
│   │   └── health.py
│   ├── models/
│   │   ├── schemas.py                 # Pydantic v2 schemas
│   │   └── db_models.py               # SQLAlchemy ORM — Student + Teacher models
│   └── data/
│       ├── students.csv               # Source data (121 students, migrated to SQLite)
│       └── historical_interventions.csv  # RAG knowledge base
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx                   # Router + AuthProvider + protected routes
│   │   ├── index.css                  # Design tokens + glassmorphism
│   │   ├── context/
│   │   │   └── AuthContext.jsx        # JWT auth state, login/register/logout
│   │   ├── pages/
│   │   │   ├── Login.jsx              # Login + Register (tabbed, auto-register on first run)
│   │   │   ├── Dashboard.jsx          # Overview / Students / Analytics tabs
│   │   │   ├── StudentDetail.jsx      # Deep-dive: charts, XAI, intervention, letter
│   │   │   ├── Interventions.jsx      # Risk-level tabs + protocol + AI plan
│   │   │   ├── LetterGeneration.jsx   # AI letter generator + edit + print
│   │   │   └── AddStudent.jsx         # Student input with live risk preview
│   │   ├── components/
│   │   │   ├── Layout.jsx             # Sticky nav + teacher badge + logout
│   │   │   └── SharedComponents.jsx   # RiskBadge, RiskRing, Sparkline, StatCard…
│   │   └── utils/
│   │       └── api.js                 # Axios client + JWT interceptor + all API calls
│   ├── vite.config.js
│   └── package.json
│
├── scripts/
│   └── rewrite_history.sh             # Git history rewrite utility
└── README.md
```

---

## ⚙️ Risk Scoring Formula

```
risk_score = (
  (100 - attendance_pct)   × 0.30   +   # 30% — attendance
  (100 - recent_avg)       × 0.35   +   # 35% — recent assessment average
  slope_risk               × 0.20   +   # 20% — score trend (declining = higher risk)
  (100 - assignment_score) × 0.15   +   # 15% — assignment completion
  (100 - quiz_score)       × 0.10       # 10% — quiz performance
)
```

| Risk Level | Score Range | Action |
|-----------|-------------|--------|
| 🟢 Low | 0 – 60 | Automated monitoring |
| 🟡 Medium | 60 – 75 | Faculty check-in + advisor meeting |
| 🔴 High | 75 – 100 | Immediate counsellor + welfare referral |

Customise weights in `.env`:
```env
WEIGHT_ATTENDANCE=0.30
WEIGHT_RECENT_AVG=0.35
WEIGHT_SCORE_SLOPE=0.20
WEIGHT_ASSIGNMENT=0.15
```

---

## 🌿 Branch → Subject Mapping

| Branch | Subjects |
|--------|---------|
| Computer Engineering | DSA · DBMS · OS · Networks · SE · ML |
| Information Technology | Web Tech · DBMS · Info Security · Cloud · Testing · Data Mining |
| Electronics & Telecom | Analog · DSP · Microprocessors · Comm Systems · VLSI · Control |
| Mechanical Engineering | Thermodynamics · Fluid Mechanics · Machine Design · Manufacturing · Materials · CAD/CAM |
| Civil Engineering | Structural Analysis · Geotechnical · Fluid · Transportation · Environmental · Surveying |

---

## 🔧 Environment Variables (`.env`)

```env
# Required
GROQ_API_KEY=gsk_xxxxxxxxxxxx          # Groq — AI letter generation
HUGGINGFACE_TOKEN=hf_xxxxxxxxxxxx      # HuggingFace — embedding model

# Database (SQLite default, PostgreSQL for production)
DATABASE_URL=sqlite:///./student_risk.db

# Model config
GROQ_MODEL=llama3-8b-8192              # or llama3-70b-8192 for higher quality
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2

# Risk weights (must sum to 1.0)
WEIGHT_ATTENDANCE=0.30
WEIGHT_RECENT_AVG=0.35
WEIGHT_SCORE_SLOPE=0.20
WEIGHT_ASSIGNMENT=0.15

# Risk thresholds
HIGH_RISK_THRESHOLD=60
MEDIUM_RISK_THRESHOLD=75

ALLOWED_ORIGINS=["http://localhost:3000","http://localhost:5173"]
```

---

## 🛣 Pages Overview

| Route | Page | Description |
|-------|------|-------------|
| `/login` | Login / Register | Auth gate — auto-switches to Register if no accounts exist |
| `/` | Dashboard | Overview (risk donut, trends), Students table, Analytics |
| `/student/:id` | Student Detail | Hero + charts + XAI + intervention + letter |
| `/interventions` | Interventions | Risk-level tabs, protocol, personalized AI plan |
| `/letter/:id` | Letter Generation | Select type/recipient, generate, edit, copy, print |
| `/add-student` | Add Student | Form with live risk preview + sliders + trajectory chart |

---

## 🤖 LangGraph Workflow

```
classify_risk
     │
     ▼
retrieve_context  ←── FAISS RAG over historical_interventions.csv
     │
     ├── risk = low    → low_risk_handler
     ├── risk = medium → medium_risk_handler
     └── risk = high   → high_risk_handler
                              │
                              ▼
                       generate_letter  ←── Groq LLaMA 3
```

---

## 🧑‍💻 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Recharts + Tailwind CSS |
| Backend | FastAPI + Pydantic v2 + Uvicorn |
| Database | SQLite (dev) / PostgreSQL (prod) via SQLAlchemy ORM |
| Auth | JWT (python-jose) + **bcrypt** (passlib) |
| AI Workflow | LangGraph (multi-agent state machine) |
| LLM | Groq `llama3-8b-8192` |
| RAG | LangChain + FAISS + HuggingFace `all-MiniLM-L6-v2` |
| Deploy | Render (render.yaml blueprint) |

---

## 🚢 Deployment (Render)

The repo includes a `render.yaml` Render Blueprint.

1. Go to [render.com](https://render.com) → **New → Blueprint**
2. Connect this GitHub repo
3. Render auto-detects `render.yaml` and creates the service
4. Add `GROQ_API_KEY` and `HUGGINGFACE_TOKEN` in the Render dashboard **Environment** tab
5. Deploy — your API will be live at `https://student-risk-evaluator-api.onrender.com`

> **Note:** Free tier services sleep after 15 min of inactivity. First request after sleep takes ~30s.

---

## 🔒 Security Notes

- Passwords are hashed with **bcrypt** (auto-salted, work factor 12) via `passlib`
- JWT tokens expire after 8 hours
- Student delete requires `role = Admin`
- Secrets are never committed — use `.env` locally, environment variables in production
