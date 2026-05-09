"""
JWT authentication utilities.
- Passwords hashed with bcrypt (via passlib) — auto-salted, secure.
- Teachers stored in SQLite via SQLAlchemy (replaces teachers.json).
"""
import logging
from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from database import get_db
from models.db_models import Teacher

logger = logging.getLogger(__name__)

# ── Config ────────────────────────────────────────────────────
SECRET_KEY = "EARLYWARNING-AI-SECRET-2024-faculty-dashboard"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480  # 8 hours

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# bcrypt password context (auto-salted, work factor=12)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ── Password Utils ────────────────────────────────────────────
def hash_password(plain: str) -> str:
    """Hash a plain-text password with bcrypt (includes random salt)."""
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plain-text password against a bcrypt hash."""
    return pwd_context.verify(plain, hashed)


# ── Teacher DB helpers ────────────────────────────────────────
def get_teacher(username: str, db: Session) -> Optional[Teacher]:
    return db.query(Teacher).filter(Teacher.username == username).first()


def get_teacher_by_email(email: str, db: Session) -> Optional[Teacher]:
    return db.query(Teacher).filter(Teacher.email == email).first()


def authenticate_teacher(username: str, password: str, db: Session) -> Optional[Teacher]:
    teacher = get_teacher(username, db)
    if not teacher:
        return None
    if not verify_password(password, teacher.hashed_password):
        return None
    return teacher


def create_teacher(
    username: str,
    full_name: str,
    email: str,
    plain_password: str,
    department: str = "",
    role: str = "Professor",
    db: Session = None,
) -> Teacher:
    """Create and persist a new teacher record."""
    teacher = Teacher(
        username=username,
        full_name=full_name,
        email=email,
        department=department,
        role=role,
        avatar="".join(p[0].upper() for p in full_name.split()[:2]),
        hashed_password=hash_password(plain_password),
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    return teacher


def get_all_teachers(db: Session) -> list[dict]:
    teachers = db.query(Teacher).filter(Teacher.is_active == True).all()
    return [
        {
            "username": t.username,
            "full_name": t.full_name,
            "email": t.email,
            "department": t.department,
            "role": t.role,
            "avatar": t.avatar,
        }
        for t in teachers
    ]


def teacher_to_dict(t: Teacher) -> dict:
    return {
        "username": t.username,
        "full_name": t.full_name,
        "email": t.email,
        "department": t.department,
        "role": t.role,
        "avatar": t.avatar,
    }


# ── JWT ───────────────────────────────────────────────────────
def create_access_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ── FastAPI Dependencies ──────────────────────────────────────
async def get_current_teacher(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> dict:
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    username = payload.get("sub")
    teacher = get_teacher(username, db)
    if not teacher or not teacher.is_active:
        raise HTTPException(status_code=401, detail="Teacher account not found")
    return teacher_to_dict(teacher)


async def get_optional_teacher(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[dict]:
    """Non-blocking auth — returns None if no/invalid token."""
    if not token:
        return None
    try:
        return await get_current_teacher(token, db)
    except Exception:
        return None
