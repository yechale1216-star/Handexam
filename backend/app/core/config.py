from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "HandExam AI API"
    APP_VERSION: str = "1.0.0"
    SECRET_KEY: str = "handexam-dev-secret-key-change-in-production-min-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12

    DATABASE_URL: str = "sqlite:///./handexam.db"
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    UPLOAD_DIR: str = str(Path(__file__).resolve().parent.parent.parent / "storage" / "uploads")

    BOOTSTRAP_ADMIN_EMAIL: str = "admin@handexam.edu"
    BOOTSTRAP_ADMIN_PASSWORD: str = "Admin@12345"
    BOOTSTRAP_ADMIN_NAME: str = "System Administrator"

    # Optional server-side Realtime AI provider (never exposed to frontend code)
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_REALTIME_MODEL: str = "gpt-4o-realtime-preview"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
