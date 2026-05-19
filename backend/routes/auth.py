"""
Authentication routes — login, register, me, teacher management.
All teacher data now lives in SQLite (replaces teachers.json).
Registration is open — no auth needed to create the first account.
"""
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from core.auth import (
    authenticate_teacher,
    create_access_token,
    create_teacher,
    get_all_teachers,
    get_current_teacher,
    get_teacher,
    get_teacher_by_email,
    teacher_to_dict,
)
from database import get_db

logger = logging.getLogger(__name__)
router = APIRouter()

DEPARTMENTS = [
    "Computer Engineering",
    "Information Technology",
    "Electronics & Telecom",
    "Mechanical Engineering",
    "Civil Engineering",
    "All Departments",
]

ROLES = ["Professor", "Associate Professor", "HOD", "Admin", "Lecturer", "Coordinator"]


# ── Schemas ───────────────────────────────────────────────────
class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    teacher: dict


class RegisterRequest(BaseModel):
    username: str
    full_name: str
    department: str
    role: str
    email: str
    password: str
    confirm_password: str


# ── Routes ────────────────────────────────────────────────────

@router.get("/auth/status", summary="Check if any accounts exist (for first-run detection)")
async def auth_status(db: Session = Depends(get_db)):
    from models.db_models import Teacher
    count = db.query(Teacher).count()
    return {"has_accounts": count > 0, "count": count}


@router.post("/auth/register", status_code=201, summary="Create a new faculty account (open registration)")
async def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """
    Open registration endpoint — any faculty member can create their own account.
    No authentication required.
    """
    if req.password != req.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    username = req.username.strip().lower().replace(" ", ".")
    if not username or len(username) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters")

    if get_teacher(username, db):
        raise HTTPException(status_code=409, detail="Username already taken — please choose another")

    if get_teacher_by_email(req.email.strip(), db):
        raise HTTPException(status_code=409, detail="Email already registered")

    teacher = create_teacher(
        username=username,
        full_name=req.full_name.strip(),
        email=req.email.strip(),
        plain_password=req.password,
        department=req.department,
        role=req.role,
        db=db,
    )

    token = create_access_token({"sub": teacher.username})
    logger.info(f"✅ New account registered: {teacher.full_name} ({teacher.role})")
    return {
        "message": f"Account created for {teacher.full_name}",
        "access_token": token,
        "token_type": "bearer",
        "teacher": teacher_to_dict(teacher),
    }


@router.post("/auth/login", response_model=LoginResponse, summary="Teacher login")
async def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    teacher = authenticate_teacher(form.username, form.password, db)
    if not teacher:
        logger.warning(f"Failed login attempt: {form.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token({"sub": teacher.username})
    logger.info(f"✅ Login: {teacher.full_name} ({teacher.role})")
    return LoginResponse(access_token=token, teacher=teacher_to_dict(teacher))


@router.get("/auth/me", summary="Get current teacher profile")
async def get_me(current: dict = Depends(get_current_teacher)):
    return current


@router.get("/auth/departments", summary="List available departments")
async def list_departments():
    return {"departments": DEPARTMENTS, "roles": ROLES}


@router.get("/auth/teachers", summary="List all teacher accounts")
async def list_teachers(
    current: dict = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    return {"teachers": get_all_teachers(db)}
