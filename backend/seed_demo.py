"""Optional development/evaluation seed script for HandExam AI."""
from app.core.security import hash_password
from app.db.database import SessionLocal
from app.main import bootstrap_initial_data
from app.models.models import Exam, ExamAssignment, Question, School, User


MOCK_EXAMS = [
    {
        "title": "Mock Exam 1: Biology — Cell Structure & Genetics",
        "description": "Practice biology examination covering cell organelles, respiration, and heredity.",
        "instructions": "Listen carefully to each question. Say Select option A through D, use 1 to 4 fingers, or press A through D to choose your answer.",
        "language": "en",
        "duration_minutes": 25,
        "questions": [
            (
                "Which organelle is known as the powerhouse of the cell because it produces ATP?",
                [("A", "Ribosome"), ("B", "Mitochondrion"), ("C", "Golgi apparatus"), ("D", "Lysosome")],
                "B",
            ),
            (
                "Which molecule carries genetic instructions in most living organisms?",
                [("A", "DNA"), ("B", "Glucose"), ("C", "Starch"), ("D", "Lipid")],
                "A",
            ),
            (
                "During mitosis, how many genetically identical daughter cells are formed from one parent cell?",
                [("A", "One"), ("B", "Four"), ("C", "Two"), ("D", "Eight")],
                "C",
            ),
        ],
    },
    {
        "title": "Mock Exam 2: Physics — Motion, Force & Energy",
        "description": "Practice physics assessment on Newton's laws, velocity, and work.",
        "instructions": "Answer all multiple-choice physics questions using voice, hand gestures, or keyboard shortcuts.",
        "language": "en",
        "duration_minutes": 25,
        "questions": [
            (
                "What is the SI unit of force?",
                [("A", "Joule"), ("B", "Watt"), ("C", "Newton"), ("D", "Pascal")],
                "C",
            ),
            (
                "According to Newton's second law, force equals mass multiplied by what quantity?",
                [("A", "Acceleration"), ("B", "Distance"), ("C", "Time"), ("D", "Density")],
                "A",
            ),
            (
                "Which type of energy does a moving object possess because of its motion?",
                [("A", "Chemical energy"), ("B", "Potential energy"), ("C", "Nuclear energy"), ("D", "Kinetic energy")],
                "D",
            ),
        ],
    },
    {
        "title": "Mock Exam 3: Chemistry — Matter & Reactions",
        "description": "Practice chemistry mock test on atoms, pH, and chemical formulas.",
        "instructions": "Listen to each chemistry question and confirm your chosen option before moving forward.",
        "language": "en",
        "duration_minutes": 20,
        "questions": [
            (
                "What is the chemical symbol for Sodium?",
                [("A", "So"), ("B", "Na"), ("C", "Sn"), ("D", "Sd")],
                "B",
            ),
            (
                "What pH value represents a neutral aqueous solution at 25 degrees Celsius?",
                [("A", "0"), ("B", "5"), ("C", "7"), ("D", "14")],
                "C",
            ),
            (
                "Which subatomic particle carries a negative electrical charge?",
                [("A", "Proton"), ("B", "Neutron"), ("C", "Electron"), ("D", "Nucleus")],
                "C",
            ),
        ],
    },
    {
        "title": "Mock Exam 4: Mathematics — Algebra & Geometry",
        "description": "Accessible mental math and algebra practice examination.",
        "instructions": "Listen carefully to the equations and confirm your answer for each problem.",
        "language": "en",
        "duration_minutes": 30,
        "questions": [
            (
                "If 3x + 6 = 21, what is the value of x?",
                [("A", "5"), ("B", "7"), ("C", "3"), ("D", "9")],
                "A",
            ),
            (
                "What is the sum of the interior angles of any triangle?",
                [("A", "90 degrees"), ("B", "180 degrees"), ("C", "270 degrees"), ("D", "360 degrees")],
                "B",
            ),
            (
                "What is 25 percent of 200?",
                [("A", "25"), ("B", "40"), ("C", "100"), ("D", "50")],
                "D",
            ),
        ],
    },
    {
        "title": "Mock Exam 5: English Language & Comprehension",
        "description": "Practice English grammar, vocabulary, and usage assessment.",
        "instructions": "Choose the word or phrase that best completes each sentence.",
        "language": "en",
        "duration_minutes": 20,
        "questions": [
            (
                "Choose the correct form: Neither the teacher nor the students ____ late today.",
                [("A", "was"), ("B", "were"), ("C", "is"), ("D", "has been")],
                "B",
            ),
            (
                "Which word is a synonym for 'resilient'?",
                [("A", "Fragile"), ("B", "Adaptable"), ("C", "Careless"), ("D", "Silent")],
                "B",
            ),
            (
                "Identify the correct preposition: She is deeply interested ____ artificial intelligence.",
                [("A", "on"), ("B", "at"), ("C", "in"), ("D", "for")],
                "C",
            ),
        ],
    },
    {
        "title": "Mock Exam 6: Information & Communication Technology",
        "description": "Practice ICT test on computer hardware, networks, and web accessibility.",
        "instructions": "Select the best answer for each computing and accessibility question.",
        "language": "en",
        "duration_minutes": 20,
        "questions": [
            (
                "Which technology enables blind computer users to hear on-screen text read aloud?",
                [("A", "Screen reader"), ("B", "Graphics card"), ("C", "Plotter"), ("D", "Barcode scanner")],
                "A",
            ),
            (
                "What does CPU stand for in computer architecture?",
                [("A", "Central Process Unit"), ("B", "Computer Personal Unit"), ("C", "Central Processing Unit"), ("D", "Core Program Utility")],
                "C",
            ),
            (
                "Which protocol encrypts web traffic between a browser and a server?",
                [("A", "FTP"), ("B", "HTTP"), ("C", "Telnet"), ("D", "HTTPS")],
                "D",
            ),
        ],
    },
    {
        "title": "Mock Exam 7: Ethiopian & World Geography",
        "description": "Practice geography mock exam covering rivers, climate, and regions.",
        "instructions": "Listen to each geography question and select A, B, C, or D.",
        "language": "en",
        "duration_minutes": 20,
        "questions": [
            (
                "From which lake in Ethiopia does the Blue Nile (Abay) River originate?",
                [("A", "Lake Hawassa"), ("B", "Lake Tana"), ("C", "Lake Ziway"), ("D", "Lake Chamo")],
                "B",
            ),
            (
                "Which is the highest mountain peak in Ethiopia?",
                [("A", "Mount Ras Dashen"), ("B", "Mount Batu"), ("C", "Mount Entoto"), ("D", "Mount Zuqualla")],
                "A",
            ),
            (
                "Which imaginary line divides the Earth into Northern and Southern Hemispheres?",
                [("A", "Prime Meridian"), ("B", "Tropic of Cancer"), ("C", "Equator"), ("D", "Arctic Circle")],
                "C",
            ),
        ],
    },
    {
        "title": "ሙከራ 8፡ የባዮሎጂ ልምምድ ፈተና (Amharic Biology)",
        "description": "በአማርኛ ቋንቋ የተዘጋጀ የባዮሎጂ መለማመጃ ፈተና።",
        "instructions": "እያንዳንዱን ጥያቄ በጥንቃቄ ያዳምጡ። መልስ ለመምረጥ ምርጫ ሀ እስከ መ ይበሉ ወይም የቁልፍ ሰሌዳ እና የእጅ ምልክት ይጠቀሙ።",
        "language": "am",
        "duration_minutes": 25,
        "questions": [
            (
                "በሴል ውስጥ ኃይል (ATP) የሚያመርተው ክፍል የቱ ነው?",
                [("A", "ራይቦዞም"), ("B", "ማይቶኮንድሪያ"), ("C", "ላይሶዞም"), ("D", "ሴል ግድግዳ")],
                "B",
            ),
            (
                "በሰው ልጅ ደም ውስጥ ኦክሲጅንን የሚሸከመው ፕሮቲን ምን ይባላል?",
                [("A", "ሂሞግሎቢን"), ("B", "ኢንሱሊን"), ("C", "አሚሌዝ"), ("D", "ኬራቲን")],
                "A",
            ),
            (
                "ተክሎች ምግብ ለማዘጋጀት የሚጠቀሙበት ሂደት ምን ይባላል?",
                [("A", "መተንፈስ"), ("B", "ፍልሰት"), ("C", "ፎቶሲንተሲስ"), ("D", "መራባት")],
                "C",
            ),
        ],
    },
    {
        "title": "ሙከራ 9፡ የፊዚክስ እና ኬሚስትሪ ልምምድ (Amharic Science)",
        "description": "በአማርኛ የተዘጋጀ የፊዚክስና ኬሚስትሪ ልምምድ ፈተና።",
        "instructions": "ጥያቄዎቹን በድምጽ ያዳምጡና ትክክለኛውን ምርጫ ያረጋግጡ።",
        "language": "am",
        "duration_minutes": 25,
        "questions": [
            (
                "የኃይል መለኪያ አሃድ (SI unit) ምንድን ነው?",
                [("A", "ዋት"), ("B", "ጁል"), ("C", "ኒውተን"), ("D", "ሜትር")],
                "C",
            ),
            (
                "ንጹህ ውሃ በመደበኛ ግፊት የሚበርድበት (የሚቀዘቅዝበት) የሙቀት መጠን ስንት ነው?",
                [("A", "0 ዲግሪ ሴልሺየስ"), ("B", "50 ዲግሪ ሴልሺየስ"), ("C", "100 ዲግሪ ሴልሺየስ"), ("D", "25 ዲግሪ ሴልሺየስ")],
                "A",
            ),
            (
                "የውሃ ኬሚካላዊ ቀመር የቱ ነው?",
                [("A", "CO2"), ("B", "H2O"), ("C", "O2"), ("D", "NaCl")],
                "B",
            ),
        ],
    },
    {
        "title": "ሙከራ 10፡ የሲቪክስ እና የአጠቃላይ ዕውቀት ፈተና (Amharic Civics)",
        "description": "ስለ ዜግነት፣ ትምህርት እኩልነት እና የኢትዮጵያ ጂኦግራፊ የልምምድ ፈተና።",
        "instructions": "ጥያቄውን ደጋግመው መስማት ከፈለጉ «ጥያቄውን ድገም» ይበሉ ወይም R ይጫኑ።",
        "language": "am",
        "duration_minutes": 20,
        "questions": [
            (
                "የአባይ ወንዝ ከየትኛው የኢትዮጵያ ሐይቅ ይነሳል?",
                [("A", "ዝዋይ ሐይቅ"), ("B", "ጣና ሐይቅ"), ("C", "ሀዋሳ ሐይቅ"), ("D", "ጫሞ ሐይቅ")],
                "B",
            ),
            (
                "በኢትዮጵያ ከፍተኛው የተራራ ጫፍ የቱ ነው?",
                [("A", "ራስ ዳሸን"), ("B", "እንጦጦ"), ("C", "ባቱ"), ("D", "ዝቋላ")],
                "A",
            ),
            (
                "ሁሉም ተማሪዎች ያለ ልዩነት እኩል የትምህርት ዕድል እንዲያገኙ ማድረግ ምን ይባላል?",
                [("A", "መድልዎ"), ("B", "ውድድር"), ("C", "አካታች ትምህርት"), ("D", "ግላዊነት")],
                "C",
            ),
        ],
    },
]


def _ensure_exam(db, teacher: User, school: School | None, spec: dict, student_ids: list[int]):
    exam = db.query(Exam).filter(Exam.title == spec["title"]).first()
    if not exam:
        exam = Exam(
            title=spec["title"],
            description=spec["description"],
            instructions=spec["instructions"],
            language=spec["language"],
            teacher_id=teacher.id,
            school_id=school.id if school else None,
            duration_minutes=spec["duration_minutes"],
            status="published",
        )
        db.add(exam)
        db.flush()
        for idx, (prompt, opts, correct) in enumerate(spec["questions"], start=1):
            db.add(
                Question(
                    exam_id=exam.id,
                    order_index=idx,
                    question_type="mcq",
                    prompt_text=prompt,
                    options_json=[{"key": k, "text": txt} for k, txt in opts],
                    correct_option=correct,
                    points=2.0,
                )
            )
        db.flush()

    existing_groups = {
        a.class_group
        for a in db.query(ExamAssignment).filter(ExamAssignment.exam_id == exam.id).all()
        if a.class_group
    }
    if "Grade 10-A" not in existing_groups:
        db.add(ExamAssignment(exam_id=exam.id, class_group="Grade 10-A"))

    existing_students = {
        a.student_id
        for a in db.query(ExamAssignment).filter(ExamAssignment.exam_id == exam.id).all()
        if a.student_id
    }
    for sid in student_ids:
        if sid not in existing_students:
            db.add(ExamAssignment(exam_id=exam.id, student_id=sid))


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

        student_ids = [u.id for u in db.query(User).filter(User.role == "student").all()]

        # Keep baseline practice exam + add all 10 bilingual mock exams
        baseline_spec = {
            "title": "General Science Accessibility Practice",
            "description": "Practice multiple-choice examination for gesture and audio testing.",
            "instructions": "Listen carefully to each question. Show 1 to 4 fingers for options A through D, open palm to confirm, or closed fist to cancel.",
            "language": "en",
            "duration_minutes": 20,
            "questions": [
                (
                    "Which gas do plants primarily absorb from the atmosphere during photosynthesis?",
                    [("A", "Carbon dioxide"), ("B", "Nitrogen"), ("C", "Argon"), ("D", "Helium")],
                    "A",
                ),
                (
                    "What is the boiling point of pure water at standard sea-level pressure?",
                    [("A", "50 degrees Celsius"), ("B", "100 degrees Celsius"), ("C", "150 degrees Celsius"), ("D", "0 degrees Celsius")],
                    "B",
                ),
                (
                    "Which organ in the human body pumps blood through the circulatory system?",
                    [("A", "Liver"), ("B", "Lung"), ("C", "Heart"), ("D", "Kidney")],
                    "C",
                ),
            ],
        }
        _ensure_exam(db, teacher, school, baseline_spec, student_ids)

        for mock_spec in MOCK_EXAMS:
            _ensure_exam(db, teacher, school, mock_spec, student_ids)

        db.commit()
        total_exams = db.query(Exam).count()
        print(f"Seeded initial accounts and {total_exams} published mock/practice exams successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
