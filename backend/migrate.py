"""
One-shot migration script: students.csv → SQLite (students table).
Teachers table starts empty — use the /api/auth/register endpoint to add teachers.

Usage:
    cd backend
    python migrate.py

Safe to run multiple times — skips rows that already exist.
"""
import csv
import sys
from pathlib import Path

# Ensure the backend package is importable
sys.path.insert(0, str(Path(__file__).parent))

from database import engine, SessionLocal, init_db
from models.db_models import Student

DATA_DIR = Path(__file__).parent / "data"


def migrate_students(db):
    csv_path = DATA_DIR / "students.csv"
    if not csv_path.exists():
        print(f"  ⚠️  {csv_path} not found — skipping student migration.")
        return 0

    inserted = skipped = 0
    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            sid = row.get("student_id", "").strip()
            if not sid:
                continue

            exists = db.query(Student).filter(Student.student_id == sid).first()
            if exists:
                skipped += 1
                continue

            student = Student(
                student_id      = sid,
                name            = row.get("name", "").strip(),
                branch          = row.get("branch", row.get("course", "Engineering")).strip(),
                semester        = int(float(row.get("semester", 4) or 4)),
                assessment_1    = float(row.get("assessment_1", 0) or 0),
                assessment_2    = float(row.get("assessment_2", 0) or 0),
                assessment_3    = float(row.get("assessment_3", 0) or 0),
                assessment_4    = float(row.get("assessment_4", 0) or 0),
                attendance_pct  = float(row.get("attendance_pct", 0) or 0),
                assignment_score= float(row.get("assignment_score", 0) or 0),
                quiz_score      = float(row.get("quiz_score", 0) or 0),
                faculty_note    = (row.get("faculty_note") or "").strip(),
                weak_subjects   = (row.get("weak_subjects") or "").strip(),
                subjects_json   = (row.get("subjects_json") or "{}").strip() or "{}",
            )
            db.add(student)
            inserted += 1

    db.commit()
    return inserted, skipped


def main():
    print("🗄️  Initialising SQLite database …")
    init_db()
    print("   Tables created (or already exist).")

    db = SessionLocal()
    try:
        print("\n📥 Migrating students.csv → students table …")
        inserted, skipped = migrate_students(db)
        print(f"   ✅ {inserted} students inserted, {skipped} already existed.")

        total = db.query(Student).count()
        print(f"\n📊 Final counts:")
        print(f"   Students : {total}")
        print(f"\n✅ Migration complete!")
        print("   Teachers table is empty — add teachers via POST /api/auth/register")

    finally:
        db.close()


if __name__ == "__main__":
    main()
