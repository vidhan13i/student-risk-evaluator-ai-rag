"""
generate_data.py — Enhanced realistic student dataset with multi-subject branch data.
Run: python generate_data.py
"""
import random
import csv
import json
from pathlib import Path

random.seed(42)

DATA_DIR = Path("data")
DATA_DIR.mkdir(exist_ok=True)

# ── Branch → Subjects mapping ─────────────────────────────────
BRANCH_SUBJECTS = {
    "Computer Engineering": [
        "Data Structures & Algorithms",
        "Database Management Systems",
        "Operating Systems",
        "Computer Networks",
        "Software Engineering",
        "Machine Learning",
    ],
    "Information Technology": [
        "Web Technologies",
        "Database Management Systems",
        "Information Security",
        "Cloud Computing",
        "Software Testing",
        "Data Mining",
    ],
    "Electronics & Telecom": [
        "Analog Electronics",
        "Digital Signal Processing",
        "Microprocessors & Embedded Systems",
        "Communication Systems",
        "VLSI Design",
        "Control Systems",
    ],
    "Mechanical Engineering": [
        "Thermodynamics",
        "Fluid Mechanics",
        "Machine Design",
        "Manufacturing Processes",
        "Engineering Materials",
        "CAD/CAM",
    ],
    "Civil Engineering": [
        "Structural Analysis",
        "Geotechnical Engineering",
        "Fluid Mechanics",
        "Transportation Engineering",
        "Environmental Engineering",
        "Surveying",
    ],
}

FACULTY_NOTES = [
    "Student is engaged in class but missing deadlines.",
    "Noticeable drop in participation since mid-semester.",
    "Excellent attitude, but struggling with core concepts.",
    "No concerns at this stage.",
    "Has shown significant improvement after last check-in.",
    "Attendance issues — family circumstances cited.",
    "Strong in theory, weak in practical assignments.",
    "Student requested extra time — personal health issues.",
    "Very consistent performer, no intervention needed.",
    "Struggling with time management, multiple courses affected.",
    "Engaged and performing well above average.",
    "First-generation college student, adjusting to pace.",
    "Has been absent frequently with no explanation.",
    "Performance dropped after mid-term exams.",
    "Showing burnout signs, needs counselling referral.",
]

FIRST_NAMES = [
    "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Sneha",
    "Arjun", "Pooja", "Kiran", "Meera", "Rahul", "Divya",
    "Suresh", "Nisha", "Aditya", "Kavya", "Ravi", "Anjali",
    "Siddharth", "Lakshmi", "Omkar", "Shruti", "Dev", "Tanvi",
    "Harsh", "Swati", "Nikhil", "Pallavi", "Jayesh", "Ritu",
    "Tejas", "Shweta", "Yash", "Neha", "Chirag", "Deepika",
    "Mihir", "Sakshi", "Varun", "Sonam",
]
LAST_NAMES = [
    "Sharma", "Patel", "Verma", "Singh", "Nair", "Reddy",
    "Kumar", "Joshi", "Mehta", "Shah", "Iyer", "Pillai",
    "Gupta", "Rao", "Mishra", "Bhat", "Desai", "Tiwari",
    "Chopra", "Srivastava", "Patil", "Kulkarni", "Naik", "More",
]


def _clamp(v, lo=0.0, hi=100.0):
    return max(lo, min(hi, v))


def gen_subject_scores(base: float, slope: float, volatility: float = 5.0) -> dict:
    """Generate 4-week assessment scores + quiz + assignment + exam for one subject."""
    a1 = _clamp(base + random.gauss(0, volatility))
    a2 = _clamp(a1 + slope * 0.5 + random.gauss(0, volatility * 0.8))
    a3 = _clamp(a2 + slope * 0.5 + random.gauss(0, volatility * 0.8))
    a4 = _clamp(a3 + slope * 0.5 + random.gauss(0, volatility * 0.8))

    # Quiz score (slightly correlated with assessments)
    quiz = _clamp(((a1 + a2 + a3 + a4) / 4) + random.gauss(0, 8))
    # Assignment score (completion based — less volatile)
    assignment = _clamp(base + random.gauss(0, volatility * 0.6) + random.uniform(-5, 10))
    # Mid-term exam (harder, scaled to assessment avg)
    midterm = _clamp(((a1 + a2) / 2) * 0.9 + random.gauss(0, 6))
    # Final exam prediction (weighted towards recent performance)
    final_exam = _clamp(((a3 + a4) / 2) * 0.85 + random.gauss(0, 5))

    return {
        "week1": round(a1, 1),
        "week2": round(a2, 1),
        "week3": round(a3, 1),
        "week4": round(a4, 1),
        "quiz_score": round(quiz, 1),
        "assignment_score": round(assignment, 1),
        "midterm_score": round(midterm, 1),
        "predicted_final": round(final_exam, 1),
    }


def gen_student(i: int, used_names: set) -> dict:
    """Generate a single realistic student record with multi-subject data."""
    branch = random.choice(list(BRANCH_SUBJECTS.keys()))
    subjects = BRANCH_SUBJECTS[branch]

    # Pick a unique name
    while True:
        name = f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"
        if name not in used_names:
            used_names.add(name)
            break

    # Underlying performance tier
    tier = random.choices(["high", "medium", "low"], weights=[0.22, 0.43, 0.35])[0]

    if tier == "high":
        base = random.uniform(72, 95)
        attend = random.uniform(82, 100)
        global_slope = random.uniform(-1.5, 5.0)
    elif tier == "medium":
        base = random.uniform(50, 74)
        attend = random.uniform(62, 86)
        global_slope = random.uniform(-4.0, 3.0)
    else:
        base = random.uniform(28, 56)
        attend = random.uniform(32, 68)
        global_slope = random.uniform(-7.0, 1.5)

    # Generate per-subject scores
    subject_data = {}
    for subject in subjects:
        # Add per-subject variation — some subjects might be harder
        subj_difficulty = random.uniform(-12, 8)
        subj_slope = global_slope + random.uniform(-2, 2)
        subject_data[subject] = gen_subject_scores(base + subj_difficulty, subj_slope)

    # Aggregate assessment scores (average across subjects per week)
    a1 = round(sum(s["week1"] for s in subject_data.values()) / len(subjects), 1)
    a2 = round(sum(s["week2"] for s in subject_data.values()) / len(subjects), 1)
    a3 = round(sum(s["week3"] for s in subject_data.values()) / len(subjects), 1)
    a4 = round(sum(s["week4"] for s in subject_data.values()) / len(subjects), 1)
    avg_quiz = round(sum(s["quiz_score"] for s in subject_data.values()) / len(subjects), 1)
    avg_assign = round(sum(s["assignment_score"] for s in subject_data.values()) / len(subjects), 1)

    # Pick 1–2 weak subjects (for realism)
    weak_subjects = random.sample(subjects, k=random.randint(0, 2)) if tier != "high" else []

    record = {
        "student_id": f"STU{1000 + i:04d}",
        "name": name,
        "branch": branch,
        "semester": random.choice([3, 4, 5, 6]),
        "assessment_1": a1,
        "assessment_2": a2,
        "assessment_3": a3,
        "assessment_4": a4,
        "attendance_pct": round(attend, 1),
        "assignment_score": avg_assign,
        "quiz_score": avg_quiz,
        "weak_subjects": "|".join(weak_subjects),
        "faculty_note": random.choice(FACULTY_NOTES),
        "subjects_json": json.dumps(subject_data),
    }
    return record


def generate_students(n: int = 120):
    used_names: set = set()
    students = [gen_student(i, used_names) for i in range(n)]
    path = DATA_DIR / "students.csv"
    with open(path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=students[0].keys())
        writer.writeheader()
        writer.writerows(students)
    print(f"✅ Generated {n} students → {path}")
    return students


INTERVENTIONS = [
    {
        "case_id": "CASE001", "risk_level": "high",
        "issue": "Attendance dropped below 50%, failing two subjects",
        "intervention": "Assigned faculty mentor, weekly counsellor sessions, peer tutoring",
        "outcome": "Student passed with 62% after 6-week intensive support",
        "strategy": "High-touch mentoring with weekly check-ins",
    },
    {
        "case_id": "CASE002", "risk_level": "medium",
        "issue": "Assessment scores declined 15 points over 3 assessments",
        "intervention": "Study skills workshop, peer study group, one advisor meeting",
        "outcome": "Scores stabilized, student completed semester successfully",
        "strategy": "Study skills + peer support combination",
    },
    {
        "case_id": "CASE003", "risk_level": "high",
        "issue": "Personal health issues, missed multiple submissions",
        "intervention": "Medical extension granted, reduced workload, counsellor involvement",
        "outcome": "Student deferred one subject, passed remaining with support",
        "strategy": "Medical support pathway + workload adjustment",
    },
    {
        "case_id": "CASE004", "risk_level": "low",
        "issue": "Slightly below class average, no other concerns",
        "intervention": "Automated study resource email, optional study group invitation",
        "outcome": "Student improved to class average by next assessment",
        "strategy": "Light-touch automated outreach",
    },
    {
        "case_id": "CASE005", "risk_level": "medium",
        "issue": "First-generation student struggling to adapt to university pace",
        "intervention": "Peer mentoring, time management workshop, bi-weekly advisor contact",
        "outcome": "Student reported increased confidence, grades improved by semester end",
        "strategy": "Structured peer mentoring for first-gen students",
    },
    {
        "case_id": "CASE006", "risk_level": "high",
        "issue": "Family financial crisis causing stress, attendance irregular",
        "intervention": "Referred to welfare office, emergency bursary, flexible assessment",
        "outcome": "Student stabilized after welfare support, completed year",
        "strategy": "Holistic welfare-first approach before academic intervention",
    },
    {
        "case_id": "CASE007", "risk_level": "medium",
        "issue": "Strong in theory but failing practical components",
        "intervention": "Lab tutoring sessions, practical skill workshops twice weekly",
        "outcome": "Practical scores improved 20 points over 4 weeks",
        "strategy": "Targeted skill-gap tutoring",
    },
    {
        "case_id": "CASE008", "risk_level": "high",
        "issue": "No engagement with digital resources, offline-only student",
        "intervention": "In-person support track created, printed materials, in-person tutoring",
        "outcome": "Student engaged consistently once format barrier removed",
        "strategy": "Remove access barriers before academic intervention",
    },
    {
        "case_id": "CASE009", "risk_level": "medium",
        "issue": "Consistent quiz failures despite good assignment scores",
        "intervention": "Exam technique workshop, timed practice tests, study buddy assigned",
        "outcome": "Quiz performance improved by 18 points over 3 weeks",
        "strategy": "Test-taking skills development focus",
    },
    {
        "case_id": "CASE010", "risk_level": "high",
        "issue": "Declining trend in all 6 subjects simultaneously",
        "intervention": "Full academic audit, counsellor + welfare referral, reduced course load",
        "outcome": "Student took medical leave, returned next semester with full support plan",
        "strategy": "Comprehensive multi-department intervention",
    },
]


def generate_interventions():
    path = DATA_DIR / "historical_interventions.csv"
    with open(path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=INTERVENTIONS[0].keys())
        writer.writeheader()
        writer.writerows(INTERVENTIONS)
    print(f"✅ Generated {len(INTERVENTIONS)} historical cases → {path}")


if __name__ == "__main__":
    generate_students(120)
    generate_interventions()
    print("\n🎓 Data generation complete. Run: uvicorn main:app --reload")
