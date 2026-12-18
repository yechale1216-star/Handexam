"""Optional development/evaluation seed script for HandExam AI."""
from app.core.security import hash_password
from app.db.database import SessionLocal
from app.main import bootstrap_initial_data
from app.models.models import Exam, ExamAssignment, Question, School, User


def run_seed():
    bootstrap_initial_data()
    db = SessionLocal()
    try:
        school = db.query(School).filter(School.code == "ADDIS-01").first()

        teacher = db.query(User).filter(User.email == "teacher@handexam.edu").first()
        if not teacher:
            teacher = User(
                email="teacher@handexam.edu",
                full_name="Abebe Bikila (Teacher)",
                hashed_password=hash_password("Teacher@123"),
                role="teacher",
                school_id=school.id if school else None,
                preferred_language="en",
            )
            db.add(teacher)
            db.flush()

        student = db.query(User).filter(User.email == "student@handexam.edu").first()
        if not student:
            student = User(
                email="student@handexam.edu",
                full_name="Selamawit Tadesse (Student)",
                hashed_password=hash_password("Student@123"),
                role="student",
                school_id=school.id if school else None,
                class_group="Grade 10-A",
                preferred_language="en",
            )
            db.add(student)
            db.flush()

        exam = db.query(Exam).filter(Exam.title == "General Science Accessibility Practice").first()
        if not exam:
            exam = Exam(
                title="General Science Accessibility Practice",
                description="Practice multiple-choice and written examination for gesture and audio testing.",
                instructions="Listen carefully to each question. Show 1 to 4 fingers for options A through D, open palm to confirm, or closed fist to cancel.",
                language="en",
                teacher_id=teacher.id,
                school_id=school.id if school else None,
                duration_minutes=20,
                status="published",
            )
            db.add(exam)
            db.flush()
            db.add_all(
                [
                    Question(
                        exam_id=exam.id,
                        order_index=1,
                        question_type="mcq",
                        prompt_text="Which gas do plants primarily absorb from the atmosphere during photosynthesis?",
                        options_json=[
                            {"key": "A", "text": "Carbon dioxide"},
                            {"key": "B", "text": "Nitrogen"},
                            {"key": "C", "text": "Argon"},
                            {"key": "D", "text": "Helium"},
                        ],
                        correct_option="A",
                        points=2.0,
                    ),
                    Question(
                        exam_id=exam.id,
                        order_index=2,
                        question_type="mcq",
                        prompt_text="What is the boiling point of pure water at standard sea-level pressure?",
                        options_json=[
                            {"key": "A", "text": "50 degrees Celsius"},
                            {"key": "B", "text": "100 degrees Celsius"},
                            {"key": "C", "text": "150 degrees Celsius"},
                            {"key": "D", "text": "0 degrees Celsius"},
                        ],
                        correct_option="B",
                        points=2.0,
                    ),
                    Question(
                        exam_id=exam.id,
                        order_index=3,
                        question_type="mcq",
                        prompt_text="Which organ in the human body pumps blood through the circulatory system?",
                        options_json=[
                            {"key": "A", "text": "Liver"},
                            {"key": "B", "text": "Lung"},
                            {"key": "C", "text": "Heart"},
                            {"key": "D", "text": "Kidney"},
                        ],
                        correct_option="C",
                        points=2.0,
                    ),
                ]
            )
            db.add(ExamAssignment(exam_id=exam.id, class_group="Grade 10-A"))

        am_exam = db.query(Exam).filter(Exam.title == "የአጠቃላይ ሳይንስ ልምምድ ፈተና").first()
        if not am_exam:
            am_exam = Exam(
                title="የአጠቃላይ ሳይንስ ልምምድ ፈተና",
                description="በአማርኛ ቋንቋ የእጅ ምልክትና የድምጽ መቆጣጠሪያ ልምምድ ፈተና።",
                instructions="እያንዳንዱን ጥያቄ በጥንቃቄ ያዳምጡ። ምርጫ ሀ-መ ለመምረጥ 1 እስከ 4 ጣቶችን ያሳዩ፣ ለማረጋገጥ ክፍት መዳፍ፣ ለመሰረዝ የተጨበጠ ቡጢ ይጠቀሙ።",
                language="am",
                teacher_id=teacher.id,
                school_id=school.id if school else None,
                duration_minutes=20,
                status="published",
            )
            db.add(am_exam)
            db.flush()
            db.add_all(
                [
                    Question(
                        exam_id=am_exam.id,
                        order_index=1,
                        question_type="mcq",
                        prompt_text="ተክሎች በፎቶሲንተሲስ ሂደት ከአየር የሚወስዱት ዋና ጋዝ የቱ ነው?",
                        options_json=[
                            {"key": "A", "text": "ካርቦን ዳይኦክሳይድ"},
                            {"key": "B", "text": "ናይትሮጅን"},
                            {"key": "C", "text": "አርጎን"},
                            {"key": "D", "text": "ሂሊየም"},
                        ],
                        correct_option="A",
                        points=2.0,
                    ),
                    Question(
                        exam_id=am_exam.id,
                        order_index=2,
                        question_type="mcq",
                        prompt_text="ንጹህ ውሃ በመደበኛ የባህር ጠለል ግፊት የሚፈላበት የሙቀት መጠን ስንት ነው?",
                        options_json=[
                            {"key": "A", "text": "50 ዲግሪ ሴልሺየስ"},
                            {"key": "B", "text": "100 ዲግሪ ሴልሺየስ"},
                            {"key": "C", "text": "150 ዲግሪ ሴልሺየስ"},
                            {"key": "D", "text": "0 ዲግሪ ሴልሺየስ"},
                        ],
                        correct_option="B",
                        points=2.0,
                    ),
                ]
            )
            db.add(ExamAssignment(exam_id=am_exam.id, class_group="Grade 10-A"))
        db.commit()
        print("Seeded initial accounts and practice exam successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
