/**
 * Home nest — Module API Gia sư Buổi tối (Chuẩn tri thức GDPT 2018, chặt rule, không lan man)
 * ============================================================================
 * 1. Ẩn thông tin định danh cá nhân (SĐT, mã HS) trước khi gọi mạng.
 * 2. Kiểm tra an toàn tâm lý ngay trên máy (đồng bộ từ khóa với backend/app/ai/safety.py).
 * 3. Khi mất mạng / chưa kết nối backend: chỉ trả lời bằng tri thức chuẩn đã kiểm chứng
 *    (tính toán toán học thật, công thức chuẩn SGK) hoặc báo trung thực — TUYỆT ĐỐI KHÔNG bịa kiến thức.
 */
(function initAiTutorApi(global) {
  const { CONFIG } = global.BanNha;

  const DISTRESS_KEYWORDS = [
    'tự tử',
    'muốn chết',
    'không muốn sống',
    'chán sống',
    'tự làm đau',
    'rạch tay',
    'nhảy lầu',
    'uống thuốc sâu',
    'uống thuốc ngủ',
    'bị đánh',
    'bị bắt nạt',
    'bị dọa',
    'bị xâm hại',
    'sợ về phòng',
    'không dám về phòng',
    'tuyệt vọng',
  ];

  const DISTRESS_CARE_MESSAGE =
    'Thầy cô rất quan tâm đến em. Em không phải chịu đựng chuyện này một mình đâu nhé. ' +
    'Em hãy bấm sang mục Y tế & SOS để gọi ngay thầy cô Quản sinh hoặc cán bộ Y tế, hoặc sang phòng trực để được lắng nghe và giúp đỡ ngay lúc này.';

  const STRICT_DIRECT_RULES =
    'Bạn là Gia sư học tập GDPT 2018 Việt Nam. Quy tắc cứng: ' +
    '(1) Trả lời ngắn gọn, đúng trọng tâm, không xã giao lan man; ' +
    '(2) Kiểm tra kỹ phép tính và công thức, nếu đề thiếu dữ kiện phải hỏi lại, không tự bịa; ' +
    '(3) Dùng ký tự Unicode sạch (x², √, Δ, →), cấm dùng LaTeX ($...$, \\frac) và cấm markdown (**).';

  const OFF_TOPIC_RE =
    /\b(liên quân|free fire|pubg|tiktok|cá độ|lô đề|hack nick|tán gái|tán trai|truyện cười|kể chuyện ma)\b/i;

  function detectDistress(text) {
    const normalized = String(text || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    return DISTRESS_KEYWORDS.some((kw) => normalized.includes(kw));
  }

  function stripStudentPii(text) {
    return String(text || '')
      .replace(/\b0\d{9}\b/g, '[SĐT]')
      .replace(/\bHS\d{2}[A-Z]\d{2}\b/gi, '[MÃ_HS]');
  }

  function cleanPlainMath(text) {
    return String(text || '')
      .replace(/\*\*|__|\$\$|\$/g, '')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\le/g, '≤')
      .replace(/\\ge/g, '≥')
      .replace(/\\neq/g, '≠')
      .replace(/\\pi/g, 'π')
      .replace(/\\Rightarrow|\\rightarrow/g, '→')
      .trim();
  }

  function fmtNum(n) {
    const rounded = Math.round(n * 1000) / 1000;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
  }

  /**
   * Trích hệ số (a, b, c) từ biểu thức bậc hai dạng `ax^2 + bx + c` hoặc `ax² + bx + c`.
   * Trả về null nếu không nhận diện chắc chắn -> tránh đoán sai.
   */
  function parseQuadratic(text) {
    const normalized = String(text || '')
      .replace(/²/g, '^2')
      .replace(/−|–/g, '-')
      .replace(/\s+/g, '');
    const m = normalized.match(/([+-]?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?x)?([+-]\d+(?:\.\d+)?)?/i);
    if (!m) return null;
    const parseCoeff = (raw, isLinear = false) => {
      if (!raw) return isLinear ? 0 : 1;
      const cleaned = raw.replace(/x$/i, '');
      if (cleaned === '' || cleaned === '+') return 1;
      if (cleaned === '-') return -1;
      const val = Number(cleaned);
      return Number.isFinite(val) ? val : null;
    };
    const a = parseCoeff(m[1], false);
    const b = m[2] ? parseCoeff(m[2], true) : 0;
    const c = m[3] ? Number(m[3]) : 0;
    if (!a || !Number.isFinite(b) || !Number.isFinite(c)) return null;
    return { a, b, c };
  }

  function buildVerifiedOfflineReply({ subject, action, question, attemptCount, history = [] }) {
    const q = String(question || '').trim();
    const lower = q.toLowerCase();

    if (OFF_TOPIC_RE.test(lower)) {
      return {
        reply:
          'Phòng tự học buổi tối chỉ hỗ trợ bài tập và kiến thức các môn học trên lớp. Em gửi câu hỏi bài học cần ôn để thầy cô hướng dẫn ngay nhé.',
        step: 'refusal',
        source: 'local-rules',
      };
    }

    // 1. Câu hỏi lý thuyết trực tiếp — trả lời thẳng, chuẩn SGK GDPT 2018
    if (/trục đối xứng/i.test(lower) && !parseQuadratic(q)) {
      return {
        reply:
          'Trục đối xứng của đồ thị hàm số bậc hai y = ax² + bx + c (a ≠ 0) là đường thẳng đứng:\n' +
          '• x = -b / (2a)\n' +
          'Ví dụ: với y = x² - 4x + 3 (a = 1, b = -4), trục đối xứng là x = -(-4)/(2·1) = 2.',
        step: 'concept',
        source: 'local-kb',
      };
    }

    if (/định luật\s*1\s*newton|định luật\s*i\s*newton|quán tính/i.test(lower)) {
      return {
        reply:
          'Định luật I Newton (Quán tính):\n' +
          '• Nếu một vật không chịu tác dụng của lực nào hoặc hợp lực bằng 0 thì vật đang đứng yên sẽ tiếp tục đứng yên, đang chuyển động sẽ tiếp tục chuyển động thẳng đều.\n' +
          '• Ý nghĩa: Lực không phải nguyên nhân duy trì chuyển động mà là nguyên nhân làm thay đổi vận tốc.',
        step: 'concept',
        source: 'local-kb',
      };
    }

    if (/định luật\s*2\s*newton|định luật\s*ii\s*newton|a\s*=\s*f\s*\/\s*m/i.test(lower)) {
      return {
        reply:
          'Định luật II Newton:\n' +
          '• Công thức: F = m · a  hay  a = F / m\n' +
          '• Ký hiệu & đơn vị: F là hợp lực (N), m là khối lượng (kg), a là gia tốc (m/s²).\n' +
          '• Ví dụ: Vật m = 2 kg chịu hợp lực F = 6 N → gia tốc a = 6 / 2 = 3 m/s².',
        step: 'concept',
        source: 'local-kb',
      };
    }

    if (/định luật\s*3\s*newton|định luật\s*iii\s*newton/i.test(lower)) {
      return {
        reply:
          'Định luật III Newton:\n' +
          '• Khi vật A tác dụng lên vật B một lực F_AB thì vật B cũng tác dụng lại vật A một lực F_BA cùng giá, cùng độ lớn, ngược chiều: F_AB = -F_BA.\n' +
          '• Lưu ý: Hai lực này đặt vào hai vật khác nhau nên không triệt tiêu nhau.',
        step: 'concept',
        source: 'local-kb',
      };
    }

    // Tìm biểu thức bậc hai ở câu hiện tại; chỉ tìm ngược lịch sử khi đang học Toán và là câu nối tiếp / mở lời giải
    const isMathSubject = !subject || /^toán/i.test(String(subject).trim());
    let quad = parseQuadratic(q);
    let quadContextLower = lower;
    const looksLikeQuadFollowUp =
      action === 'solution' ||
      /x_?i|y_?i|\b[abc]\s*=|delta|Δ|đỉnh|parabol|nghiệm|bước tiếp|đúng không|sai ở đâu/i.test(lower);
    if (!quad && isMathSubject && looksLikeQuadFollowUp && Array.isArray(history) && history.length) {
      for (let i = history.length - 1; i >= 0; i -= 1) {
        const msg = history[i];
        if (msg?.sender === 'student' && msg.text) {
          const found = parseQuadratic(msg.text);
          if (found) {
            quad = found;
            quadContextLower = `${msg.text} ${q}`.toLowerCase();
            break;
          }
        }
      }
    }

    // 2. Bài toán Parabol / Hàm bậc hai có hệ số rõ ràng -> TÍNH TOÁN THẬT 100%
    if (quad && /đỉnh|parabol|trục|hàm|y\s*=/.test(quadContextLower)) {
      const { a, b, c } = quad;
      const xI = -b / (2 * a);
      const yI = a * xI * xI + b * xI + c;
      const concave = a > 0 ? 'hướng lên trên' : 'hướng xuống dưới';

      if (action === 'solution' && attemptCount >= CONFIG.aiTutor.minAttemptsForSolution) {
        return {
          reply:
            `1) Xác định hệ số: a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.\n` +
            `2) Hoành độ đỉnh: x_I = -b / (2a) = -(${fmtNum(b)}) / (2 · ${fmtNum(a)}) = ${fmtNum(xI)}.\n` +
            `3) Thay x_I = ${fmtNum(xI)} vào hàm số: y_I = ${fmtNum(a)}·(${fmtNum(xI)})² + (${fmtNum(b)})·(${fmtNum(xI)}) + (${fmtNum(c)}) = ${fmtNum(yI)}.\n` +
            `→ Đáp số: Đỉnh I(${fmtNum(xI)}; ${fmtNum(yI)}), trục đối xứng x = ${fmtNum(xI)}, bề lõm ${concave}.`,
          step: 'solution',
          source: 'local-solver',
        };
      }

      // Kiểm tra câu trả lời thử x_I của học sinh — KHÔNG khen bừa nếu tính sai
      const studentXMatch = lower.match(/x_?i\s*=\s*([+-]?\d+(?:[.,]\d+)?)/);
      if (studentXMatch) {
        const studentX = Number(studentXMatch[1].replace(',', '.'));
        if (Math.abs(studentX - xI) < 1e-6) {
          return {
            reply:
              `Đúng rồi, hoành độ đỉnh x_I = ${fmtNum(xI)}.\n` +
              `• Bước tiếp theo: thay x = ${fmtNum(xI)} vào hàm số ban đầu để tính tung độ y_I.\n` +
              `Em tính ra y_I bằng bao nhiêu?`,
            step: 'hint',
            source: 'local-solver',
          };
        }
        return {
          reply:
            `Giá trị x_I = ${studentXMatch[1]} chưa chính xác nhé.\n` +
            `• Em kiểm tra lại dấu của b trong công thức x_I = -b / (2a) với a = ${fmtNum(a)}, b = ${fmtNum(b)}.\n` +
            `Thay lại vào công thức thì x_I bằng bao nhiêu?`,
          step: 'hint',
          source: 'local-solver',
        };
      }

      if (attemptCount === 0) {
        return {
          reply:
            `Với hàm bậc hai này, bước 1 em xác định đúng 3 hệ số a, b, c trước nhé.\n` +
            `• Công thức hoành độ đỉnh: x_I = -b / (2a).\n` +
            `Em đọc giúp thầy cô: a, b, c bằng bao nhiêu và tính được x_I bằng mấy?`,
          step: 'hint',
          source: 'local-solver',
        };
      }

      return {
        reply:
          `Khi đã có hoành độ đỉnh x_I = -b / (2a), bước tiếp theo là thay x_I vào hàm số ban đầu để tính tung độ y_I.\n` +
          `Em thử thay x_I vào và tính xem y_I ra bao nhiêu? (Em đã có thể bấm "Xem lời giải" để đối chiếu).`,
        step: 'hint',
        source: 'local-solver',
      };
    }

    // 3. Phương trình bậc hai ax² + bx + c = 0 -> TÍNH DELTA & NGHIỆM THẬT
    if (quad && /=\s*0|nghiệm|giải phương trình|gpt/i.test(quadContextLower)) {
      const { a, b, c } = quad;
      const delta = b * b - 4 * a * c;

      if (action === 'solution' && attemptCount >= CONFIG.aiTutor.minAttemptsForSolution) {
        let conclusion = '';
        if (delta < 0) {
          conclusion = 'Vì Δ < 0 nên phương trình vô nghiệm thực.';
        } else if (delta === 0) {
          const x0 = -b / (2 * a);
          conclusion = `Vì Δ = 0 nên phương trình có nghiệm kép: x = -b / (2a) = ${fmtNum(x0)}.`;
        } else {
          const sq = Math.sqrt(delta);
          const x1 = (-b - sq) / (2 * a);
          const x2 = (-b + sq) / (2 * a);
          conclusion = `Vì Δ > 0 (√Δ = ${fmtNum(sq)}) nên có 2 nghiệm phân biệt: x₁ = ${fmtNum(x1)}, x₂ = ${fmtNum(x2)}.`;
        }
        return {
          reply:
            `1) Hệ số: a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.\n` +
            `2) Tính biệt thức: Δ = b² - 4ac = (${fmtNum(b)})² - 4·(${fmtNum(a)})·(${fmtNum(c)}) = ${fmtNum(delta)}.\n` +
            `3) Kết luận: ${conclusion}`,
          step: 'solution',
          source: 'local-solver',
        };
      }

      return {
        reply:
          `Đây là phương trình bậc hai dạng ax² + bx + c = 0.\n` +
          `• Công thức biệt thức: Δ = b² - 4ac.\n` +
          `Em xác định a, b, c và tính giúp thầy cô Δ bằng bao nhiêu?`,
        step: 'hint',
        source: 'local-solver',
      };
    }

    // 4. Hỏi bước tiếp theo tính y_I khi đã có x_I (chưa nêu hàm số cụ thể)
    if (/x_?i\s*=/.test(lower) && /y_?i/i.test(lower)) {
      return {
        reply:
          'Để tính tung độ đỉnh y_I, em thay trực tiếp giá trị x_I vào hàm số y = ax² + bx + c ban đầu.\n' +
          'Ví dụ: với y = x² - 4x + 3 và x_I = 2 → y_I = 2² - 4·2 + 3 = -1.\n' +
          'Em gửi kèm công thức hàm số cụ thể để thầy cô kiểm tra kết quả cho em nhé.',
        step: 'hint',
        source: 'local-kb',
      };
    }

    // 5. Khi đang ngoại tuyến / backend chưa sẵn sàng cho đề tự do -> TRUNG THỰC, KHÔNG BỊA KIẾN THỨC
    return {
      reply:
        `Hiện máy chủ Gia sư trực tuyến chưa kết nối được nên chưa thể giải chi tiết câu môn ${subject} này.\n` +
        `Trong lúc chờ có mạng, em tự nháp theo 2 bước: (1) Gạch chân dữ kiện đã cho & yêu cầu cần tìm; (2) Ghi lại công thức/quy tắc chính của bài. Khi có sóng, gửi lại câu hỏi để được kiểm tra chính xác nhé.`,
      step: 'hint',
      source: 'local-honest',
    };
  }

  /**
   * Hàm chính gọi API Gia sư AI
   */
  async function askTutor({
    gradeLevel = '',
    subject,
    topicTitle,
    action = 'ask',
    question,
    attemptCount = 0,
    history = [],
    attachment = null,
    accessToken = null,
    online = true,
  }) {
    const cleanQuestion = stripStudentPii(question);

    if (detectDistress(cleanQuestion)) {
      return { reply: DISTRESS_CARE_MESSAGE, step: 'care', distress: true, source: 'safety-guard' };
    }

    if (OFF_TOPIC_RE.test(cleanQuestion)) {
      return {
        reply:
          'Phòng tự học buổi tối chỉ hỗ trợ bài tập và kiến thức các môn học trên lớp. Em gửi câu hỏi bài học cần ôn để thầy cô hướng dẫn ngay nhé.',
        step: 'refusal',
        distress: false,
        source: 'guardrail',
      };
    }

    // 1. Gọi qua Backend FastAPI `/api/v1/tutor/ask`
    if (online && CONFIG.aiTutor.mode === 'backend' && CONFIG.api.baseUrl && accessToken) {
      try {
        const res = await global.BanNha.apiFetch('/api/v1/tutor/ask', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            grade_level: gradeLevel || null,
            subject,
            topic: topicTitle || null,
            action,
            question: cleanQuestion,
            attempt_count: attemptCount,
            history: history.slice(-6).map((m) => ({
              role: m.sender === 'student' ? 'user' : 'assistant',
              content: stripStudentPii(m.text),
            })),
            attachment_base64: attachment?.base64 || null,
            attachment_mime: attachment?.mimeType || null,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.reply) {
            return {
              reply: cleanPlainMath(json.data.reply),
              step: json.data.step || action,
              distress: Boolean(json.data.distress),
              remainingToday:
                typeof json.data.remaining_today === 'number'
                  ? json.data.remaining_today
                  : undefined,
              source: 'backend-api',
            };
          }
        }
      } catch {
        // Fallback an toàn khi mất kết nối
      }
    }

    // 2. Gọi trực tiếp endpoint nhỏ nếu được cấu hình
    if (online && CONFIG.aiTutor.mode === 'direct' && CONFIG.aiTutor.endpoint) {
      try {
        const modeRule =
          action === 'solution'
            ? 'Trình bày lời giải từng bước ngắn gọn (tối đa 200 từ) và kiểm tra lại đáp số.'
            : 'Nếu hỏi lý thuyết thì trả lời trực tiếp ngắn gọn. Nếu là bài tập: KHÔNG đưa đáp số, chỉ gợi mở 1 bước tiếp theo (tối đa 100 từ).';
        const res = await fetch(CONFIG.aiTutor.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(CONFIG.aiTutor.apiKey ? { Authorization: `Bearer ${CONFIG.aiTutor.apiKey}` } : {}),
          },
          body: JSON.stringify({
            model: CONFIG.aiTutor.model,
            messages: [
              { role: 'system', content: `${STRICT_DIRECT_RULES} ${modeRule}` },
              {
                role: 'user',
                content: `[${gradeLevel ? `Lớp ${gradeLevel} - ` : ''}Môn ${subject}${topicTitle ? ` - ${topicTitle}` : ''}] ${cleanQuestion}`,
              },
            ],
            temperature: 0.15,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const content =
            data?.choices?.[0]?.message?.content || data?.reply || data?.data?.reply || '';
          if (content) {
            return {
              reply: cleanPlainMath(content),
              step: action,
              distress: false,
              source: 'direct-api',
            };
          }
        }
      } catch {
        // Fallback an toàn
      }
    }

    // 3. Fallback tri thức chuẩn & trung thực
    if (attachment && !parseQuadratic(cleanQuestion)) {
      return {
        reply:
          `Đã nhận tệp bài tập "${attachment.name}" (${gradeLevel ? `Lớp ${gradeLevel} · ` : ''}Môn ${subject}).\n` +
          `Hiện máy chủ Gia sư trực tuyến chưa kết nối để đọc ảnh/PDF tự động. Em có thể chép ngắn gọn đề bài vào ô chat bên dưới để thầy cô kiểm tra và gợi mở ngay nhé.`,
        step: 'hint',
        source: 'local-honest',
      };
    }

    return buildVerifiedOfflineReply({
      subject,
      topicTitle,
      action,
      question: cleanQuestion,
      attemptCount,
      history,
    });
  }

  /**
   * Bộ câu hỏi tự luyện chuẩn kiến thức theo đúng môn/chủ đề (đáp án đúng phân bố đa dạng 0..3)
   */
  function buildPracticeQuiz(topic) {
    const title = String(topic?.title || '').toLowerCase();
    const subj = String(topic?.subject || '').toLowerCase();

    if (title.includes('newton') || subj.includes('lý') || subj.includes('vật')) {
      return {
        topicId: topic.id,
        title: `5 câu tự luyện: ${topic.title}`,
        questions: [
          {
            q: 'Câu 1: Theo Định luật II Newton, biểu thức liên hệ giữa hợp lực F, khối lượng m và gia tốc a là gì?',
            options: ['a = F · m', 'F = m · a', 'F = m / a', 'a = m / F'],
            correct: 1,
            explanation: 'Định luật II Newton: gia tốc tỉ lệ thuận với hợp lực và tỉ lệ nghịch với khối lượng (a = F/m hay F = m·a).',
          },
          {
            q: 'Câu 2: Một vật khối lượng 4 kg chịu hợp lực không đổi 12 N sẽ thu được gia tốc bằng bao nhiêu?',
            options: ['48 m/s²', '0,33 m/s²', '3 m/s²', '8 m/s²'],
            correct: 2,
            explanation: 'Áp dụng a = F / m = 12 / 4 = 3 m/s².',
          },
          {
            q: 'Câu 3: Khi hợp lực tác dụng lên một vật đang chuyển động bằng 0, vật sẽ chuyển động như thế nào?',
            options: ['Chuyển động thẳng đều', 'Dừng lại ngay lập tức', 'Chuyển động nhanh dần đều', 'Chuyển động tròn đều'],
            correct: 0,
            explanation: 'Theo Định luật I Newton, khi hợp lực bằng 0, vật giữ nguyên trạng thái chuyển động thẳng đều.',
          },
          {
            q: 'Câu 4: Cặp lực và phản lực trong Định luật III Newton có đặc điểm nào sau đây?',
            options: ['Cùng chiều và cùng độ lớn', 'Đặt vào cùng một vật nên cân bằng nhau', 'Khác phương nhưng cùng độ lớn', 'Cùng giá, cùng độ lớn, ngược chiều, đặt vào hai vật khác nhau'],
            correct: 3,
            explanation: 'Lực và phản lực luôn xuất hiện từng cặp trên hai vật tương tác khác nhau.',
          },
          {
            q: 'Câu 5: Đơn vị chuẩn của lực trong hệ đo lường quốc tế SI là gì?',
            options: ['Jun (J)', 'Niutơn (N)', 'Oát (W)', 'Kilôgam (kg)'],
            correct: 1,
            explanation: '1 N = 1 kg·m/s² là đơn vị chuẩn của lực trong hệ SI.',
          },
        ],
      };
    }

    // Mặc định bộ Toán hàm bậc hai & Parabol (đáp án đúng phân bố đều 0, 1, 2, 3)
    return {
      topicId: topic.id,
      title: `5 câu tự luyện: ${topic.title}`,
      questions: [
        {
          q: 'Câu 1: Đồ thị hàm số y = x² - 4x + 3 có trục đối xứng là đường thẳng nào?',
          options: ['x = -2', 'x = 2', 'x = 4', 'x = -4'],
          correct: 1,
          explanation: 'Trục đối xứng x = -b/(2a) = -(-4)/(2·1) = 2.',
        },
        {
          q: 'Câu 2: Tọa độ đỉnh I của Parabol y = x² - 4x + 3 là điểm nào?',
          options: ['I(2; 3)', 'I(-2; 15)', 'I(2; -1)', 'I(1; 0)'],
          correct: 2,
          explanation: 'Với x_I = 2, thay vào hàm số ta được y_I = 2² - 4·2 + 3 = -1 → I(2; -1).',
        },
        {
          q: 'Câu 3: Khi hệ số a > 0, bề lõm của đồ thị hàm bậc hai y = ax² + bx + c hướng về phía nào?',
          options: ['Hướng lên trên', 'Hướng xuống dưới', 'Hướng sang trái', 'Hướng sang phải'],
          correct: 0,
          explanation: 'Với a > 0 bề lõm hướng lên trên (hàm đạt giá trị nhỏ nhất tại đỉnh).',
        },
        {
          q: 'Câu 4: Giao điểm của Parabol y = x² - 4x + 3 với trục tung Oy có tọa độ là gì?',
          options: ['(3; 0)', '(1; 0)', '(0; -4)', '(0; 3)'],
          correct: 3,
          explanation: 'Cho x = 0 ta được y = 3, nên giao điểm với Oy là (0; 3).',
        },
        {
          q: 'Câu 5: Hàm số y = -2x² + 4x + 1 đạt giá trị lớn nhất bằng bao nhiêu?',
          options: ['1', '3', '5', '-1'],
          correct: 1,
          explanation: 'Vì a = -2 < 0, hàm đạt GTLN tại x_I = -4/(2·(-2)) = 1 → y_max = -2(1)² + 4(1) + 1 = 3.',
        },
      ],
    };
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.aiTutorApi = {
    detectDistress,
    stripStudentPii,
    cleanPlainMath,
    askTutor,
    buildPracticeQuiz,
  };
})(window);
