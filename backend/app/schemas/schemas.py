from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


RoleType = Literal["admin", "teacher", "student"]
LanguageType = Literal["en", "am"]
ExamStatusType = Literal["draft", "published", "archived"]
QuestionType = Literal["mcq", "written"]
InputMethodType = Literal["gesture", "keyboard", "voice", "button"]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)


class StudentRegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=200)
    password: str = Field(min_length=6, max_length=128)
    class_group: Optional[str] = None
    school_code: Optional[str] = None
    preferred_language: LanguageType = "en"


class SchoolCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    code: str = Field(min_length=2, max_length=50)
    city: Optional[str] = None
    region: Optional[str] = None


class SchoolOut(BaseModel):
    id: int
    name: str
    code: str
    city: Optional[str] = None
    region: Optional[str] = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=200)
    password: str = Field(min_length=6, max_length=128)
    role: RoleType
    school_id: Optional[int] = None
    class_group: Optional[str] = None
    preferred_language: LanguageType = "en"


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    school_id: Optional[int] = None
    class_group: Optional[str] = None
    preferred_language: Optional[LanguageType] = None
    speech_rate: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    audio_volume: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    high_contrast: Optional[bool] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class AccessibilityPrefsUpdate(BaseModel):
    preferred_language: Optional[LanguageType] = None
    speech_rate: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    audio_volume: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    high_contrast: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    school_id: Optional[int] = None
    class_group: Optional[str] = None
    preferred_language: str
    speech_rate: float
    audio_volume: float
    high_contrast: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SystemSettingUpdate(BaseModel):
    default_language: Optional[LanguageType] = None
    default_speech_rate: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    gesture_confidence_threshold: Optional[float] = Field(default=None, ge=0.4, le=0.98)
    gesture_hold_frames: Optional[int] = Field(default=None, ge=1, le=10)
    allow_keyboard_fallback: Optional[bool] = None
    allow_voice_commands: Optional[bool] = None


class SystemSettingOut(BaseModel):
    id: str
    default_language: str
    default_speech_rate: float
    gesture_confidence_threshold: float
    gesture_hold_frames: int
    allow_keyboard_fallback: bool
    allow_voice_commands: bool
    store_camera_footage: bool
    updated_at: datetime

    model_config = {"from_attributes": True}


class QuestionOption(BaseModel):
    key: Literal["A", "B", "C", "D"]
    text: str = Field(min_length=1)


class QuestionCreate(BaseModel):
    order_index: int = Field(default=1, ge=1)
    question_type: QuestionType = "mcq"
    prompt_text: str = Field(min_length=2)
    audio_url: Optional[str] = None
    options: Optional[list[QuestionOption]] = None
    correct_option: Optional[Literal["A", "B", "C", "D"]] = None
    points: float = Field(default=1.0, gt=0)


class QuestionUpdate(BaseModel):
    order_index: Optional[int] = Field(default=None, ge=1)
    question_type: Optional[QuestionType] = None
    prompt_text: Optional[str] = Field(default=None, min_length=2)
    audio_url: Optional[str] = None
    options: Optional[list[QuestionOption]] = None
    correct_option: Optional[Literal["A", "B", "C", "D"]] = None
    points: Optional[float] = Field(default=None, gt=0)


class QuestionStudentOut(BaseModel):
    id: int
    order_index: int
    question_type: str
    prompt_text: str
    audio_url: Optional[str] = None
    options: Optional[list[QuestionOption]] = None
    points: float


class QuestionTeacherOut(QuestionStudentOut):
    correct_option: Optional[str] = None


class ExamCreate(BaseModel):
    title: str = Field(min_length=2, max_length=250)
    description: Optional[str] = None
    instructions: Optional[str] = None
    language: LanguageType = "en"
    duration_minutes: int = Field(default=30, ge=1, le=360)
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    school_id: Optional[int] = None


class ExamUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=250)
    description: Optional[str] = None
    instructions: Optional[str] = None
    language: Optional[LanguageType] = None
    duration_minutes: Optional[int] = Field(default=None, ge=1, le=360)
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    status: Optional[ExamStatusType] = None
    results_published: Optional[bool] = None


class ExamAssignRequest(BaseModel):
    student_ids: list[int] = []
    class_groups: list[str] = []


class ExamOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    instructions: Optional[str] = None
    language: str
    teacher_id: int
    school_id: Optional[int] = None
    duration_minutes: int
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    status: str
    results_published: bool
    created_at: datetime
    updated_at: datetime
    question_count: int = 0

    model_config = {"from_attributes": True}


class AnswerSaveRequest(BaseModel):
    question_id: int
    selected_option: Optional[Literal["A", "B", "C", "D"]] = None
    written_response: Optional[str] = None
    input_method: InputMethodType = "gesture"
    gesture_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    is_confirmed: bool = True


class AnswerOut(BaseModel):
    id: int
    question_id: int
    selected_option: Optional[str] = None
    written_response: Optional[str] = None
    input_method: str
    gesture_confidence: Optional[float] = None
    is_confirmed: bool
    is_correct: Optional[bool] = None
    points_awarded: Optional[float] = None
    teacher_feedback: Optional[str] = None
    updated_at: datetime

    model_config = {"from_attributes": True}


class ManualGradeItem(BaseModel):
    answer_id: int
    points_awarded: float = Field(ge=0.0)
    teacher_feedback: Optional[str] = None


class ManualGradeRequest(BaseModel):
    grades: list[ManualGradeItem]


class GestureProfileUpdate(BaseModel):
    vocabulary_json: dict[str, str]
    custom_templates_json: Optional[dict] = None
    confidence_threshold: float = Field(default=0.72, ge=0.45, le=0.98)
    is_calibrated: bool = True


class GestureProfileOut(BaseModel):
    id: int
    student_id: int
    vocabulary_json: dict[str, str]
    custom_templates_json: Optional[dict] = None
    confidence_threshold: float
    is_calibrated: bool
    calibrated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class CVAnalyzeRequest(BaseModel):
    image_base64: Optional[str] = None
    landmarks: Optional[list[dict]] = None
    target_gesture: Optional[str] = None
    student_id: Optional[int] = None


class CVAnalyzeResponse(BaseModel):
    hand_detected: bool
    detected_gesture: Optional[str] = None
    mapped_action: Optional[str] = None
    confidence: float = 0.0
    uncertain: bool = True
    message: str
    message_am: Optional[str] = None
    finger_states: Optional[dict[str, bool]] = None
    normalized_vector: Optional[list[float]] = None
    hand_position: Optional[dict] = None
    engine: str = "mediapipe"
