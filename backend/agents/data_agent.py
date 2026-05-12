"""
Agent 1: Data Ingestion, Risk Scoring & Explainability
Reads from SQLite via SQLAlchemy (replaces pandas CSV loading).
All risk-scoring, XAI, and feature-contribution logic is unchanged.
"""
import logging
from typing import Optional

import numpy as np
from sqlalchemy.orm import Session

from core.config import settings
from database import SessionLocal
from models.db_models import Student as StudentORM
from models.schemas import (
    FeatureContribution, ScoreBreakdown, StudentSummary,
    SubjectScore, RiskExplanation,
)

logger = logging.getLogger(__name__)


class DataAgent:
    """Handles data loading, cleaning, risk scoring, and feature explanation."""

    def __init__(self):
        pass  # DB sessions are created per-call for thread safety

    # ── Public API ──────────────────────────────────────────────

    def load_all_students(self) -> list[dict]:
        """Load all students from SQLite and enrich with computed features."""
        with SessionLocal() as db:
            rows = db.query(StudentORM).all()
            students = [self._orm_to_dict(r) for r in rows]
        return [self._enrich(s) for s in students]

    def get_student_by_id(self, student_id: str) -> Optional[dict]:
        with SessionLocal() as db:
            row = db.query(StudentORM).filter(StudentORM.student_id == student_id).first()
            if not row:
                return None
            student = self._orm_to_dict(row)
        return self._enrich(student)

    def save_student(self, data: dict) -> str:
        """Insert a new student row and return the generated student_id."""
        with SessionLocal() as db:
            # Determine next ID
            all_ids = [
                int(r.student_id.replace("STU", ""))
                for r in db.query(StudentORM.student_id).all()
                if r.student_id.startswith("STU")
            ]
            new_id = f"STU{max(all_ids) + 1}" if all_ids else "STU1001"

            row = StudentORM(
                student_id      = new_id,
                name            = data["name"],
                branch          = data["branch"],
                semester        = int(data.get("semester", 4)),
                assessment_1    = float(data.get("assessment_1", 0)),
                assessment_2    = float(data.get("assessment_2", 0)),
                assessment_3    = float(data.get("assessment_3", 0)),
                assessment_4    = float(data.get("assessment_4", 0)),
                attendance_pct  = float(data.get("attendance_pct", 0)),
                assignment_score= float(data.get("assignment_score", 0)),
                quiz_score      = float(data.get("quiz_score", 0)),
                faculty_note    = data.get("faculty_note", ""),
                weak_subjects   = data.get("weak_subjects", ""),
                subjects_json   = data.get("subjects_json", "{}"),
            )
            db.add(row)
            db.commit()
        return new_id

    def update_faculty_note(self, student_id: str, note: str) -> bool:
        with SessionLocal() as db:
            row = db.query(StudentORM).filter(StudentORM.student_id == student_id).first()
            if not row:
                return False
            row.faculty_note = note
            db.commit()
        return True

    def delete_student(self, student_id: str) -> bool:
        with SessionLocal() as db:
            row = db.query(StudentORM).filter(StudentORM.student_id == student_id).first()
            if not row:
                return False
            db.delete(row)
            db.commit()
        return True

    def get_subject_scores(self, student: dict) -> list[SubjectScore]:
        """Parse subjects_json and return per-subject score objects."""
        import json
        subjects_raw = student.get("subjects_json", "{}")
        if isinstance(subjects_raw, str):
            try:
                subjects_data = json.loads(subjects_raw)
            except (json.JSONDecodeError, TypeError):
                return []
        elif isinstance(subjects_raw, dict):
            subjects_data = subjects_raw
        else:
            return []

        result = []
        for subject_name, scores in subjects_data.items():
            weeks = [scores.get("week1", 0), scores.get("week2", 0),
                     scores.get("week3", 0), scores.get("week4", 0)]
            avg = sum(weeks) / len(weeks) if weeks else 0

            early = (weeks[0] + weeks[1]) / 2 if len(weeks) >= 2 else weeks[0]
            late = (weeks[2] + weeks[3]) / 2 if len(weeks) >= 4 else weeks[-1]
            diff = late - early
            if diff > 3:
                trend = "improving"
            elif diff < -3:
                trend = "declining"
            else:
                trend = "stable"

            if avg < 40:
                status = "failing"
            elif avg < 55:
                status = "at_risk"
            else:
                status = "passing"

            result.append(SubjectScore(
                subject=subject_name,
                week1=scores.get("week1", 0),
                week2=scores.get("week2", 0),
                week3=scores.get("week3", 0),
                week4=scores.get("week4", 0),
                quiz_score=scores.get("quiz_score", 0),
                assignment_score=scores.get("assignment_score", 0),
                midterm_score=scores.get("midterm_score", 0),
                predicted_final=scores.get("predicted_final", 0),
                avg=round(avg, 1),
                trend=trend,
                status=status,
            ))

        return sorted(result, key=lambda x: x.avg)

    def compute_feature_contributions(self, student: dict) -> list[FeatureContribution]:
        """SHAP-style feature contribution breakdown."""
        attendance_safe = float(student.get("attendance_pct", 70))
        recent_avg_safe = float(student.get("recent_avg", 50))
        assign_safe     = float(student.get("assignment_score", 60))
        quiz_safe       = float(student.get("quiz_score", 60))
        slope           = float(student.get("score_slope", 0))
        slope_risk      = max(0.0, min(100.0, 50 - slope * 10))

        attendance_risk = 100.0 - attendance_safe
        recent_risk     = 100.0 - recent_avg_safe
        assign_risk     = 100.0 - assign_safe
        quiz_risk       = 100.0 - quiz_safe

        weights = {
            "Attendance":        (settings.WEIGHT_ATTENDANCE,   attendance_risk, attendance_safe),
            "Recent Avg Score":  (settings.WEIGHT_RECENT_AVG,   recent_risk,     recent_avg_safe),
            "Score Trend":       (settings.WEIGHT_SCORE_SLOPE,  slope_risk,      slope),
            "Assignment Score":  (settings.WEIGHT_ASSIGNMENT,   assign_risk,     assign_safe),
            "Quiz Performance":  (0.10,                          quiz_risk,       quiz_safe),
        }

        total_risk = sum(w * r for w, r, _ in weights.values())
        contributions = []
        for feature, (weight, risk_contrib, raw_value) in weights.items():
            weighted = weight * risk_contrib
            pct = (weighted / total_risk * 100) if total_risk > 0 else 0
            contributions.append(FeatureContribution(
                feature=feature,
                value=round(raw_value, 1),
                contribution=round(weighted, 2),
                contribution_pct=round(pct, 1),
            ))

        contributions.sort(key=lambda x: x.contribution, reverse=True)
        return contributions

    def build_risk_explanation(self, student: dict) -> RiskExplanation:
        """Generate human-readable risk explanation bullets."""
        factors = []
        positives = []
        attend       = student.get("attendance_pct", 70)
        recent       = student.get("recent_avg", 50)
        slope        = student.get("score_slope", 0)
        assign       = student.get("assignment_score", 60)
        quiz         = student.get("quiz_score", 60)
        weak_subjects = student.get("weak_subjects", "")
        if isinstance(weak_subjects, str):
            weak_list = [s for s in weak_subjects.split("|") if s.strip()]
        else:
            weak_list = weak_subjects or []

        if attend < 60:
            factors.append(f"Critical attendance at {attend:.0f}% — well below 75% minimum threshold")
        elif attend < 75:
            factors.append(f"Low attendance at {attend:.0f}% — at risk of missing exam eligibility")

        if recent < 40:
            factors.append(f"Recent assessment average is {recent:.0f}/100 — failing range")
        elif recent < 55:
            factors.append(f"Recent scores averaging {recent:.0f}/100 — below passing threshold")

        if slope < -3:
            factors.append(f"Significant declining trend — scores dropping {abs(slope):.1f} pts/assessment")
        elif slope < -1:
            factors.append(f"Gradual score decline detected ({slope:.1f} pts/assessment)")

        if assign < 50:
            factors.append(f"Assignment completion rate critically low ({assign:.0f}%)")
        elif assign < 65:
            factors.append(f"Assignment scores below average ({assign:.0f}%)")

        if quiz < 50:
            factors.append(f"Quiz performance poor ({quiz:.0f}%) — indicates concept gaps")

        if weak_list:
            factors.append(f"Struggling in {len(weak_list)} subject(s): {', '.join(weak_list)}")

        if attend >= 80:
            positives.append(f"Good attendance ({attend:.0f}%) — engaged with coursework")
        if recent >= 65:
            positives.append(f"Assessment scores are adequate ({recent:.0f}/100)")
        if slope > 2:
            positives.append(f"Improving trend (+{slope:.1f} pts/assessment)")
        if assign >= 75:
            positives.append(f"Consistent assignment submission ({assign:.0f}%)")
        if quiz >= 70:
            positives.append(f"Strong quiz performance ({quiz:.0f}%)")
        if not weak_list:
            positives.append("No individual subject failures detected")

        if not factors:
            factors.append("Minor deviations from class average — proactive monitoring recommended")
        if not positives:
            positives.append("Student has responded to previous faculty contact")

        risk_level = student.get("risk_level", "medium")
        if risk_level == "high":
            primary = f"Student is at HIGH risk with risk score {student.get('risk_score', 0):.0f}/100. Immediate intervention required."
        elif risk_level == "medium":
            primary = f"Student shows MEDIUM risk with score {student.get('risk_score', 0):.0f}/100. Proactive support recommended within 1 week."
        else:
            primary = f"Student is at LOW risk (score {student.get('risk_score', 0):.0f}/100). Automated monitoring is sufficient."

        return RiskExplanation(
            primary_reason=primary,
            factors=factors,
            positive_indicators=positives,
        )

    def to_summary(self, student: dict) -> StudentSummary:
        weak_raw  = student.get("weak_subjects", "")
        weak_list = [s for s in weak_raw.split("|") if s.strip()] if isinstance(weak_raw, str) else []
        return StudentSummary(
            student_id      = str(student["student_id"]),
            name            = student["name"],
            branch          = student["branch"],
            semester        = int(student.get("semester", 4)),
            attendance_pct  = student["attendance_pct"],
            assignment_score= student["assignment_score"],
            quiz_score      = float(student.get("quiz_score", 0)),
            faculty_note    = student.get("faculty_note"),
            weak_subjects   = weak_list,
            risk_level      = student["risk_level"],
            risk_score      = round(student["risk_score"], 1),
            recent_avg      = round(student["recent_avg"], 1),
            score_slope     = round(student["score_slope"], 2),
            predicted_grade = round(student["predicted_grade"], 1),
            scores          = ScoreBreakdown(
                assessment_1 = student["assessment_1"],
                assessment_2 = student["assessment_2"],
                assessment_3 = student["assessment_3"],
                assessment_4 = student["assessment_4"],
            ),
        )

    # ── Private helpers ─────────────────────────────────────────

    def _orm_to_dict(self, row: StudentORM) -> dict:
        return {
            "student_id":      row.student_id,
            "name":            row.name,
            "branch":          row.branch,
            "semester":        row.semester,
            "assessment_1":    row.assessment_1,
            "assessment_2":    row.assessment_2,
            "assessment_3":    row.assessment_3,
            "assessment_4":    row.assessment_4,
            "attendance_pct":  row.attendance_pct,
            "assignment_score":row.assignment_score,
            "quiz_score":      row.quiz_score,
            "faculty_note":    row.faculty_note or "",
            "weak_subjects":   row.weak_subjects or "",
            "subjects_json":   row.subjects_json or "{}",
        }

    def _enrich(self, s: dict) -> dict:
        """Compute derived fields: recent_avg, score_slope, predicted_grade, risk_score, risk_level."""
        scores = [s["assessment_1"], s["assessment_2"], s["assessment_3"], s["assessment_4"]]
        overall_avg = sum(scores) / 4
        recent_avg  = (scores[2] + scores[3]) / 2
        x           = np.array([1, 2, 3, 4])
        score_slope = float(np.polyfit(x, scores, 1)[0])
        predicted_grade = (
            recent_avg           * 0.35 +
            overall_avg          * 0.20 +
            s["attendance_pct"]  * 0.20 +
            s["assignment_score"]* 0.15 +
            s["quiz_score"]      * 0.10
        )

        # Risk score
        attendance_risk = 100.0 - min(max(s["attendance_pct"], 0), 100)
        recent_risk     = 100.0 - min(max(recent_avg, 0), 100)
        slope_risk      = min(max(50 - score_slope * 10, 0), 100)
        assign_risk     = 100.0 - min(max(s["assignment_score"], 0), 100)
        quiz_risk       = 100.0 - min(max(s["quiz_score"], 0), 100)

        risk_score = (
            attendance_risk * settings.WEIGHT_ATTENDANCE +
            recent_risk     * settings.WEIGHT_RECENT_AVG +
            slope_risk      * settings.WEIGHT_SCORE_SLOPE +
            assign_risk     * settings.WEIGHT_ASSIGNMENT +
            quiz_risk       * 0.10
        )

        if risk_score > settings.MEDIUM_RISK_THRESHOLD:
            risk_level = "high"
        elif risk_score > settings.HIGH_RISK_THRESHOLD:
            risk_level = "medium"
        else:
            risk_level = "low"

        return {
            **s,
            "overall_avg":    round(overall_avg, 1),
            "recent_avg":     round(recent_avg, 1),
            "score_slope":    round(score_slope, 2),
            "predicted_grade":round(predicted_grade, 1),
            "risk_score":     round(risk_score, 1),
            "risk_level":     risk_level,
        }


# Singleton
_agent: Optional[DataAgent] = None


def get_agent() -> DataAgent:
    global _agent
    if _agent is None:
        _agent = DataAgent()
    return _agent
