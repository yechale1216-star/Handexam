from pathlib import Path
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import require_roles
from app.db.database import get_db
from app.models.models import (
    Answer,
    Exam,
    ExamAssignment,
    ExamAttempt,
    Question,
    User,
    utcnow,
)
from app.schemas.schemas import (
    ExamAssignRequest,
    ExamCreate,
    ExamOut,
    ExamUpdate,
    ManualGradeRequest,
    QuestionCreate,
    QuestionTeacherOut,
    QuestionUpdate,
    UserOut,
)
from app.services.audit import record_audit

router = APIRouter(
    prefix="/api/teacher",
    tags=["Teacher"],
    dependencies=[Depends(require_roles("teacher", "admin"))],
)


def _get_teacher_exam(exam_id: int, current_user: User, db: Session) -> Exam:
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    if current_user.role != "admin" and exam.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not own this examination.")
    return exam


def _exam_to_out(exam: Exam) -> ExamOut:
    return ExamOut(
        id=exam.id,
        title=exam.title,
        description=exam.description,
        instructions=exam.instructions,
        language=exam.language,
        teacher_id=exam.teacher_id,
        school_id=exam.school_id,
        duration_minutes=exam.duration_minutes,
        start_time=exam.start_time,
        end_time=exam.end_time,
        status=exam.status,
        results_published=exam.results_published,
        created_at=exam.created_at,
        updated_at=exam.updated_at,
        question_count=len(exam.questions),
    )


def _question_to_teacher_out(q: Question) -> QuestionTeacherOut:
    return QuestionTeacherOut(
        id=q.id,
        order_index=q.order_index,
        question_type=q.question_type,
        prompt_text=q.prompt_text,
        audio_url=q.audio_url,
        options=q.options_json,
        correct_option=q.correct_option,
        points=q.points,
    )


@router.get("/students", response_model=list[UserOut])
def list_assignable_students(
    class_group: Optional[str] = None,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    query = db.query(User).filter(User.role == "student", User.is_active == True)
    if current_user.role == "teacher" and current_user.school_id:
        query = query.filter((User.school_id == current_user.school_id) | (User.school_id.is_(None)))
    if class_group:
        query = query.filter(User.class_group == class_group)
    return query.order_by(User.full_name.asc()).all()


@router.get("/exams", response_model=list[ExamOut])
def list_my_exams(
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    query = db.query(Exam)
    if current_user.role != "admin":
        query = query.filter(Exam.teacher_id == current_user.id)
    exams = query.order_by(Exam.created_at.desc()).all()
    return [_exam_to_out(e) for e in exams]


@router.post("/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
def create_exam(
    payload: ExamCreate,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    if payload.start_time and payload.end_time and payload.end_time <= payload.start_time:
        raise HTTPException(status_code=400, detail="End time must be after start time.")
    exam = Exam(
        title=payload.title.strip(),
        description=payload.description,
        instructions=payload.instructions,
        language=payload.language,
        teacher_id=current_user.id,
        school_id=payload.school_id or current_user.school_id,
        duration_minutes=payload.duration_minutes,
        start_time=payload.start_time.replace(tzinfo=None) if payload.start_time else None,
        end_time=payload.end_time.replace(tzinfo=None) if payload.end_time else None,
        status="draft",
    )
    db.add(exam)
    db.commit()
    db.refresh(exam)
    record_audit(db, action="EXAM_CREATED", user_id=current_user.id, exam_id=exam.id)
    return _exam_to_out(exam)


@router.get("/exams/{exam_id}")
def get_exam_detail(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    return {
        "exam": _exam_to_out(exam),
        "questions": [_question_to_teacher_out(q) for q in exam.questions],
    }


@router.patch("/exams/{exam_id}", response_model=ExamOut)
def update_exam(
    exam_id: int,
    payload: ExamUpdate,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if k in ("start_time", "end_time") and v is not None:
            v = v.replace(tzinfo=None)
        setattr(exam, k, v)
    db.commit()
    db.refresh(exam)
    record_audit(db, action="EXAM_UPDATED", user_id=current_user.id, exam_id=exam.id)
    return _exam_to_out(exam)


@router.post("/exams/{exam_id}/publish", response_model=ExamOut)
def publish_exam(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    if not exam.questions:
        raise HTTPException(
            status_code=400,
            detail="Add at least one question before publishing this examination.",
        )
    for q in exam.questions:
        if q.question_type == "mcq":
            if not q.options_json or len(q.options_json) < 2 or not q.correct_option:
                raise HTTPException(
                    status_code=400,
                    detail=f"Question {q.order_index} must have options and a correct answer before publishing.",
                )
    exam.status = "published"
    db.commit()
    db.refresh(exam)
    record_audit(db, action="EXAM_PUBLISHED", user_id=current_user.id, exam_id=exam.id)
    return _exam_to_out(exam)


@router.post("/exams/{exam_id}/questions", response_model=QuestionTeacherOut, status_code=status.HTTP_201_CREATED)
def add_question(
    exam_id: int,
    payload: QuestionCreate,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    if payload.question_type == "mcq":
        if not payload.options or len(payload.options) < 2:
            raise HTTPException(status_code=400, detail="Multiple-choice questions require at least 2 options.")
        if not payload.correct_option:
            raise HTTPException(status_code=400, detail="Multiple-choice questions require a correct option.")
        valid_keys = {opt.key for opt in payload.options}
        if payload.correct_option not in valid_keys:
            raise HTTPException(status_code=400, detail="Correct option must match one of the provided option keys.")

    q = Question(
        exam_id=exam.id,
        order_index=payload.order_index,
        question_type=payload.question_type,
        prompt_text=payload.prompt_text.strip(),
        audio_url=payload.audio_url,
        options_json=[opt.model_dump() for opt in payload.options] if payload.options else None,
        correct_option=payload.correct_option,
        points=payload.points,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    record_audit(db, action="QUESTION_ADDED", user_id=current_user.id, exam_id=exam.id, details={"question_id": q.id})
    return _question_to_teacher_out(q)


@router.patch("/exams/{exam_id}/questions/{question_id}", response_model=QuestionTeacherOut)
def update_question(
    exam_id: int,
    question_id: int,
    payload: QuestionUpdate,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    q = db.query(Question).filter(Question.id == question_id, Question.exam_id == exam.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "options" in updates:
        q.options_json = [opt.model_dump() for opt in payload.options] if payload.options else None
        updates.pop("options")
    for k, v in updates.items():
        setattr(q, k, v)
    db.commit()
    db.refresh(q)
    return _question_to_teacher_out(q)


@router.delete("/exams/{exam_id}/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(
    exam_id: int,
    question_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    q = db.query(Question).filter(Question.id == question_id, Question.exam_id == exam.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    db.delete(q)
    db.commit()


@router.post("/exams/{exam_id}/audio")
async def upload_question_audio(
    exam_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    _get_teacher_exam(exam_id, current_user, db)
    allowed_ext = {".mp3", ".wav", ".ogg", ".webm", ".m4a"}
    ext = Path(file.filename or "audio.webm").suffix.lower()
    if ext not in allowed_ext:
        raise HTTPException(status_code=400, detail="Unsupported audio format. Use MP3, WAV, OGG, M4A, or WEBM.")
    filename = f"exam_{exam_id}_{uuid.uuid4().hex[:12]}{ext}"
    dest = Path(settings.UPLOAD_DIR) / filename
    content = await file.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio file exceeds 15 MB limit.")
    dest.write_bytes(content)
    return {"audio_url": f"/api/media/{filename}"}


@router.post("/exams/{exam_id}/assign")
def assign_exam(
    exam_id: int,
    payload: ExamAssignRequest,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    created = 0
    for sid in set(payload.student_ids):
        student = db.query(User).filter(User.id == sid, User.role == "student").first()
        if not student:
            continue
        exists = (
            db.query(ExamAssignment)
            .filter(ExamAssignment.exam_id == exam.id, ExamAssignment.student_id == sid)
            .first()
        )
        if not exists:
            db.add(ExamAssignment(exam_id=exam.id, student_id=sid))
            created += 1

    for cg in set(g.strip() for g in payload.class_groups if g.strip()):
        exists = (
            db.query(ExamAssignment)
            .filter(ExamAssignment.exam_id == exam.id, ExamAssignment.class_group == cg)
            .first()
        )
        if not exists:
            db.add(ExamAssignment(exam_id=exam.id, class_group=cg))
            created += 1

    db.commit()
    record_audit(
        db,
        action="EXAM_ASSIGNED",
        user_id=current_user.id,
        exam_id=exam.id,
        details={"student_ids": payload.student_ids, "class_groups": payload.class_groups},
    )
    return {"assigned_new": created}


@router.get("/exams/{exam_id}/assignments")
def get_exam_assignments(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    rows = db.query(ExamAssignment).filter(ExamAssignment.exam_id == exam.id).all()
    student_assignments = []
    class_assignments = []
    for r in rows:
        if r.student_id:
            st = db.query(User).filter(User.id == r.student_id).first()
            if st:
                student_assignments.append(
                    {"assignment_id": r.id, "student_id": st.id, "full_name": st.full_name, "email": st.email, "class_group": st.class_group}
                )
        if r.class_group:
            class_assignments.append({"assignment_id": r.id, "class_group": r.class_group})
    return {"students": student_assignments, "class_groups": class_assignments}


@router.delete("/exams/{exam_id}/assignments/{assignment_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_assignment(
    exam_id: int,
    assignment_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    row = db.query(ExamAssignment).filter(ExamAssignment.id == assignment_id, ExamAssignment.exam_id == exam.id).first()
    if row:
        db.delete(row)
        db.commit()


@router.get("/exams/{exam_id}/monitor")
def monitor_exam(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    attempts = db.query(ExamAttempt).filter(ExamAttempt.exam_id == exam.id).all()
    now = utcnow()
    total_questions = len(exam.questions)
    items = []
    for att in attempts:
        student = db.query(User).filter(User.id == att.student_id).first()
        answered = db.query(Answer).filter(Answer.attempt_id == att.id, Answer.is_confirmed == True).count()
        remaining = max(0, int((att.server_deadline_at - now).total_seconds())) if att.status == "in_progress" else 0
        items.append(
            {
                "attempt_id": att.id,
                "student_id": att.student_id,
                "student_name": student.full_name if student else "Unknown",
                "student_email": student.email if student else "",
                "status": att.status,
                "started_at": att.started_at,
                "submitted_at": att.submitted_at,
                "remaining_seconds": remaining,
                "answered_count": answered,
                "total_questions": total_questions,
            }
        )
    return {"exam": _exam_to_out(exam), "attempts": items}


@router.get("/exams/{exam_id}/submissions")
def get_exam_submissions(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    attempts = db.query(ExamAttempt).filter(ExamAttempt.exam_id == exam.id).order_by(ExamAttempt.started_at.desc()).all()
    question_map = {q.id: q for q in exam.questions}
    submissions = []
    for att in attempts:
        student = db.query(User).filter(User.id == att.student_id).first()
        ans_list = []
        for ans in att.answers:
            q = question_map.get(ans.question_id)
            ans_list.append(
                {
                    "answer_id": ans.id,
                    "question_id": ans.question_id,
                    "question_order": q.order_index if q else 0,
                    "question_type": q.question_type if q else "mcq",
                    "prompt_text": q.prompt_text if q else "",
                    "correct_option": q.correct_option if q else None,
                    "max_points": q.points if q else 0.0,
                    "selected_option": ans.selected_option,
                    "written_response": ans.written_response,
                    "input_method": ans.input_method,
                    "gesture_confidence": ans.gesture_confidence,
                    "is_confirmed": ans.is_confirmed,
                    "is_correct": ans.is_correct,
                    "points_awarded": ans.points_awarded,
                    "teacher_feedback": ans.teacher_feedback,
                }
            )
        submissions.append(
            {
                "attempt_id": att.id,
                "student_id": att.student_id,
                "student_name": student.full_name if student else "Unknown",
                "student_email": student.email if student else "",
                "status": att.status,
                "started_at": att.started_at,
                "submitted_at": att.submitted_at,
                "auto_score": att.auto_score,
                "manual_score": att.manual_score,
                "total_score": att.total_score,
                "max_score": att.max_score,
                "receipt_code": att.receipt_code,
                "answers": sorted(ans_list, key=lambda x: x["question_order"]),
            }
        )
    return {"exam": _exam_to_out(exam), "submissions": submissions}


@router.post("/attempts/{attempt_id}/grade")
def grade_attempt(
    attempt_id: int,
    payload: ManualGradeRequest,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    attempt = db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")
    exam = _get_teacher_exam(attempt.exam_id, current_user, db)
    question_map = {q.id: q for q in exam.questions}

    for item in payload.grades:
        ans = db.query(Answer).filter(Answer.id == item.answer_id, Answer.attempt_id == attempt.id).first()
        if not ans:
            continue
        q = question_map.get(ans.question_id)
        max_pts = q.points if q else item.points_awarded
        ans.points_awarded = min(item.points_awarded, max_pts)
        ans.teacher_feedback = item.teacher_feedback

    db.flush()
    manual_total = 0.0
    auto_total = 0.0
    for ans in attempt.answers:
        q = question_map.get(ans.question_id)
        if q and q.question_type == "written":
            manual_total += ans.points_awarded or 0.0
        elif q and q.question_type == "mcq":
            auto_total += ans.points_awarded or 0.0

    attempt.auto_score = auto_total
    attempt.manual_score = manual_total
    attempt.total_score = auto_total + manual_total
    attempt.status = "graded"
    db.commit()
    record_audit(
        db,
        action="ATTEMPT_GRADED",
        user_id=current_user.id,
        exam_id=exam.id,
        attempt_id=attempt.id,
        details={"total_score": attempt.total_score, "max_score": attempt.max_score},
    )
    return {
        "attempt_id": attempt.id,
        "auto_score": attempt.auto_score,
        "manual_score": attempt.manual_score,
        "total_score": attempt.total_score,
        "max_score": attempt.max_score,
        "status": attempt.status,
    }


@router.post("/exams/{exam_id}/publish-results", response_model=ExamOut)
def publish_exam_results(
    exam_id: int,
    current_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
):
    exam = _get_teacher_exam(exam_id, current_user, db)
    exam.results_published = True
    db.commit()
    db.refresh(exam)
    record_audit(db, action="RESULTS_PUBLISHED", user_id=current_user.id, exam_id=exam.id)
    return _exam_to_out(exam)
