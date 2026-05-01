"""
SQLAlchemy ORM models — Student and Teacher tables.
Replaces: data/students.csv and data/teachers.json
"""
from sqlalchemy import Column, String, Float, Integer, Text, Boolean
from database import Base


class Student(Base):
    __tablename__ = "students"

    student_id     = Column(String(20),  primary_key=True, index=True)
    name           = Column(String(120), nullable=False)
    branch         = Column(String(80),  nullable=False)
    semester       = Column(Integer,     default=4)

    # Assessment scores
    assessment_1   = Column(Float, default=0.0)
    assessment_2   = Column(Float, default=0.0)
    assessment_3   = Column(Float, default=0.0)
    assessment_4   = Column(Float, default=0.0)

    # Performance metrics
    attendance_pct  = Column(Float, default=0.0)
    assignment_score = Column(Float, default=0.0)
    quiz_score      = Column(Float, default=0.0)

    # Optional fields
    faculty_note    = Column(Text,   default="")
    weak_subjects   = Column(Text,   default="")   # pipe-separated e.g. "Math|Physics"
    subjects_json   = Column(Text,   default="{}")  # JSON blob for per-subject weekly scores


class Teacher(Base):
    __tablename__ = "teachers"

    username        = Column(String(60),  primary_key=True, index=True)
    full_name       = Column(String(120), nullable=False)
    email           = Column(String(120), nullable=False, unique=True)
    department      = Column(String(120), default="")
    role            = Column(String(60),  default="Professor")
    avatar          = Column(String(10),  default="")   # initials, e.g. "DS"
    hashed_password = Column(String(255), nullable=False)
    is_active       = Column(Boolean,     default=True)
