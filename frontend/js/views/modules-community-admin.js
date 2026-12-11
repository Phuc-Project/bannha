/**
 * Home nest — Ngân hàng đồ cũ, Học bổng & Hướng nghiệp, Kho văn hóa & Quản trị (Khung cố định)
 */
(function initModulesCommunityAdmin(global) {
  const { esc } = global.BanNha.utils;
  const { ROLE_LABELS } = global.BanNha.domain;

  const CAT_LABELS = {
    winter_coat: 'Áo ấm mùa đông',
    uniform: 'Đồng phục trường',
    textbook: 'Sách giáo khoa & Dụng cụ học tập',
  };

  const HOLLAND_GROUPS = [
    {
      code: 'R',
      short: 'R · Kỹ thuật',
      label: 'Nhóm R — Thực tế & Kỹ thuật',
      questions: [
        { id: 'R1', text: 'Em thích sửa chữa đồ điện, xe đạp hoặc dụng cụ trong nhà.' },
        { id: 'R2', text: 'Em thích các hoạt động thực hành ngoài trời, trồng trọt hoặc chăn nuôi.' },
        { id: 'R3', text: 'Em thích tự tay lắp ráp mô hình, làm đồ gỗ hoặc đồ thủ công.' },
        { id: 'R4', text: 'Em thích tìm hiểu cách vận hành của máy móc, động cơ, thiết bị.' },
        { id: 'R5', text: 'Em thấy thoải mái hơn khi làm việc trực tiếp với vật thật thay vì ngồi giấy tờ.' },
      ],
    },
    {
      code: 'I',
      short: 'I · Khoa học',
      label: 'Nhóm I — Nghiên cứu & Khoa học',
      questions: [
        { id: 'I1', text: 'Em thích giải các bài toán khó hoặc câu đố tư duy logic.' },
        { id: 'I2', text: 'Em tò mò muốn biết nguyên lý khoa học đằng sau các hiện tượng tự nhiên.' },
        { id: 'I3', text: 'Em hứng thú với lĩnh vực y tế, dược liệu hoặc sinh học cây trồng.' },
        { id: 'I4', text: 'Em thích phân tích số liệu, tìm hiểu tin học và cách phần mềm hoạt động.' },
        { id: 'I5', text: 'Em thường đặt câu hỏi "tại sao" và thích tự tra cứu để tìm câu trả lời.' },
      ],
    },
    {
      code: 'A',
      short: 'A · Nghệ thuật',
      label: 'Nhóm A — Nghệ thuật & Sáng tạo',
      questions: [
        { id: 'A1', text: 'Em thích vẽ tranh, trang trí báo tường hoặc thiết kế hoa văn thổ cẩm.' },
        { id: 'A2', text: 'Em thích ca hát, chơi nhạc cụ dân tộc (khèn, sáo, đàn) hoặc múa.' },
        { id: 'A3', text: 'Em thích viết văn, làm thơ hoặc kể lại câu chuyện quê hương theo cách riêng.' },
        { id: 'A4', text: 'Em thích chụp ảnh, quay video giới thiệu cảnh đẹp và đời sống bản làng.' },
        { id: 'A5', text: 'Em thích sự sáng tạo tự do hơn là làm theo khuôn mẫu cố định.' },
      ],
    },
    {
      code: 'S',
      short: 'S · Xã hội',
      label: 'Nhóm S — Xã hội & Cộng đồng',
      questions: [
        { id: 'S1', text: 'Em thích giảng bài lại cho bạn cùng lớp hoặc hướng dẫn các em khóa dưới.' },
        { id: 'S2', text: 'Em sẵn sàng lắng nghe, an ủi khi bạn bè trong phòng KTX có chuyện buồn.' },
        { id: 'S3', text: 'Em thích tham gia hoạt động tình nguyện, chăm sóc sức khỏe cộng đồng.' },
        { id: 'S4', text: 'Em mong muốn sau này làm công việc giúp ích trực tiếp cho bà con ở bản.' },
        { id: 'S5', text: 'Em làm việc nhóm tốt và dễ kết nối mọi người lại với nhau.' },
      ],
    },
    {
      code: 'E',
      short: 'E · Quản lý',
      label: 'Nhóm E — Quản lý & Khởi nghiệp',
      questions: [
        { id: 'E1', text: 'Em tự tin làm lớp trưởng, đội trưởng hoặc điều phối hoạt động tập thể.' },
        { id: 'E2', text: 'Em thích thuyết trình, giới thiệu ý tưởng để thuyết phục người khác.' },
        { id: 'E3', text: 'Em hứng thú với việc bán đặc sản vùng cao hoặc làm du lịch cộng đồng.' },
        { id: 'E4', text: 'Em thích đặt mục tiêu rõ ràng và chủ động tìm cách đạt được kết quả cao.' },
        { id: 'E5', text: 'Em không ngại đứng ra giải quyết vấn đề khi nhóm gặp khó khăn.' },
      ],
    },
    {
      code: 'C',
      short: 'C · Nghiệp vụ',
      label: 'Nhóm C — Tổ chức & Nghiệp vụ',
      questions: [
        { id: 'C1', text: 'Em thích sắp xếp góc học tập, giường tủ và hồ sơ thật ngăn nắp, khoa học.' },
        { id: 'C2', text: 'Em làm tốt các việc đòi hỏi sự cẩn thận, ghi chép số liệu chính xác.' },
        { id: 'C3', text: 'Em thích làm việc theo lịch trình, quy trình rõ ràng từng bước.' },
        { id: 'C4', text: 'Em thích tổng hợp bảng biểu, thu chi quỹ lớp hoặc thống kê danh sách.' },
        { id: 'C5', text: 'Em luôn kiểm tra kỹ lại bài làm và giấy tờ trước khi nộp.' },
      ],
    },
  ];

  function computeHollandScores(answers) {
    const scores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    for (const grp of HOLLAND_GROUPS) {
      for (const q of grp.questions) {
        scores[grp.code] += Number(answers[q.id] || 0);
      }
    }
    return scores;
  }

  function renderDonationsView(state) {
    const role = state.session.activeRole;
    const user = global.BanNha.store.getCurrentUser();
    const canMatch = role === 'dorm_staff' || role === 'admin' || role === 'teacher';
    const suggestions = global.BanNha.store.getDonationSuggestions();
    const availableCount = state.donations.filter((d) => d.status === 'available').length;

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Ngân hàng đồ cũ nội trú</h1>
            <span class="text-muted">Ẩn danh người tặng, giữ kín cho người nhận</span>
          </div>
          <span class="chip">Ưu tiên áo ấm mùa đông</span>
        </div>

        <div class="workspace-grid workspace-2">
          <div class="panel-card">
            <div class="row-between">
              <h3>Đồ đang sẵn sàng trao tặng</h3>
              <span class="chip chip-muted">${availableCount} món sẵn sàng</span>
            </div>
            <div class="panel-body">
              ${
                state.donations.length
                  ? state.donations
                      .map(
                        (d) => `
                      <div class="card-sunken stack-sm">
                        <div class="row-between">
                          <strong>${esc(d.title)}</strong>
                          <span class="chip ${d.status === 'available' ? 'chip-success' : 'chip-muted'}">
                            ${d.status === 'available' ? esc(d.sizeOrGrade) : 'Đã trao tận tay'}
                          </span>
                        </div>
                        <p class="text-muted">${esc(CAT_LABELS[d.category] || d.category)} · Người tặng ẩn danh</p>
                      </div>`,
                      )
                      .join('')
                  : '<p class="text-muted">Hiện chưa có vật phẩm nào trên kệ.</p>'
              }
            </div>

            <form class="stack-sm" style="padding-top:0.5rem;border-top:1px solid var(--color-line);flex-shrink:0" data-form="create-donation">
              <h4>Đóng góp sách vở hoặc áo ấm</h4>
              <div class="grid-2">
                <select name="category" class="select" aria-label="Loại vật phẩm">
                  <option value="winter_coat">Áo ấm mùa đông</option>
                  <option value="textbook">Sách giáo khoa</option>
                  <option value="uniform">Đồng phục</option>
                </select>
                <input name="sizeOrGrade" class="input" placeholder="Cỡ / Khối lớp (VD: Size L)" required />
              </div>
              <div class="chat-composer-row">
                <input name="title" class="input" placeholder="Tên món đồ và tình trạng..." required />
                <button type="submit" class="btn btn-primary btn-sm">Đăng tặng</button>
              </div>
            </form>
          </div>

          <div class="panel-card">
            ${
              canMatch
                ? `<div class="row-between">
                    <h3>Đề xuất ghép đồ phù hợp</h3>
                    <span class="chip">${suggestions.length} đề xuất</span>
                  </div>
                  <div class="panel-body">
                    ${
                      suggestions
                        .map(
                          (s) => `
                      <div class="card-sunken stack-sm">
                        <div class="row-between">
                          <strong>${esc(s.itemTitle)}</strong>
                          <span class="chip chip-success">${s.score >= 85 ? 'Rất phù hợp' : 'Phù hợp'}</span>
                        </div>
                        <p>Người nhận: <strong>${esc(s.recipientName)}</strong> (Phòng ${esc(s.recipientRoom)})</p>
                        <p class="text-muted">${esc(s.reason)}</p>
                        <div>
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            data-action="confirm-donation-match"
                            data-offer-id="${s.offerId}"
                            data-req-id="${s.requestId}"
                          >
                            Xác nhận đã trao tận tay
                          </button>
                        </div>
                      </div>`,
                        )
                        .join('') || '<p class="text-muted">Các nhu cầu hiện tại đều đã được ghép xong.</p>'
                    }
                  </div>`
                : `<h3>Đăng ký nhận hỗ trợ kín đáo</h3>
                  <div class="alert alert-info">
                    Chỉ mình em và thầy cô Quản sinh nhìn thấy đơn đăng ký này.
                  </div>
                  <form class="stack-sm" data-form="create-item-request">
                    <div class="grid-2">
                      <select name="category" class="select" aria-label="Vật phẩm cần">
                        <option value="winter_coat">Áo ấm mùa đông</option>
                        <option value="textbook">Sách giáo khoa / Vở viết</option>
                        <option value="uniform">Đồng phục trường</option>
                      </select>
                      <input name="sizeOrGrade" class="input" placeholder="Cỡ áo / Khối lớp (VD: Size M)" required />
                    </div>
                    <textarea name="note" class="textarea" placeholder="Ghi chú thêm cho thầy cô Quản sinh..." required></textarea>
                    <button type="submit" class="btn btn-primary btn-sm">Gửi đăng ký kín đáo</button>
                  </form>
                  <div class="row-between" style="padding-top:0.45rem;border-top:1px solid var(--color-line)">
                    <span class="text-muted">Theo dõi trạng thái đơn riêng tại Hồ sơ cá nhân.</span>
                    <button type="button" class="btn btn-ghost btn-sm" data-nav="/account">Mở Hồ sơ</button>
                  </div>`
            }
          </div>
        </div>
      </div>`;
  }

  function renderScholarshipsView(state) {
    const tab = state.ui.activeTabs.scholarships || 'list';
    const role = state.session.activeRole;
    const canManageScholarships = role === 'teacher' || role === 'admin';
    const domain = global.BanNha.domain;
    const user = global.BanNha.store.getCurrentUser();
    const studentGrades = user ? state.grades.filter((g) => g.studentId === user.id) : [];
    const academic = domain.analyzeAcademicProfile(studentGrades);

    // Gộp học bổng chính quy cố hữu (Nhà nước STEM NĐ 179, Vallet, Vừ A Dính...) với danh sách riêng của trường
    const seenIds = new Set();
    const allScholarships = [...(state.scholarships || []), ...(domain.OFFICIAL_SCHOLARSHIPS || [])].filter(
      (sc) => {
        if (!sc?.id || seenIds.has(sc.id)) return false;
        seenIds.add(sc.id);
        return true;
      },
    );
    const seenPolicy = new Set();
    const allPolicies = [...(state.policyArticles || []), ...(domain.OFFICIAL_POLICY_ARTICLES || [])].filter(
      (pa) => {
        if (!pa?.id || seenPolicy.has(pa.id)) return false;
        seenPolicy.add(pa.id);
        return true;
      },
    );

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Học bổng & Hướng nghiệp</h1>
            <span class="text-muted">Học bổng chính quy Nhà nước – xã hội và định hướng nghề nghiệp theo Holland & Học lực</span>
          </div>
          <div class="tabs-bar" role="tablist">
            <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'list'}" data-action="switch-tab" data-module="scholarships" data-tab="list">Học bổng chính quy</button>
            <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'riasec'}" data-action="switch-tab" data-module="scholarships" data-tab="riasec">Định hướng Holland & Học lực</button>
          </div>
        </div>

        ${
          tab === 'list'
            ? `<div class="workspace-grid workspace-main-aside">
                <div class="panel-card">
                  <div class="row-between" style="flex-shrink:0">
                    <h3>Danh mục Học bổng chính quy & Nhà nước</h3>
                    <span class="chip">${allScholarships.length} chương trình</span>
                  </div>
                  <div class="panel-body">
                    ${allScholarships
                      .map((sc) => {
                        const saved = state.savedScholarshipIds.includes(sc.id);
                        return `
                          <article class="card-sunken stack-sm">
                            <div class="row-between" style="gap:0.5rem">
                              <strong>${esc(sc.title)}</strong>
                              <span class="chip ${sc.tag === 'Học bổng Nhà nước' ? 'chip-success' : 'chip-amber'} tabular">${esc(sc.tag || sc.deadline)}</span>
                            </div>
                            <div class="row-between" style="font-size:0.82rem">
                              <span><strong>Mức hỗ trợ:</strong> ${esc(sc.amount)}</span>
                              <span class="text-muted">Hạn: ${esc(sc.deadline)}</span>
                            </div>
                            ${sc.sponsor ? `<p class="text-muted" style="font-size:0.78rem">Đơn vị cấp: ${esc(sc.sponsor)}</p>` : ''}
                            <p class="text-muted">${esc(sc.criteria)}</p>
                            <div>
                              <button type="button" class="btn ${saved ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="toggle-save-scholarship" data-id="${sc.id}">
                                ${saved ? 'Đang bật nhắc hạn nộp' : 'Lưu & Nhắc hạn nộp'}
                              </button>
                            </div>
                          </article>`;
                      })
                      .join('')}
                  </div>
                </div>

                <div class="panel-card">
                  <h3>${canManageScholarships ? 'Tạo học bổng trường & Chính sách' : 'Chính sách STEM, Cử tuyển & Miễn học phí'}</h3>
                  <div class="panel-body">
                    ${
                      canManageScholarships
                        ? `<form class="card-sunken stack-sm" data-form="create-scholarship">
                            <strong>Đăng học bổng của nhà trường</strong>
                            <input name="title" class="input" placeholder="Tên học bổng (VD: Học bổng Khuyến học trường HK1)" required />
                            <div class="grid-2" style="gap:0.45rem">
                              <input name="amount" class="input" placeholder="Mức hỗ trợ (VD: 2.000.000đ/suất)" required />
                              <input name="deadline" type="date" class="input" aria-label="Hạn nộp hồ sơ" required />
                            </div>
                            <input name="sponsor" class="input" placeholder="Đơn vị cấp (VD: Quỹ Khuyến học Nhà trường)" required />
                            <textarea name="criteria" class="textarea" placeholder="Điều kiện xét chọn (học lực, rèn luyện, đối tượng ưu tiên)..." required></textarea>
                            <button type="submit" class="btn btn-primary btn-sm">Đăng học bổng nhà trường</button>
                          </form>`
                        : ''
                    }
                    ${allPolicies
                      .map(
                        (pa) => `
                      <article class="card-sunken stack-sm">
                        <strong>${esc(pa.title)}</strong>
                        <p class="text-muted">${esc(pa.summary)}</p>
                      </article>`,
                      )
                      .join('')}
                  </div>
                </div>
              </div>`
            : (() => {
                const holland = state.ui.holland || { step: 0, answers: {} };
                const step = Math.max(0, Math.min(HOLLAND_GROUPS.length - 1, Number(holland.step || 0)));
                const answers = holland.answers || {};
                const activeGroup = HOLLAND_GROUPS[step];
                const totalAnswered = Object.keys(answers).length;
                const liveScores = computeHollandScores(answers);
                const liveBreakdown = global.BanNha.store.helpers.scoreRiasec(liveScores).breakdown;
                const careerResult = state.careerResult;
                const displayAcademic = careerResult?.academic || academic;

                return `<div class="workspace-grid workspace-main-aside">
                  <section class="panel-card">
                    <div class="row-between" style="flex-shrink:0">
                      <h3>Bài trắc nghiệm Holland (30 câu)</h3>
                      <span class="chip tabular">Đã trả lời ${totalAnswered}/30 câu</span>
                    </div>

                    <div class="holland-steps" role="tablist" aria-label="6 nhóm Holland">
                      ${HOLLAND_GROUPS.map((g, idx) => {
                        const groupDone = g.questions.every((q) => Boolean(answers[q.id]));
                        return `
                          <button
                            type="button"
                            class="holland-step-btn"
                            data-action="holland-step"
                            data-step="${idx}"
                            data-active="${idx === step}"
                            data-done="${groupDone}"
                          >
                            ${groupDone ? '✓ ' : ''}${esc(g.short)}
                          </button>`;
                      }).join('')}
                    </div>

                    <div class="row-between" style="flex-shrink:0">
                      <strong style="font-size:0.86rem;color:var(--color-brand-900)">${esc(activeGroup.label)}</strong>
                      <span class="text-muted">1: Rất không thích → 5: Rất thích</span>
                    </div>

                    <div class="panel-body">
                      ${activeGroup.questions
                        .map((q, qIdx) => {
                          const val = Number(answers[q.id] || 0);
                          return `
                            <div class="holland-q-row">
                              <span class="holland-q-text"><strong>${step * 5 + qIdx + 1}.</strong> ${esc(q.text)}</span>
                              <div class="likert-row" role="group" aria-label="Chọn mức từ 1 đến 5">
                                ${[1, 2, 3, 4, 5]
                                  .map(
                                    (n) => `
                                  <button
                                    type="button"
                                    class="likert-btn"
                                    data-action="holland-answer"
                                    data-qid="${q.id}"
                                    data-val="${n}"
                                    data-selected="${val === n}"
                                    title="Mức ${n}/5"
                                  >
                                    ${n}
                                  </button>`,
                                  )
                                  .join('')}
                              </div>
                            </div>`;
                        })
                        .join('')}
                    </div>

                    <div class="row-between" style="padding-top:0.45rem;border-top:1px solid var(--color-line);flex-shrink:0">
                      <div class="row-wrap">
                        <button type="button" class="btn btn-secondary btn-sm" data-action="holland-step" data-step="${Math.max(0, step - 1)}" ${step === 0 ? 'disabled' : ''}>
                          Nhóm trước
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm" data-action="holland-step" data-step="${Math.min(5, step + 1)}" ${step === 5 ? 'disabled' : ''}>
                          Nhóm tiếp theo
                        </button>
                      </div>
                      <div class="row-wrap">
                        ${totalAnswered > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-action="holland-reset">Làm lại</button>' : ''}
                        <button type="button" class="btn btn-primary btn-sm" data-action="holland-submit" ${totalAnswered < 6 ? 'disabled' : ''}>
                          Phân tích Holland + Học lực
                        </button>
                      </div>
                    </div>
                  </section>

                  <aside class="panel-card">
                    <h3>Kết quả định hướng nghề nghiệp</h3>
                    <div class="panel-body">
                      <div class="card-sunken stack-sm">
                        <div class="row-between">
                          <strong>Hồ sơ học lực kết hợp</strong>
                          ${
                            displayAcademic.hasGrades
                              ? `<span class="chip chip-success">${esc(displayAcademic.standing)} · ĐTB ${displayAcademic.gpa}</span>`
                              : `<span class="chip chip-muted">Chưa có bảng điểm</span>`
                          }
                        </div>
                        ${
                          displayAcademic.hasGrades
                            ? `<p class="text-muted" style="font-size:0.8rem">
                                Môn thế mạnh: <strong>${displayAcademic.strongSubjects.map((x) => `${esc(x.subject)} (${x.avg})`).join(', ')}</strong>
                              </p>
                              ${
                                displayAcademic.blocks.length
                                  ? `<p class="text-muted" style="font-size:0.8rem">Khối xét tuyển nổi trội: <strong>${esc(displayAcademic.blocks[0].label)}</strong> (~${displayAcademic.blocks[0].projectedTotal}/30)</p>`
                                  : ''
                              }
                              ${
                                displayAcademic.stemPotential
                                  ? `<span class="chip chip-success" style="align-self:flex-start">Đạt ngưỡng tiềm năng Học bổng Nhà nước STEM (NĐ 179/2026)</span>`
                                  : ''
                              }`
                            : `<p class="text-muted" style="font-size:0.8rem">Tải tệp PDF bảng điểm ở Sổ liên lạc (OCR) để hệ thống kết hợp điểm từng môn với kết quả Holland cho sát thực tế hơn.</p>
                              <div><button type="button" class="btn btn-secondary btn-sm" data-nav="/contact">Tải PDF bảng điểm (OCR)</button></div>`
                        }
                      </div>

                      ${
                        careerResult
                          ? `<div class="card-highlight card stack-sm">
                               <span class="chip" style="align-self:flex-start">Mã Holland: ${esc(careerResult.codePair)} · Kết hợp 60% Sở thích + 40% Học lực</span>
                               ${
                                 careerResult.recommendations && careerResult.recommendations.length
                                   ? careerResult.recommendations
                                       .map(
                                         (rec, idx) => `
                                       <div style="padding-top:${idx ? '0.35rem' : '0'};${idx ? 'border-top:1px dashed var(--color-line)' : ''}">
                                         <div class="row-between">
                                           <strong>${idx + 1}. ${esc(rec.title)}</strong>
                                           <span class="chip chip-success tabular">${rec.combinedScore}%</span>
                                         </div>
                                         <p class="text-muted" style="font-size:0.78rem">Khối: ${esc(rec.blocks)} · ${esc(rec.pathway)}</p>
                                       </div>`,
                                       )
                                       .join('')
                                   : `<p><strong>1. ${esc(careerResult.primary.name)}:</strong> ${esc(careerResult.primary.fit)}</p>
                                      <p><strong>2. ${esc(careerResult.secondary.name)}:</strong> ${esc(careerResult.secondary.fit)}</p>`
                               }
                             </div>`
                          : `<div class="card-sunken stack-sm">
                               <strong>Hướng dẫn làm bài</strong>
                               <p class="text-muted">Chọn mức từ <strong>1</strong> đến <strong>5</strong> qua 6 nhóm Holland bên trái, rồi bấm <strong>Phân tích Holland + Học lực</strong> để xem top 3 ngành phù hợp nhất.</p>
                             </div>`
                      }
                      <div class="stack-sm">
                        <h4>Điểm theo 6 nhóm Holland (tối đa 25đ/nhóm)</h4>
                        ${(careerResult ? careerResult.breakdown : liveBreakdown)
                          .map((item) => {
                            const pct = Math.min(100, Math.round((item.score / 25) * 100));
                            return `
                              <div class="stack-sm">
                                <div class="row-between">
                                  <span class="text-muted">${esc(item.name)}</span>
                                  <strong class="tabular">${item.score}/25</strong>
                                </div>
                                <div class="progress-track">
                                  <div class="progress-fill" style="width:${pct}%"></div>
                                </div>
                              </div>`;
                          })
                          .join('')}
                      </div>
                    </div>
                  </aside>
                </div>`;
              })()
        }
      </div>`;
  }

  function renderCultureView(state) {
    const canApprove =
      state.session.activeRole === 'teacher' || state.session.activeRole === 'admin';
    const profilesMap = global.BanNha.store.getProfilesMap();
    const visiblePosts = canApprove
      ? state.culturePosts
      : state.culturePosts.filter((p) => p.approved);

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Kho văn hóa Bản tôi</h1>
            <span class="text-muted">Trang phục, ẩm thực và lễ hội truyền thống của các dân tộc</span>
          </div>
          <span class="chip">Bài viết được thầy cô duyệt trước khi đăng</span>
        </div>

        <div class="workspace-grid workspace-main-aside">
          <div class="panel-card">
            <div class="row-between">
              <h3>Bảng tin văn hóa</h3>
              <span class="chip chip-muted">${visiblePosts.length} bài viết</span>
            </div>
            <div class="panel-body">
              ${
                visiblePosts.length
                  ? visiblePosts
                      .map((p) => {
                        const author = profilesMap[p.authorId];
                        return `
                          <article class="card-sunken stack-sm">
                            <div class="row-between">
                              <span class="chip">${esc(p.ethnicity)} · ${esc(p.category)}</span>
                              <span class="chip ${p.approved ? 'chip-success' : 'chip-amber'}">
                                ${p.approved ? 'Đã đăng' : 'Chờ duyệt'}
                              </span>
                            </div>
                            <strong>${esc(p.title)}</strong>
                            <p style="font-size:0.86rem;line-height:1.55">${esc(p.story)}</p>
                            <p class="text-muted">Người kể: ${esc(author ? author.fullName : 'Học sinh nội trú')}</p>
                            ${
                              canApprove && !p.approved
                                ? `<div><button type="button" class="btn btn-primary btn-sm" data-action="approve-culture" data-id="${p.id}">Duyệt đăng</button></div>`
                                : ''
                            }
                          </article>`;
                      })
                      .join('')
                  : '<p class="text-muted">Chưa có bài viết nào được đăng.</p>'
              }
            </div>
          </div>

          <form class="panel-card" data-form="create-culture-post">
            <h3>Chia sẻ câu chuyện bản làng</h3>
            <div class="grid-2">
              <div class="field">
                <label for="cu-eth">Dân tộc</label>
                <input id="cu-eth" name="ethnicity" class="input" value="Mông" required />
              </div>
              <div class="field">
                <label for="cu-cat">Chủ đề</label>
                <select id="cu-cat" name="category" class="select">
                  <option value="Trang phục & Hoa văn">Trang phục & Hoa văn</option>
                  <option value="Ẩm thực bản làng">Ẩm thực bản làng</option>
                  <option value="Lễ hội truyền thống">Lễ hội truyền thống</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="cu-title">Tiêu đề bài viết</label>
              <input id="cu-title" name="title" class="input" placeholder="Ví dụ: Tiếng khèn gọi bạn mùa xuân..." required />
            </div>
            <div class="field" style="flex:1;display:flex;flex-direction:column">
              <label for="cu-story">Câu chuyện của em</label>
              <textarea id="cu-story" name="story" class="textarea" style="flex:1" placeholder="Kể lại nét đẹp văn hóa của gia đình và bản làng em..." required></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Gửi bài chờ duyệt</button>
          </form>
        </div>
      </div>`;
  }

  function renderAdminView(state) {
    const tab = state.ui.activeTabs.admin || 'accounts';
    const students = global.BanNha.store.getStudents();
    const sampleCsv =
      'HS10A08,Trần Văn Hùng,student,10A1,A203,Tày\nHS11B09,Lý Thị Thảo,student,11B1,B105,Dao';

    return `
      <div class="page-frame">
        <div class="page-bar no-print">
          <div class="page-bar-title">
            <h1>Quản trị nhà trường</h1>
            <span class="text-muted">Tạo tài khoản CSV và in thẻ QR nội trú khổ giấy A4</span>
          </div>
          <div class="tabs-bar" role="tablist">
            <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'accounts'}" data-action="switch-tab" data-module="admin" data-tab="accounts">Danh bạ & Nhập CSV</button>
            <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'qr-print'}" data-action="switch-tab" data-module="admin" data-tab="qr-print">In thẻ QR (A4)</button>
          </div>
        </div>

        ${
          tab === 'accounts'
            ? `<div class="workspace-grid workspace-aside-main">
                <form class="panel-card" data-form="csv-import">
                  <h3>Nhập danh sách tài khoản mới</h3>
                  <p class="text-muted">Mỗi dòng: Mã, Họ tên, Vai trò, Lớp, Phòng, Dân tộc.</p>
                  <textarea name="csvText" class="textarea" style="flex:1" aria-label="Dữ liệu CSV">${esc(sampleCsv)}</textarea>
                  <div class="row-wrap">
                    <button type="submit" name="mode" value="dry-run" class="btn btn-secondary btn-sm">Kiểm tra danh sách</button>
                    <button type="submit" name="mode" value="commit" class="btn btn-primary btn-sm">Tạo tài khoản</button>
                  </div>
                  ${
                    state.ui.csvPreview
                      ? `<div class="alert alert-info">
                          Kiểm tra: <strong>${state.ui.csvPreview.validCount} dòng hợp lệ</strong>, ${state.ui.csvPreview.errorCount} dòng cần sửa.
                        </div>`
                      : ''
                  }
                </form>

                <div class="panel-card">
                  <div class="row-between">
                    <h3>Danh bạ tài khoản toàn trường</h3>
                    <span class="chip chip-muted">${state.profiles.length} tài khoản</span>
                  </div>
                  <div class="panel-body">
                    <div class="table-wrap">
                      <table class="data-table">
                        <thead><tr><th>Mã</th><th>Họ và tên</th><th>Vai trò</th><th>Lớp / Phòng</th></tr></thead>
                        <tbody>
                          ${state.profiles
                            .map(
                              (p) => `
                            <tr>
                              <td><span class="code-pill">${esc(p.code)}</span></td>
                              <td><strong>${esc(p.fullName)}</strong></td>
                              <td>${esc(p.roles.map((r) => ROLE_LABELS[r] || r).join(', '))}</td>
                              <td>${esc(p.className || '—')}${p.room ? ` · P.${esc(p.room)}` : ''}</td>
                            </tr>`,
                            )
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>`
            : `<div class="panel-card">
                <div class="row-between no-print">
                  <p class="text-muted">Dàn sẵn 2 cột chuẩn khổ giấy A4 (8 thẻ/trang).</p>
                  <button type="button" class="btn btn-primary btn-sm" data-action="print-a4">In trang A4</button>
                </div>
                <div class="panel-body">
                  <div class="qr-sheet-grid">
                    ${students
                      .slice(0, 8)
                      .map(
                        (s) => `
                      <div class="card qr-print-card row-between" style="align-items:center">
                        <div class="stack-sm">
                          <span class="chip">Thẻ nội trú Home nest</span>
                          <h3>${esc(s.fullName)}</h3>
                          <p class="text-muted">Mã: <strong>${esc(s.code)}</strong> · Lớp ${esc(s.className)}</p>
                          <p class="text-muted">Phòng KTX: <strong>${esc(s.room)}</strong></p>
                        </div>
                        <div class="qr-box" style="width:5.6rem;height:5.6rem" data-qr="${esc(s.qrToken)}"></div>
                      </div>`,
                      )
                      .join('')}
                  </div>
                </div>
              </div>`
        }
      </div>`;
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.modulesCommunityAdmin = {
    renderDonationsView,
    renderScholarshipsView,
    renderCultureView,
    renderAdminView,
    HOLLAND_GROUPS,
    computeHollandScores,
  };
})(window);
