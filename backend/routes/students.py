"""
Students API routes — Enhanced with subject breakdowns, letter generation,
intervention page, and risk explanation endpoints.
Data layer: SQLite via SQLAlchemy (replaces students.csv direct I/O).
"""
import logging
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from agents.data_agent import get_agent
from agents.langgraph_workflow import process_student
from core.auth import get_current_teacher
from core.cache import cache
from core.config import settings
from models.schemas import (
    DashboardResponse,
    StudentDetail,
    StudentSummary,
    InterventionPlan,
    RiskDistribution,
    LetterGenerationRequest,
    RiskExplanation,
)

logger = logging.getLogger(__name__)
router = APIRouter()


# ── Dashboard ─────────────────────────────────────────────────

@router.get(
    "/dashboard",
    response_model=DashboardResponse,
    summary="Full dashboard — all students with risk assessment",
)
async def get_dashboard(
    risk_level: Optional[str] = Query(None, description="Filter: low | medium | high"),
    search: Optional[str] = Query(None, description="Search by name or student ID"),
    branch: Optional[str] = Query(None, description="Filter by branch/course"),
    semester: Optional[int] = Query(None, description="Filter by semester"),
):
    cache_key = "dashboard:all"
    cached = cache.get(cache_key)

    if cached:
        logger.info("[Dashboard] Serving from cache")
        data = cached
        was_cached = True
    else:
        agent = get_agent()
        students_raw = agent.load_all_students()
        data = _build_dashboard_data(students_raw, agent)
        cache.set(cache_key, data, ttl=settings.CACHE_TTL_SECONDS)
        was_cached = False

    students = data["students"]

    if risk_level and risk_level in ("low", "medium", "high"):
        students = [s for s in students if s.risk_level == risk_level]

    if search:
        q = search.lower()
        students = [
            s for s in students
            if q in s.name.lower() or q in str(s.student_id).lower()
        ]

    if branch:
        students = [s for s in students if branch.lower() in s.branch.lower()]

    if semester:
        students = [s for s in students if s.semester == semester]

    return DashboardResponse(
        total_students=data["total_students"],
        risk_distribution=data["risk_distribution"],
        class_avg_score=data["class_avg_score"],
        class_avg_attendance=data["class_avg_attendance"],
        students=students,
        score_trend=data["score_trend"],
        cached=was_cached,
    )


# ── Single student (full AI pipeline) ─────────────────────────

@router.get(
    "/student/{student_id}",
    response_model=StudentDetail,
    summary="Single student — full LangGraph + RAG + Groq pipeline",
)
async def get_student(student_id: str):
    cache_key = f"student:{student_id}"
    cached = cache.get(cache_key)
    if cached:
        logger.info(f"[Student] Cache hit for {student_id}")
        return cached

    agent = get_agent()
    student = agent.get_student_by_id(student_id)
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found")

    start = time.perf_counter()
    result = process_student(student)
    elapsed_ms = (time.perf_counter() - start) * 1000

    feature_contributions = agent.compute_feature_contributions(student)
    subject_scores = agent.get_subject_scores(student)
    risk_explanation = agent.build_risk_explanation(student)

    weak_raw = result.get("weak_subjects", "")
    weak_list = [s for s in weak_raw.split("|") if s.strip()] if isinstance(weak_raw, str) else []

    detail = StudentDetail(
        student_id=str(result["student_id"]),
        name=result["name"],
        branch=result.get("branch", "Engineering"),
        semester=int(result.get("semester", 4)),
        attendance_pct=result["attendance_pct"],
        assignment_score=result["assignment_score"],
        quiz_score=float(result.get("quiz_score", 0)),
        faculty_note=result.get("faculty_note"),
        weak_subjects=weak_list,
        risk_level=result["risk_level"],
        risk_score=round(result["risk_score"] or 0, 1),
        recent_avg=round(result["recent_avg"] or 0, 1),
        score_slope=round(result["score_slope"] or 0, 2),
        predicted_grade=round(result["predicted_grade"] or 0, 1),
        scores=result["scores"],
        subject_scores=subject_scores,
        intervention=InterventionPlan(**result["intervention"]),
        risk_explanation=risk_explanation,
        alert_letter=result["alert_letter"],
        rag_context=result["rag_context"],
        feature_contributions=feature_contributions,
        processing_time_ms=round(elapsed_ms, 1),
    )

    cache.set(cache_key, detail, ttl=settings.CACHE_TTL_SECONDS)
    return detail


# ── Subject breakdown endpoint ─────────────────────────────────

@router.get(
    "/student/{student_id}/subjects",
    summary="Get per-subject score breakdown for a student",
)
async def get_student_subjects(student_id: str):
    agent = get_agent()
    student = agent.get_student_by_id(student_id)
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found")

    subject_scores = agent.get_subject_scores(student)
    return {
        "student_id": student_id,
        "branch": student.get("branch"),
        "subjects": [s.model_dump() for s in subject_scores],
    }


# ── Risk explanation endpoint ──────────────────────────────────

@router.get(
    "/student/{student_id}/risk-explanation",
    response_model=RiskExplanation,
    summary="Get structured risk explanation for a student",
)
async def get_risk_explanation(student_id: str):
    agent = get_agent()
    student = agent.get_student_by_id(student_id)
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found")

    return agent.build_risk_explanation(student)


# ── Letter generation (custom) ─────────────────────────────────

@router.post(
    "/student/{student_id}/generate-letter",
    summary="Generate a custom intervention letter (AI)",
)
async def generate_letter(student_id: str, req: LetterGenerationRequest):
    agent = get_agent()
    student = agent.get_student_by_id(student_id)
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found")

    start = time.perf_counter()
    result = process_student(
        student,
        letter_type=req.letter_type,
        recipient=req.recipient,
        additional_context=req.additional_context or "",
    )
    elapsed_ms = (time.perf_counter() - start) * 1000

    return {
        "student_id": student_id,
        "letter_type": req.letter_type,
        "recipient": req.recipient,
        "letter": result["alert_letter"],
        "processing_time_ms": round(elapsed_ms, 1),
    }


# ── All students (lightweight list) ───────────────────────────

@router.get(
    "/students",
    response_model=list[StudentSummary],
    summary="All students — lightweight list, no AI processing",
)
async def list_students():
    agent = get_agent()
    students_raw = agent.load_all_students()
    return [agent.to_summary(s) for s in students_raw]


# ── Refresh ────────────────────────────────────────────────────

@router.post("/refresh", summary="Clear cache and optionally rebuild RAG")
async def refresh(rebuild_rag: bool = Query(False)):
    cache.clear()
    if rebuild_rag:
        try:
            from agents.rag_pipeline import get_rag
            get_rag().rebuild()
            return {"status": "ok", "message": "Cache cleared and RAG rebuilt"}
        except Exception as e:
            return {"status": "partial", "message": f"Cache cleared, RAG rebuild failed: {e}"}
    return {"status": "ok", "message": "Cache cleared"}


# ── Student CRUD (requires auth) ───────────────────────────────

class StudentInputRequest(BaseModel):
    name: str
    branch: str
    semester: int
    attendance_pct: float
    assessment_1: float
    assessment_2: float
    assessment_3: float
    assessment_4: float
    assignment_score: float
    quiz_score: float
    faculty_note: Optional[str] = ""


@router.post("/students/add", status_code=201, summary="Add a new student (requires login)")
async def add_student(
    req: StudentInputRequest,
    teacher: dict = Depends(get_current_teacher),
):
    """Add a new student record. Requires teacher authentication."""
    agent = get_agent()
    new_id = agent.save_student({
        "name":            req.name,
        "branch":          req.branch,
        "semester":        req.semester,
        "attendance_pct":  req.attendance_pct,
        "assessment_1":    req.assessment_1,
        "assessment_2":    req.assessment_2,
        "assessment_3":    req.assessment_3,
        "assessment_4":    req.assessment_4,
        "assignment_score":req.assignment_score,
        "quiz_score":      req.quiz_score,
        "faculty_note":    req.faculty_note or "",
    })
    cache.clear()
    logger.info(f"✅ [{teacher['full_name']}] Added student {new_id}: {req.name}")
    return {
        "message": f"Student {req.name} added successfully",
        "student_id": new_id,
        "added_by": teacher["full_name"],
    }


@router.put("/student/{student_id}/note", summary="Update faculty note for a student (requires login)")
async def update_faculty_note(
    student_id: str,
    note: str,
    teacher: dict = Depends(get_current_teacher),
):
    """Update the faculty note on a student's record."""
    agent = get_agent()
    updated = agent.update_faculty_note(student_id, note)
    if not updated:
        raise HTTPException(status_code=404, detail="Student not found")
    cache.clear()
    logger.info(f"✅ [{teacher['full_name']}] Updated note for {student_id}")
    return {"message": "Faculty note updated", "student_id": student_id}


@router.delete("/student/{student_id}", summary="Remove a student record (admin only)")
async def delete_student(
    student_id: str,
    teacher: dict = Depends(get_current_teacher),
):
    if teacher.get("role") != "Admin":
        raise HTTPException(status_code=403, detail="Admin access required to delete students")
    agent = get_agent()
    deleted = agent.delete_student(student_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Student not found")
    cache.clear()
    logger.info(f"🗑 [{teacher['full_name']}] Deleted student {student_id}")
    return {"message": f"Student {student_id} removed"}


# ── Helpers ────────────────────────────────────────────────────

def _build_dashboard_data(students_raw: list[dict], agent) -> dict:
    summaries = [agent.to_summary(s) for s in students_raw]
    risk_counts = {"low": 0, "medium": 0, "high": 0}
    for s in summaries:
        risk_counts[s.risk_level] = risk_counts.get(s.risk_level, 0) + 1

    total = len(students_raw)
    class_avg    = sum(s.recent_avg for s in summaries) / total if total else 0
    class_attend = sum(s.attendance_pct for s in summaries) / total if total else 0

    score_trend = [
        sum(s.scores.assessment_1 for s in summaries) / total if total else 0,
        sum(s.scores.assessment_2 for s in summaries) / total if total else 0,
        sum(s.scores.assessment_3 for s in summaries) / total if total else 0,
        sum(s.scores.assessment_4 for s in summaries) / total if total else 0,
    ]

    return {
        "total_students":       total,
        "risk_distribution":    RiskDistribution(**risk_counts),
        "class_avg_score":      round(class_avg, 1),
        "class_avg_attendance": round(class_attend, 1),
        "students":             summaries,
        "score_trend":          [round(x, 1) for x in score_trend],
    }
