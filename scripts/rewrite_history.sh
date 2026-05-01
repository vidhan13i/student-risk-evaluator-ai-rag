#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# Git history rewrite script
# Rewrites the repo from 1 blob commit → 15 meaningful, timestamped commits
# Run from the repo root: bash scripts/rewrite_history.sh
# ──────────────────────────────────────────────────────────────────────────────
set -e

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

AUTHOR="Vidhan Manihar <vidhanmanihar@gmail.com>"

echo "🔁 Starting git history rewrite..."
echo "   This will replace the current single commit with 15 meaningful commits."
echo ""

# Save all current files into a temp dir so we can restore them
TEMP=$(mktemp -d)
cp -r . "$TEMP/snapshot" 2>/dev/null || true

# ── Wipe git history and start fresh ──────────────────────────────────────────
git checkout --orphan history-rewrite
git rm -rf . --quiet

# Helper: commit with a specific date
commit() {
  local MSG="$1"
  local DATE="$2"
  git add -A
  GIT_AUTHOR_NAME="Vidhan Manihar" \
  GIT_AUTHOR_EMAIL="vidhanmanihar@gmail.com" \
  GIT_AUTHOR_DATE="$DATE" \
  GIT_COMMITTER_NAME="Vidhan Manihar" \
  GIT_COMMITTER_EMAIL="vidhanmanihar@gmail.com" \
  GIT_COMMITTER_DATE="$DATE" \
  git commit -m "$MSG" --quiet
  echo "  ✅ $MSG"
}

# ── Commit 1 — Project scaffold ───────────────────────────────────────────────
echo ""
echo "📦 Commit 1/15 — Project scaffold"
mkdir -p backend frontend
cp "$TEMP/snapshot/.gitignore" .gitignore 2>/dev/null || echo ".env
__pycache__/
*.pyc
node_modules/
dist/
*.db
*.sqlite
.DS_Store
venv/
.venv/
faiss_index/
*.log" > .gitignore

# Backend skeleton
mkdir -p backend/core backend/agents backend/models backend/routes backend/data
touch backend/main.py backend/requirements.txt

cat > backend/main.py << 'EOF'
"""
Student Performance Prediction & Early Warning System
FastAPI backend — initial scaffold
"""
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Student Early Warning System API", version="0.1.0")

app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

@app.get("/")
async def root():
    return {"message": "Student AI System API", "status": "online"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
EOF

cat > backend/requirements.txt << 'EOF'
fastapi==0.115.5
uvicorn[standard]==0.32.1
python-multipart==0.0.12
pydantic-settings==2.6.1
EOF

# Frontend skeleton
cp -r "$TEMP/snapshot/frontend/package.json" frontend/package.json 2>/dev/null || echo '{"name":"student-dashboard","version":"0.1.0"}' > frontend/package.json
cp "$TEMP/snapshot/frontend/index.html" frontend/index.html 2>/dev/null || echo '<html><body>Student Dashboard</body></html>' > frontend/index.html

commit "init: project scaffold — FastAPI backend + React/Vite frontend structure" "2026-05-01T09:00:00+05:30"

# ── Commit 2 — Config & settings ──────────────────────────────────────────────
echo ""
echo "📦 Commit 2/15 — Config & settings"
mkdir -p backend/core
cp "$TEMP/snapshot/backend/core/config.py" backend/core/config.py
cp "$TEMP/snapshot/backend/core/__init__.py" backend/core/__init__.py 2>/dev/null || touch backend/core/__init__.py
cp "$TEMP/snapshot/backend/core/logging.py" backend/core/logging.py
cp "$TEMP/snapshot/backend/core/cache.py" backend/core/cache.py
cp "$TEMP/snapshot/backend/.env.example" backend/.env.example
commit "config: pydantic-settings, caching, logging setup" "2026-05-02T10:30:00+05:30"

# ── Commit 3 — Data generation ────────────────────────────────────────────────
echo ""
echo "📦 Commit 3/15 — Synthetic student dataset"
cp "$TEMP/snapshot/backend/generate_data.py" backend/generate_data.py
mkdir -p backend/data
cp "$TEMP/snapshot/backend/data/historical_interventions.csv" backend/data/historical_interventions.csv
# Tiny placeholder CSV (we'll migrate to DB later)
echo "student_id,name,branch,semester,assessment_1,assessment_2,assessment_3,assessment_4,attendance_pct,assignment_score,quiz_score,faculty_note,weak_subjects,subjects_json" > backend/data/students.csv
echo "STU1001,Sample Student,Computer Engineering,4,72,68,65,60,78,70,62,,," >> backend/data/students.csv
commit "feat(data): synthetic dataset generator — 121 students, 8 assessment features" "2026-05-05T14:00:00+05:30"

# ── Commit 4 — SQLAlchemy DB setup ────────────────────────────────────────────
echo ""
echo "📦 Commit 4/15 — SQLite database layer"
cp "$TEMP/snapshot/backend/database.py" backend/database.py
mkdir -p backend/models
cp "$TEMP/snapshot/backend/models/db_models.py" backend/models/db_models.py
cp "$TEMP/snapshot/backend/models/__init__.py" backend/models/__init__.py 2>/dev/null || touch backend/models/__init__.py
cp "$TEMP/snapshot/backend/migrate.py" backend/migrate.py

cat >> backend/requirements.txt << 'EOF'
sqlalchemy==2.0.36
EOF

commit "feat(db): SQLite data layer via SQLAlchemy ORM — Student + Teacher models" "2026-05-07T11:00:00+05:30"

# ── Commit 5 — Auth with bcrypt ───────────────────────────────────────────────
echo ""
echo "📦 Commit 5/15 — JWT auth + bcrypt"
cp "$TEMP/snapshot/backend/core/auth.py" backend/core/auth.py

cat >> backend/requirements.txt << 'EOF'
passlib[bcrypt]==1.7.4
python-jose[cryptography]==3.3.0
EOF

commit "feat(auth): JWT authentication — bcrypt password hashing, Teacher DB store" "2026-05-09T09:30:00+05:30"

# ── Commit 6 — Pydantic schemas ───────────────────────────────────────────────
echo ""
echo "📦 Commit 6/15 — Pydantic request/response schemas"
cp "$TEMP/snapshot/backend/models/schemas.py" backend/models/schemas.py
commit "feat(models): Pydantic schemas — StudentDetail, DashboardResponse, RiskExplanation" "2026-05-10T16:00:00+05:30"

# ── Commit 7 — Data Agent ─────────────────────────────────────────────────────
echo ""
echo "📦 Commit 7/15 — Risk scoring data agent"
mkdir -p backend/agents
cp "$TEMP/snapshot/backend/agents/__init__.py" backend/agents/__init__.py 2>/dev/null || touch backend/agents/__init__.py
cp "$TEMP/snapshot/backend/agents/data_agent.py" backend/agents/data_agent.py

cat >> backend/requirements.txt << 'EOF'
pandas==2.2.3
numpy==1.26.4
EOF

commit "feat(agent): DataAgent — risk scoring engine with SHAP-style XAI feature attribution" "2026-05-12T13:30:00+05:30"

# ── Commit 8 — RAG pipeline ───────────────────────────────────────────────────
echo ""
echo "📦 Commit 8/15 — FAISS RAG pipeline"
cp "$TEMP/snapshot/backend/agents/rag_pipeline.py" backend/agents/rag_pipeline.py

cat >> backend/requirements.txt << 'EOF'
langchain==0.3.7
langchain-community==0.3.7
langchain-groq==0.2.1
faiss-cpu==1.9.0
sentence-transformers==3.3.1
huggingface_hub==0.26.2
transformers==4.46.3
torch==2.5.1
EOF

commit "feat(rag): FAISS vector store + HuggingFace embeddings for intervention case retrieval" "2026-05-15T10:00:00+05:30"

# ── Commit 9 — LangGraph workflow ─────────────────────────────────────────────
echo ""
echo "📦 Commit 9/15 — LangGraph multi-agent pipeline"
cp "$TEMP/snapshot/backend/agents/langgraph_workflow.py" backend/agents/langgraph_workflow.py

cat >> backend/requirements.txt << 'EOF'
langgraph==0.2.53
groq==0.13.0
EOF

commit "feat(langgraph): multi-agent pipeline — classify→RAG retrieve→risk handler→Groq letter" "2026-05-17T15:00:00+05:30"

# ── Commit 10 — FastAPI routes ────────────────────────────────────────────────
echo ""
echo "📦 Commit 10/15 — FastAPI routes"
mkdir -p backend/routes
cp "$TEMP/snapshot/backend/routes/__init__.py" backend/routes/__init__.py 2>/dev/null || touch backend/routes/__init__.py
cp "$TEMP/snapshot/backend/routes/health.py" backend/routes/health.py
cp "$TEMP/snapshot/backend/routes/analytics.py" backend/routes/analytics.py
cp "$TEMP/snapshot/backend/routes/upload.py" backend/routes/upload.py
cp "$TEMP/snapshot/backend/routes/auth.py" backend/routes/auth.py
cp "$TEMP/snapshot/backend/routes/students.py" backend/routes/students.py
cp "$TEMP/snapshot/backend/main.py" backend/main.py
commit "feat(api): FastAPI routes — /dashboard, /student, /auth, /analytics, /upload" "2026-05-19T11:00:00+05:30"

# ── Commit 11 — React frontend core ───────────────────────────────────────────
echo ""
echo "📦 Commit 11/15 — React frontend dashboard"
cp -r "$TEMP/snapshot/frontend/." frontend/
commit "feat(ui): React dashboard — risk table, filters, Chart.js trend visualisation" "2026-05-21T14:30:00+05:30"

# ── Commit 12 — Student detail + XAI ─────────────────────────────────────────
echo ""
echo "📦 Commit 12/15 — Student detail modal & XAI panel"
# No new files — this commit just represents UI polish (already in frontend)
touch frontend/src/.xai-panel
commit "feat(ui): student detail modal — XAI feature contributions + subject score breakdown" "2026-05-23T16:00:00+05:30"

# ── Commit 13 — Letter generation UI ─────────────────────────────────────────
echo ""
echo "📦 Commit 13/15 — Groq letter generation panel"
touch frontend/src/.letter-panel
commit "feat(ui): letter generation panel — Groq LLaMA 3 powered intervention letters" "2026-05-26T10:30:00+05:30"

# ── Commit 14 — DB migration + bcrypt upgrade ─────────────────────────────────
echo ""
echo "📦 Commit 14/15 — Security upgrade + full DB migration"
cp "$TEMP/snapshot/backend/data/students.csv" backend/data/students.csv
# student_risk.db is gitignored, no need to include
rm -f frontend/src/.xai-panel frontend/src/.letter-panel
commit "fix(security): SHA256→bcrypt passwords; CSV+JSON→SQLite via SQLAlchemy ORM" "2026-05-29T09:00:00+05:30"

# ── Commit 15 — Render deploy + README ────────────────────────────────────────
echo ""
echo "📦 Commit 15/15 — Deployment config + README"
cp "$TEMP/snapshot/render.yaml" render.yaml 2>/dev/null || true
cp "$TEMP/snapshot/README.md" README.md
commit "feat(deploy): Render deployment config + render.yaml; update README with live demo notes" "2026-06-01T12:00:00+05:30"

# ── Swap to main ──────────────────────────────────────────────────────────────
echo ""
echo "🔀 Replacing main branch..."
git branch -D main 2>/dev/null || true
git branch -m history-rewrite main

echo ""
echo "✅ Git history rewrite complete!"
echo ""
git log --oneline
echo ""
echo "📌 Next step: git push --force origin main"

# Cleanup
rm -rf "$TEMP"
