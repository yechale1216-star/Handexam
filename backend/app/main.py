import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.security import hash_password
from app.db.database import Base, SessionLocal, engine
from app.models.models import School, SystemSetting, User
from app.routers import admin, auth, cv, live, student, teacher, tts
from app.services.live_assistant import prewarm_welcome_cache


def bootstrap_initial_data():
    """Ensure schema, default system settings, and initial admin account exist."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if not db.query(SystemSetting).filter(SystemSetting.id == "default").first():
            db.add(SystemSetting(id="default"))
            db.commit()

        admin_exists = db.query(User).filter(User.role == "admin").first()
        if not admin_exists:
            default_school = db.query(School).filter(School.code == "ADDIS-01").first()
            if not default_school:
                default_school = School(
                    name="Addis Ababa Inclusive Secondary School",
                    code="ADDIS-01",
                    city="Addis Ababa",
                    region="Addis Ababa",
                )
                db.add(default_school)
                db.flush()
            admin_user = User(
                email=settings.BOOTSTRAP_ADMIN_EMAIL.lower(),
                full_name=settings.BOOTSTRAP_ADMIN_NAME,
                hashed_password=hash_password(settings.BOOTSTRAP_ADMIN_PASSWORD),
                role="admin",
                school_id=default_school.id,
                preferred_language="en",
            )
            db.add(admin_user)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    bootstrap_initial_data()
    warmup_task = asyncio.create_task(prewarm_welcome_cache())
    try:
        yield
    finally:
        if not warmup_task.done():
            warmup_task.cancel()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Accessible Examination Platform with Voice Engine and Privacy-First Hand Gesture Recognition.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(teacher.router)
app.include_router(student.router)
app.include_router(cv.router)
app.include_router(tts.router)
app.include_router(live.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME, "version": settings.APP_VERSION}


@app.get("/api/media/{filename}")
def serve_permitted_audio(filename: str):
    safe_name = Path(filename).name
    target = Path(settings.UPLOAD_DIR) / safe_name
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Audio resource not found.")
    return FileResponse(target)
