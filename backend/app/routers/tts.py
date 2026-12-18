from typing import Literal, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from app.services.live_assistant import (
    ALLOWED_VOICES,
    DEFAULT_VOICE,
    NEURAL_VOICES,
    prepare_amharic_speech_text,
    stream_neural_audio,
    synthesize_neural_bytes,
)

router = APIRouter(prefix="/api/tts", tags=["Text-to-Speech"])


class TTSSpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    lang: Literal["am", "en"] = "am"
    rate: float = Field(default=1.0, ge=0.5, le=2.0)
    voice: Optional[str] = None


# Keep helper re-export for tests and callers
_prepare_amharic_speech_text = prepare_amharic_speech_text


@router.get("/voices")
def list_neural_voices():
    return {
        "available": True,
        "default_voices": DEFAULT_VOICE,
        "voices": NEURAL_VOICES,
    }


@router.post("/speak")
async def synthesize_speech(payload: TTSSpeakRequest):
    voice = payload.voice if payload.voice in ALLOWED_VOICES else DEFAULT_VOICE[payload.lang]
    try:
        audio_bytes = await synthesize_neural_bytes(
            text=payload.text,
            lang=payload.lang,
            rate=payload.rate,
            voice=voice,
        )
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=503, detail=f"Neural TTS unavailable: {exc}") from exc

    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Text must not be empty.")

    return Response(content=audio_bytes, media_type="audio/mpeg")


@router.post("/stream")
async def stream_speech(payload: TTSSpeakRequest):
    voice = payload.voice if payload.voice in ALLOWED_VOICES else DEFAULT_VOICE[payload.lang]
    return StreamingResponse(
        stream_neural_audio(
            text=payload.text,
            lang=payload.lang,
            rate=payload.rate,
            voice=voice,
        ),
        media_type="audio/mpeg",
    )
