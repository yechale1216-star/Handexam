from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.database import SessionLocal, get_db
from app.models.models import GestureProfile, SystemSetting, User
from app.schemas.schemas import CVAnalyzeRequest, CVAnalyzeResponse
from app.services.gesture_cv import (
    DEFAULT_VOCABULARY,
    GESTURE_CATALOG,
    analyze_frame_or_landmarks,
)

router = APIRouter(prefix="/api/cv", tags=["Computer Vision"])


@router.get("/vocabulary")
def get_gesture_vocabulary():
    return {
        "default_vocabulary": DEFAULT_VOCABULARY,
        "gestures": GESTURE_CATALOG,
        "actions": [
            {"id": "SELECT_A", "label_en": "Select Option A", "label_am": "ምርጫ ሀ (A) ይምረጡ"},
            {"id": "SELECT_B", "label_en": "Select Option B", "label_am": "ምርጫ ለ (B) ይምረጡ"},
            {"id": "SELECT_C", "label_en": "Select Option C", "label_am": "ምርጫ ሐ (C) ይምረጡ"},
            {"id": "SELECT_D", "label_en": "Select Option D", "label_am": "ምርጫ መ (D) ይምረጡ"},
            {"id": "CONFIRM", "label_en": "Confirm Selection", "label_am": "ምርጫ ያረጋግጡ"},
            {"id": "CANCEL", "label_en": "Cancel / Change Selection", "label_am": "ምርጫ ይሰርዙ / ይቀይሩ"},
            {"id": "NAV_NEXT", "label_en": "Next Question", "label_am": "ቀጣይ ጥያቄ"},
            {"id": "NAV_PREV", "label_en": "Previous Question", "label_am": "ያለፈውን ጥያቄ"},
            {"id": "NAV_REPEAT", "label_en": "Repeat Question", "label_am": "ጥያቄውን ድገም"},
        ],
    }


def _resolve_profile_and_threshold(student_id: int | None, db: Session):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    threshold = setting.gesture_confidence_threshold if setting else 0.72
    vocabulary = DEFAULT_VOCABULARY
    custom_templates = None

    if student_id:
        profile = db.query(GestureProfile).filter(GestureProfile.student_id == student_id).first()
        if profile:
            vocabulary = profile.vocabulary_json or DEFAULT_VOCABULARY
            custom_templates = profile.custom_templates_json
            threshold = profile.confidence_threshold or threshold

    return vocabulary, custom_templates, threshold


@router.post("/analyze", response_model=CVAnalyzeResponse)
def analyze_gesture(
    payload: CVAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sid = payload.student_id or (current_user.id if current_user.role == "student" else None)
    vocabulary, custom_templates, threshold = _resolve_profile_and_threshold(sid, db)
    result = analyze_frame_or_landmarks(
        image_base64=payload.image_base64,
        landmarks=payload.landmarks,
        vocabulary=vocabulary,
        custom_templates=custom_templates,
        confidence_threshold=threshold,
    )
    return CVAnalyzeResponse(**result)


@router.websocket("/ws")
async def gesture_websocket(websocket: WebSocket):
    await websocket.accept()
    db = SessionLocal()
    try:
        while True:
            data = await websocket.receive_json()
            sid = data.get("student_id")
            vocabulary, custom_templates, threshold = _resolve_profile_and_threshold(sid, db)
            result = analyze_frame_or_landmarks(
                image_base64=data.get("image_base64"),
                landmarks=data.get("landmarks"),
                vocabulary=vocabulary,
                custom_templates=custom_templates,
                confidence_threshold=threshold,
            )
            await websocket.send_json(result)
    except WebSocketDisconnect:
        pass
    finally:
        db.close()
