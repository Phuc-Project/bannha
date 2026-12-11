/**
 * Home nest — Thuật toán nghiệp vụ chuẩn hóa (Pure Domain Selectors & Engines)
 * - Không lưu trùng dữ liệu dẫn xuất (điểm TB, quân số bếp, ghép đồ cũ đều tính từ nguồn đơn nhất).
 */
(function initDomain(global) {
  const ROLE_LABELS = {
    student: 'Học sinh nội trú',
    parent: 'Phụ huynh ở bản',
    teacher: 'Giáo viên chủ nhiệm',
    dorm_staff: 'Cán bộ Quản sinh',
    medical_staff: 'Nhân viên Y tế',
    kitchen_staff: 'Cán bộ Nhà bếp',
    admin: 'Quản trị nhà trường',
  };

  const MEAL_CUTOFF_HOURS = {
    breakfast: 5, // Trước 05:30 sáng cùng ngày
    lunch: 9, // Trước 09:30 sáng cùng ngày
    dinner: 15, // Trước 15:30 chiều cùng ngày
  };

  const MEAL_LABELS = {
    breakfast: 'Bữa sáng',
    lunch: 'Bữa trưa',
    dinner: 'Bữa tối',
  };

  /**
   * 1. Điểm trung bình môn học kỳ 1 theo hệ số 1 - 2 - 3:
   * (Miệng + 15p)×1 + Giữa kỳ×2 + Cuối kỳ×3
   */
  function calcWeightedAverage(row) {
    let weightedSum = 0;
    let totalWeight = 0;
    const add = (val, w) => {
      if (typeof val === 'number' && !Number.isNaN(val)) {
        weightedSum += val * w;
        totalWeight += w;
      }
    };
    add(row.oral, 1);
    add(row.quiz15, 1);
    add(row.midterm, 2);
    add(row.finalExam, 3);
    if (totalWeight === 0) return null;
    return Math.round((weightedSum / totalWeight) * 10) / 10;
  }

  /**
   * 2. Kiểm tra điều kiện báo cắt suất theo giờ Việt Nam
   */
  function canModifyMealCut(mealDate, mealType, todayIso, currentHour) {
    if (mealDate > todayIso) return true;
    if (mealDate < todayIso) return false;
    const limit = MEAL_CUTOFF_HOURS[mealType] ?? 9;
    return currentHour <= limit;
  }

  /**
   * 3. Liệt kê các bữa ăn nằm trong khoảng nghỉ về bản [fromDate..toDate]
   *    để tự động đồng bộ sang bảng `mealCuts` (tránh chồng chéo dữ liệu KTX & Bếp).
   */
  function expandLeaveMeals(fromDate, toDate) {
    const slots = [];
    const start = new Date(`${fromDate}T00:00:00Z`);
    const end = new Date(`${toDate}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      return slots;
    }
    const maxDays = 14;
    for (let i = 0; i <= maxDays; i++) {
      const cur = new Date(start.getTime() + i * 86400000);
      if (cur > end) break;
      const iso = cur.toISOString().slice(0, 10);
      if (iso === fromDate && iso === toDate) {
        slots.push({ date: iso, meal: 'lunch' }, { date: iso, meal: 'dinner' });
      } else if (iso === fromDate) {
        slots.push({ date: iso, meal: 'dinner' });
      } else if (iso === toDate) {
        slots.push({ date: iso, meal: 'breakfast' }, { date: iso, meal: 'lunch' });
      } else {
        slots.push(
          { date: iso, meal: 'breakfast' },
          { date: iso, meal: 'lunch' },
          { date: iso, meal: 'dinner' },
        );
      }
    }
    return slots;
  }

  /**
   * 4. Chấm điểm ghép cặp Ngân hàng đồ cũ (Greedy Priority Matching):
   *    Cùng danh mục (+50), khớp cỡ/khối (+25), áo ấm mùa đông (+20), mức cần gấp (+15).
   */
  function computeDonationMatches(donations, requests, profilesById) {
    const openOffers = donations.filter((d) => d.status === 'available');
    const openReqs = requests.filter((r) => r.status === 'open');
    const usedOfferIds = new Set();
    const pairs = [];

    const candidates = [];
    for (const req of openReqs) {
      for (const off of openOffers) {
        if (off.category !== req.category) continue;
        if (off.donorId === req.studentId) continue;
        let score = 50;
        const reasons = ['Cùng loại vật phẩm'];
        if (off.sizeOrGrade.toLowerCase() === req.sizeOrGrade.toLowerCase()) {
          score += 25;
          reasons.push(`Đúng cỡ/khối (${off.sizeOrGrade})`);
        }
        if (off.category === 'winter_coat') {
          score += 20;
          reasons.push('Ưu tiên giữ ấm mùa đông vùng cao');
        }
        if (req.urgency === 'high') {
          score += 15;
          reasons.push('Học sinh đang cần gấp');
        }
        candidates.push({ req, off, score, reason: reasons.join(' · ') });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const matchedReqIds = new Set();
    for (const c of candidates) {
      if (usedOfferIds.has(c.off.id) || matchedReqIds.has(c.req.id)) continue;
      usedOfferIds.add(c.off.id);
      matchedReqIds.add(c.req.id);
      const student = profilesById[c.req.studentId];
      pairs.push({
        offerId: c.off.id,
        requestId: c.req.id,
        itemTitle: c.off.title,
        category: c.off.category,
        sizeOrGrade: c.off.sizeOrGrade,
        recipientName: student ? student.fullName : c.req.studentId,
        recipientRoom: student ? student.room : '—',
        score: c.score,
        reason: c.reason,
      });
    }
    return pairs;
  }

  /**
   * 5. Trắc nghiệm hướng nghiệp 30 câu Holland (RIASEC)
   */
  const RIASEC_INFO = {
    R: {
      name: 'Thực tế – Kỹ thuật (R)',
      fit: 'Kỹ thuật điện, cơ khí nông lâm, chế biến nông sản, xây dựng hạ tầng vùng cao.',
    },
    I: {
      name: 'Nghiên cứu – Khoa học (I)',
      fit: 'Y dược, nông học giống cây trồng dược liệu, công nghệ thông tin, xét nghiệm.',
    },
    A: {
      name: 'Nghệ thuật – Sáng tạo (A)',
      fit: 'Thiết kế thổ cẩm ứng dụng, truyền thông du lịch bản địa, bảo tồn văn hóa.',
    },
    S: {
      name: 'Xã hội – Cộng đồng (S)',
      fit: 'Sư phạm vùng cao (cử tuyển), điều dưỡng y tế thôn bản, công tác xã hội.',
    },
    E: {
      name: 'Quản lý – Khởi nghiệp (E)',
      fit: 'Hợp tác xã nông sản đặc sản, quản trị du lịch cộng đồng homestay, kinh tế nông nghiệp.',
    },
    C: {
      name: 'Nghiệp vụ – Tổ chức (C)',
      fit: 'Kế toán xã/trường, hành chính công, tài chính ngân hàng chính sách.',
    },
  };

  function scoreRiasec(answersByGroup) {
    const entries = Object.entries(RIASEC_INFO).map(([code, meta]) => ({
      code,
      score: Number(answersByGroup[code] || 0),
      ...meta,
    }));
    entries.sort((a, b) => b.score - a.score);
    const top2 = entries.slice(0, 2);
    return {
      codePair: `${top2[0].code}${top2[1].code}`,
      primary: top2[0],
      secondary: top2[1],
      breakdown: entries,
    };
  }

  /**
   * 6. Phân tích học lực & khối xét tuyển từ Bảng điểm học sinh
   */
  function normalizeSubjectKey(name) {
    const lower = String(name || '').toLowerCase();
    if (/toán/.test(lower)) return 'toan';
    if (/văn/.test(lower)) return 'van';
    if (/anh|ngoại ngữ/.test(lower)) return 'anh';
    if (/vật\s*l[ýí]|\bl[ýí]\b/.test(lower)) return 'ly';
    if (/h[óo]a/.test(lower)) return 'hoa';
    if (/sinh/.test(lower)) return 'sinh';
    if (/sử/.test(lower)) return 'su';
    if (/địa/.test(lower)) return 'dia';
    if (/tin/.test(lower)) return 'tin';
    if (/công nghệ/.test(lower)) return 'congnghe';
    if (/gdcd|gdkt|pháp luật/.test(lower)) return 'gdktpl';
    return lower.trim();
  }

  const EXAM_BLOCKS = [
    { code: 'A00', label: 'A00 (Toán – Lý – Hóa)', keys: ['toan', 'ly', 'hoa'], isStem: true },
    { code: 'A01', label: 'A01 (Toán – Lý – Anh)', keys: ['toan', 'ly', 'anh'], isStem: true },
    { code: 'B00', label: 'B00 (Toán – Hóa – Sinh)', keys: ['toan', 'hoa', 'sinh'], isStem: true },
    { code: 'D07', label: 'D07 (Toán – Hóa – Anh)', keys: ['toan', 'hoa', 'anh'], isStem: true },
    { code: 'D01', label: 'D01 (Toán – Văn – Anh)', keys: ['toan', 'van', 'anh'], isStem: false },
    { code: 'C00', label: 'C00 (Văn – Sử – Địa)', keys: ['van', 'su', 'dia'], isStem: false },
  ];

  function analyzeAcademicProfile(studentGrades) {
    const list = Array.isArray(studentGrades) ? studentGrades : [];
    const byKey = {};
    const subjectItems = [];

    for (const row of list) {
      const avg = calcWeightedAverage(row);
      if (avg === null) continue;
      const key = normalizeSubjectKey(row.subject);
      byKey[key] = avg;
      subjectItems.push({ key, subject: row.subject, avg });
    }

    if (!subjectItems.length) {
      return {
        hasGrades: false,
        gpa: null,
        standing: 'Chưa có bảng điểm',
        strongSubjects: [],
        blocks: [],
        stemPotential: false,
        stemTopTotal: null,
        byKey: {},
      };
    }

    const gpa =
      Math.round(
        (subjectItems.reduce((sum, x) => sum + x.avg, 0) / subjectItems.length) * 10,
      ) / 10;
    const standing =
      gpa >= 9.0
        ? 'Xuất sắc'
        : gpa >= 8.0
          ? 'Giỏi'
          : gpa >= 6.5
            ? 'Khá'
            : gpa >= 5.0
              ? 'Đạt'
              : 'Cần cố gắng';

    const strongSubjects = [...subjectItems].sort((a, b) => b.avg - a.avg).slice(0, 3);

    const blocks = EXAM_BLOCKS.map((blk) => {
      const vals = blk.keys.map((k) => byKey[k]).filter((v) => typeof v === 'number');
      if (vals.length < 2) return null;
      const avgVal = vals.reduce((a, b) => a + b, 0) / vals.length;
      const projectedTotal = Math.round(avgVal * 3 * 10) / 10;
      return {
        code: blk.code,
        label: blk.label,
        isStem: blk.isStem,
        availableCount: vals.length,
        avg: Math.round(avgVal * 10) / 10,
        projectedTotal,
      };
    })
      .filter(Boolean)
      .sort((a, b) => b.projectedTotal - a.projectedTotal);

    // Ngưỡng tham khảo Học bổng Nhà nước STEM (NĐ 179/2026: Toán + 2 môn Lý/Hóa/Sinh/Anh ≥ 22,5/30)
    const stemBlocks = blocks.filter((b) => b.isStem && typeof byKey.toan === 'number');
    const stemTopTotal = stemBlocks.length ? stemBlocks[0].projectedTotal : null;
    const stemPotential = stemTopTotal !== null && stemTopTotal >= 22.5;

    return {
      hasGrades: true,
      gpa,
      standing,
      strongSubjects,
      blocks,
      stemPotential,
      stemTopTotal,
      byKey,
    };
  }

  const CAREER_CATALOG = [
    {
      title: 'Kỹ thuật phần mềm & Công nghệ thông tin',
      holland: ['I', 'R'],
      subjects: ['toan', 'ly', 'tin', 'anh'],
      blocks: 'A00, A01, D01',
      pathway: 'Đại học STEM (thuộc diện xét Học bổng Nhà nước NĐ 179/2026)',
    },
    {
      title: 'Vi mạch bán dẫn, Điện – Điện tử & Tự động hóa',
      holland: ['R', 'I'],
      subjects: ['toan', 'ly', 'hoa', 'congnghe'],
      blocks: 'A00, A01',
      pathway: 'Đại học Kỹ thuật STEM (mức học bổng NĐ 179/2026: 3,7–4,2 triệu/tháng)',
    },
    {
      title: 'Y khoa, Dược học & Kỹ thuật xét nghiệm',
      holland: ['I', 'S'],
      subjects: ['toan', 'hoa', 'sinh'],
      blocks: 'B00',
      pathway: 'Đại học Y Dược / Chỉ tiêu cử tuyển y tế vùng cao',
    },
    {
      title: 'Nông lâm nghiệp công nghệ cao & Dược liệu',
      holland: ['R', 'I'],
      subjects: ['sinh', 'hoa', 'toan', 'dia'],
      blocks: 'B00, A00',
      pathway: 'Đại học Nông Lâm / Phát triển kinh tế bản địa',
    },
    {
      title: 'Sư phạm (Toán, Tự nhiên hoặc Xã hội)',
      holland: ['S', 'I'],
      subjects: ['toan', 'van', 'ly', 'su'],
      blocks: 'A00, C00, D01',
      pathway: 'Đại học Sư phạm (miễn 100% học phí + sinh hoạt phí NĐ 116 & Cử tuyển)',
    },
    {
      title: 'Điều dưỡng & Chăm sóc sức khỏe cộng đồng',
      holland: ['S', 'R'],
      subjects: ['sinh', 'hoa', 'van'],
      blocks: 'B00, D08',
      pathway: 'Đại học / Cao đẳng Y tế & Cử tuyển trạm y tế xã',
    },
    {
      title: 'Thiết kế ứng dụng, Kiến trúc & Bảo tồn văn hóa',
      holland: ['A', 'R'],
      subjects: ['van', 'toan', 'su', 'dia'],
      blocks: 'C00, D01, V00',
      pathway: 'Đại học Mỹ thuật / Truyền thông văn hóa vùng cao',
    },
    {
      title: 'Truyền thông, Báo chí & Du lịch cộng đồng',
      holland: ['A', 'E'],
      subjects: ['van', 'anh', 'su', 'dia'],
      blocks: 'C00, D01',
      pathway: 'Đại học KHXH&NV / Khởi nghiệp du lịch sinh thái',
    },
    {
      title: 'Quản trị kinh doanh & Hợp tác xã nông sản',
      holland: ['E', 'C'],
      subjects: ['toan', 'van', 'anh', 'gdktpl'],
      blocks: 'D01, A01',
      pathway: 'Đại học Kinh tế / Thương mại điện tử đặc sản địa phương',
    },
    {
      title: 'Kế toán, Tài chính – Ngân hàng chính sách',
      holland: ['C', 'E'],
      subjects: ['toan', 'anh', 'tin', 'gdktpl'],
      blocks: 'A00, A01, D01',
      pathway: 'Đại học Tài chính / Hành chính – kế toán cấp xã, trường',
    },
  ];

  /**
   * Kết hợp Trắc nghiệm Holland (60%) + Học lực các môn (40%) để định hướng nghề nghiệp thực tế.
   */
  function scoreCareerWithAcademics(answersByGroup, studentGrades) {
    const base = scoreRiasec(answersByGroup);
    const academic = analyzeAcademicProfile(studentGrades);
    const scoreMap = Object.fromEntries(base.breakdown.map((b) => [b.code, b.score]));

    const recommendations = CAREER_CATALOG.map((item) => {
      const hAvg =
        item.holland.reduce((sum, code) => sum + (scoreMap[code] || 0), 0) /
        item.holland.length;
      const hollandPct = Math.min(100, Math.round((hAvg / 25) * 100));

      let acadPct = null;
      const matchedSubjs = [];
      if (academic.hasGrades) {
        const vals = [];
        for (const k of item.subjects) {
          if (typeof academic.byKey[k] === 'number') {
            vals.push(academic.byKey[k]);
            matchedSubjs.push(k);
          }
        }
        if (vals.length) {
          const avgSubj = vals.reduce((a, b) => a + b, 0) / vals.length;
          acadPct = Math.min(100, Math.round((avgSubj / 10) * 100));
        } else if (academic.gpa !== null) {
          acadPct = Math.min(100, Math.round((academic.gpa / 10) * 100));
        }
      }

      const combinedScore =
        acadPct !== null ? Math.round(hollandPct * 0.6 + acadPct * 0.4) : hollandPct;

      return {
        ...item,
        hollandPct,
        acadPct,
        combinedScore,
        matchedCount: matchedSubjs.length,
      };
    })
      .sort((a, b) => b.combinedScore - a.combinedScore)
      .slice(0, 3);

    return {
      ...base,
      academic,
      recommendations,
    };
  }

  /**
   * 7. Danh mục Học bổng chính quy uy tín & Chính sách Nhà nước (Cập nhật 2025–2026)
   */
  const OFFICIAL_SCHOLARSHIPS = [
    {
      id: 'sc-stem-nd179',
      title: 'Học bổng Nhà nước khối ngành STEM bậc Đại học (Nghị định 179/2026/NĐ-CP)',
      sponsor: 'Chính phủ Việt Nam · Bộ GD&ĐT',
      tag: 'Học bổng Nhà nước',
      deadline: 'Theo lịch nhập học ĐH hằng năm',
      amount: '3,7 – 5,5 triệu đồng/tháng (12 tháng/năm)',
      criteria:
        'Áp dụng cho 111 ngành thuộc 15 nhóm ngành STEM (Khoa học cơ bản, Vi mạch bán dẫn, Kỹ thuật then chốt, Công nghệ chiến lược, Chương trình tài năng). Điều kiện: Đạt giải Nhất/Nhì/Ba HSG Quốc gia/Quốc tế HOẶC tổng 3 môn tốt nghiệp THPT (bắt buộc có Toán + 2 môn trong Lý, Hóa, Sinh, Tiếng Anh) ≥ 22,5/30 điểm (không cộng ưu tiên) và thuộc nhóm 30% cao nhất toàn quốc theo nhóm ngành.',
    },
    {
      id: 'sc-vallet',
      title: 'Học bổng Odon Vallet (Tổ chức Gặp gỡ Việt Nam)',
      sponsor: 'Quỹ Vallet · Rencontres du Vietnam',
      tag: 'Học bổng chính quy',
      deadline: 'Tháng 5 – Tháng 6 hằng năm',
      amount: '17 triệu đồng/suất (THPT) · 34 triệu đồng/suất (Đại học)',
      criteria:
        'Dành cho học sinh THPT đạt học lực Giỏi/Xuất sắc (ưu tiên trường PTDTNT, trường chuyên và học sinh vượt khó) và sinh viên đại học hệ chính quy các ngành Khoa học Tự nhiên, Kỹ thuật, Công nghệ, Y sinh có ĐTBTL ≥ 7,5/10 (hoặc ≥ 3,0/4,0).',
    },
    {
      id: 'sc-vu-a-dinh',
      title: 'Quỹ Học bổng Vừ A Dính (Ươm mầm tương lai & Hỗ trợ sinh viên DTTS)',
      sponsor: 'Trung ương Đoàn TNCS Hồ Chí Minh · Quỹ Vừ A Dính',
      tag: 'Dành riêng HS DTTS',
      deadline: 'Tháng 8 – Tháng 9 hằng năm',
      amount: 'Hỗ trợ học phí / 12 triệu đồng/năm bậc Đại học',
      criteria:
        'Dành riêng cho học sinh, sinh viên dân tộc thiểu số, vùng sâu vùng xa, biên giới, hải đảo có tinh thần vượt khó, học lực Khá – Giỏi, đạo đức tốt, trúng tuyển đại học/cao đẳng chính quy.',
    },
    {
      id: 'sc-thien-tam',
      title: 'Học bổng Quỹ Thiện Tâm (Tập đoàn Vingroup)',
      sponsor: 'Quỹ Thiện Tâm – Vingroup',
      tag: 'Học bổng chính quy',
      deadline: 'Tháng 8 – Tháng 10 hằng năm',
      amount: 'Lên tới 100% học phí thực tế (trần 20 triệu đồng/năm học)',
      criteria:
        'Tân sinh viên và sinh viên hệ chính quy thuộc hộ nghèo, cận nghèo hoặc hoàn cảnh đặc biệt khó khăn; kết quả học tập đạt từ Khá trở lên (≥ 7,0/10 hoặc ≥ 2,5/4,0), nộp hồ sơ qua Phòng Công tác sinh viên trường đại học.',
    },
    {
      id: 'sc-tiep-suc',
      title: 'Học bổng "Tiếp sức đến trường" (Báo Tuổi Trẻ)',
      sponsor: 'Báo Tuổi Trẻ & Tỉnh/Thành đoàn',
      tag: 'Tân sinh viên',
      deadline: 'Tháng 8 – Tháng 10 hằng năm',
      amount: '15 triệu đồng/suất (suất đặc biệt 50 triệu đồng/4 năm + laptop)',
      criteria:
        'Tân sinh viên trúng tuyển đại học, cao đẳng hệ chính quy có hoàn cảnh đặc biệt khó khăn, ý chí vươn lên trong học tập, có xác nhận của địa phương và nhà trường.',
    },
    {
      id: 'sc-nd116-sp',
      title: 'Chính sách hỗ trợ sinh viên Sư phạm (Nghị định 116/2020/NĐ-CP)',
      sponsor: 'Nhà nước Việt Nam',
      tag: 'Học bổng Nhà nước',
      deadline: 'Ngay khi làm thủ tục nhập học ĐH',
      amount: 'Miễn 100% học phí + 3,63 triệu đồng/tháng sinh hoạt phí',
      criteria:
        'Sinh viên trúng tuyển các ngành đào tạo giáo viên trình độ đại học, cao đẳng sư phạm chính quy theo chỉ tiêu đặt hàng/giao nhiệm vụ của Nhà nước và cam kết công tác trong ngành giáo dục sau khi tốt nghiệp.',
    },
  ];

  const OFFICIAL_POLICY_ARTICLES = [
    {
      id: 'pa-stem-179',
      title: 'Hướng dẫn chuẩn bị hồ sơ Học bổng Nhà nước ngành STEM (NĐ 179/2026)',
      summary:
        'Học sinh lớp 10–12 nên chọn tổ hợp có Toán kết hợp 2 môn trong (Lý, Hóa, Sinh, Tiếng Anh), giữ điểm thi tốt nghiệp ≥ 22,5/30 (không tính điểm ưu tiên) để đủ điều kiện xét mức 3,7–5,5 triệu/tháng khi vào 111 ngành STEM ưu tiên.',
    },
    {
      id: 'pa-cutuyen-141',
      title: 'Chính sách Cử tuyển đối với học sinh dân tộc thiểu số (NĐ 141/2020/NĐ-CP)',
      summary:
        'Học sinh người dân tộc thiểu số thường trú liên tục từ 5 năm trở lên tại vùng đặc biệt khó khăn, có kết quả rèn luyện và học tập đạt chuẩn có thể đăng ký xét tuyển đại học không qua thi theo chỉ tiêu cử tuyển của UBND tỉnh.',
    },
    {
      id: 'pa-mien-hp-81',
      title: 'Miễn 100% học phí & hỗ trợ chi phí học tập (NĐ 81/2021/NĐ-CP)',
      summary:
        'Sinh viên là người dân tộc thiểu số thuộc hộ nghèo/cận nghèo hoặc dân tộc rất ít người tại vùng khó khăn được miễn 100% học phí đại học công lập và hưởng trợ cấp xã hội hằng tháng.',
    },
  ];

  global.BanNha = global.BanNha || {};
  global.BanNha.domain = {
    ROLE_LABELS,
    MEAL_LABELS,
    MEAL_CUTOFF_HOURS,
    RIASEC_INFO,
    OFFICIAL_SCHOLARSHIPS,
    OFFICIAL_POLICY_ARTICLES,
    calcWeightedAverage,
    canModifyMealCut,
    expandLeaveMeals,
    computeDonationMatches,
    scoreRiasec,
    analyzeAcademicProfile,
    scoreCareerWithAcademics,
  };
})(window);
