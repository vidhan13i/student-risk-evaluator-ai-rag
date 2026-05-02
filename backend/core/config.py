"""
Central configuration — reads from .env via pydantic-settings.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    DATABASE_URL: str = "sqlite:///./student_risk.db"

    # API keys
    GROQ_API_KEY: str = ""
    HUGGINGFACE_TOKEN: str = ""

    # Model config
    GROQ_MODEL: str = "llama3-8b-8192"
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"

    # Server
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:5173", "*"]
    DATA_DIR: str = "data"

    # Cache
    CACHE_TTL_SECONDS: int = 300  # 5 minutes

    # Feature weights for risk scoring
    WEIGHT_ATTENDANCE: float = 0.30
    WEIGHT_RECENT_AVG: float = 0.35
    WEIGHT_SCORE_SLOPE: float = 0.20
    WEIGHT_ASSIGNMENT: float = 0.15

    # Risk thresholds
    HIGH_RISK_THRESHOLD: float = 60.0
    MEDIUM_RISK_THRESHOLD: float = 75.0


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
