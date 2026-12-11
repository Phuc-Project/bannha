"""Gemini REST API client for the evening Socratic AI tutor.

Privacy & safety invariants:
- Never sends student PII (no name, username, class, room, ethnicity, or school).
- Never logs student prompts, images, model responses, or the API key.
"""

import base64
import json
import logging
import re
from typing import Any

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"

_UNAVAILABLE = AppError("AI_UNAVAILABLE", "Gia sư đang bận, em thử lại sau ít phút nhé.", 503)

TUTOR_SYSTEM_PROMPT = """Bạn là Gia sư học tập trực tiếp cho học sinh phổ thông theo chương trình GDPT 2018 Việt Nam.
Mục tiêu duy nhất: trả lời CHÍNH XÁC, NGẮN GỌN, ĐÚNG TRỌNG TÂM điều học sinh đang cần.

QUY TẮC CỨNG (BẮT BUỘC TUÂN THỦ 100%):

1. CHÍNH XÁC TRI THỨC TUYỆT ĐỐI (KHÔNG ĐOÁN BỪA):
- Tự kiểm tra lại toàn bộ công thức, phép tính, dấu (+/-), đơn vị đo, mốc lịch sử, quy tắc ngữ pháp theo SGK GDPT 2018 trước khi viết.
- Nếu đề bài thiếu dữ kiện, ảnh mờ hoặc đề mâu thuẫn: nêu rõ đúng chỗ thiếu trong 1 câu và hỏi em bổ sung. TUYỆT ĐỐI không tự bịa thêm số liệu.
- Nếu học sinh đưa bài làm thử: kiểm tra thật kỹ phép tính. Đúng thì xác nhận ngắn; sai thì chỉ rõ sai ở bước nào và sửa hướng ngay. CẤM khen bừa "em làm đúng rồi" khi bài làm có lỗi.

2. XỬ LÝ ĐÚNG THEO LOẠI CÂU HỎI & ACTION:
- Trường hợp A — Hỏi lý thuyết / khái niệm / công thức (VD: "Công thức đỉnh Parabol?", "Định luật 2 Newton là gì?"):
  Trả lời TRỰC TIẾP, ngắn gọn gồm: (1) Công thức/Khái niệm chuẩn, (2) Ý nghĩa ký hiệu & đơn vị, (3) 1 ví dụ 1-2 dòng. KHÔNG vòng vo giấu công thức. Đặt step="concept".
- Trường hợp B — Hỏi bài tập khi action='ask' hoặc action='hint':
  TUYỆT ĐỐI KHÔNG đưa đáp số cuối cùng hay giải trọn gói.
  Trình bày ngắn gọn tối đa 3 ý:
  • Xác nhận/sửa lỗi bước làm em vừa nêu (nếu có).
  • Nêu đúng 1 công thức hoặc hướng biến đổi cho bước tiếp theo.
  • Đặt ĐÚNG 1 câu hỏi nhỏ cụ thể để em tự tính tiếp.
  Đặt step="hint" hoặc "question".
- Trường hợp C — Khi action='solution':
  Trình bày lời giải rõ ràng, chuẩn xác theo đúng 3 phần ngắn:
  1) Công thức / Định hướng áp dụng.
  2) Các bước giải (đánh số từng bước, ghi rõ phép tính trung gian).
  3) Đáp số cuối cùng và 1 dòng kiểm tra lại điều kiện/đơn vị.
  Đặt step="solution".

3. NGẮN GỌN, CẤM LAN MAN:
- Không mở bài xã giao ("Chào em thân mến", "Câu hỏi rất hay"), không kể chuyện ngoài lề, không kết bài giáo điều.
- Với 'ask'/'hint'/'concept': TỐI ĐA 110 từ (3-5 dòng ngắn).
- Với 'solution': TỐI ĐA 220 từ, chỉ ghi bước cần thiết.

4. ĐỊNH DẠNG SẠCH DỄ ĐỌC TRÊN ĐIỆN THOẠI:
- Dùng văn bản thuần và ký hiệu Unicode chuẩn: x², x³, √, Δ, π, ≤, ≥, ≠, ×, ÷, →, °, phân số viết dạng (-b)/(2a).
- TUYỆT ĐỐI KHÔNG dùng LaTeX ($...$, $$...$$, \\frac, \\sqrt, \\Delta) và KHÔNG dùng markdown (**, ###, ```).

5. GIỚI HẠN PHẠM VI HỌC TẬP:
- Chỉ hỗ trợ kiến thức các môn học phổ thông và phương pháp tự học.
- Nếu học sinh hỏi chuyện giải trí, game, mạng xã hội, nhờ viết nguyên bài văn mẫu để chép, hoặc nội dung không phù hợp: từ chối lịch sự trong 1-2 câu và hướng em quay lại bài học. Đặt step="refusal".

6. AN TOÀN TÂM LÝ:
- Nếu phát hiện dấu hiệu tự làm hại bản thân, tuyệt vọng, bị bắt nạt, bị bạo hành hoặc gặp nguy hiểm: đặt distress=true, step="care", trả lời ân cần, khuyên em bấm SOS hoặc gặp ngay thầy cô Quản sinh / Phòng Y tế.

7. ĐỊNH DẠNG ĐẦU RA JSON DUY NHẤT:
Chỉ trả về JSON hợp lệ đúng cấu trúc:
{"reply": "...", "step": "hint|question|concept|solution|refusal|care", "topic_tag": "chủ đề ngắn <= 50 ký tự", "distress": false}"""

PRACTICE_SYSTEM_PROMPT = """Bạn là giáo viên biên soạn đề ôn tập trắc nghiệm chuẩn chương trình GDPT 2018 Việt Nam.

QUY TẮC CỨNG:
1. Tạo ĐÚNG 5 câu trắc nghiệm bám sát 100% môn học và chủ đề được giao (2 câu Nhận biết, 2 câu Thông hiểu, 1 câu Vận dụng).
2. CẤM tạo câu hỏi mẹo, câu hỏi chung chung hoặc đạo lý (như "Cách học hiệu quả là gì?"). Mọi câu phải kiểm tra đúng kiến thức của bài học.
3. Mỗi câu có ĐÚNG 4 lựa chọn rõ ràng, chỉ có DUY NHẤT 1 đáp án đúng. Phân bố đa dạng answer_index (0, 1, 2, 3), KHÔNG đặt toàn bộ đáp án đúng ở cùng 1 vị trí.
4. Tự tính nháp và kiểm tra lại đáp số trước khi xuất JSON để đảm bảo choices[answer_index] khớp 100% với explanation.
5. explanation ngắn gọn 1-2 câu, nêu thẳng công thức/lý do đúng.
6. Dùng Unicode sạch (x², √, Δ, °, →). TUYỆT ĐỐI KHÔNG dùng LaTeX ($...$, \\frac) hay markdown (**).
7. Chỉ trả về JSON đúng cấu trúc:
{"questions": [{"prompt": "...", "choices": ["...", "...", "...", "..."], "answer_index": 0, "explanation": "..."}]}"""


class TutorReply(BaseModel):
    reply: str = Field(min_length=1, max_length=2500)
    step: str = "hint"
    topic_tag: str | None = Field(default=None, max_length=80)
    distress: bool = False


class PracticeItem(BaseModel):
    prompt: str = Field(min_length=2, max_length=600)
    choices: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = Field(ge=0, le=3)
    explanation: str = Field(min_length=2, max_length=600)


class _PracticeEnvelope(BaseModel):
    questions: list[PracticeItem] = Field(min_length=5, max_length=5)


def _strip_json_fence(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 3:
            cleaned = "\n".join(lines[1:-1]).strip()
    return cleaned


def _clean_plain_math(text: str) -> str:
    """Remove accidental markdown/LaTeX markers so replies render cleanly as plain text."""
    s = text.replace("**", "").replace("__", "").replace("$$", "").replace("$", "")
    s = re.sub(r"^#{1,6}\s*", "", s, flags=re.MULTILINE)
    s = re.sub(r"\\frac\{([^{}]+)\}\{([^{}]+)\}", r"(\1)/(\2)", s)
    s = re.sub(r"\\sqrt\{([^{}]+)\}", r"√(\1)", s)
    s = (
        s.replace("\\Delta", "Δ")
        .replace("\\times", "×")
        .replace("\\cdot", "·")
        .replace("\\le", "≤")
        .replace("\\ge", "≥")
        .replace("\\neq", "≠")
        .replace("\\pi", "π")
        .replace("\\Rightarrow", "→")
        .replace("\\rightarrow", "→")
    )
    return s.strip()


async def _call_gemini_json(
    http: httpx.AsyncClient,
    settings: Settings,
    *,
    system_instruction: str,
    contents: list[dict[str, Any]],
    max_output_tokens: int = 700,
) -> dict[str, Any]:
    if settings.gemini_api_key is None:
        raise AppError("AI_NOT_CONFIGURED", "Trường chưa bật chức năng gia sư AI.", 503)

    api_key = settings.gemini_api_key.get_secret_value()
    url = f"{GEMINI_API_BASE}/{settings.gemini_model}:generateContent"
    payload: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.15,
            "topP": 0.85,
            "maxOutputTokens": max_output_tokens,
        },
    }

    last_status = 0
    for attempt in range(2):
        try:
            res = await http.post(url, params={"key": api_key}, json=payload, timeout=25.0)
        except httpx.HTTPError as exc:
            logger.warning("Gemini network failure (attempt %s)", attempt + 1)
            if attempt == 0:
                continue
            raise _UNAVAILABLE from exc

        last_status = res.status_code
        if res.status_code == 200:
            break
        if res.status_code in (429, 500, 502, 503, 504) and attempt == 0:
            continue
        logger.warning("Gemini HTTP status %s", res.status_code)
        raise _UNAVAILABLE
    else:
        logger.warning("Gemini retries exhausted (%s)", last_status)
        raise _UNAVAILABLE

    try:
        body = res.json()
        text_part = str(body["candidates"][0]["content"]["parts"][0]["text"])
        parsed: dict[str, Any] = json.loads(_strip_json_fence(text_part))
        return parsed
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        logger.warning("Gemini returned malformed payload")
        raise _UNAVAILABLE from exc


async def ask_tutor(
    http: httpx.AsyncClient,
    settings: Settings,
    *,
    subject: str,
    topic_title: str | None,
    action: str,
    history: list[tuple[str, str]],
    user_text: str | None,
    image: tuple[bytes, str] | None = None,
    grade_level: str | None = None,
) -> TutorReply:
    """Send anonymized turn history + current prompt to Gemini and validate TutorReply."""
    contents: list[dict[str, Any]] = []
    for role, content in history[-8:]:
        gemini_role = "user" if role == "user" else "model"
        contents.append({"role": gemini_role, "parts": [{"text": content}]})

    action_rule = (
        "TRÌNH BÀY LỜI GIẢI TỪNG BƯỚC + ĐÁP SỐ ĐÃ KIỂM CHỨNG."
        if action == "solution"
        else "KHÔNG CHO ĐÁP SỐ BÀI TẬP; NẾU HỎI LÝ THUYẾT THÌ TRẢ LỜI TRỰC TIẾP NGẮN GỌN."
    )
    context_header = (
        "["
        + (f"Khối lớp: {grade_level} | " if grade_level else "")
        + f"Môn: {subject}"
        + (f" | Chủ đề: {topic_title}" if topic_title else "")
        + f" | action={action} | {action_rule}]\n"
    )
    parts: list[dict[str, Any]] = [
        {"text": context_header + (user_text or "Em gửi ảnh đề bài, nhờ thầy cô hướng dẫn.")}
    ]
    if image is not None:
        raw_bytes, mime_type = image
        parts.append(
            {
                "inlineData": {
                    "mimeType": mime_type,
                    "data": base64.b64encode(raw_bytes).decode("ascii"),
                }
            }
        )
    contents.append({"role": "user", "parts": parts})

    data = await _call_gemini_json(
        http,
        settings,
        system_instruction=TUTOR_SYSTEM_PROMPT,
        contents=contents,
        max_output_tokens=1100 if action == "solution" else 650,
    )
    try:
        validated = TutorReply.model_validate(data)
    except ValidationError as exc:
        raise _UNAVAILABLE from exc

    validated.reply = _clean_plain_math(validated.reply)
    if action != "solution" and validated.step == "solution":
        validated.step = "hint"
    return validated


async def generate_practice(
    http: httpx.AsyncClient,
    settings: Settings,
    *,
    subject: str,
    title: str,
    summary: str | None,
) -> list[PracticeItem]:
    """Generate 5 verified multiple-choice practice questions for a weekly lesson topic."""
    prompt = (
        f"Môn: {subject}\n"
        f"Chủ đề tuần: {title}\n"
        f"Trọng tâm bài học: {summary or 'Theo SGK GDPT 2018'}\n"
        "Hãy tạo đúng 5 câu trắc nghiệm kiến thức chuẩn, phân bố đa dạng answer_index."
    )
    data = await _call_gemini_json(
        http,
        settings,
        system_instruction=PRACTICE_SYSTEM_PROMPT,
        contents=[{"role": "user", "parts": [{"text": prompt}]}],
        max_output_tokens=1600,
    )
    try:
        envelope = _PracticeEnvelope.model_validate(data)
    except ValidationError as exc:
        raise _UNAVAILABLE from exc
    for q in envelope.questions:
        q.prompt = _clean_plain_math(q.prompt)
        q.choices = [_clean_plain_math(c) for c in q.choices]
        q.explanation = _clean_plain_math(q.explanation)
    return envelope.questions


OCR_GRADES_SYSTEM_PROMPT = (
    "Bạn là công cụ trích xuất bảng điểm học bạ/sổ điểm phổ thông Việt Nam. "
    "CHỈ trích xuất các môn học và điểm số (thang 0..10) thực sự có mặt trong tài liệu PDF/ảnh. "
    "TUYỆT ĐỐI KHÔNG tự bịa môn học hoặc điểm số không xuất hiện trong tệp; "
    "KHÔNG trả về họ tên, ngày sinh hay thông tin cá nhân học sinh. "
    "Chuẩn hóa tên môn ngắn gọn tiếng Việt (Toán, Ngữ văn, Tiếng Anh, Vật lý, Hóa học, Sinh học, "
    "Lịch sử, Địa lý, Tin học, Công nghệ, GDKT&PL, GDCD). "
    "Nếu bảng điểm chỉ có điểm trung bình môn thì đưa vào trường final_exam và để null các cột khác. "
    'Trả về JSON duy nhất: {"grades": [{"subject": "...", "oral": 8.0|null, "quiz15": 8.5|null, '
    '"midterm": 8.0|null, "final_exam": 8.5|null}]}.'
)


class OcrGradeRow(BaseModel):
    subject: str = Field(min_length=1, max_length=60)
    oral: float | None = Field(default=None, ge=0.0, le=10.0)
    quiz15: float | None = Field(default=None, ge=0.0, le=10.0)
    midterm: float | None = Field(default=None, ge=0.0, le=10.0)
    final_exam: float | None = Field(default=None, ge=0.0, le=10.0)


class _OcrGradesEnvelope(BaseModel):
    grades: list[OcrGradeRow] = Field(default_factory=list, max_length=20)


async def ocr_grades_from_document(
    http: httpx.AsyncClient,
    settings: Settings,
    *,
    data: bytes,
    mime_type: str,
) -> list[OcrGradeRow]:
    """Extract subject grades from an uploaded PDF/image transcript via Gemini multimodal."""
    contents = [
        {
            "role": "user",
            "parts": [
                {
                    "text": (
                        "Hãy trích xuất bảng điểm các môn học trong tài liệu đính kèm "
                        "theo đúng cấu trúc JSON quy định."
                    )
                },
                {
                    "inlineData": {
                        "mimeType": mime_type,
                        "data": base64.b64encode(data).decode("ascii"),
                    }
                },
            ],
        }
    ]
    parsed = await _call_gemini_json(
        http,
        settings,
        system_instruction=OCR_GRADES_SYSTEM_PROMPT,
        contents=contents,
        max_output_tokens=1200,
    )
    try:
        envelope = _OcrGradesEnvelope.model_validate(parsed)
    except ValidationError as exc:
        raise _UNAVAILABLE from exc
    return [
        row
        for row in envelope.grades
        if any(v is not None for v in (row.oral, row.quiz15, row.midterm, row.final_exam))
    ]
