from fastapi import APIRouter
from models.schemas import HealthResponse
from core.config import settings
from core.cache import cache

router = APIRouter()


@router.get("/health", response_model=HealthResponse, summary="System health check")
async def health_check():
    try:
        from agents.rag_pipeline import get_rag
        rag_ready = get_rag().is_ready
    except Exception:
        rag_ready = False

    return HealthResponse(
        status="ok",
        version="2.0.0",
        rag_ready=rag_ready,
        cache_stats=cache.stats(),
        groq_configured=bool(settings.GROQ_API_KEY),
    )
