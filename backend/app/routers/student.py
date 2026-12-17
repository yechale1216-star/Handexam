from datetime import timedelta
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.database import get_db
from app.models.models import (
    Answer,
    Exam,
    ExamAssignment,
    ExamAttempt,
    GestureProfile,
    Question,
    User,
    utcnow,
)
from app.schemas.schemas import (
    AnswerOut,
    AnswerSaveRequest,
    GestureProfileOut,
    GestureProfileUpdate,
    QuestionStudentOut,
)
from app.services.audit import record_audit
from app.services.gesture_cv import DEFAULT_VOCABULARY

router = APIRouter(
    prefix="/api/student",
    tags=["Student"],
    dependencies=[Depends(require_roles("student"))],
)


def _is_assigned_to_student(exam_id: int, student: User, db: Session) -> bool:
    query = db.query(ExamAssignment).filter(ExamAssignment.exam_id == exam_id)
    for row in query.all():
        if row.student_id == student.id:
            return True
        if row.class_group and student.class_group and row.class_group.lower() == student.class_group.lower():
            return True
    return False


def _finalize_attempt_grading(attempt: ExamAttempt, exam: Exam, db: Session) -> ExamAttempt:
    question_map = {q.id: q for q in exam.questions}
    max_score = sum(q.points for q in exam.questions)
    auto_score = 0.0
    has_written = any(q.question_type == "written" for q in exam.questions)

    answer_map = {a.question_id: a for a in attempt.answers}
    for q in exam.questions:
        ans = answer_map.get(q.id)
        if q.question_type == "mcq" and ans and ans.is_confirmed and ans.selected_option:
            correct = ans.selected_option == q.correct_option
            ans.is_correct = correct
            ans.points_awarded = q.points if correct else 0.0
            auto_score += ans.points_awarded

    attempt.auto_score = auto_score
    attempt.total_score = auto_score + (attempt.manual_score or 0.0)
    attempt.max_score = max_score
    attempt.submitted_at = attempt.submitted_at or utcnow()
    attempt.status = "submitted" if has_written else "graded"
    if not attempt.receipt_code:
        attempt.receipt_code = f"HEX-{attempt.id:04d}-{uuid.uuid4().hex[:6].upper()}"
    db.commit()
    db.refresh(attempt)
    return attempt


@router.get("/exams")
def list_available_exams(
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    now = utcnow()
    published = db.query(Exam).filter(Exam.status == "published").order_by(Exam.created_at.desc()).all()
    items = []
    for exam in published:
        if not _is_assigned_to_student(exam.id, current_user, db):
            continue
        attempt = (
            db.query(ExamAttempt)
            .filter(ExamAttempt.exam_id == exam.id, ExamAttempt.student_id == current_user.id)
            .first()
        )
        availability = "available"
        if attempt:
            if attempt.status in ("submitted", "graded"):
                availability = "completed"
            elif attempt.status == "in_progress":
                availability = "in_progress"
        else:
            if exam.start_time and now < exam.start_time:
                availability = "upcoming"
            elif exam.end_time and now > exam.end_time:
                availability = "closed"

        items.append(
            {
                "id": exam.id,
                "title": exam.title,
                "description": exam.description,
                "instructions": exam.instructions,
                "language": exam.language,
                "duration_minutes": exam.duration_minutes,
                "start_time": exam.start_time,
                "end_time": exam.end_time,
                "question_count": len(exam.questions),
                "results_published": exam.results_published,
                "availability": availability,
                "attempt_id": attempt.id if attempt else None,
                "attempt_status": attempt.status if attempt else None,
            }
        )
    return items


@router.post("/exams/{exam_id}/start")
def start_or_resume_exam(
    exam_id: int,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.status == "published").first()
    if not exam or not _is_assigned_to_student(exam.id, current_user, db):
        raise HTTPException(status_code=403, detail="This examination is not assigned or not available to you.")

    now = utcnow()
    attempt = (
        db.query(ExamAttempt)
        .filter(ExamAttempt.exam_id == exam.id, ExamAttempt.student_id == current_user.id)
        .first()
    )
    if attempt:
        if attempt.status in ("submitted", "graded"):
            raise HTTPException(status_code=400, detail="You have already submitted this examination.")
    else:
        if exam.start_time and now < exam.start_time:
            raise HTTPException(status_code=400, detail="This examination has not started yet.")
        if exam.end_time and now > exam.end_time:
            raise HTTPException(status_code=400, detail="The examination window has closed.")
        deadline = now + timedelta(minutes=exam.duration_minutes)
        if exam.end_time and exam.end_time < deadline:
            deadline = exam.end_time
        attempt = ExamAttempt(
            exam_id=exam.id,
            student_id=current_user.id,
            status="in_progress",
            started_at=now,
            server_deadline_at=deadline,
            max_score=sum(q.points for q in exam.questions),
        )
        db.add(attempt)
        db.commit()
        db.refresh(attempt)
        record_audit(
            db,
            action="ATTEMPT_STARTED",
            user_id=current_user.id,
            exam_id=exam.id,
            attempt_id=attempt.id,
        )

    remaining_seconds = max(0, int((attempt.server_deadline_at - now).total_seconds()))
    if remaining_seconds == 0 and attempt.status == "in_progress":
        attempt = _finalize_attempt_grading(attempt, exam, db)
        raise HTTPException(status_code=400, detail="Examination time expired and your saved answers were automatically submitted.")

    questions_out = [
        QuestionStudentOut(
            id=q.id,
            order_index=q.order_index,
            question_type=q.question_type,
            prompt_text=q.prompt_text,
            audio_url=q.audio_url,
            options=q.options_json,
            points=q.points,
        )
        for q in exam.questions
    ]
    saved_answers = [AnswerOut.model_validate(a) for a in attempt.answers]
    return {
        "attempt_id": attempt.id,
        "exam": {
            "id": exam.id,
            "title": exam.title,
            "description": exam.description,
            "instructions": exam.instructions,
            "language": exam.language,
            "duration_minutes": exam.duration_minutes,
        },
        "started_at": attempt.started_at,
        "server_deadline_at": attempt.server_deadline_at,
        "remaining_seconds": remaining_seconds,
        "questions": questions_out,
        "answers": saved_answers,
    }


@router.get("/attempts/{attempt_id}")
def get_attempt_status(
    attempt_id: int,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    attempt = db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id, ExamAttempt.student_id == current_user.id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Examination attempt not found.")
    now = utcnow()
    remaining_seconds = max(0, int((attempt.server_deadline_at - now).total_seconds()))
    return {
        "attempt_id": attempt.id,
        "exam_id": attempt.exam_id,
        "status": attempt.status,
        "remaining_seconds": remaining_seconds,
        "submitted_at": attempt.submitted_at,
        "receipt_code": attempt.receipt_code,
        "answers": [AnswerOut.model_validate(a) for a in attempt.answers],
    }


@router.post("/attempts/{attempt_id}/answers", response_model=AnswerOut)
def save_answer(
    attempt_id: int,
    payload: AnswerSaveRequest,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    attempt = db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id, ExamAttempt.student_id == current_user.id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Examination attempt not found.")
    if attempt.status != "in_progress":
        raise HTTPException(status_code=400, detail="This examination has already been submitted.")

    now = utcnow()
    if now > attempt.server_deadline_at + timedelta(seconds=15):
        exam = db.query(Exam).filter(Exam.id == attempt.exam_id).first()
        if exam:
            _finalize_attempt_grading(attempt, exam, db)
        raise HTTPException(status_code=400, detail="Examination time has expired.")

    question = (
        db.query(Question)
        .filter(Question.id == payload.question_id, Question.exam_id == attempt.exam_id)
        .first()
    )
    if not question:
        raise HTTPException(status_code=404, detail="Question does not belong to this examination.")

    existing = (
        db.query(Answer)
        .filter(Answer.attempt_id == attempt.id, Answer.question_id == question.id)
        .first()
    )
    action_name = "ANSWER_CHANGED" if existing else "ANSWER_CONFIRMED"
    if existing:
        existing.selected_option = payload.selected_option
        existing.written_response = payload.written_response
        existing.input_method = payload.input_method
        existing.gesture_confidence = payload.gesture_confidence
        existing.is_confirmed = payload.is_confirmed
        ans = existing
    else:
        ans = Answer(
            attempt_id=attempt.id,
            question_id=question.id,
            selected_option=payload.selected_option,
            written_response=payload.written_response,
            input_method=payload.input_method,
            gesture_confidence=payload.gesture_confidence,
            is_confirmed=payload.is_confirmed,
        )
        db.add(ans)
    db.commit()
    db.refresh(ans)
    record_audit(
        db,
        action=action_name,
        user_id=current_user.id,
        exam_id=attempt.exam_id,
        attempt_id=attempt.id,
        details={
            "question_id": question.id,
            "selected_option": payload.selected_option,
            "input_method": payload.input_method,
            "confidence": payload.gesture_confidence,
        },
    )
    return ans


@router.post("/attempts/{attempt_id}/submit")
def submit_attempt(
    attempt_id: int,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    attempt = db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id, ExamAttempt.student_id == current_user.id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Examination attempt not found.")
    exam = db.query(Exam).filter(Exam.id == attempt.exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    if attempt.status in ("submitted", "graded"):
        return {
            "attempt_id": attempt.id,
            "status": attempt.status,
            "submitted_at": attempt.submitted_at,
            "receipt_code": attempt.receipt_code,
            "answered_count": sum(1 for a in attempt.answers if a.is_confirmed),
            "total_questions": len(exam.questions),
        }

    attempt = _finalize_attempt_grading(attempt, exam, db)
    answered_count = sum(1 for a in attempt.answers if a.is_confirmed)
    record_audit(
        db,
        action="ATTEMPT_SUBMITTED",
        user_id=current_user.id,
        exam_id=exam.id,
        attempt_id=attempt.id,
        details={"receipt_code": attempt.receipt_code, "answered_count": answered_count},
    )
    return {
        "attempt_id": attempt.id,
        "exam_title": exam.title,
        "status": attempt.status,
        "submitted_at": attempt.submitted_at,
        "receipt_code": attempt.receipt_code,
        "answered_count": answered_count,
        "total_questions": len(exam.questions),
    }


@router.get("/results")
def list_student_results(
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    attempts = (
        db.query(ExamAttempt)
        .filter(ExamAttempt.student_id == current_user.id, ExamAttempt.status.in_(["submitted", "graded"]))
        .order_by(ExamAttempt.submitted_at.desc())
        .all()
    )
    items = []
    for att in attempts:
        exam = db.query(Exam).filter(Exam.id == att.exam_id).first()
        if not exam:
            continue
        published = exam.results_published
        items.append(
            {
                "attempt_id": att.id,
                "exam_id": exam.id,
                "exam_title": exam.title,
                "language": exam.language,
                "status": att.status,
                "submitted_at": att.submitted_at,
                "receipt_code": att.receipt_code,
                "results_published": published,
                "total_score": att.total_score if published else None,
                "max_score": att.max_score if published else None,
                "percentage": round((att.total_score / att.max_score) * 100, 1) if (published and att.max_score > 0) else None,
            }
        )
    return items


@router.get("/results/{attempt_id}")
def get_student_result_detail(
    attempt_id: int,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    attempt = db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id, ExamAttempt.student_id == current_user.id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Result not found.")
    exam = db.query(Exam).filter(Exam.id == attempt.exam_id).first()
    if not exam or not exam.results_published:
        raise HTTPException(
            status_code=403,
            detail="Results for this examination have not been published by your teacher yet.",
        )

    ans_map = {a.question_id: a for a in attempt.answers}
    breakdown = []
    for q in exam.questions:
        ans = ans_map.get(q.id)
        breakdown.append(
            {
                "question_id": q.id,
                "order_index": q.order_index,
                "question_type": q.question_type,
                "prompt_text": q.prompt_text,
                "selected_option": ans.selected_option if ans else None,
                "written_response": ans.written_response if ans else None,
                "correct_option": q.correct_option,
                "is_correct": ans.is_correct if ans else False,
                "points_awarded": ans.points_awarded if ans else 0.0,
                "max_points": q.points,
                "teacher_feedback": ans.teacher_feedback if ans else None,
            }
        )
    return {
        "attempt_id": attempt.id,
        "exam_title": exam.title,
        "language": exam.language,
        "submitted_at": attempt.submitted_at,
        "receipt_code": attempt.receipt_code,
        "total_score": attempt.total_score,
        "max_score": attempt.max_score,
        "percentage": round((attempt.total_score / attempt.max_score) * 100, 1) if attempt.max_score > 0 else 0.0,
        "questions": breakdown,
    }


@router.get("/gesture-profile", response_model=GestureProfileOut)
def get_gesture_profile(
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    profile = db.query(GestureProfile).filter(GestureProfile.student_id == current_user.id).first()
    if not profile:
        profile = GestureProfile(
            student_id=current_user.id,
            vocabulary_json=DEFAULT_VOCABULARY,
            confidence_threshold=0.72,
            is_calibrated=False,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


@router.put("/gesture-profile", response_model=GestureProfileOut)
def update_gesture_profile(
    payload: GestureProfileUpdate,
    current_user: User = Depends(require_roles("student")),
    db: Session = Depends(get_db),
):
    profile = db.query(GestureProfile).filter(GestureProfile.student_id == current_user.id).first()
    if not profile:
        profile = GestureProfile(
            student_id=current_user.id,
            vocabulary_json=payload.vocabulary_json,
            custom_templates_json=payload.custom_templates_json,
            confidence_threshold=payload.confidence_threshold,
            is_calibrated=payload.is_calibrated,
            calibrated_at=utcnow() if payload.is_calibrated else None,
        )
        db.add(profile)
    else:
        profile.vocabulary_json = payload.vocabulary_json
        if payload.custom_templates_json is not None:
            profile.custom_templates_json = payload.custom_templates_json
        profile.confidence_threshold = payload.confidence_threshold
        profile.is_calibrated = payload.is_calibrated
        if payload.is_calibrated:
            profile.calibrated_at = utcnow()
    db.commit()
    db.refresh(profile)
    record_audit(
        db,
        action="GESTURE_PROFILE_CALIBRATED",
        user_id=current_user.id,
        details={"is_calibrated": profile.is_calibrated, "threshold": profile.confidence_threshold},
    )
    return profile
