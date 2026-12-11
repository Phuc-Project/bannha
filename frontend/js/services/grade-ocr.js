/**
 * Home nest — Trích xuất bảng điểm tự động từ tệp PDF / Ảnh (OCR)
 * ============================================================================
 * 1. Khi trực tuyến: gọi Backend `POST /api/v1/contact-book/ocr-grades` (Gemini Multimodal OCR)
 *    hỗ trợ cả PDF văn bản, PDF scan lẫn ảnh chụp bảng điểm/học bạ.
 * 2. Khi ngoại tuyến / kiểm thử cục bộ: sử dụng bộ giải nén luồng PDF nội bộ (DecompressionStream)
 *    để đọc văn bản trực tiếp từ tệp PDF và phân tách tên môn + điểm số (0..10).
 * 3. Tuyệt đối KHÔNG tự bịa điểm số nếu tệp không đọc được.
 */
(function initGradeOcr(global) {
  const { CONFIG } = global.BanNha;

  const MAX_BYTES = 5 * 1024 * 1024;
  const ALLOWED_MIMES = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
  ]);

  const SUBJECT_PATTERNS = [
    { name: 'Toán', re: /(?:môn\s*)?(?:toán\s*học|toán)(?=\s|:|\d|$)/i },
    { name: 'Ngữ văn', re: /(?:ngữ\s*văn|văn\s*học)(?=\s|:|\d|$)/i },
    { name: 'Tiếng Anh', re: /(?:tiếng\s*anh|ngoại\s*ngữ(?:\s*1)?|anh\s*văn)(?=\s|:|\d|$)/i },
    { name: 'Vật lý', re: /(?:vật\s*l[ýí])(?=\s|:|\d|$)/i },
    { name: 'Hóa học', re: /(?:h[óo]a\s*học|môn\s*h[óo]a)(?=\s|:|\d|$)/i },
    { name: 'Sinh học', re: /(?:sinh\s*học|môn\s*sinh)(?=\s|:|\d|$)/i },
    { name: 'Lịch sử', re: /(?:lịch\s*sử)(?=\s|:|\d|$)/i },
    { name: 'Địa lý', re: /(?:địa\s*l[ýí])(?=\s|:|\d|$)/i },
    { name: 'Tin học', re: /(?:tin\s*học)(?=\s|:|\d|$)/i },
    { name: 'Công nghệ', re: /(?:công\s*nghệ)(?=\s|:|\d|$)/i },
    { name: 'GDKT&PL', re: /(?:gdkt\s*&?\s*pl|giáo\s*dục\s*kinh\s*tế|gdcd|giáo\s*dục\s*công\s*dân)(?=\s|:|\d|$)/i },
  ];

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
      reader.readAsDataURL(file);
    });
  }

  function inferMimeType(file) {
    if (file.type && ALLOWED_MIMES.has(file.type)) return file.type;
    const lower = String(file.name || '').toLowerCase();
    if (lower.endsWith('.pdf')) return 'application/pdf';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.webp')) return 'image/webp';
    return file.type || '';
  }

  function decodePdfLiteral(str) {
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
  }

  function extractPdfTextTokens(rawText) {
    const chunks = [];
    // Trích chuỗi nằm trong ngoặc đơn của lệnh Tj / TJ
    const tjRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m;
    while ((m = tjRe.exec(rawText)) !== null) {
      chunks.push(decodePdfLiteral(m[1]));
    }
    const arrRe = /\[([^\]]+)\]\s*TJ/g;
    while ((m = arrRe.exec(rawText)) !== null) {
      const inner = m[1];
      const parts = [];
      const litRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      let lm;
      while ((lm = litRe.exec(inner)) !== null) {
        parts.push(decodePdfLiteral(lm[1]));
      }
      if (parts.length) chunks.push(parts.join(''));
    }
    return chunks.join('\n');
  }

  async function tryInflateBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') return '';
    for (const fmt of ['deflate', 'deflate-raw']) {
      try {
        const ds = new DecompressionStream(fmt);
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const out = await new Response(ds.readable).arrayBuffer();
        const decoded = new TextDecoder('utf-8', { fatal: false }).decode(out);
        if (decoded && decoded.length > 4) return decoded;
      } catch {
        // Thử định dạng tiếp theo
      }
    }
    return '';
  }

  async function extractTextFromPdfBuffer(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    const latin = new TextDecoder('latin1').decode(u8);
    const pieces = [];

    // 1. Quét text không nén
    const direct = extractPdfTextTokens(latin);
    if (direct.trim()) pieces.push(direct);

    // 2. Giải nén các stream FlateDecode trong PDF
    const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
    let sm;
    let streamCount = 0;
    while ((sm = streamRe.exec(latin)) !== null && streamCount < 25) {
      streamCount += 1;
      const startOffset = sm.index + sm[0].indexOf('\n') + 1;
      const rawBody = sm[1];
      const endOffset = startOffset + rawBody.length;
      const slice = u8.slice(startOffset, endOffset);
      const inflated = await tryInflateBytes(slice);
      if (inflated) {
        const tok = extractPdfTextTokens(inflated);
        if (tok.trim()) pieces.push(tok);
      }
    }

    // 3. Nếu tệp PDF đơn giản chứa UTF-8 trực tiếp (không mã hóa font phức tạp)
    const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(u8);
    pieces.push(utf8Text.replace(/[^\p{L}\p{N}\s.,:/\-|]/gu, ' '));

    return pieces.join('\n');
  }

  function parseGradesFromPlainText(rawText) {
    const normalized = String(rawText || '')
      .replace(/\r/g, '\n')
      .replace(/[|;\t]+/g, ' ');
    const lines = normalized
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length >= 3);

    const foundBySubject = new Map();

    const extractScoresFromSegment = (seg) => {
      const nums = [];
      const numRe = /\b(10(?:[.,]0)?|[0-9](?:[.,][0-9]{1,2})?)\b/g;
      let nm;
      while ((nm = numRe.exec(seg)) !== null) {
        const val = Number(nm[1].replace(',', '.'));
        if (Number.isFinite(val) && val >= 0 && val <= 10) {
          nums.push(Math.round(val * 10) / 10);
        }
      }
      return nums;
    };

    const mapNumsToRow = (subject, nums) => {
      if (!nums.length) return null;
      if (nums.length === 1) {
        return { subject, oral: null, quiz15: null, midterm: null, finalExam: nums[0] };
      }
      if (nums.length === 2) {
        return { subject, oral: null, quiz15: null, midterm: nums[0], finalExam: nums[1] };
      }
      if (nums.length === 3) {
        return { subject, oral: null, quiz15: nums[0], midterm: nums[1], finalExam: nums[2] };
      }
      return {
        subject,
        oral: nums[0],
        quiz15: nums[1],
        midterm: nums[2],
        finalExam: nums[3],
      };
    };

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const sp of SUBJECT_PATTERNS) {
        if (foundBySubject.has(sp.name)) continue;
        const m = line.match(sp.re);
        if (!m) continue;
        const tail = line.slice((m.index || 0) + m[0].length);
        let nums = extractScoresFromSegment(tail);
        if (!nums.length && i + 1 < lines.length) {
          const nextLine = lines[i + 1];
          const nextHasSubject = SUBJECT_PATTERNS.some((other) => other.re.test(nextLine));
          if (!nextHasSubject) nums = extractScoresFromSegment(nextLine);
        }
        const row = mapNumsToRow(sp.name, nums);
        if (row) foundBySubject.set(sp.name, row);
      }
    }

    return [...foundBySubject.values()];
  }

  /**
   * Trích xuất điểm từ tệp PDF / ảnh bảng điểm.
   * Trả về `{ ok, grades, source, message }`.
   */
  async function extractGradesFromFile(file, { accessToken = null, online = true } = {}) {
    if (!file) return { ok: false, grades: [], message: 'Chưa chọn tệp bảng điểm.' };
    const mimeType = inferMimeType(file);
    if (!ALLOWED_MIMES.has(mimeType)) {
      return {
        ok: false,
        grades: [],
        message: 'Chỉ hỗ trợ tệp PDF hoặc ảnh chụp PNG/JPG/WEBP.',
      };
    }
    if (file.size > MAX_BYTES) {
      return {
        ok: false,
        grades: [],
        message: 'Tệp vượt quá 5 MB. Em hãy chọn tệp nhỏ hơn nhé.',
      };
    }

    const base64 = await fileToBase64(file);

    // 1. Ưu tiên OCR qua Backend Gemini (hỗ trợ cả PDF scan & ảnh chụp)
    if (online && CONFIG.api.baseUrl && accessToken) {
      try {
        const res = await global.BanNha.apiFetch('/api/v1/contact-book/ocr-grades', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              filename: file.name || 'bang-diem.pdf',
              mime_type: mimeType,
              content_base64: base64,
            }),
          },
        );
        if (res.ok) {
          const json = await res.json();
          const list = (json?.data?.grades || []).map((g) => ({
            subject: g.subject,
            oral: g.oral ?? null,
            quiz15: g.quiz15 ?? null,
            midterm: g.midterm ?? null,
            finalExam: g.final_exam ?? null,
          }));
          if (list.length) {
            return {
              ok: true,
              grades: list,
              source: 'server-ocr',
              message: `Đã nhận diện tự động ${list.length} môn học từ tệp ${file.name}.`,
            };
          }
        }
      } catch {
        // Thử đọc trực tiếp PDF nội bộ nếu mất kết nối máy chủ
      }
    }

    // 2. Trích xuất cục bộ với tệp PDF có lớp văn bản
    if (mimeType === 'application/pdf') {
      try {
        const buf = await file.arrayBuffer();
        const text = await extractTextFromPdfBuffer(buf);
        const grades = parseGradesFromPlainText(text);
        if (grades.length) {
          return {
            ok: true,
            grades,
            source: 'local-pdf',
            message: `Đã trích xuất ${grades.length} môn học từ tệp PDF ${file.name}. Vui lòng kiểm tra lại trước khi lưu.`,
          };
        }
      } catch {
        // Bỏ qua lỗi giải nén cục bộ
      }
      return {
        ok: false,
        grades: [],
        message:
          'Tệp PDF này là bản scan dạng ảnh hoặc chưa khớp định dạng bảng điểm. Vui lòng kết nối mạng (máy chủ OCR) để nhận diện hoặc nhập điểm thủ công.',
      };
    }

    return {
      ok: false,
      grades: [],
      message:
        'Nhận diện ảnh chụp bảng điểm cần kết nối máy chủ trực tuyến. Vui lòng bật mạng hoặc tải tệp PDF xuất từ sổ điểm điện tử.',
    };
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.gradeOcr = {
    fileToBase64,
    inferMimeType,
    parseGradesFromPlainText,
    extractGradesFromFile,
  };
})(window);
