"""
SQLAlchemy database engine, session factory, and base model.
SQLite is used by default (zero-config). Switch to PostgreSQL by setting
DATABASE_URL=postgresql://user:pass@host:5432/dbname in .env
"""
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {},
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency — yields a DB session and ensures it closes."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables if they don't exist yet."""
    # Import models here so Base.metadata is populated before create_all
    from models import db_models  # noqa: F401
    Base.metadata.create_all(bind=engine)
