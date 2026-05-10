"""
Pydantic v2 schemas for request/response validation.
Enhanced with multi-subject breakdowns, quiz/exam scores.
"""
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


# ── Sub-models ────────────────────────────────────────────────

class ScoreBreakdown(BaseModel):
    assessment_1: float
    assessment_2: float
    assessment_3: float
    assessment_4: float


class SubjectScore(BaseModel):
    """Per-subject score breakdown across assessments."""
    subject: str
    week1: float
    week2: float
    week3: float
    week4: float
    quiz_score: float
    assignment_score: float
    midterm_score: float
    predicted_final: float
    avg: float                   # overall average
    trend: str                   # "improving" | "declining" | "stable"
    status: str                  # "passing" | "at_risk" | "failing"


class FeatureContribution(BaseModel):
    """SHAP-style explainability for risk score."""
    feature: str
    value: float
    contribution: float          # Positive = increases risk
    contribution_pct: float      # % of total risk score


class InterventionPlan(BaseModel):
    urgency: str                 # low | medium | high
    actions: list[str]
    counsellor_needed: bool
    parent_notification: bool
    meeting_required: bool
    timeline: Optional[str] = None
    rag_based_strategy: Optional[str] = None


class RiskDistribution(BaseModel):
    low: int
    medium: int
    high: int


class RiskExplanation(BaseModel):
    """Why the student is at risk — human-readable bullets."""
    primary_reason: str
    factors: list[str]
    positive_indicators: list[str]


# ── Main response models ──────────────────────────────────────

class StudentBase(BaseModel):
    student_id: str
    name: str
    branch: str
    semester: int = 4
    attendance_pct: float
    assignment_score: float
    quiz_score: float = 0.0
    faculty_note: Optional[str] = None
    weak_subjects: list[str] = []


class StudentSummary(StudentBase):
    """Lightweight model for table/list views."""
    risk_level: str
    risk_score: float
    recent_avg: float
    score_slope: float
    predicted_grade: float
    scores: ScoreBreakdown


class StudentDetail(StudentSummary):
    """Full model including AI outputs and subject breakdown."""
    subject_scores: list[SubjectScore] = []
    intervention: InterventionPlan
    risk_explanation: Optional[RiskExplanation] = None
    alert_letter: str
    rag_context: str
    feature_contributions: list[FeatureContribution]
    processing_time_ms: Optional[float] = None


class DashboardResponse(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    total_students: int
    risk_distribution: RiskDistribution
    class_avg_score: float
    class_avg_attendance: float
    students: list[StudentSummary]
    score_trend: list[float]         # [avg_a1, avg_a2, avg_a3, avg_a4]
    cached: bool = False


class AnalyticsResponse(BaseModel):
    risk_distribution: RiskDistribution
    score_trend: list[float]
    avg_attendance_by_risk: dict[str, float]
    avg_score_by_course: dict[str, float]
    avg_score_by_branch: dict[str, float]
    high_risk_students: list[str]
    semester_distribution: dict[str, int]


# ── Request models ────────────────────────────────────────────

class RefreshRequest(BaseModel):
    clear_cache: bool = True
    rebuild_rag: bool = False


class LetterGenerationRequest(BaseModel):
    """Custom letter generation request."""
    student_id: str
    letter_type: str = "intervention"   # intervention | warning | progress
    additional_context: Optional[str] = None
    recipient: str = "faculty"          # faculty | parent | student | counsellor


# ── Health ────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    version: str
    rag_ready: bool
    cache_stats: dict
    groq_configured: bool
