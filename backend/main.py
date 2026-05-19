"""
Student Performance Prediction & Early Warning System
Production-grade FastAPI backend
"""
import time
import logging
from contextlib import asynccontextmanager
from typing import Any

import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from core.config import settings
from core.logging import setup_logging
from routes import students, health, upload, analytics, auth

setup_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    logger.info("🚀 Starting Student AI System API...")

    # Initialise SQLite tables (no-op if they already exist)
    try:
        from database import init_db
        init_db()
        logger.info("✅ Database tables ready")
    except Exception as e:
        logger.error(f"❌ Database init failed: {e}")

    # Pre-warm RAG pipeline on startup so first request is fast
    try:
        from agents.rag_pipeline import get_rag
        rag = get_rag()
        logger.info("✅ RAG pipeline ready")
    except Exception as e:
        logger.warning(f"⚠️  RAG warm-up failed (will retry on first request): {e}")

    yield  # App runs here

    logger.info("🛑 Shutting down...")


app = FastAPI(
    title="Student Early Warning System API",
    description="""
## 🎓 Student Performance Prediction & Early Warning System

AI-powered academic risk assessment using **LangGraph multi-agent workflow** + **LangChain RAG** + **Groq LLaMA 3**.

### Features
- 📊 Synthetic dataset with 100 students
- 🤖 Risk prediction (Low / Medium / High)
- 🔍 Explainable AI — SHAP-style feature contribution
- 💡 Intervention recommendations grounded in historical cases
- 📝 AI-generated personalized intervention letters (Groq LLaMA 3)
- 📡 Real-time analytics endpoints
    """,
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# ── Middleware ────────────────────────────────────────────────
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{duration:.1f}"
    return response


# ── Global exception handler ──────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)},
    )


# ── Routers ───────────────────────────────────────────────────
app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(auth.router, prefix="/api", tags=["Auth"])
app.include_router(students.router, prefix="/api", tags=["Students"])
app.include_router(upload.router, prefix="/api", tags=["Upload"])
app.include_router(analytics.router, prefix="/api", tags=["Analytics"])


@app.get("/", include_in_schema=False)
async def root():
    return {"message": "Student AI System API v2.0", "docs": "/docs"}


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
