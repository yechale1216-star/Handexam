from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.db.database import get_db
from app.models.models import School, User
from app.schemas.schemas import (
    AccessibilityPrefsUpdate,
    LoginRequest,
    StudentRegisterRequest,
    TokenResponse,
    UserOut,
)
from app.services.audit import record_audit

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: StudentRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists. Please sign in instead.",
        )

    school_id = None
    if payload.school_code and payload.school_code.strip():
        school = (
            db.query(School)
            .filter(School.code == payload.school_code.strip().upper(), School.is_active == True)
            .first()
        )
        if not school:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="School code was not found. Leave it blank or check with your school.",
            )
        school_id = school.id

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role="student",
        school_id=school_id,
        class_group=payload.class_group.strip() if payload.class_group else None,
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role)
    record_audit(db, action="STUDENT_REGISTERED", user_id=user.id, details={"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        record_audit(db, action="AUTH_FAILED", details={"email": payload.email})
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please check your credentials and try again.",
        )
    if not user.is_active:
        record_audit(db, action="AUTH_BLOCKED_INACTIVE", user_id=user.id)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive. Please contact your administrator.",
        )
    token = create_access_token(subject=str(user.id), role=user.role)
    record_audit(db, action="AUTH_SUCCESS", user_id=user.id, details={"role": user.role})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me/preferences", response_model=UserOut)
def update_my_preferences(
    payload: AccessibilityPrefsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    record_audit(
        db,
        action="ACCESSIBILITY_PREFS_UPDATED",
        user_id=current_user.id,
        details=payload.model_dump(exclude_unset=True),
    )
    return current_user
