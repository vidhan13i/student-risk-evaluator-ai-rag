"""
Analytics API — aggregated statistics for charts
Enhanced with branch breakdown and semester distribution.
"""
from fastapi import APIRouter
from agents.data_agent import get_agent
from models.schemas import AnalyticsResponse, RiskDistribution
from core.cache import cache

router = APIRouter()


@router.get(
    "/analytics",
    response_model=AnalyticsResponse,
    summary="Aggregated analytics — risk distribution, trends, branch breakdown",
)
async def get_analytics():
    cache_key = "analytics:all"
    cached = cache.get(cache_key)
    if cached:
        return cached

    agent = get_agent()
    students = agent.load_all_students()

    # Risk distribution
    risk_counts = {"low": 0, "medium": 0, "high": 0}
    for s in students:
        lvl = s.get("risk_level", "medium")
        risk_counts[lvl] = risk_counts.get(lvl, 0) + 1

    # Score trend
    total = len(students) or 1
    score_trend = [
        round(sum(s["assessment_1"] for s in students) / total, 1),
        round(sum(s["assessment_2"] for s in students) / total, 1),
        round(sum(s["assessment_3"] for s in students) / total, 1),
        round(sum(s["assessment_4"] for s in students) / total, 1),
    ]

    # Avg attendance by risk
    risk_groups: dict[str, list[float]] = {"low": [], "medium": [], "high": []}
    for s in students:
        lvl = s.get("risk_level", "medium")
        risk_groups[lvl].append(float(s.get("attendance_pct", 0)))
    avg_attendance_by_risk = {
        k: round(sum(v) / len(v), 1) if v else 0.0
        for k, v in risk_groups.items()
    }

    # Avg score by branch (supports both "branch" and legacy "course" keys)
    branch_scores: dict[str, list[float]] = {}
    for s in students:
        branch = str(s.get("branch") or s.get("course", "Unknown"))
        branch_scores.setdefault(branch, []).append(float(s.get("recent_avg", 0)))
    avg_score_by_branch = {
        k: round(sum(v) / len(v), 1)
        for k, v in sorted(branch_scores.items())
    }

    # Avg score by course (alias for branch for backward compatibility)
    avg_score_by_course = avg_score_by_branch

    # Semester distribution
    semester_dist: dict[str, int] = {}
    for s in students:
        sem = str(s.get("semester", 4))
        semester_dist[f"Sem {sem}"] = semester_dist.get(f"Sem {sem}", 0) + 1

    # High risk student names
    high_risk_students = [
        s["name"] for s in students if s.get("risk_level") == "high"
    ]

    result = AnalyticsResponse(
        risk_distribution=RiskDistribution(**risk_counts),
        score_trend=score_trend,
        avg_attendance_by_risk=avg_attendance_by_risk,
        avg_score_by_course=avg_score_by_course,
        avg_score_by_branch=avg_score_by_branch,
        high_risk_students=high_risk_students,
        semester_distribution=semester_dist,
    )

    cache.set(cache_key, result, ttl=300)
    return result
