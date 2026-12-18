from collections import OrderedDict
import re
from typing import Any, Optional

import edge_tts

NEURAL_VOICES = {
    "am": [
        {"id": "am-ET-MekdesNeural", "label": "Mekdes (Amharic Natural - Female)", "gender": "Female"},
        {"id": "am-ET-AmehaNeural", "label": "Ameha (Amharic Natural - Male)", "gender": "Male"},
    ],
    "en": [
        {"id": "en-US-EmmaMultilingualNeural", "label": "Emma (Conversational AI - Female)", "gender": "Female"},
        {"id": "en-US-AvaMultilingualNeural", "label": "Ava (Conversational AI - Female)", "gender": "Female"},
        {"id": "en-US-AndrewMultilingualNeural", "label": "Andrew (Conversational AI - Male)", "gender": "Male"},
        {"id": "en-US-AriaNeural", "label": "Aria (Studio - Female)", "gender": "Female"},
    ],
}

DEFAULT_VOICE = {
    "am": "am-ET-MekdesNeural",
    "en": "en-US-EmmaMultilingualNeural",
}

ALLOWED_VOICES = {v["id"] for group in NEURAL_VOICES.values() for v in group}

# Transient in-memory LRU cache (never persisted to disk)
_AUDIO_CACHE: OrderedDict[tuple[str, str, str], bytes] = OrderedDict()
_MAX_CACHE_ITEMS = 96


def rate_to_edge_str(rate: float) -> str:
    pct = int(round((rate - 1.0) * 100))
    pct = max(-50, min(100, pct))
    return f"+{pct}%" if pct >= 0 else f"{pct}%"


def prepare_english_speech_text(text: str) -> str:
    """Normalize brand names, Ethiopian proper nouns, shortcuts, and separators for natural English speech."""
    replacements = [
        ("HandExam AI", "Hand Exam A I"),
        ("HandExam", "Hand Exam"),
        ("Addis Hiwot School", "Ad-dis Hee-wot School"),
        ("Addis Hiwot", "Ad-dis Hee-wot"),
        ("Addis Ababa", "Ad-dis A-ba-ba"),
        ("Alt+V", "Alt plus V"),
        ("Alt + V", "Alt plus V"),
        ("Ctrl+Space", "Control plus Space"),
        ("am-ET", "Amharic"),
        ("en-US", "English"),
        ("MCQ", "multiple choice"),
    ]
    cleaned = text
    for src, dst in replacements:
        cleaned = re.sub(re.escape(src), dst, cleaned, flags=re.IGNORECASE)
    cleaned = cleaned.replace(" | ", ". ")
    cleaned = cleaned.replace(" / ", " or ")
    cleaned = cleaned.replace("—", ", ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def prepare_amharic_speech_text(text: str) -> str:
    """Normalize mixed English tokens, Ethiopian proper nouns, punctuation, and symbols for fluent Amharic speech."""
    replacements = [
        ("HandExam AI", "ሃንድ ኤግዛም"),
        ("HandExam", "ሃንድ ኤግዛም"),
        ("Addis Hiwot School", "አዲስ ህይወት ትምህርት ቤት"),
        ("Addis Hiwot", "አዲስ ህይወት"),
        ("ሕይወት", "ህይወት"),
        ("12ኛ", "አሥራ ሁለተኛ"),
        ("Alt+V", "አልት ቪ"),
        ("Alt + V", "አልት ቪ"),
        ("Ctrl+Space", "ኮንትሮል ስፔስ"),
        ("am-ET", "አማርኛ"),
        ("en-US", "እንግሊዝኛ"),
        ("Enter", "ኢንተር"),
        ("Escape", "ኢስኬፕ"),
        ("Esc", "ኢስኬፕ"),
        ("Backspace", "ባክስፔስ"),
        ("Earcons", "የድምጽ ማረጋገጫ ቃናዎች"),
        ("AI", "ኤአይ"),
    ]
    cleaned = text
    for src, dst in replacements:
        cleaned = re.sub(re.escape(src), dst, cleaned, flags=re.IGNORECASE)

    # Pronounce standalone MCQ letters and shortcut keys smoothly in Amharic
    cleaned = re.sub(r"\bA\b", "ኤ", cleaned)
    cleaned = re.sub(r"\bB\b", "ቢ", cleaned)
    cleaned = re.sub(r"\bC\b", "ሲ", cleaned)
    cleaned = re.sub(r"\bD\b", "ዲ", cleaned)
    cleaned = re.sub(r"\bR\b", "አር", cleaned)
    cleaned = re.sub(r"\bT\b", "ቲ", cleaned)
    cleaned = re.sub(r"\bN\b", "ኤን", cleaned)
    cleaned = re.sub(r"\bP\b", "ፒ", cleaned)
    cleaned = re.sub(r"\bS\b", "ኤስ", cleaned)
    cleaned = re.sub(r"(\d+)\s*%", r"\1 በመቶ", cleaned)

    # Replace stiff UI separators and colon pauses with natural Amharic phrasing pauses
    cleaned = cleaned.replace(" | ", "። ")
    cleaned = cleaned.replace(" / ", " ወይም ")
    cleaned = cleaned.replace("—", "፣ ")
    cleaned = cleaned.replace("፡ ", "፣ ")
    cleaned = cleaned.replace(": ", "፣ ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def split_prosodic_chunks(text: str) -> list[str]:
    """Keep short/medium replies intact for natural cross-sentence intonation; split only long passages."""
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return []
    if len(clean) <= 220:
        return [clean]
    parts = re.split(r"(?<=[.!?።])\s+", clean)
    chunks: list[str] = []
    for part in parts:
        p = part.strip()
        if not p:
            continue
        if chunks and len(chunks[-1]) + len(p) < 180:
            chunks[-1] = f"{chunks[-1]} {p}"
        else:
            chunks.append(p)
    return chunks or [clean]


async def synthesize_neural_bytes(
    text: str,
    lang: str = "en",
    rate: float = 1.0,
    voice: Optional[str] = None,
) -> bytes:
    """Synthesize pure un-warped neural MP3 audio bytes in memory via Edge TTS."""
    resolved_lang = "am" if lang == "am" else "en"
    resolved_voice = voice if voice in ALLOWED_VOICES else DEFAULT_VOICE[resolved_lang]
    spoken_text = (
        prepare_amharic_speech_text(text)
        if resolved_lang == "am"
        else prepare_english_speech_text(text)
    )
    if not spoken_text:
        return b""

    # Avoid DSP rate/pitch warping at 1.0x so neural Amharic & English voices stay completely natural
    rate_str = "+0%" if abs(rate - 1.0) < 0.05 else rate_to_edge_str(rate)
    cache_key = (spoken_text, resolved_voice, rate_str)

    cached = _AUDIO_CACHE.get(cache_key)
    if cached is not None:
        _AUDIO_CACHE.move_to_end(cache_key)
        return cached

    comm_kwargs: dict[str, Any] = {"voice": resolved_voice}
    if rate_str != "+0%":
        comm_kwargs["rate"] = rate_str
    comm = edge_tts.Communicate(spoken_text, **comm_kwargs)
    parts: list[bytes] = []
    async for chunk in comm.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            parts.append(chunk["data"])
    audio_bytes = b"".join(parts)

    if audio_bytes:
        _AUDIO_CACHE[cache_key] = audio_bytes
        if len(_AUDIO_CACHE) > _MAX_CACHE_ITEMS:
            _AUDIO_CACHE.popitem(last=False)

    return audio_bytes


async def stream_neural_audio(
    text: str,
    lang: str = "en",
    rate: float = 1.0,
    voice: Optional[str] = None,
):
    """Async generator streaming pure neural MP3 audio chunks for low-latency playback."""
    resolved_lang = "am" if lang == "am" else "en"
    resolved_voice = voice if voice in ALLOWED_VOICES else DEFAULT_VOICE[resolved_lang]
    spoken_text = (
        prepare_amharic_speech_text(text)
        if resolved_lang == "am"
        else prepare_english_speech_text(text)
    )
    if not spoken_text:
        return

    rate_str = "+0%" if abs(rate - 1.0) < 0.05 else rate_to_edge_str(rate)
    cache_key = (spoken_text, resolved_voice, rate_str)

    cached = _AUDIO_CACHE.get(cache_key)
    if cached is not None:
        _AUDIO_CACHE.move_to_end(cache_key)
        yield cached
        return

    comm_kwargs: dict[str, Any] = {"voice": resolved_voice}
    if rate_str != "+0%":
        comm_kwargs["rate"] = rate_str
    comm = edge_tts.Communicate(spoken_text, **comm_kwargs)
    collected: list[bytes] = []
    async for chunk in comm.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            data = chunk["data"]
            collected.append(data)
            yield data

    if collected:
        _AUDIO_CACHE[cache_key] = b"".join(collected)
        if len(_AUDIO_CACHE) > _MAX_CACHE_ITEMS:
            _AUDIO_CACHE.popitem(last=False)


async def prewarm_welcome_cache():
    """Warm up EN and AM welcome audio in memory on startup so first speech is instant."""
    warmup_items = [
        (
            "en",
            "Hello! Welcome to HandExam AI. I'm here to help you. What would you like to do today?",
        ),
        (
            "am",
            "ሰላም! ወደ HandExam AI እንኳን በደህና መጡ። እንዴት ልርዳዎት?",
        ),
    ]
    for w_lang, w_text in warmup_items:
        try:
            await synthesize_neural_bytes(w_text, lang=w_lang, rate=1.0)
        except Exception:
            pass


class LiveConversationSession:
    """
    Stateful conversational AI session for HandExam AI.
    Produces natural spoken replies plus structured `secure_command` proposals;
    never mutates exam state or bypasses security/confirmation rules directly.
    """

    def __init__(self):
        self.context: str = "landing"
        self.lang: str = "en"
        self.voice_id: Optional[str] = None
        self.rate: float = 1.0
        self.available_exams: list[str] = []
        self.question: Optional[dict[str, Any]] = None
        self.pending_confirmation: Optional[str] = None
        self.history: list[dict[str, str]] = []

    def update_state(self, data: dict[str, Any]):
        if data.get("context"):
            self.context = str(data["context"])
        if data.get("lang") in ("en", "am"):
            self.lang = data["lang"]
        if data.get("voice_id") in ALLOWED_VOICES:
            self.voice_id = data["voice_id"]
        if isinstance(data.get("rate"), (int, float)):
            self.rate = max(0.5, min(2.0, float(data["rate"])))
        if isinstance(data.get("available_exams"), list):
            self.available_exams = [str(x) for x in data["available_exams"] if x]
        if "question" in data:
            self.question = data["question"]
        if "pending_confirmation" in data:
            self.pending_confirmation = data["pending_confirmation"]

    def _record(self, role: str, text: str):
        self.history.append({"role": role, "text": text})
        if len(self.history) > 12:
            self.history = self.history[-12:]

    def process_turn(self, transcript: str) -> dict[str, Any]:
        raw = transcript.strip()
        if not raw:
            return {"reply": "", "secure_command": None, "rate_override": None}

        self._record("student", raw)
        normalized = re.sub(r"['’]", "", raw)
        normalized = re.sub(r"[.!?,;:\"“”፡።፣]", " ", normalized)
        normalized = re.sub(r"\s+", " ", normalized).strip()
        lower = normalized.lower()

        # Auto-detect Amharic (Ge'ez script) when spoken naturally
        has_geez = bool(re.search(r"[\u1200-\u137F]", raw))
        auto_switched_lang: Optional[str] = None
        if has_geez and self.lang != "am":
            self.lang = "am"
            auto_switched_lang = "am"
        is_am = self.lang == "am"

        def _with_lang(res: dict[str, Any]) -> dict[str, Any]:
            if auto_switched_lang:
                res["detected_language"] = auto_switched_lang
            return res

        # 1. Explicit language switch
        if any(p in lower for p in ["switch to amharic", "speak amharic", "change to amharic"]) or (
            "አማርኛ" in raw and any(w in raw for w in ["ቀይር", "አውራ", "ናገር", "ቋንቋ"])
        ) or raw.strip() == "አማርኛ":
            self.lang = "am"
            reply = "እሺ፣ ከአሁን ጀምሮ በአማርኛ እናወራለን። እንዴት ልረዳዎት?"
            self._record("assistant", reply)
            return _with_lang({
                "reply": reply,
                "secure_command": {"intent": "CHANGE_LANGUAGE", "params": {"lang": "am"}},
                "rate_override": None,
            })
        if any(p in lower for p in ["switch to english", "speak english", "change to english"]) or (
            "እንግሊዝኛ" in raw and any(w in raw for w in ["ቀይር", "አውራ", "ናገር", "ቋንቋ"])
        ) or raw.strip() == "እንግሊዝኛ":
            self.lang = "en"
            reply = "Sure, I've switched to English. How can I help you?"
            self._record("assistant", reply)
            return _with_lang({
                "reply": reply,
                "secure_command": {"intent": "CHANGE_LANGUAGE", "params": {"lang": "en"}},
                "rate_override": None,
            })

        # 2. Active examination / practice mode conversation + strict security boundary
        if self.context in ("exam_mode", "practice"):
            # Clarify / didn't understand option X -> re-read slowly, NEVER explain/hint answer
            m_opt_clarify = re.search(
                r"(?:didnt understand|did not understand|dont understand|do not understand|explain|clarify|what is|what was|what did|read|repeat|hear)\s+(?:option\s+)?([abcd])\b",
                lower,
            )
            m_am_opt_clarify = re.search(
                r"(?:ምርጫ|አማራጭ)\s*([ሀለሐመabcd])\s*(?:ን|ም)?\s*(?:አልገባኝም|አልተረዳሁትም|ምን ይላል|ድገም|አንብብ|በዝግታ)",
                normalized,
                re.IGNORECASE,
            )
            if m_opt_clarify or m_am_opt_clarify:
                raw_opt = (m_opt_clarify or m_am_opt_clarify).group(1)
                opt_key = {"ሀ": "A", "ለ": "B", "ሐ": "C", "መ": "D"}.get(raw_opt, raw_opt.upper())
                opt_text = self._find_option_text(opt_key)
                if opt_text:
                    if is_am:
                        reply = (
                            f"ምርጫ {opt_key}ን በዝግታ ልድገምልዎ። ምርጫ {opt_key}፡ {opt_text}። "
                            "በፈተና ወቅት መልሱን ላብራራ ወይም ፍንጭ ልሰጥ አልችልም፣ ነገር ግን ጥያቄውን ወይም ማንኛውንም ምርጫ ደጋግሜ ማንበብ እችላለሁ።"
                        )
                    else:
                        reply = (
                            f"Let me read option {opt_key} slowly for you. Option {opt_key}: {opt_text}. "
                            "During an active examination, I cannot explain or give hints about answers, though I can re-read any part whenever you'd like."
                        )
                else:
                    reply = (
                        f"በዚህ ጥያቄ ውስጥ ምርጫ {opt_key} አልተገኘም።"
                        if is_am
                        else f"I couldn't find option {opt_key} on this question."
                    )
                self._record("assistant", reply)
                return _with_lang({
                    "reply": reply,
                    "secure_command": None,
                    "rate_override": max(0.85, self.rate - 0.1),
                })

            # Reject hints / cheating requests
            if any(
                p in lower
                for p in [
                    "what is the answer",
                    "which one is right",
                    "tell me the answer",
                    "help me answer",
                    "give me a hint",
                    "solve this",
                ]
            ) or any(p in normalized for p in ["መልሱ የቱ ነው", "ትክክለኛው መልስ", "ፍንጭ ስጠኝ", "መልሱን ንገረኝ"]):
                reply = (
                    "በፈተና ወቅት መልስ መስጠት ወይም ፍንጭ መስጠት አይፈቀድም። ጥያቄውን ወይም አማራጮቹን እንደገና ላንብብልዎ?"
                    if is_am
                    else "I can't help with answers or give hints during an active examination. Would you like me to read the question or options again?"
                )
                self._record("assistant", reply)
                return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

            # Reject ambiguous option selections
            if (
                re.search(r"\b(or|maybe|probably|not sure|guess)\b", lower)
                and re.search(r"\b(option|[abcd])\b", lower)
            ) or any(p in normalized for p in ["ወይም", "ምናልባት", "እርግጠኛ አይደለሁም"]):
                reply = (
                    "ምርጫዎ ግልጽ አይደለም። እባክዎ የሚፈልጉትን አንድ አማራጭ በግልጽ ይናገሩ።"
                    if is_am
                    else "That sounded uncertain, so I didn't select anything. Please tell me clearly which single option, A, B, C, or D, you'd like to select."
                )
                self._record("assistant", reply)
                return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

            # Option selection -> propose via secure command layer (confirmation required)
            opt_match = self._match_single_option(normalized, raw)
            if opt_match:
                self._record("assistant", "")
                return _with_lang({
                    "reply": "",
                    "secure_command": {
                        "intent": "SELECT_OPTION",
                        "params": {"option": opt_match},
                        "requires_confirmation": True,
                    },
                    "rate_override": None,
                })

            # Confirmation / Cancellation
            if self._is_affirmative(lower, raw):
                return _with_lang({
                    "reply": "",
                    "secure_command": {"intent": "CONFIRM_ACTION"},
                    "rate_override": None,
                })
            if self._is_negative(lower, raw):
                return _with_lang({
                    "reply": "",
                    "secure_command": {"intent": "CANCEL_ACTION"},
                    "rate_override": None,
                })

            # Submit examination
            if any(p in lower for p in ["submit", "finish exam", "finish the exam", "turn in", "done with the exam"]) or any(
                p in normalized for p in ["ፈተና ላክ", "ፈተናዬን ላክ", "ፈተናውን ላክ", "ፈተናውን አስረክብ", "ጨርሻለሁ"]
            ):
                return _with_lang({
                    "reply": "",
                    "secure_command": {
                        "intent": "SUBMIT_EXAM",
                        "requires_confirmation": True,
                    },
                    "rate_override": None,
                })

            # Navigation & reading (supports natural Ethiopian Amharic phrasing)
            if any(p in lower for p in ["next question", "move to the next", "next one", "go forward", "move on"]) or any(
                p in normalized for p in ["ቀጣይ", "ቀጣዩን", "ወደ ቀጣዩ", "ቀጥሎ ያለውን"]
            ):
                return _with_lang({"reply": "", "secure_command": {"intent": "NAV_NEXT"}, "rate_override": None})
            if any(p in lower for p in ["previous question", "last question", "go back a question", "previous one"]) or any(
                p in normalized for p in ["ያለፈ", "የቀድሞ", "ወደ ኋላ"]
            ):
                return _with_lang({"reply": "", "secure_command": {"intent": "NAV_PREV"}, "rate_override": None})
            if any(p in lower for p in ["repeat options", "read the options", "what are the options", "hear the options"]) or any(
                p in normalized for p in ["አማራጮች", "ምርጫዎች", "አማራጮቹን", "ምርጫዎቹን"]
            ):
                return _with_lang({"reply": "", "secure_command": {"intent": "REPEAT_OPTIONS"}, "rate_override": None})
            if any(p in lower for p in ["repeat the question", "read the question", "say the question again", "repeat question", "hear the question"]) or any(
                p in normalized for p in ["ጥያቄውን እንደገና", "ጥያቄውን ድገም", "ጥያቄውን አንብብ", "እንደገና አንብብ", "ጥያቄውን"]
            ):
                return _with_lang({"reply": "", "secure_command": {"intent": "NAV_REPEAT"}, "rate_override": None})
            if any(p in lower for p in ["how much time", "time left", "remaining time", "minutes left"]) or any(
                p in normalized for p in ["ሰዓት", "ደቂቃ", "ጊዜ"]
            ):
                return _with_lang({"reply": "", "secure_command": {"intent": "CHECK_TIME"}, "rate_override": None})
            if any(p in lower for p in ["instructions", "what can i say", "help me", "help"]) or any(
                p in normalized for p in ["እርዳታ", "እርዳኝ", "መመሪያ"]
            ):
                reply = (
                    "በፈተና ወቅት ጥያቄውን ድገም፣ አማራጮቹን አንብብ፣ ምርጫ ሀ እስከ መ ምረጥ፣ አረጋግጥ፣ ቀጣዩን ጥያቄ አሳየኝ ወይም ፈተናዬን ላክ ማለት ይችላሉ።"
                    if is_am
                    else "You can say repeat the question, read options, select option A through D, confirm answer, move to the next question, check remaining time, or submit examination."
                )
                self._record("assistant", reply)
                return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

        # 3. Outside exam mode: natural conversational navigation & assistance
        if self.pending_confirmation:
            if self._is_affirmative(lower, raw):
                return _with_lang({
                    "reply": "",
                    "secure_command": {"intent": "CONFIRM_ACTION"},
                    "rate_override": None,
                })
            if self._is_negative(lower, raw):
                return _with_lang({
                    "reply": "",
                    "secure_command": {"intent": "CANCEL_ACTION"},
                    "rate_override": None,
                })

        # Match specific exam by subject/title before generic start-exam when on dashboard or exam_select
        if self.context in ("dashboard", "exam_select") and self.available_exams:
            stop_words = {"mock", "exam", "examination", "test", "quiz", "assessment", "general"}
            for title in self.available_exams:
                cleaned = re.sub(r"[^\w\u1200-\u137F]+", " ", title.lower())
                words = [w for w in cleaned.split() if len(w) >= 4 and w not in stop_words]
                if title.lower() in lower or any(w in lower for w in words):
                    return _with_lang({
                        "reply": "",
                        "secure_command": {
                            "intent": "SELECT_EXAM_BY_NAME",
                            "params": {"exam_title": title},
                            "requires_confirmation": True,
                        },
                        "rate_override": None,
                    })

        if any(
            p in lower
            for p in [
                "exam instructions",
                "read the exam instructions",
                "read exam instructions",
                "read instructions",
            ]
        ) or any(p in normalized for p in ["የፈተና መመሪያ", "መመሪያውን አንብብ"]):
            return _with_lang({
                "reply": "",
                "secure_command": {"intent": "READ_INSTRUCTIONS"},
                "rate_override": None,
            })

        if any(
            p in lower
            for p in [
                "what exams",
                "what examinations",
                "available exams",
                "available examinations",
                "open my exams",
                "open exams",
                "my exams",
                "list exams",
                "which exams",
                "show my exams",
            ]
        ) or any(p in normalized for p in ["ያሉ ፈተናዎች", "ምን ፈተናዎች", "ፈተናዎች አሉ", "ፈተናዎቼን አሳየኝ", "ፈተናዎቼን ክፈት"]):
            if self.context != "dashboard" and self.available_exams:
                joined = ", ".join(self.available_exams)
                reply = (
                    f"ዝግጁ የሆኑ ፈተናዎች፡ {joined}። የትኛውን መውሰድ ይፈልጋሉ?"
                    if is_am
                    else f"Your available examinations are: {joined}. Which one would you like to take?"
                )
                self._record("assistant", reply)
                return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})
            return _with_lang({
                "reply": "",
                "secure_command": {"intent": "LIST_EXAMS"},
                "rate_override": None,
            })

        if any(
            p in lower
            for p in [
                "take my exam",
                "take an exam",
                "start exam",
                "start examination",
                "begin exam",
                "open exam",
                "ready for my exam",
                "want to take",
            ]
        ) or any(
            p in normalized
            for p in [
                "ፈተናዬን መጀመር",
                "ፈተና መጀመር",
                "ፈተና ጀምር",
                "ፈተና መውሰድ",
                "ፈተና ልጀምር",
                "ፈተናዬን አስጀም",
                "ፈተና ውሰድ",
            ]
        ):
            return _with_lang({
                "reply": "",
                "secure_command": {"intent": "START_EXAM", "requires_confirmation": True},
                "rate_override": None,
            })

        if any(p in lower for p in ["practice", "try a sample", "warm up"]) or any(
            p in normalized for p in ["ልምምድ", "ልለማመድ"]
        ):
            return _with_lang({
                "reply": "",
                "secure_command": {"intent": "PRACTICE", "requires_confirmation": True},
                "rate_override": None,
            })

        if any(p in lower for p in ["sign in", "log in", "login"]) or any(p in normalized for p in ["ግባ", "መግባት"]):
            return _with_lang({"reply": "", "secure_command": {"intent": "SIGN_IN"}, "rate_override": None})

        if any(p in lower for p in ["register", "create account", "sign up"]) or "ተመዝገብ" in normalized:
            return _with_lang({"reply": "", "secure_command": {"intent": "REGISTER"}, "rate_override": None})

        if any(p in lower for p in ["exam history", "my exam history", "result", "score", "grade"]) or any(
            p in normalized for p in ["ውጤት", "የፈተና ታሪክ"]
        ):
            return _with_lang({"reply": "", "secure_command": {"intent": "VIEW_RESULTS"}, "rate_override": None})

        if any(p in lower for p in ["go back", "previous page", "back"]) or "ተመለስ" in normalized:
            return _with_lang({"reply": "", "secure_command": {"intent": "GO_BACK"}, "rate_override": None})

        if any(p in lower for p in ["exit", "stop listening", "goodbye", "bye"]) or "ውጣ" in normalized:
            return _with_lang({
                "reply": "",
                "secure_command": {"intent": "EXIT_APP", "requires_confirmation": True},
                "rate_override": None,
            })

        if any(p in lower for p in ["repeat", "say that again"]) or "ድገም" in normalized:
            return _with_lang({"reply": "", "secure_command": {"intent": "REPEAT_LAST"}, "rate_override": None})

        if any(p in lower for p in ["instruction", "how does this work", "how to use"]) or "መመሪያ" in normalized:
            reply = (
                "ሃንድ ኤግዛም በድምጽ፣ በቁልፍ ሰሌዳ እና በእጅ ምልክት ፈተናዎችን በራስዎ እንዲወስዱ ይረዳዎታል። ፈተና ለመጀመር «ፈተናዬን መጀመር እፈልጋለሁ» ይበሉ፣ ወይም ለልምምድ «ልምምድ» ይበሉ።"
                if is_am
                else "You can talk to me naturally anytime without pressing buttons. Say I want to take my exam to open your examinations, Practice to try a sample test, or Ask for help whenever you need a reminder."
            )
            self._record("assistant", reply)
            return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

        if any(p in lower for p in ["help", "what can you do", "hello", "hi", "hey"]) or any(
            p in normalized for p in ["እርዳታ", "እርዳኝ", "ሰላም", "እንደምን", "ጤና ይስጥልኝ"]
        ):
            reply = (
                "ሰላም! እንኳን ደህና መጡ። ፈተናዎን ለመጀመር «ፈተናዬን መጀመር እፈልጋለሁ»፣ ለልምምድ «ልምምድ» ወይም መመሪያ ለመስማት «መመሪያ አንብብልኝ» ማለት ይችላሉ።"
                if is_am
                else "I'm right here with you. You can say I want to take my exam, Practice, What examinations are available, or Hear instructions."
            )
            self._record("assistant", reply)
            return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

        reply = (
            "ይቅርታ፣ ያሉትን በግልጽ አልሰማሁትም። እባክዎ ፈተናዬን መጀመር እፈልጋለሁ፣ ልምምድ ወይም እርዳታ እፈልጋለሁ በማለት ይድገሙ።"
            if is_am
            else "I didn't quite catch what you'd like to do. You can say I want to take my exam, Practice, Hear instructions, or Help."
        )
        self._record("assistant", reply)
        return _with_lang({"reply": reply, "secure_command": None, "rate_override": None})

    def _find_option_text(self, key: str) -> Optional[str]:
        if not self.question:
            return None
        for opt in self.question.get("options") or []:
            if str(opt.get("key", "")).upper() == key:
                return str(opt.get("text", ""))
        return None

    def _match_single_option(self, normalized: str, raw: str) -> Optional[str]:
        patterns = [
            ("A", r"^(?:please\s+)?(?:i\s+want\s+to\s+|let\s+me\s+)?(?:select|choose|pick|answer|go\s+with)?\s*(?:option\s+)?a$|\b(?:select|choose|pick|go\s+with)\s+option\s+a\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ሀ|አንድ|a)(?:\s+ነው)?|\bሀ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)"),
            ("B", r"^(?:please\s+)?(?:i\s+want\s+to\s+|let\s+me\s+)?(?:select|choose|pick|answer|go\s+with)?\s*(?:option\s+)?b$|\b(?:select|choose|pick|go\s+with)\s+option\s+b\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ለ|ሁለት|b)(?:\s+ነው)?|\bለ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)"),
            ("C", r"^(?:please\s+)?(?:i\s+want\s+to\s+|let\s+me\s+)?(?:select|choose|pick|answer|go\s+with)?\s*(?:option\s+)?c$|\b(?:select|choose|pick|go\s+with)\s+option\s+c\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:ሐ|ሶስት|ሦስት|c)(?:\s+ነው)?|\bሐ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)"),
            ("D", r"^(?:please\s+)?(?:i\s+want\s+to\s+|let\s+me\s+)?(?:select|choose|pick|answer|go\s+with)?\s*(?:option\s+)?d$|\b(?:select|choose|pick|go\s+with)\s+option\s+d\b|(?:ምርጫ|አማራጭ|መልሴ)\s*(?:መ|አራት|d)(?:\s+ነው)?|\bመ(?:ን)?\s*(?:ምረጥ|ይምረጡ|ነው)"),
        ]
        matches = [k for k, pat in patterns if re.search(pat, normalized, re.IGNORECASE) or re.search(pat, raw, re.IGNORECASE)]
        return matches[0] if len(matches) == 1 else None

    def _is_affirmative(self, lower: str, raw: str) -> bool:
        return any(
            p in lower for p in ["yes", "yeah", "yep", "confirm", "continue", "proceed", "sure", "okay", "ok", "save it", "go ahead"]
        ) or any(p in raw for p in ["አዎ", "እሺ", "አረጋግጥ"])

    def _is_negative(self, lower: str, raw: str) -> bool:
        return any(
            p in lower for p in ["no", "nope", "cancel", "clear", "don't", "do not", "never mind"]
        ) or any(p in raw for p in ["አይ", "ሰርዝ", "ተው"])
