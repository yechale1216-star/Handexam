from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def utcnow() -> datetime:
    """Return current UTC timestamp (naive UTC for consistent SQLite/Postgres storage)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class School(Base):
    __tablename__ = "schools"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    region: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    users: Mapped[list["User"]] = relationship("User", back_populates="school")
    exams: Mapped[list["Exam"]] = relationship("Exam", back_populates="school")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # admin | teacher | student
    school_id: Mapped[Optional[int]] = mapped_column(ForeignKey("schools.id"), nullable=True)
    class_group: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)

    # Accessibility preferences
    preferred_language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)  # en | am
    speech_rate: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    audio_volume: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    high_contrast: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    school: Mapped[Optional["School"]] = relationship("School", back_populates="users")
    gesture_profile: Mapped[Optional["GestureProfile"]] = relationship(
        "GestureProfile", back_populates="student", uselist=False, cascade="all, delete-orphan"
    )
    created_exams: Mapped[list["Exam"]] = relationship("Exam", back_populates="teacher")
    attempts: Mapped[list["ExamAttempt"]] = relationship("ExamAttempt", back_populates="student")


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    default_language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    default_speech_rate: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    gesture_confidence_threshold: Mapped[float] = mapped_column(Float, default=0.72, nullable=False)
    gesture_hold_frames: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    allow_keyboard_fallback: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    allow_voice_commands: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    store_camera_footage: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class GestureProfile(Base):
    __tablename__ = "gesture_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    # Maps canonical gesture names -> action ("SELECT_A".."SELECT_D", "CONFIRM", "CANCEL")
    vocabulary_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    # Optional per-gesture normalized landmark templates (non-image geometric ratios only)
    custom_templates_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    confidence_threshold: Mapped[float] = mapped_column(Float, default=0.72, nullable=False)
    is_calibrated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    calibrated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    student: Mapped["User"] = relationship("User", back_populates="gesture_profile")


class Exam(Base):
    __tablename__ = "exams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(250), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    school_id: Mapped[Optional[int]] = mapped_column(ForeignKey("schools.id"), nullable=True)

    duration_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", nullable=False, index=True)  # draft | published | archived
    results_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    teacher: Mapped["User"] = relationship("User", back_populates="created_exams")
    school: Mapped[Optional["School"]] = relationship("School", back_populates="exams")
    questions: Mapped[list["Question"]] = relationship(
        "Question", back_populates="exam", order_by="Question.order_index", cascade="all, delete-orphan"
    )
    assignments: Mapped[list["ExamAssignment"]] = relationship(
        "ExamAssignment", back_populates="exam", cascade="all, delete-orphan"
    )
    attempts: Mapped[list["ExamAttempt"]] = relationship(
        "ExamAttempt", back_populates="exam", cascade="all, delete-orphan"
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    exam_id: Mapped[int] = mapped_column(ForeignKey("exams.id"), nullable=False, index=True)
    order_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    question_type: Mapped[str] = mapped_column(String(20), default="mcq", nullable=False)  # mcq | written
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    audio_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    options_json: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)  # [{"key":"A","text":"..."}, ...]
    correct_option: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    points: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    exam: Mapped["Exam"] = relationship("Exam", back_populates="questions")


class ExamAssignment(Base):
    __tablename__ = "exam_assignments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    exam_id: Mapped[int] = mapped_column(ForeignKey("exams.id"), nullable=False, index=True)
    student_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    class_group: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    exam: Mapped["Exam"] = relationship("Exam", back_populates="assignments")


class ExamAttempt(Base):
    __tablename__ = "exam_attempts"
    __table_args__ = (UniqueConstraint("exam_id", "student_id", name="uq_exam_student_attempt"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    exam_id: Mapped[int] = mapped_column(ForeignKey("exams.id"), nullable=False, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="in_progress", nullable=False)  # in_progress | submitted | graded

    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    server_deadline_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    auto_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    manual_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    max_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    receipt_code: Mapped[Optional[str]] = mapped_column(String(40), unique=True, nullable=True)

    exam: Mapped["Exam"] = relationship("Exam", back_populates="attempts")
    student: Mapped["User"] = relationship("User", back_populates="attempts")
    answers: Mapped[list["Answer"]] = relationship(
        "Answer", back_populates="attempt", cascade="all, delete-orphan"
    )


class Answer(Base):
    __tablename__ = "answers"
    __table_args__ = (UniqueConstraint("attempt_id", "question_id", name="uq_attempt_question"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("exam_attempts.id"), nullable=False, index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"), nullable=False, index=True)

    selected_option: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    written_response: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    input_method: Mapped[str] = mapped_column(String(20), default="gesture", nullable=False)
    gesture_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_confirmed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    is_correct: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    points_awarded: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    teacher_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    attempt: Mapped["ExamAttempt"] = relationship("ExamAttempt", back_populates="answers")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    exam_id: Mapped[Optional[int]] = mapped_column(ForeignKey("exams.id"), nullable=True, index=True)
    attempt_id: Mapped[Optional[int]] = mapped_column(ForeignKey("exam_attempts.id"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    details_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
