import asyncio
import base64
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import httpx

from app.core.config import settings
from app.services.live_assistant import (
    DEFAULT_VOICE,
    LiveConversationSession,
    NEURAL_VOICES,
    split_prosodic_chunks,
    synthesize_neural_bytes,
)

router = APIRouter(prefix="/api/live", tags=["Live Voice Assistant"])

REALTIME_EXAM_SYSTEM_PROMPT = (
    "You are HandExam AI, a warm, natural, conversational accessibility assistant for blind students. "
    "Speak clearly in short, natural sentences with gentle pauses. "
    "SECURITY RULE: Never state or execute answer selection, exam start, or exam submission directly; "
    "always let the HandExam secure command layer confirm and execute actions. "
    "During an active examination, NEVER explain options, give hints, or suggest answers—only offer to re-read the question or options neutrally."
)


@router.post("/session")
async def create_live_session(lang: str = "en"):
    """
    Create a live voice session descriptor.
    If OPENAI_API_KEY is configured server-side, mints an ephemeral WebRTC client token
    without ever exposing the secret key to the frontend. Otherwise returns the built-in
    full-duplex neural live WebSocket endpoint.
    """
    resolved_lang = "am" if lang == "am" else "en"

    if settings.OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/realtime/sessions",
                    headers={
                        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.OPENAI_REALTIME_MODEL,
                        "voice": "verse",
                        "instructions": REALTIME_EXAM_SYSTEM_PROMPT,
                        "turn_detection": {
                            "type": "server_vad",
                            "threshold": 0.5,
                            "prefix_padding_ms": 300,
                            "silence_duration_ms": 650,
                        },
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    ephemeral = (data.get("client_secret") or {}).get("value")
                    if ephemeral:
                        return {
                            "mode": "openai_webrtc",
                            "ephemeral_key": ephemeral,
                            "model": settings.OPENAI_REALTIME_MODEL,
                            "webrtc_url": f"https://api.openai.com/v1/realtime?model={settings.OPENAI_REALTIME_MODEL}",
                            "ws_fallback_url": "/api/live/ws",
                        }
        except Exception:
            # Fall back seamlessly to built-in neural live WebSocket
            pass

    return {
        "mode": "neural_live_ws",
        "ws_url": "/api/live/ws",
        "default_voice": DEFAULT_VOICE[resolved_lang],
        "voices": NEURAL_VOICES,
        "supports_barge_in": True,
        "supports_vad": True,
    }


@router.websocket("/ws")
async def live_voice_websocket(websocket: WebSocket):
    """
    Full-duplex conversational live assistant WebSocket:
    - Maintains session conversation context.
    - Streams prosodic neural audio chunks (`audio_chunk`) with low first-chunk latency.
    - Supports immediate barge-in interruption (`{ type: "interrupt" }`).
    - Emits structured `secure_command` objects for frontend SecureCommandExecutor.
    """
    await websocket.accept()
    session = LiveConversationSession()
    active_stream_task: Optional[asyncio.Task] = None

    async def cancel_active_stream():
        nonlocal active_stream_task
        if active_stream_task and not active_stream_task.done():
            active_stream_task.cancel()
            try:
                await active_stream_task
            except asyncio.CancelledError:
                pass
            except Exception:
                pass
        active_stream_task = None

    async def stream_reply(turn_id: int, reply: str, rate_override: Optional[float]):
        chunks = split_prosodic_chunks(reply)
        total = len(chunks)
        rate = rate_override if rate_override is not None else session.rate
        for idx, chunk_text in enumerate(chunks):
            audio_bytes = await synthesize_neural_bytes(
                text=chunk_text,
                lang=session.lang,
                rate=rate,
                voice=session.voice_id,
            )
            await websocket.send_json(
                {
                    "type": "audio_chunk",
                    "turn_id": turn_id,
                    "seq": idx,
                    "total": total,
                    "text": chunk_text,
                    "lang": session.lang,
                    "audio_base64": base64.b64encode(audio_bytes).decode("ascii") if audio_bytes else "",
                }
            )
        await websocket.send_json({"type": "turn_complete", "turn_id": turn_id})

    turn_counter = 0
    try:
        await websocket.send_json({"type": "session_ready", "mode": "neural_live_ws"})
        while True:
            msg = await websocket.receive_json()
            msg_type = msg.get("type")

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            if msg_type == "context":
                session.update_state(msg)
                continue

            if msg_type == "interrupt":
                await cancel_active_stream()
                await websocket.send_json({"type": "interrupted"})
                continue

            if msg_type == "user_transcript":
                await cancel_active_stream()
                if msg.get("lang") in ("en", "am"):
                    session.lang = msg["lang"]
                transcript = str(msg.get("text") or "").strip()
                result = session.process_turn(transcript)
                turn_counter += 1
                current_turn = turn_counter

                await websocket.send_json(
                    {
                        "type": "assistant_turn",
                        "turn_id": current_turn,
                        "reply": result["reply"],
                        "lang": session.lang,
                        "detected_language": result.get("detected_language"),
                        "secure_command": result["secure_command"],
                    }
                )

                if result["reply"]:
                    active_stream_task = asyncio.create_task(
                        stream_reply(current_turn, result["reply"], result.get("rate_override"))
                    )
                else:
                    await websocket.send_json({"type": "turn_complete", "turn_id": current_turn})

    except WebSocketDisconnect:
        await cancel_active_stream()
    except Exception:
        await cancel_active_stream()
