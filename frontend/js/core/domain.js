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
   * 3. Liệt kê các bữa ăn nằm trong khoảng nghỉ về nhà [fromDate..toDate]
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
      fit: 'Điện, cơ khí, sửa chữa ô tô – xe máy, chế biến nông sản, xây dựng.',
    },
    I: {
      name: 'Nghiên cứu – Khoa học (I)',
      fit: 'Khoa học tự nhiên, y tế, nông học – dược liệu, công nghệ thông tin.',
    },
    A: {
      name: 'Nghệ thuật – Sáng tạo (A)',
      fit: 'Thiết kế thổ cẩm, thủ công mỹ nghệ, truyền thông du lịch, bảo tồn văn hóa Cơ Tu.',
    },
    S: {
      name: 'Xã hội – Cộng đồng (S)',
      fit: 'Sư phạm, điều dưỡng – y tế, công tác xã hội.',
    },
    E: {
      name: 'Quản lý – Khởi nghiệp (E)',
      fit: 'Kinh doanh nhỏ, hợp tác xã nông sản, du lịch cộng đồng homestay.',
    },
    C: {
      name: 'Nghiệp vụ – Tổ chức (C)',
      fit: 'Kế toán, văn phòng, hành chính, tin học văn phòng.',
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
   * 6. Phân tích học lực từ Bảng điểm học sinh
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

    return {
      hasGrades: true,
      gpa,
      standing,
      strongSubjects,
      byKey,
    };
  }

  /**
   * Danh mục hướng đi sau THCS: mỗi mục gồm nhóm nghề, nhóm Holland phù hợp, môn nền tảng
   * và lộ trình (học THPT hoặc học nghề).
   */
  const CAREER_CATALOG = [
    {
      title: 'Công nghệ thông tin & Tin học văn phòng',
      holland: ['I', 'R'],
      subjects: ['toan', 'tin', 'anh', 'ly'],
      blocks: 'Toán, Tin học, Tiếng Anh',
      pathway: 'THPT (ưu tiên tổ hợp Toán – Lý – Tin) hoặc trung cấp/cao đẳng Công nghệ thông tin',
    },
    {
      title: 'Điện – Điện tử, Cơ khí & Sửa chữa ô tô, xe máy',
      holland: ['R', 'I'],
      subjects: ['toan', 'ly', 'congnghe'],
      blocks: 'Toán, Vật lý, Công nghệ',
      pathway: 'Học nghề ngay sau THCS (trung cấp) hoặc THPT rồi vào cao đẳng kỹ thuật',
    },
    {
      title: 'Y tế, Điều dưỡng & Chăm sóc sức khỏe cộng đồng',
      holland: ['I', 'S'],
      subjects: ['toan', 'hoa', 'sinh'],
      blocks: 'Toán, Hóa học, Sinh học',
      pathway: 'THPT (tổ hợp Khoa học tự nhiên) hoặc trung cấp/cao đẳng Điều dưỡng – Y tế',
    },
    {
      title: 'Nông lâm nghiệp công nghệ cao, Chăn nuôi – Thú y & Dược liệu',
      holland: ['R', 'I'],
      subjects: ['sinh', 'hoa', 'toan', 'dia'],
      blocks: 'Sinh học, Hóa học, Địa lý',
      pathway: 'Trung cấp/cao đẳng Nông lâm nghiệp hoặc THPT rồi học Nông lâm',
    },
    {
      title: 'Sư phạm & Giáo dục',
      holland: ['S', 'I'],
      subjects: ['toan', 'van', 'su', 'anh'],
      blocks: 'Toán, Ngữ văn, Tiếng Anh',
      pathway: 'THPT rồi thi vào ngành Sư phạm; có thể hỏi thầy cô về chính sách cử tuyển',
    },
    {
      title: 'May mặc, Thiết kế thổ cẩm & Thủ công mỹ nghệ',
      holland: ['A', 'R'],
      subjects: ['van', 'su', 'dia', 'toan'],
      blocks: 'Ngữ văn, Lịch sử, Mỹ thuật',
      pathway: 'Học nghề May – Thiết kế thời trang, Thủ công mỹ nghệ hoặc THPT rồi học Mỹ thuật ứng dụng',
    },
    {
      title: 'Du lịch cộng đồng, Nhà hàng – Khách sạn & Truyền thông',
      holland: ['A', 'E'],
      subjects: ['van', 'anh', 'su', 'dia'],
      blocks: 'Ngữ văn, Tiếng Anh, Địa lý',
      pathway: 'Trung cấp/cao đẳng Du lịch – Nhà hàng khách sạn hoặc THPT rồi học Du lịch, Truyền thông',
    },
    {
      title: 'Kinh doanh nhỏ, Hợp tác xã & Bán hàng trực tuyến',
      holland: ['E', 'C'],
      subjects: ['toan', 'van', 'anh', 'gdktpl'],
      blocks: 'Toán, Ngữ văn, Giáo dục kinh tế và pháp luật',
      pathway: 'THPT rồi học Kinh tế – Quản trị hoặc học nghề Kinh doanh, Thương mại điện tử',
    },
    {
      title: 'Kế toán, Văn phòng & Hành chính',
      holland: ['C', 'E'],
      subjects: ['toan', 'anh', 'tin', 'gdktpl'],
      blocks: 'Toán, Tin học, Tiếng Anh',
      pathway: 'Trung cấp/cao đẳng Kế toán – Văn thư hành chính hoặc THPT rồi học Tài chính – Kế toán',
    },
    {
      title: 'Xây dựng, Điện nước & Kỹ thuật công trình',
      holland: ['R', 'C'],
      subjects: ['toan', 'ly', 'congnghe'],
      blocks: 'Toán, Vật lý, Công nghệ',
      pathway: 'Học nghề Xây dựng, Điện nước dân dụng ngay sau THCS hoặc THPT rồi vào cao đẳng xây dựng',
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
   * 7. Hướng nghiệp sau THCS: chọn trường THPT & học nghề
   */
  const THPT_OPTIONS = [
    {
      title: 'THPT công lập (học phổ thông 3 năm)',
      tag: 'Phổ biến nhất',
      desc: 'Học 3 năm (lớp 10–12), thi tốt nghiệp THPT, phù hợp với em muốn học tiếp cao đẳng, đại học. Tuyển sinh lớp 10 theo hướng dẫn của Sở Giáo dục và Đào tạo.',
    },
    {
      title: 'THPT Dân tộc nội trú (tỉnh)',
      tag: 'Có ký túc xá',
      desc: 'Dành cho học sinh dân tộc thiểu số, ăn ở nội trú và được hỗ trợ theo chính sách. Em hỏi thầy cô chủ nhiệm về chỉ tiêu, hồ sơ và thời gian xét tuyển.',
    },
    {
      title: 'THPT chuyên / lớp chọn',
      tag: 'Học lực tốt',
      desc: 'Phù hợp em có học lực Giỏi, yêu thích một nhóm môn (Toán, Văn, Anh, Khoa học tự nhiên). Thường có kỳ thi tuyển riêng, cần ôn luyện từ sớm.',
    },
    {
      title: 'Giáo dục thường xuyên (GDTX)',
      tag: 'Linh hoạt',
      desc: 'Học chương trình THPT với thời gian linh hoạt, có thể vừa học văn hóa vừa học nghề. Phù hợp em cần cân đối điều kiện gia đình.',
    },
  ];

  const THPT_CHECKLIST = [
    'Trao đổi với gia đình và thầy cô chủ nhiệm về mong muốn học tiếp hay học nghề.',
    'So sánh các trường: khoảng cách đi lại, có nội trú hay không, tổ hợp môn, điểm chuẩn các năm trước.',
    'Chọn nguyện vọng theo năng lực học tập thật của mình, luôn có một phương án dự phòng.',
    'Chuẩn bị hồ sơ: học bạ, giấy khai sinh, giấy tờ xác nhận dân tộc và đối tượng ưu tiên (nếu có).',
    'Nộp hồ sơ đúng hạn theo hướng dẫn của nhà trường và Sở Giáo dục và Đào tạo.',
  ];

  const VOCATIONAL_OPTIONS = [
    { title: 'Điện dân dụng & công nghiệp', desc: 'Lắp đặt, sửa chữa điện, điện mặt trời; nhu cầu việc làm ổn định ở cả vùng cao và thành phố.' },
    { title: 'Cơ khí, sửa chữa ô tô – xe máy', desc: 'Nghề kỹ thuật dễ xin việc, có thể tự mở tiệm sửa chữa ngay tại địa phương.' },
    { title: 'Nông lâm nghiệp công nghệ cao, thú y', desc: 'Trồng trọt, chăn nuôi, chế biến nông sản, dược liệu – gắn với thế mạnh quê hương.' },
    { title: 'Du lịch, nhà hàng – khách sạn, homestay', desc: 'Phù hợp em giao tiếp tốt, yêu văn hóa Cơ Tu, muốn làm du lịch cộng đồng.' },
    { title: 'Điều dưỡng & chăm sóc sức khỏe', desc: 'Học điều dưỡng, hộ lý để làm việc tại trạm y tế, bệnh viện.' },
    { title: 'May, thiết kế thổ cẩm, thủ công mỹ nghệ', desc: 'Giữ nghề dệt thổ cẩm, đan lát, điêu khắc gỗ và bán sản phẩm trực tuyến.' },
    { title: 'Tin học văn phòng, kế toán, sửa chữa máy tính', desc: 'Công việc văn phòng, kinh doanh trực tuyến, hỗ trợ kỹ thuật.' },
    { title: 'Xây dựng, điện nước dân dụng', desc: 'Thợ xây dựng, hoàn thiện công trình, nhu cầu cao và thu nhập tốt.' },
  ];

  const VOCATIONAL_GUIDE = [
    'Sau THCS, em có thể học trung cấp nghề; học xong có thể học thêm văn hóa THPT hoặc học liên thông lên cao đẳng.',
    'Tìm hiểu kỹ nghề mình chọn: làm việc gì, thu nhập, cơ hội việc làm, có hợp sức khỏe và sở thích không.',
    'Nhờ thầy cô, gia đình hoặc Phòng Lao động – Thương binh và Xã hội huyện giới thiệu cơ sở dạy nghề uy tín.',
    'Hỏi rõ học phí và chính sách hỗ trợ học nghề dành cho học sinh dân tộc thiểu số, hộ nghèo, cận nghèo.',
    'Tham quan trường nghề, trao đổi cùng anh chị đã học trước khi quyết định.',
  ];

  /**
   * Gợi ý hướng đi theo học lực (ĐTB các môn trong Sổ liên lạc).
   */
  function suggestPathByStanding(academic) {
    if (!academic || !academic.hasGrades) {
      return 'Em chưa có bảng điểm trong Sổ liên lạc. Hãy nhờ thầy cô nhập điểm để hệ thống gợi ý sát hơn.';
    }
    if (academic.gpa >= 8.0) {
      return 'Học lực của em tốt: có thể cân nhắc THPT chuyên/lớp chọn hoặc THPT có tổ hợp phù hợp với môn thế mạnh.';
    }
    if (academic.gpa >= 6.5) {
      return 'Học lực khá: em phù hợp với THPT công lập hoặc THPT Dân tộc nội trú; nên củng cố các môn còn yếu trước kỳ tuyển sinh.';
    }
    return 'Em nên cùng thầy cô và gia đình cân nhắc cả hai hướng: ôn tập thêm để vào THPT hoặc học nghề phù hợp sở thích ngay sau THCS.';
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.domain = {
    ROLE_LABELS,
    MEAL_LABELS,
    MEAL_CUTOFF_HOURS,
    RIASEC_INFO,
    THPT_OPTIONS,
    THPT_CHECKLIST,
    VOCATIONAL_OPTIONS,
    VOCATIONAL_GUIDE,
    suggestPathByStanding,
    calcWeightedAverage,
    canModifyMealCut,
    expandLeaveMeals,
    computeDonationMatches,
    scoreRiasec,
    analyzeAcademicProfile,
    scoreCareerWithAcademics,
  };
})(window);
