import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure test uses isolated SQLite DB
TEST_DB = Path(__file__).resolve().parent / "test_handexam.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.database import engine  # noqa: E402
from app.main import app, bootstrap_initial_data  # noqa: E402
from app.services.gesture_cv import classify_landmarks  # noqa: E402


@pytest.fixture(scope="module")
def client():
    bootstrap_initial_data()
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()


def _synthetic_hand_landmarks(extended: dict[str, bool]) -> list[dict]:
    """Generate clean 21-point synthetic hand landmarks for unit testing gesture classification."""
    # Wrist at (0.5, 0.8), MCPs around y=0.6
    pts = [(0.5, 0.8, 0.0)] * 21
    pts[0] = (0.5, 0.85, 0.0)
    # Thumb: 1..4
    pts[1] = (0.42, 0.78, 0.0)
    pts[2] = (0.37, 0.70, 0.0)
    pts[3] = (0.33, 0.63, 0.0)
    pts[4] = (0.20, 0.55, 0.0) if extended.get("thumb") else (0.48, 0.62, 0.0)

    # Index: 5..8
    pts[5] = (0.44, 0.60, 0.0)
    pts[6] = (0.44, 0.50, 0.0)
    pts[7] = (0.44, 0.40, 0.0) if extended.get("index") else (0.44, 0.56, 0.0)
    pts[8] = (0.44, 0.30, 0.0) if extended.get("index") else (0.44, 0.62, 0.0)

    # Middle: 9..12
    pts[9] = (0.50, 0.59, 0.0)
    pts[10] = (0.50, 0.49, 0.0)
    pts[11] = (0.50, 0.38, 0.0) if extended.get("middle") else (0.50, 0.56, 0.0)
    pts[12] = (0.50, 0.27, 0.0) if extended.get("middle") else (0.50, 0.62, 0.0)

    # Ring: 13..16
    pts[13] = (0.56, 0.60, 0.0)
    pts[14] = (0.56, 0.50, 0.0)
    pts[15] = (0.56, 0.40, 0.0) if extended.get("ring") else (0.56, 0.57, 0.0)
    pts[16] = (0.56, 0.30, 0.0) if extended.get("ring") else (0.56, 0.63, 0.0)

    # Pinky: 17..20
    pts[17] = (0.62, 0.62, 0.0)
    pts[18] = (0.62, 0.53, 0.0)
    pts[19] = (0.62, 0.44, 0.0) if extended.get("pinky") else (0.62, 0.58, 0.0)
    pts[20] = (0.62, 0.35, 0.0) if extended.get("pinky") else (0.62, 0.64, 0.0)

    return [{"x": x, "y": y, "z": z} for (x, y, z) in pts]


def test_gesture_classification_canonical_and_uncertain():
    cases = [
        ({"thumb": False, "index": True, "middle": False, "ring": False, "pinky": False}, "one_finger", "SELECT_A"),
        ({"thumb": False, "index": True, "middle": True, "ring": False, "pinky": False}, "two_fingers", "SELECT_B"),
        ({"thumb": False, "index": True, "middle": True, "ring": True, "pinky": False}, "three_fingers", "SELECT_C"),
        ({"thumb": False, "index": True, "middle": True, "ring": True, "pinky": True}, "four_fingers", "SELECT_D"),
        ({"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True}, "open_palm", "CONFIRM"),
        ({"thumb": False, "index": False, "middle": False, "ring": False, "pinky": False}, "fist", "CANCEL"),
    ]
    for ext, expected_gesture, expected_action in cases:
        pts = [(p["x"], p["y"], p["z"]) for p in _synthetic_hand_landmarks(ext)]
        res = classify_landmarks(pts)
        assert res["detected_gesture"] == expected_gesture
        assert res["mapped_action"] == expected_action
        assert res["uncertain"] is False
        assert res["confidence"] >= 0.72

    # Uncertain half-bent pose should reject with high confidence threshold
    ambiguous = [(0.5, 0.6, 0.0)] * 21
    ambiguous[0] = (0.5, 0.85, 0.0)
    ambiguous[9] = (0.5, 0.60, 0.0)
    res_uncertain = classify_landmarks(ambiguous, confidence_threshold=0.85)
    assert res_uncertain["uncertain"] is True
    assert res_uncertain["mapped_action"] is None


def test_end_to_end_exam_workflow(client: TestClient):
    # 1. Admin logs in & creates teacher + student
    r = client.post("/api/auth/login", json={"email": "admin@handexam.edu", "password": "Admin@12345"})
    assert r.status_code == 200
    admin_token = r.json()["access_token"]
    admin_hdr = {"Authorization": f"Bearer {admin_token}"}

    r = client.post(
        "/api/admin/users",
        headers=admin_hdr,
        json={
            "email": "teacher.test@handexam.edu",
            "full_name": "Dawit Mekonnen",
            "password": "Password123!",
            "role": "teacher",
            "preferred_language": "en",
        },
    )
    assert r.status_code == 201

    r = client.post(
        "/api/admin/users",
        headers=admin_hdr,
        json={
            "email": "student.test@handexam.edu",
            "full_name": "Tigist Alemu",
            "password": "Password123!",
            "role": "student",
            "class_group": "Grade 11-B",
            "preferred_language": "am",
        },
    )
    assert r.status_code == 201
    student_id = r.json()["id"]

    # 2. Teacher logs in, creates exam, adds MCQ + written questions, assigns, publishes
    r = client.post("/api/auth/login", json={"email": "teacher.test@handexam.edu", "password": "Password123!"})
    assert r.status_code == 200
    teacher_hdr = {"Authorization": f"Bearer {r.json()['access_token']}"}

    r = client.post(
        "/api/teacher/exams",
        headers=teacher_hdr,
        json={
            "title": "Ethiopian Civics Accessibility Exam",
            "description": "Accessible exam test",
            "instructions": "Use gestures or keyboard to select answers.",
            "language": "en",
            "duration_minutes": 30,
        },
    )
    assert r.status_code == 201
    exam_id = r.json()["id"]

    r = client.post(
        f"/api/teacher/exams/{exam_id}/questions",
        headers=teacher_hdr,
        json={
            "order_index": 1,
            "question_type": "mcq",
            "prompt_text": "What is the capital city of Ethiopia?",
            "options": [
                {"key": "A", "text": "Hawassa"},
                {"key": "B", "text": "Addis Ababa"},
                {"key": "C", "text": "Bahir Dar"},
                {"key": "D", "text": "Mekelle"},
            ],
            "correct_option": "B",
            "points": 5.0,
        },
    )
    assert r.status_code == 201
    q1_id = r.json()["id"]

    r = client.post(
        f"/api/teacher/exams/{exam_id}/questions",
        headers=teacher_hdr,
        json={
            "order_index": 2,
            "question_type": "written",
            "prompt_text": "Explain why inclusive education matters.",
            "points": 5.0,
        },
    )
    assert r.status_code == 201
    q2_id = r.json()["id"]

    r = client.post(
        f"/api/teacher/exams/{exam_id}/assign",
        headers=teacher_hdr,
        json={"student_ids": [student_id], "class_groups": []},
    )
    assert r.status_code == 200

    r = client.post(f"/api/teacher/exams/{exam_id}/publish", headers=teacher_hdr)
    assert r.status_code == 200
    assert r.json()["status"] == "published"

    # 3. Student logs in, completes calibration, analyzes gesture, takes exam, changes answer, submits
    r = client.post("/api/auth/login", json={"email": "student.test@handexam.edu", "password": "Password123!"})
    assert r.status_code == 200
    student_hdr = {"Authorization": f"Bearer {r.json()['access_token']}"}

    # Verify RBAC blocks student from teacher route
    assert client.get("/api/teacher/exams", headers=student_hdr).status_code == 403

    r = client.put(
        "/api/student/gesture-profile",
        headers=student_hdr,
        json={
            "vocabulary_json": {
                "one_finger": "SELECT_A",
                "two_fingers": "SELECT_B",
                "three_fingers": "SELECT_C",
                "four_fingers": "SELECT_D",
                "open_palm": "CONFIRM",
                "fist": "CANCEL",
            },
            "confidence_threshold": 0.72,
            "is_calibrated": True,
        },
    )
    assert r.status_code == 200
    assert r.json()["is_calibrated"] is True

    # Test CV analyze endpoint with landmarks
    lm_two = _synthetic_hand_landmarks({"thumb": False, "index": True, "middle": True, "ring": False, "pinky": False})
    r = client.post("/api/cv/analyze", headers=student_hdr, json={"landmarks": lm_two})
    assert r.status_code == 200
    assert r.json()["mapped_action"] == "SELECT_B"

    # Start exam
    r = client.post(f"/api/student/exams/{exam_id}/start", headers=student_hdr)
    assert r.status_code == 200
    attempt_id = r.json()["attempt_id"]
    # Ensure correct_option is never leaked to student
    assert "correct_option" not in r.json()["questions"][0]

    # Select A first, then change to B
    r = client.post(
        f"/api/student/attempts/{attempt_id}/answers",
        headers=student_hdr,
        json={"question_id": q1_id, "selected_option": "A", "input_method": "gesture", "gesture_confidence": 0.91, "is_confirmed": True},
    )
    assert r.status_code == 200
    r = client.post(
        f"/api/student/attempts/{attempt_id}/answers",
        headers=student_hdr,
        json={"question_id": q1_id, "selected_option": "B", "input_method": "gesture", "gesture_confidence": 0.94, "is_confirmed": True},
    )
    assert r.status_code == 200
    assert r.json()["selected_option"] == "B"

    # Answer written question
    r = client.post(
        f"/api/student/attempts/{attempt_id}/answers",
        headers=student_hdr,
        json={"question_id": q2_id, "written_response": "Inclusive education ensures equal opportunity for blind students.", "input_method": "keyboard", "is_confirmed": True},
    )
    assert r.status_code == 200

    # Submit
    r = client.post(f"/api/student/attempts/{attempt_id}/submit", headers=student_hdr)
    assert r.status_code == 200
    assert r.json()["receipt_code"].startswith("HEX-")

    # Results hidden until published
    r = client.get(f"/api/student/results/{attempt_id}", headers=student_hdr)
    assert r.status_code == 403

    # 4. Teacher grades written question & publishes results
    r = client.get(f"/api/teacher/exams/{exam_id}/submissions", headers=teacher_hdr)
    assert r.status_code == 200
    sub = r.json()["submissions"][0]
    assert sub["auto_score"] == 5.0
    written_ans = [a for a in sub["answers"] if a["question_type"] == "written"][0]

    r = client.post(
        f"/api/teacher/attempts/{attempt_id}/grade",
        headers=teacher_hdr,
        json={"grades": [{"answer_id": written_ans["answer_id"], "points_awarded": 4.5, "teacher_feedback": "Well articulated."}]},
    )
    assert r.status_code == 200
    assert r.json()["total_score"] == 9.5

    r = client.post(f"/api/teacher/exams/{exam_id}/publish-results", headers=teacher_hdr)
    assert r.status_code == 200

    # 5. Student accesses published result
    r = client.get(f"/api/student/results/{attempt_id}", headers=student_hdr)
    assert r.status_code == 200
    assert r.json()["total_score"] == 9.5
    assert r.json()["max_score"] == 10.0
    assert r.json()["percentage"] == 95.0


def test_cv_image_frame_pipeline_no_hand(client: TestClient):
    """Verify transient OpenCV + MediaPipe Tasks pipeline processes base64 JPEG frames cleanly."""
    import base64
    import cv2
    import numpy as np

    r = client.post("/api/auth/login", json={"email": "admin@handexam.edu", "password": "Admin@12345"})
    assert r.status_code == 200
    hdr = {"Authorization": f"Bearer {r.json()['access_token']}"}

    blank = np.zeros((240, 320, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")

    res = client.post("/api/cv/analyze", headers=hdr, json={"image_base64": b64})
    assert res.status_code == 200
    body = res.json()
    assert body["hand_detected"] is False
    assert body["uncertain"] is True
    assert body["engine"] in ("mediapipe_tasks", "mediapipe_solutions")
