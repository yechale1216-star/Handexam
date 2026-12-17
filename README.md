# HandExam AI

**AI-Powered Accessible Examination System for Blind and Visually Impaired Students**

HandExam AI enables blind and visually impaired students to take examinations independently using a modular voice examination engine, privacy-first camera hand gesture recognition, and complete keyboard/tactile alternatives.

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router), TypeScript, Tailwind CSS, Web Speech API TTS/STT abstraction (`en-US` & `am-ET`), Web Audio API acoustic earcons, high-contrast student portal, and admin/teacher dashboards.
- **Backend (`backend/`)**: Python FastAPI, SQLAlchemy (SQLite by default, PostgreSQL via `DATABASE_URL`), PyJWT + bcrypt authentication, role-based access control (`admin`, `teacher`, `student`), server-synchronized exam timers, automatic MCQ grading, manual written grading, and audit logging.
- **Computer Vision (`backend/app/services/gesture_cv.py`)**: Transient in-memory OpenCV + MediaPipe hand landmark processing (no video or images stored), scale/translation-invariant normalization, personalized student gesture calibration templates, confidence thresholding, and uncertainty detection.

## Quick Start

### 1. Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API documentation is automatically served at `http://localhost:8000/docs`.

Optional development seed (creates sample teacher, student, and practice exam):

```powershell
cd backend
.\.venv\Scripts\python.exe seed_demo.py
```

Default bootstrap administrator credentials (change via `.env` in production):
- Email: `admin@handexam.edu`
- Password: `Admin@12345`

### 2. Frontend

```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000`.

### 3. Run Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Student Examination Accessibility Controls

- **Gestures**: 1 finger = Option A, 2 fingers = Option B, 3 fingers = Option C, 4 fingers = Option D, Open Palm = Confirm, Closed Fist = Cancel/Change (customizable per student in `/student/calibration`).
- **Keyboard**: `A–D` or `1–4` select option, `Enter` confirm, `Escape`/`Backspace` cancel, `R` repeat question aloud, `T` announce remaining time, `N`/`Right Arrow` next question, `P`/`Left Arrow` previous question, `S` review & submit.
- **Voice Commands**: Toggle microphone voice commands for `"option A"`–`"option D"`, `"confirm"`, `"cancel"`, `"repeat"`, `"next"`, `"previous"`, and `"time"`.
