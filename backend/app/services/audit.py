from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import AuditLog


def record_audit(
    db: Session,
    action: str,
    user_id: Optional[int] = None,
    exam_id: Optional[int] = None,
    attempt_id: Optional[int] = None,
    details: Optional[dict] = None,
) -> AuditLog:
    """Persist a security/examination audit event."""
    entry = AuditLog(
        user_id=user_id,
        exam_id=exam_id,
        attempt_id=attempt_id,
        action=action,
        details_json=details or {},
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
