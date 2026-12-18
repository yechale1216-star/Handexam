import base64
import math
from pathlib import Path
from typing import Any, Optional

import cv2
import numpy as np

try:
    import mediapipe as mp
except ImportError:  # pragma: no cover
    mp = None


# Default configurable gesture vocabulary mapping canonical gesture -> exam action
# Answer selection gestures and navigation gestures are strictly separated.
DEFAULT_VOCABULARY: dict[str, str] = {
    "one_finger": "SELECT_A",
    "two_fingers": "SELECT_B",
    "three_fingers": "SELECT_C",
    "four_fingers": "SELECT_D",
    "open_palm": "CONFIRM",
    "fist": "CANCEL",
    "thumbs_up": "NAV_NEXT",
    "thumb_index_l": "NAV_PREV",
    "pinky_up": "NAV_REPEAT",
}

GESTURE_CATALOG: list[dict[str, str]] = [
    {
        "id": "one_finger",
        "label_en": "One Finger Raised (Index)",
        "label_am": "አንድ ጣት (ጠቋሚ ጣት)",
        "description_en": "Raise only your index finger clearly toward the camera.",
        "description_am": "ጠቋሚ ጣትዎን ብቻ ወደ ካሜራው አቅጣጫ ያንሱ።",
        "default_action": "SELECT_A",
    },
    {
        "id": "two_fingers",
        "label_en": "Two Fingers Raised (Peace / Victory)",
        "label_am": "ሁለት ጣቶች",
        "description_en": "Raise your index and middle fingers together.",
        "description_am": "ጠቋሚ እና መካከለኛ ጣቶችዎን በአንድ ላይ ያንሱ።",
        "default_action": "SELECT_B",
    },
    {
        "id": "three_fingers",
        "label_en": "Three Fingers Raised",
        "label_am": "ሦስት ጣቶች",
        "description_en": "Raise your index, middle, and ring fingers.",
        "description_am": "ጠቋሚ፣ መካከለኛ እና የቀለበት ጣቶችዎን ያንሱ።",
        "default_action": "SELECT_C",
    },
    {
        "id": "four_fingers",
        "label_en": "Four Fingers Raised (Thumb Folded)",
        "label_am": "አራት ጣቶች",
        "description_en": "Raise four fingers while folding your thumb across your palm.",
        "description_am": "አውራ ጣትዎን አጠፍተው አራት ጣቶችዎን ያንሱ።",
        "default_action": "SELECT_D",
    },
    {
        "id": "open_palm",
        "label_en": "Open Palm (All Five Fingers)",
        "label_am": "ክፍት መዳፍ (አምስት ጣቶች)",
        "description_en": "Open all five fingers flat facing the camera to confirm.",
        "description_am": "ምርጫዎን ለማረጋገጥ አምስቱንም ጣቶች በግልጽ ይክፈቱ።",
        "default_action": "CONFIRM",
    },
    {
        "id": "fist",
        "label_en": "Closed Fist",
        "label_am": "የተጨበጠ ቡጢ",
        "description_en": "Close all fingers into a gentle fist to cancel or change selection.",
        "description_am": "ምርጫዎን ለመሰረዝ ወይም ለመቀየር ጣቶችዎን ይጨብጡ።",
        "default_action": "CANCEL",
    },
    {
        "id": "thumbs_up",
        "label_en": "Thumb Extended Only",
        "label_am": "አውራ ጣት ብቻ",
        "description_en": "Extend only your thumb while folding the other four fingers.",
        "description_am": "ሌሎቹን አራት ጣቶች አጠፍተው አውራ ጣትዎን ብቻ ያውጡ።",
        "default_action": "CUSTOM",
    },
    {
        "id": "pinky_up",
        "label_en": "Pinky Finger Extended Only",
        "label_am": "ትንሽ ጣት ብቻ",
        "description_en": "Extend only your little finger while closing the others.",
        "description_am": "ሌሎቹን አጠፍተው ትንሹን ጣትዎን ብቻ ያንሱ።",
        "default_action": "CUSTOM",
    },
    {
        "id": "thumb_index_l",
        "label_en": "Thumb and Index (L-Shape)",
        "label_am": "አውራ እና ጠቋሚ ጣት (L)",
        "description_en": "Extend your thumb and index finger in an L shape.",
        "description_am": "አውራ እና ጠቋሚ ጣትዎን በL ቅርፅ ያውጡ።",
        "default_action": "CUSTOM",
    },
    {
        "id": "ok_pinch",
        "label_en": "Pinch (Thumb and Index Touching)",
        "label_am": "አውራ እና ጠቋሚ ጣት ማገናኘት",
        "description_en": "Touch your thumb tip and index tip together with other fingers raised.",
        "description_am": "የአውራ እና የጠቋሚ ጣት ጫፎችን ያገናኙ።",
        "default_action": "CUSTOM",
    },
]

GESTURE_LABELS_AM: dict[str, str] = {item["id"]: item["label_am"] for item in GESTURE_CATALOG}

_HAND_MODEL_PATH = Path(__file__).resolve().parent.parent.parent / "models" / "hand_landmarker.task"
_hands_instance = None
_landmarker_instance = None


def _get_mediapipe_detector():
    """Initialize MediaPipe Hands (Solutions API or Tasks API) lazily."""
    global _hands_instance, _landmarker_instance
    if mp is None:
        return None, "unavailable"

    if hasattr(mp, "solutions") and hasattr(mp.solutions, "hands"):
        if _hands_instance is None:
            _hands_instance = mp.solutions.hands.Hands(
                static_image_mode=True,
                max_num_hands=1,
                min_detection_confidence=0.55,
                min_tracking_confidence=0.55,
            )
        return _hands_instance, "mediapipe_solutions"

    # Fallback for MediaPipe >= 0.10.30 Tasks API if .task model is present
    if hasattr(mp, "tasks") and _HAND_MODEL_PATH.exists():
        if _landmarker_instance is None:
            base_opts = mp.tasks.BaseOptions(model_asset_path=str(_HAND_MODEL_PATH))
            opts = mp.tasks.vision.HandLandmarkerOptions(
                base_options=base_opts,
                num_hands=1,
                min_hand_detection_confidence=0.55,
            )
            _landmarker_instance = mp.tasks.vision.HandLandmarker.create_from_options(opts)
        return _landmarker_instance, "mediapipe_tasks"

    return None, "unavailable"


def _dist(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)


def _dist2d(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)


def normalize_landmarks(points: list[tuple[float, float, float]]) -> list[float]:
    """Convert 21 (x,y,z) hand landmarks into a translation- and scale-invariant 63-dim vector."""
    wrist = points[0]
    palm_scale = max(_dist(wrist, points[9]), 1e-4)
    vec: list[float] = []
    for x, y, z in points:
        vec.extend([
            round((x - wrist[0]) / palm_scale, 4),
            round((y - wrist[1]) / palm_scale, 4),
            round((z - wrist[2]) / palm_scale, 4),
        ])
    return vec


def compute_finger_extensions(points: list[tuple[float, float, float]]) -> tuple[dict[str, bool], dict[str, float]]:
    """
    Determine anatomical extension states and continuous openness scores [0..1]
    for thumb, index, middle, ring, pinky using wrist-relative ratios (rotation invariant).
    """
    wrist = points[0]
    palm_scale = max(_dist2d(wrist, points[9]), 1e-4)

    # For fingers 2..5 (index, middle, ring, pinky), compare tip-to-wrist vs PIP-to-wrist
    finger_defs = [
        ("index", 5, 6, 8),
        ("middle", 9, 10, 12),
        ("ring", 13, 14, 16),
        ("pinky", 17, 18, 20),
    ]
    states: dict[str, bool] = {}
    scores: dict[str, float] = {}

    for name, mcp_idx, pip_idx, tip_idx in finger_defs:
        tip_d = _dist2d(wrist, points[tip_idx])
        pip_d = _dist2d(wrist, points[pip_idx])
        mcp_d = _dist2d(wrist, points[mcp_idx])
        ratio = (tip_d - pip_d) / max(palm_scale, 1e-4)
        # Extended if tip is clearly farther from wrist than PIP and MCP
        is_ext = tip_d > pip_d * 1.07 and tip_d > mcp_d * 1.15
        states[name] = is_ext
        # Smooth score centered around threshold ratio ~ 0.12
        scores[name] = max(0.0, min(1.0, 0.5 + ratio * 1.8))

    # Thumb: compare distance from thumb tip (4) to pinky MCP (17) and index MCP (5)
    thumb_tip = points[4]
    thumb_ip = points[3]
    index_mcp = points[5]
    pinky_mcp = points[17]
    thumb_spread = _dist2d(thumb_tip, pinky_mcp) / palm_scale
    thumb_ip_spread = _dist2d(thumb_ip, pinky_mcp) / palm_scale
    thumb_from_index = _dist2d(thumb_tip, index_mcp) / palm_scale
    pinch_dist = _dist2d(thumb_tip, points[8]) / palm_scale

    thumb_ext = (thumb_spread > thumb_ip_spread * 1.08) and (thumb_from_index > 0.42)
    states["thumb"] = thumb_ext
    scores["thumb"] = max(0.0, min(1.0, (thumb_from_index - 0.25) * 1.6))
    scores["pinch_proximity"] = max(0.0, min(1.0, 1.0 - pinch_dist * 2.2))

    return states, scores


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if len(a) != len(b) or not a:
        return 0.0
    va = np.array(a, dtype=np.float32)
    vb = np.array(b, dtype=np.float32)
    na = float(np.linalg.norm(va))
    nb = float(np.linalg.norm(vb))
    if na < 1e-6 or nb < 1e-6:
        return 0.0
    return float(np.dot(va, vb) / (na * nb))


def compute_hand_position(points: list[tuple[float, float, float]]) -> dict[str, Any]:
    """Compute webcam positioning guidance (in normalized [0..1] camera space) for blind students."""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    cx = sum(xs) / len(xs)
    cy = sum(ys) / len(ys)
    palm_scale = _dist2d(points[0], points[9])

    # Video feed is mirrored visually (-scale-x-100), so raw camera x < 0.25 corresponds to user's right
    if palm_scale < 0.08:
        status = "too_far"
        guidance_en = "Hand detected, but too far. Move your hand closer to the camera."
        guidance_am = "እጅዎ ታይቷል ግን ርቋል። እጅዎን ወደ ካሜራው ትንሽ ያቅርቡ።"
    elif palm_scale > 0.42:
        status = "too_close"
        guidance_en = "Hand is too close to the camera. Move slightly back."
        guidance_am = "እጅዎ በጣም ቀርቧል። ትንሽ ወደ ኋላ ይመለሱ።"
    elif cx < 0.22:
        status = "off_center_right"
        guidance_en = "Hand is near the edge. Move slightly toward the center."
        guidance_am = "እጅዎ ከመሃል ወጥቷል። ወደ መሃል ያስተካክሉ።"
    elif cx > 0.78:
        status = "off_center_left"
        guidance_en = "Hand is near the edge. Move slightly toward the center."
        guidance_am = "እጅዎ ከመሃል ወጥቷል። ወደ መሃል ያስተካክሉ።"
    elif cy < 0.18:
        status = "too_high"
        guidance_en = "Hand is too high. Lower your hand slightly."
        guidance_am = "እጅዎ በጣም ከፍ ብሏል። ትንሽ ዝቅ ያድርጉ።"
    elif cy > 0.85:
        status = "too_low"
        guidance_en = "Hand is too low. Raise your hand slightly."
        guidance_am = "እጅዎ በጣም ዝቅ ብሏል። ትንሽ ከፍ ያድርጉ።"
    else:
        status = "centered"
        guidance_en = "Hand centered and clearly visible."
        guidance_am = "እጅዎ በትክክል መሃል ላይ ነው።"

    return {
        "status": status,
        "cx": round(cx, 3),
        "cy": round(cy, 3),
        "palm_scale": round(palm_scale, 3),
        "guidance_en": guidance_en,
        "guidance_am": guidance_am,
    }


def classify_landmarks(
    points: list[tuple[float, float, float]],
    vocabulary: Optional[dict[str, str]] = None,
    custom_templates: Optional[dict[str, list[float]]] = None,
    confidence_threshold: float = 0.72,
    engine_name: str = "mediapipe",
) -> dict[str, Any]:
    """Classify 21 hand landmarks into a canonical gesture and mapped exam action."""
    vocab = vocabulary or DEFAULT_VOCABULARY
    states, scores = compute_finger_extensions(points)
    norm_vec = normalize_landmarks(points)

    # Expected finger templates: (thumb, index, middle, ring, pinky)
    canonical_patterns: dict[str, tuple[bool, bool, bool, bool, bool]] = {
        "one_finger": (False, True, False, False, False),
        "two_fingers": (False, True, True, False, False),
        "three_fingers": (False, True, True, True, False),
        "four_fingers": (False, True, True, True, True),
        "open_palm": (True, True, True, True, True),
        "fist": (False, False, False, False, False),
        "thumbs_up": (True, False, False, False, False),
        "pinky_up": (False, False, False, False, True),
        "thumb_index_l": (True, True, False, False, False),
    }

    finger_keys = ["thumb", "index", "middle", "ring", "pinky"]
    gesture_scores: dict[str, float] = {}

    for gesture_name, pattern in canonical_patterns.items():
        # Match probability using continuous finger openness scores
        per_finger = []
        for idx, key in enumerate(finger_keys):
            s = scores[key]
            target_up = pattern[idx]
            per_finger.append(s if target_up else (1.0 - s))
        rule_conf = sum(per_finger) / len(per_finger)
        # Boost slightly if exact boolean state matches cleanly
        exact_match = all(states[k] == pattern[i] for i, k in enumerate(finger_keys))
        if exact_match:
            rule_conf = min(0.99, rule_conf * 0.65 + 0.35)
        else:
            rule_conf = rule_conf * 0.78

        # Blend personalized calibrated template cosine similarity if available
        if custom_templates and gesture_name in custom_templates:
            sim = max(0.0, _cosine_similarity(norm_vec, custom_templates[gesture_name]))
            gesture_scores[gesture_name] = round(0.55 * rule_conf + 0.45 * sim, 4)
        else:
            gesture_scores[gesture_name] = round(rule_conf, 4)

    # Special pinch gesture score (thumb & index tips touching, middle/ring/pinky up)
    pinch_score = scores["pinch_proximity"]
    if pinch_score > 0.55 and states["middle"] and states["ring"]:
        gesture_scores["ok_pinch"] = round(min(0.98, 0.5 * pinch_score + 0.5 * ((scores["middle"] + scores["ring"]) / 2)), 4)
    else:
        gesture_scores["ok_pinch"] = round(pinch_score * 0.35, 4)

    ranked = sorted(gesture_scores.items(), key=lambda kv: kv[1], reverse=True)
    top_gesture, top_conf = ranked[0]
    second_conf = ranked[1][1] if len(ranked) > 1 else 0.0
    margin = top_conf - second_conf

    uncertain = top_conf < confidence_threshold or margin < 0.07
    mapped_action = vocab.get(top_gesture) if not uncertain else None

    if uncertain:
        msg = "Uncertain gesture detected. Please hold your hand clearly in front of the camera and repeat."
        msg_am = "የእጅ ምልክቱ ግልጽ አይደለም። እባክዎ እጅዎን በግልጽ በካሜራው ፊት ይያዙና ይድገሙ።"
    else:
        label_am = GESTURE_LABELS_AM.get(top_gesture, top_gesture.replace("_", " "))
        msg = f"Detected {top_gesture.replace('_', ' ')} with {int(top_conf * 100)}% confidence."
        msg_am = f"{label_am} በ{int(top_conf * 100)}% እርግጠኝነት ተለይቷል።"

    return {
        "hand_detected": True,
        "detected_gesture": top_gesture,
        "mapped_action": mapped_action,
        "confidence": round(top_conf, 4),
        "uncertain": uncertain,
        "message": msg,
        "message_am": msg_am,
        "finger_states": states,
        "normalized_vector": norm_vec,
        "hand_position": compute_hand_position(points),
        "engine": engine_name,
    }


def extract_landmarks_from_image_base64(image_base64: str) -> tuple[Optional[list[tuple[float, float, float]]], str]:
    """Decode base64 image in memory only (never stored) and extract 21 hand landmarks."""
    if "," in image_base64:
        image_base64 = image_base64.split(",", 1)[1]
    raw = base64.b64decode(image_base64)
    np_buf = np.frombuffer(raw, dtype=np.uint8)
    bgr = cv2.imdecode(np_buf, cv2.IMREAD_COLOR)
    if bgr is None:
        return None, "invalid_image"

    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    detector, engine = _get_mediapipe_detector()
    if detector is None:
        return None, "mediapipe_unavailable"

    if engine == "mediapipe_solutions":
        res = detector.process(rgb)
        if not res.multi_hand_landmarks:
            return None, engine
        hand = res.multi_hand_landmarks[0]
        return [(lm.x, lm.y, lm.z) for lm in hand.landmark], engine

    if engine == "mediapipe_tasks":
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        res = detector.detect(mp_img)
        if not res.hand_landmarks:
            return None, engine
        hand = res.hand_landmarks[0]
        return [(lm.x, lm.y, lm.z) for lm in hand], engine

    return None, "unavailable"


def analyze_frame_or_landmarks(
    image_base64: Optional[str] = None,
    landmarks: Optional[list[dict]] = None,
    vocabulary: Optional[dict[str, str]] = None,
    custom_templates: Optional[dict[str, list[float]]] = None,
    confidence_threshold: float = 0.72,
) -> dict[str, Any]:
    """Process either raw landmarks or an in-memory camera frame into a gesture prediction."""
    if landmarks and len(landmarks) == 21:
        pts = [(float(p["x"]), float(p["y"]), float(p.get("z", 0.0))) for p in landmarks]
        return classify_landmarks(
            pts,
            vocabulary=vocabulary,
            custom_templates=custom_templates,
            confidence_threshold=confidence_threshold,
            engine_name="client_landmarks",
        )

    if image_base64:
        pts, engine = extract_landmarks_from_image_base64(image_base64)
        if engine == "invalid_image":
            return {
                "hand_detected": False,
                "detected_gesture": None,
                "mapped_action": None,
                "confidence": 0.0,
                "uncertain": True,
                "message": "Could not read camera frame. Please check camera permissions.",
                "message_am": "የካሜራውን ምስል ማንበብ አልተቻለም። እባክዎ የካሜራ ፈቃድን ያረጋግጡ።",
                "engine": engine,
            }
        if engine == "mediapipe_unavailable":
            return {
                "hand_detected": False,
                "detected_gesture": None,
                "mapped_action": None,
                "confidence": 0.0,
                "uncertain": True,
                "message": "Hand landmarker model not initialized on server. Use client landmarks or keyboard input.",
                "message_am": "የእጅ ምልክት መለያ ሞዴል በሰርቨር ላይ አልተጀመረም። የቁልፍ ሰሌዳ ግቤትን ይጠቀሙ።",
                "engine": engine,
            }
        if not pts:
            return {
                "hand_detected": False,
                "detected_gesture": None,
                "mapped_action": None,
                "confidence": 0.0,
                "uncertain": True,
                "message": "No hand detected. Please position your hand clearly inside the camera view.",
                "message_am": "በካሜራው ውስጥ እጅ አልታየም። እባክዎ እጅዎን በግልጽ በካሜራው ፊት ያድርጉ።",
                "engine": engine,
            }
        return classify_landmarks(
            pts,
            vocabulary=vocabulary,
            custom_templates=custom_templates,
            confidence_threshold=confidence_threshold,
            engine_name=engine,
        )

    return {
        "hand_detected": False,
        "detected_gesture": None,
        "mapped_action": None,
        "confidence": 0.0,
        "uncertain": True,
        "message": "No camera frame or landmark data received.",
        "message_am": "ምንም የካሜራ ምስል ወይም የእጅ መረጃ አልተላከም።",
        "engine": "none",
    }
