"""
LangGraph Multi-Agent Workflow — Enhanced with risk explanation, subject context,
custom letter types, and structured intervention timelines.
"""
import logging
from typing import TypedDict, Optional

from groq import Groq
from langgraph.graph import StateGraph, END

from agents.rag_pipeline import get_rag
from core.config import settings

logger = logging.getLogger(__name__)


# ── State ─────────────────────────────────────────────────────

class StudentState(TypedDict):
    student: dict
    risk_level: str
    rag_context: str
    intervention: dict
    alert_letter: str
    predicted_grade: float
    letter_type: str          # intervention | warning | progress
    recipient: str            # faculty | parent | student | counsellor
    additional_context: str


# ── Nodes ─────────────────────────────────────────────────────

def classify_risk_node(state: StudentState) -> StudentState:
    s = state["student"]
    state["risk_level"] = str(s.get("risk_level", "medium")).lower()
    state["predicted_grade"] = float(s.get("predicted_grade", 0.0))
    return state


def retrieve_context_node(state: StudentState) -> StudentState:
    try:
        rag = get_rag()
        s = state["student"]
        slope = s.get("score_slope", 0)
        trend_label = "declining" if slope < -0.5 else "improving" if slope > 0.5 else "stable"
        query = (
            f"attendance {s.get('attendance_pct')}%, "
            f"recent avg {s.get('recent_avg', 0):.1f}, "
            f"score trend {trend_label}, "
            f"assignment score {s.get('assignment_score')}%, "
            f"quiz score {s.get('quiz_score', 0)}%"
        )
        state["rag_context"] = rag.retrieve(query, state["risk_level"], k=3)
    except Exception as e:
        logger.warning(f"[RAG] Context retrieval failed: {e}")
        state["rag_context"] = "No historical context available."
    return state


def route_by_risk(state: StudentState) -> str:
    return state["risk_level"] if state["risk_level"] in ("low", "medium", "high") else "medium"


def low_risk_node(state: StudentState) -> StudentState:
    state["intervention"] = {
        "urgency": "low",
        "actions": [
            "Send automated study resources email with curated links",
            "Share peer mentoring sign-up link via student portal",
            "Monitor performance for 2 more weeks before reassessment",
            "Include student in next batch of optional skill workshops",
        ],
        "counsellor_needed": False,
        "parent_notification": False,
        "meeting_required": False,
        "timeline": "Review in 2 weeks. Escalate to medium if no improvement.",
        "rag_based_strategy": "Light-touch automated outreach with optional peer support",
    }
    return state


def medium_risk_node(state: StudentState) -> StudentState:
    state["intervention"] = {
        "urgency": "medium",
        "actions": [
            "Faculty sends personal check-in email within 48 hours",
            "Enrol student in study skills workshop (next available cohort)",
            "Assign to peer study group for 2 weakest subjects",
            "Schedule one academic advisor meeting within 1 week",
            "Enable weekly progress tracking dashboard for student access",
            "Set up bi-weekly check-in schedule for next 4 weeks",
        ],
        "counsellor_needed": False,
        "parent_notification": False,
        "meeting_required": True,
        "timeline": "Check-in within 48 hrs. Advisor meeting in 7 days. Review in 4 weeks.",
        "rag_based_strategy": "Study skills + peer support combination with structured advisor contact",
    }
    return state


def high_risk_node(state: StudentState) -> StudentState:
    state["intervention"] = {
        "urgency": "high",
        "actions": [
            "Immediate counsellor session within 24–48 hours — book now",
            "Assign dedicated faculty mentor (weekly 1-on-1 meetings)",
            "Weekly progress review with department coordinator",
            "Peer tutoring for bottom 2 scoring subjects immediately",
            "Send formal parent/guardian notification letter this week",
            "Evaluate workload reduction or course deferral eligibility",
            "Flag for student welfare office review within 24 hours",
            "Create individualized academic recovery plan within 5 days",
        ],
        "counsellor_needed": True,
        "parent_notification": True,
        "meeting_required": True,
        "timeline": "Counsellor: 24–48 hrs. Mentor assigned: Day 2. Recovery plan: Day 5. Review: Week 2 & 4.",
        "rag_based_strategy": "High-touch multi-department intervention with welfare-first approach",
    }
    return state


def generate_letter_node(state: StudentState) -> StudentState:
    """Use Groq (LLaMA 3) to generate a personalized intervention letter."""
    groq_key = settings.GROQ_API_KEY
    if not groq_key:
        state["alert_letter"] = _fallback_letter(state)
        return state

    try:
        client = Groq(api_key=groq_key)
        s = state["student"]
        risk = state["risk_level"]
        context = state["rag_context"]
        actions = "\n".join(f"- {a}" for a in state["intervention"]["actions"])
        pred = state["predicted_grade"]
        slope = s.get("score_slope", 0)
        letter_type = state.get("letter_type", "intervention")
        recipient = state.get("recipient", "faculty")
        extra_ctx = state.get("additional_context", "")
        weak_subjects = s.get("weak_subjects", [])
        if isinstance(weak_subjects, str):
            weak_subjects = [s for s in weak_subjects.split("|") if s]

        tone_map = {
            "high": "urgent and empathetic",
            "medium": "encouraging and constructive",
            "low": "supportive and proactive",
        }
        recipient_map = {
            "faculty": "the student's faculty member and course coordinator",
            "parent": "the student's parent or guardian",
            "student": "the student directly",
            "counsellor": "the student welfare counsellor",
        }

        prompt = f"""You are a senior academic advisor at a university engineering college writing a professional {letter_type} letter.

STUDENT PROFILE:
- Name: {s.get('name')}
- Student ID: {s.get('student_id')}
- Branch: {s.get('branch', 'Engineering')}
- Semester: {s.get('semester', 4)}
- Risk Level: {risk.upper()}
- Risk Score: {s.get('risk_score', 0):.0f}/100
- Attendance: {s.get('attendance_pct')}%
- Recent Assessment Average: {s.get('recent_avg', 0):.1f}/100
- Score Trend: {'Declining ⬇' if slope < 0 else 'Improving ⬆' if slope > 0 else 'Stable →'} ({slope:+.1f} pts/assessment)
- Assignment Score: {s.get('assignment_score')}%
- Quiz Score: {s.get('quiz_score', 0)}%
- Predicted Final Grade: {pred:.0f}/100
- Weak Subjects: {', '.join(weak_subjects) if weak_subjects else 'None identified'}
- Faculty Note: {s.get('faculty_note', 'None')}
{f'- Additional Context: {extra_ctx}' if extra_ctx else ''}

RECOMMENDED ACTIONS:
{actions}

HISTORICAL INTERVENTION EVIDENCE (use to ground recommendations):
{context}

Write a formal {letter_type} letter addressed to {recipient_map.get(recipient, 'the faculty member')}.

Requirements:
1. Open with date and formal salutation
2. Summarize the student's current academic situation with specific data (2-3 sentences)
3. Clearly explain why {letter_type} is needed now, citing the specific risk factors
4. List the recommended actions with clear ownership and deadlines
5. Reference at least one historical case from the evidence provided to justify the approach
6. Set a clear follow-up timeline with 2-3 specific milestones
7. Close professionally with next steps

Tone: {tone_map.get(risk, 'professional and constructive')}
Length: 250–350 words
Sign as: "Dr. Academic Support System\\nStudent Success & Early Warning Office\\nDepartment of {s.get('branch', 'Engineering')}"

Write the full letter now:"""

        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=700,
            temperature=0.65,
        )
        state["alert_letter"] = response.choices[0].message.content
        logger.info(f"[Groq] Letter generated for {s.get('student_id')} ({letter_type}, {recipient})")

    except Exception as e:
        logger.error(f"[Groq] Letter generation failed: {e}")
        state["alert_letter"] = _fallback_letter(state)

    return state


def _fallback_letter(state: StudentState) -> str:
    """Generate a structured fallback letter without AI."""
    s = state["student"]
    risk = state["risk_level"]
    actions = state.get("intervention", {}).get("actions", [])
    timeline = state.get("intervention", {}).get("timeline", "Review within 2 weeks.")

    actions_text = "\n".join(f"  {i+1}. {a}" for i, a in enumerate(actions))
    return f"""Date: May 5, 2026

Subject: Academic Intervention Notice — {risk.upper()} Risk Alert

Dear Faculty Member / Academic Advisor,

This letter concerns {s.get('name')} (ID: {s.get('student_id')}), currently enrolled in {s.get('branch', 'Engineering')} — Semester {s.get('semester', 4)}.

CURRENT ACADEMIC STATUS:
The student has been identified as {risk.upper()} RISK with a risk score of {s.get('risk_score', 0):.0f}/100. Key indicators include:
• Attendance: {s.get('attendance_pct', 0):.0f}% (threshold: 75%)
• Recent Assessment Average: {s.get('recent_avg', 0):.0f}/100
• Assignment Completion: {s.get('assignment_score', 0):.0f}%
• Predicted Final Grade: {s.get('predicted_grade', 0):.0f}/100

RECOMMENDED INTERVENTION ACTIONS:
{actions_text}

TIMELINE: {timeline}

Please ensure all recommended actions are initiated within the specified timeframes. This letter should be filed in the student's academic record.

Sincerely,
Academic Support System
Student Success & Early Warning Office
[Configure GROQ_API_KEY in .env for AI-generated personalized letters]"""


# ── Graph builder ─────────────────────────────────────────────

def build_graph() -> StateGraph:
    graph = StateGraph(StudentState)

    graph.add_node("classify_risk", classify_risk_node)
    graph.add_node("retrieve_context", retrieve_context_node)
    graph.add_node("low_risk_handler", low_risk_node)
    graph.add_node("medium_risk_handler", medium_risk_node)
    graph.add_node("high_risk_handler", high_risk_node)
    graph.add_node("generate_letter", generate_letter_node)

    graph.set_entry_point("classify_risk")
    graph.add_edge("classify_risk", "retrieve_context")
    graph.add_conditional_edges(
        "retrieve_context",
        route_by_risk,
        {
            "low": "low_risk_handler",
            "medium": "medium_risk_handler",
            "high": "high_risk_handler",
        },
    )
    graph.add_edge("low_risk_handler", "generate_letter")
    graph.add_edge("medium_risk_handler", "generate_letter")
    graph.add_edge("high_risk_handler", "generate_letter")
    graph.add_edge("generate_letter", END)

    return graph.compile()


# Singleton compiled graph
_graph: Optional[StateGraph] = None


def get_graph():
    global _graph
    if _graph is None:
        _graph = build_graph()
    return _graph


def process_student(
    student_dict: dict,
    letter_type: str = "intervention",
    recipient: str = "faculty",
    additional_context: str = "",
) -> dict:
    """Run the full LangGraph pipeline for one student."""
    graph = get_graph()
    initial_state: StudentState = {
        "student": student_dict,
        "risk_level": "",
        "rag_context": "",
        "intervention": {},
        "alert_letter": "",
        "predicted_grade": 0.0,
        "letter_type": letter_type,
        "recipient": recipient,
        "additional_context": additional_context,
    }
    result = graph.invoke(initial_state)
    return {
        "student_id": student_dict.get("student_id"),
        "name": student_dict.get("name"),
        "risk_level": result["risk_level"],
        "risk_score": student_dict.get("risk_score"),
        "predicted_grade": result["predicted_grade"],
        "intervention": result["intervention"],
        "alert_letter": result["alert_letter"],
        "rag_context": result["rag_context"],
        "scores": {
            "assessment_1": student_dict.get("assessment_1"),
            "assessment_2": student_dict.get("assessment_2"),
            "assessment_3": student_dict.get("assessment_3"),
            "assessment_4": student_dict.get("assessment_4"),
        },
        "attendance_pct": student_dict.get("attendance_pct"),
        "assignment_score": student_dict.get("assignment_score"),
        "quiz_score": student_dict.get("quiz_score", 0),
        "branch": student_dict.get("branch"),
        "semester": student_dict.get("semester", 4),
        "faculty_note": student_dict.get("faculty_note"),
        "score_slope": student_dict.get("score_slope"),
        "recent_avg": student_dict.get("recent_avg"),
        "weak_subjects": student_dict.get("weak_subjects", ""),
        "subjects_json": student_dict.get("subjects_json", "{}"),
    }
