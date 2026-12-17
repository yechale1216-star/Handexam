from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import hash_password, require_roles
from app.db.database import get_db
from app.models.models import (
    Answer,
    AuditLog,
    Exam,
    ExamAttempt,
    School,
    SystemSetting,
    User,
)
from app.schemas.schemas import (
    SchoolCreate,
    SchoolOut,
    SystemSettingOut,
    SystemSettingUpdate,
    UserCreate,
    UserOut,
    UserUpdate,
)
from app.services.audit import record_audit

router = APIRouter(
    prefix="/api/admin",
    tags=["Administrator"],
    dependencies=[Depends(require_roles("admin"))],
)


@router.get("/overview")
def get_admin_overview(db: Session = Depends(get_db)):
    total_schools = db.query(func.count(School.id)).scalar() or 0
    total_teachers = db.query(func.count(User.id)).filter(User.role == "teacher").scalar() or 0
    total_students = db.query(func.count(User.id)).filter(User.role == "student").scalar() or 0
    total_exams = db.query(func.count(Exam.id)).scalar() or 0
    published_exams = db.query(func.count(Exam.id)).filter(Exam.status == "published").scalar() or 0
    total_attempts = db.query(func.count(ExamAttempt.id)).scalar() or 0
    submitted_attempts = (
        db.query(func.count(ExamAttempt.id))
        .filter(ExamAttempt.status.in_(["submitted", "graded"]))
        .scalar()
        or 0
    )

    input_rows = (
        db.query(Answer.input_method, func.count(Answer.id))
        .group_by(Answer.input_method)
        .all()
    )
    input_breakdown = {method: count for method, count in input_rows}

    return {
        "total_schools": total_schools,
        "total_teachers": total_teachers,
        "total_students": total_students,
        "total_exams": total_exams,
        "published_exams": published_exams,
        "total_attempts": total_attempts,
        "submitted_attempts": submitted_attempts,
        "input_breakdown": input_breakdown,
    }


@router.get("/schools", response_model=list[SchoolOut])
def list_schools(db: Session = Depends(get_db)):
    return db.query(School).order_by(School.created_at.desc()).all()


@router.post("/schools", response_model=SchoolOut, status_code=status.HTTP_201_CREATED)
def create_school(
    payload: SchoolCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    existing = db.query(School).filter(School.code == payload.code.strip().upper()).first()
    if existing:
        raise HTTPException(status_code=400, detail="A school with this code already exists.")
    school = School(
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        city=payload.city,
        region=payload.region,
    )
    db.add(school)
    db.commit()
    db.refresh(school)
    record_audit(db, action="SCHOOL_CREATED", user_id=current_user.id, details={"school_id": school.id, "code": school.code})
    return school


@router.get("/users", response_model=list[UserOut])
def list_users(
    role: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((User.full_name.ilike(term)) | (User.email.ilike(term)))
    return query.order_by(User.created_at.desc()).all()


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if payload.school_id:
        school = db.query(School).filter(School.id == payload.school_id).first()
        if not school:
            raise HTTPException(status_code=404, detail="Selected school was not found.")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=payload.role,
        school_id=payload.school_id,
        class_group=payload.class_group.strip() if payload.class_group else None,
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    record_audit(
        db,
        action="USER_CREATED",
        user_id=current_user.id,
        details={"created_user_id": user.id, "role": user.role, "email": user.email},
    )
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "password" in updates and updates["password"]:
        user.hashed_password = hash_password(updates.pop("password"))
    for key, val in updates.items():
        setattr(user, key, val)
    db.commit()
    db.refresh(user)
    record_audit(db, action="USER_UPDATED", user_id=current_user.id, details={"target_user_id": user.id})
    return user


@router.get("/exams")
def list_all_exams(db: Session = Depends(get_db)):
    exams = db.query(Exam).order_by(Exam.created_at.desc()).all()
    results = []
    for exam in exams:
        teacher = db.query(User).filter(User.id == exam.teacher_id).first()
        attempt_count = db.query(func.count(ExamAttempt.id)).filter(ExamAttempt.exam_id == exam.id).scalar() or 0
        results.append(
            {
                "id": exam.id,
                "title": exam.title,
                "language": exam.language,
                "status": exam.status,
                "results_published": exam.results_published,
                "duration_minutes": exam.duration_minutes,
                "teacher_name": teacher.full_name if teacher else "Unknown",
                "question_count": len(exam.questions),
                "attempt_count": attempt_count,
                "created_at": exam.created_at,
            }
        )
    return results


@router.get("/settings", response_model=SystemSettingOut)
def get_system_settings(db: Session = Depends(get_db)):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    if not setting:
        setting = SystemSetting(id="default")
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.patch("/settings", response_model=SystemSettingOut)
def update_system_settings(
    payload: SystemSettingUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    if not setting:
        setting = SystemSetting(id="default")
        db.add(setting)
    for key, val in payload.model_dump(exclude_unset=True).items():
        setattr(setting, key, val)
    # Privacy invariant: never enable footage storage by default
    setting.store_camera_footage = False
    db.commit()
    db.refresh(setting)
    record_audit(db, action="SYSTEM_SETTINGS_UPDATED", user_id=current_user.id, details=payload.model_dump(exclude_unset=True))
    return setting


@router.get("/audit-logs")
def get_audit_logs(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": log.id,
            "user_id": log.user_id,
            "exam_id": log.exam_id,
            "attempt_id": log.attempt_id,
            "action": log.action,
            "details": log.details_json,
            "created_at": log.created_at,
        }
        for log in logs
    ]


@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db)):
    exams = db.query(Exam).all()
    exam_stats = []
    for exam in exams:
        submitted = (
            db.query(ExamAttempt)
            .filter(ExamAttempt.exam_id == exam.id, ExamAttempt.status.in_(["submitted", "graded"]))
            .all()
        )
        avg_pct = 0.0
        if submitted:
            pcts = [(a.total_score / a.max_score * 100.0) if a.max_score > 0 else 0.0 for a in submitted]
            avg_pct = round(sum(pcts) / len(pcts), 1)
        exam_stats.append(
            {
                "exam_id": exam.id,
                "title": exam.title,
                "language": exam.language,
                "status": exam.status,
                "submissions": len(submitted),
                "average_percentage": avg_pct,
            }
        )

    input_rows = (
        db.query(Answer.input_method, func.count(Answer.id))
        .group_by(Answer.input_method)
        .all()
    )
    return {
        "exam_stats": exam_stats,
        "input_methods": [{"method": m, "count": c} for m, c in input_rows],
    }
