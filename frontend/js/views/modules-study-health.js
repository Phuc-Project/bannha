/**
 * Home nest — Sổ liên lạc, Gia sư buổi tối (khung chat cố định) & Y tế học đường
 */
(function initModulesStudyHealth(global) {
  const { esc } = global.BanNha.utils;
  const { calcWeightedAverage } = global.BanNha.domain;
  const { icon } = global.BanNha.icons;
  const { CONFIG } = global.BanNha;

  function renderContactBookView(state) {
    const role = state.session.activeRole;
    const user = global.BanNha.store.getCurrentUser();
    const profilesMap = global.BanNha.store.getProfilesMap();
    const children =
      role === 'parent'
        ? (user.childrenIds || []).map((id) => profilesMap[id]).filter(Boolean)
        : [];
    const allStudents = global.BanNha.store.getStudents();
    const targetStudentId =
      role === 'student'
        ? user.id
        : role === 'parent'
          ? state.session.selectedChildId || children[0]?.id || ''
          : state.ui.selectedContactStudentId || allStudents[0]?.id || '';
    const student =
      profilesMap[targetStudentId] || allStudents[0] || user;
    const studentGrades = student ? state.grades.filter((g) => g.studentId === student.id) : [];
    const gpas = studentGrades.map(calcWeightedAverage).filter((v) => v !== null);
    const avgAll = gpas.length ? (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(1) : '—';
    const canEditGrades = role === 'teacher' || role === 'admin';
    const canUploadOcr = role === 'student' || role === 'teacher' || role === 'admin';
    const ocrPreview = state.ui.ocrPreview || null;
    const ocrStatus = state.ui.ocrStatus || '';

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Sổ liên lạc Gia đình – Nhà trường</h1>
            <span class="text-muted">Học sinh <strong>${esc(student.fullName)}</strong> · Lớp ${esc(student.className || '—')}</span>
          </div>
          ${
            canEditGrades && allStudents.length > 0
              ? `<div class="row-wrap" style="align-items:center;gap:0.5rem">
                  <select
                    class="select"
                    data-change="contact-student"
                    aria-label="Chọn học sinh để nhập bảng điểm"
                    style="width:auto;min-width:190px;padding:0.28rem 0.6rem;font-size:0.84rem;height:auto"
                  >
                    ${allStudents
                      .map(
                        (st) =>
                          `<option value="${esc(st.id)}" ${st.id === student.id ? 'selected' : ''}>${esc(st.fullName)}${st.className ? ` · ${esc(st.className)}` : ''}</option>`,
                      )
                      .join('')}
                  </select>
                  <span class="chip">ĐTB HK1: ${avgAll}</span>
                </div>`
              : children.length > 1
                ? `<div class="row-wrap">
                    ${children
                      .map(
                        (c) => `
                      <button
                        type="button"
                        class="btn ${c.id === student.id ? 'btn-primary' : 'btn-secondary'} btn-sm"
                        data-action="select-child"
                        data-child-id="${c.id}"
                      >
                        ${esc(c.fullName)}
                      </button>`,
                      )
                      .join('')}
                  </div>`
                : `<span class="chip">Điểm trung bình HK1: ${avgAll}</span>`
          }
        </div>

        <div class="workspace-grid workspace-main-aside">
          <div class="panel-card">
            <div class="row-between" style="flex-shrink:0;gap:0.5rem">
              <div>
                <h3>Bảng điểm Học kỳ 1</h3>
                <span class="text-muted" style="font-size:0.78rem">Hệ số 1 – 2 – 3 · Đồng bộ trực tiếp sang Định hướng nghề nghiệp</span>
              </div>
              ${
                canUploadOcr
                  ? `<label class="btn btn-secondary btn-sm" style="cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem">
                      <span>Tải PDF / Ảnh điểm (OCR)</span>
                      <input
                        type="file"
                        accept=".pdf,image/png,image/jpeg,image/webp"
                        data-change="ocr-grade-file"
                        data-student-id="${esc(student.id)}"
                        style="display:none"
                      />
                    </label>`
                  : ''
              }
            </div>
            <div class="panel-body">
              ${
                ocrStatus
                  ? `<div class="alert alert-info" style="font-size:0.82rem">${esc(ocrStatus)}</div>`
                  : ''
              }
              ${
                ocrPreview && ocrPreview.grades && ocrPreview.grades.length
                  ? `<div class="card-highlight card stack-sm" style="padding:0.75rem">
                      <div class="row-between">
                        <strong>Kết quả OCR từ tệp: ${esc(ocrPreview.filename)}</strong>
                        <span class="chip chip-success">${ocrPreview.grades.length} môn</span>
                      </div>
                      <div class="table-wrap">
                        <table class="data-table">
                          <thead>
                            <tr>
                              <th>Môn học</th>
                              <th class="num-col">Miệng</th>
                              <th class="num-col">15p</th>
                              <th class="num-col">Giữa kỳ</th>
                              <th class="num-col">Cuối kỳ</th>
                              <th class="num-col">TB dự kiến</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${ocrPreview.grades
                              .map((g) => {
                                const avg = calcWeightedAverage(g);
                                return `
                                  <tr>
                                    <td><strong>${esc(g.subject)}</strong></td>
                                    <td class="num-col">${g.oral ?? '—'}</td>
                                    <td class="num-col">${g.quiz15 ?? '—'}</td>
                                    <td class="num-col">${g.midterm ?? '—'}</td>
                                    <td class="num-col">${g.finalExam ?? '—'}</td>
                                    <td class="num-col"><strong>${avg !== null ? avg.toFixed(1) : '—'}</strong></td>
                                  </tr>`;
                              })
                              .join('')}
                          </tbody>
                        </table>
                      </div>
                      <div class="row-wrap">
                        <button type="button" class="btn btn-primary btn-sm" data-action="confirm-ocr-grades">
                          Xác nhận lưu vào Bảng điểm
                        </button>
                        <button type="button" class="btn btn-ghost btn-sm" data-action="cancel-ocr-grades">
                          Hủy bỏ
                        </button>
                      </div>
                    </div>`
                  : ''
              }
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Môn học</th>
                      <th class="num-col">Miệng</th>
                      <th class="num-col">15 phút</th>
                      <th class="num-col">Giữa kỳ</th>
                      <th class="num-col">Cuối kỳ</th>
                      <th class="num-col">TB môn</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${
                      studentGrades.length
                        ? studentGrades
                            .map((g) => {
                              const avg = calcWeightedAverage(g);
                              const chipClass =
                                avg === null
                                  ? 'chip-muted'
                                  : avg >= 8
                                    ? 'chip-success'
                                    : avg >= 6.5
                                      ? 'chip'
                                      : 'chip-amber';
                              return `
                                <tr>
                                  <td><strong>${esc(g.subject)}</strong></td>
                                  <td class="num-col">${g.oral ?? '—'}</td>
                                  <td class="num-col">${g.quiz15 ?? '—'}</td>
                                  <td class="num-col">${g.midterm ?? '—'}</td>
                                  <td class="num-col">${g.finalExam ?? '—'}</td>
                                  <td class="num-col"><span class="chip ${chipClass}">${avg !== null ? avg.toFixed(1) : '—'}</span></td>
                                </tr>`;
                            })
                            .join('')
                        : '<tr><td colspan="6" class="text-muted">Chưa có điểm môn học nào được nhập.</td></tr>'
                    }
                  </tbody>
                </table>
              </div>

              ${
                canEditGrades
                  ? `<form class="card-sunken stack-sm" data-form="add-grade">
                      <input type="hidden" name="studentId" value="${esc(student.id)}" />
                      <div class="row-between">
                        <h4>Điền / Cập nhật bảng điểm cho ${esc(student.fullName)}</h4>
                        <span class="text-muted" style="font-size:0.78rem">Chọn môn & điền đủ 4 đầu điểm</span>
                      </div>
                      <div class="grid-2" style="gap:0.45rem">
                        <select name="subject" class="select" required aria-label="Môn học">
                          <option value="Toán">Toán</option>
                          <option value="Ngữ văn">Ngữ văn</option>
                          <option value="Tiếng Anh">Tiếng Anh</option>
                          <option value="Vật lý">Vật lý</option>
                          <option value="Hóa học">Hóa học</option>
                          <option value="Sinh học">Sinh học</option>
                          <option value="Lịch sử">Lịch sử</option>
                          <option value="Địa lý">Địa lý</option>
                          <option value="Tin học">Tin học</option>
                          <option value="GDKT&PL">GDKT&PL</option>
                        </select>
                        <input name="oral" type="number" step="0.25" min="0" max="10" class="input" placeholder="Điểm miệng (hệ số 1)" />
                        <input name="quiz15" type="number" step="0.25" min="0" max="10" class="input" placeholder="Điểm 15 phút (hệ số 1)" />
                        <input name="midterm" type="number" step="0.25" min="0" max="10" class="input" placeholder="Điểm giữa kỳ (hệ số 2)" />
                        <input name="finalExam" type="number" step="0.25" min="0" max="10" class="input" placeholder="Điểm cuối kỳ (hệ số 3)" required />
                        <button type="submit" class="btn btn-primary btn-sm">Lưu điểm cho học sinh</button>
                      </div>
                    </form>`
                  : ''
              }
            </div>
          </div>

          <div class="panel-card">
            <div class="row-between">
              <h3>Thông báo từ Giáo viên</h3>
              <span class="chip chip-muted">${state.announcements.length} tin</span>
            </div>
            <div class="panel-body">
              ${
                state.announcements.length
                  ? state.announcements
                      .map(
                        (a) => `
                      <div class="card-sunken stack-sm">
                        <div class="row-between">
                          <strong>${esc(a.title)}</strong>
                          <span class="text-muted tabular">${esc(a.createdAt)}</span>
                        </div>
                        <p class="text-muted">${esc(a.body)}</p>
                      </div>`,
                      )
                      .join('')
                  : '<p class="text-muted">Chưa có thông báo mới từ giáo viên chủ nhiệm.</p>'
              }

              ${
                canEditGrades
                  ? `<form class="stack-sm" style="padding-top:0.45rem;border-top:1px solid var(--color-line)" data-form="create-announcement">
                      <h4>Gửi thông báo tới phụ huynh</h4>
                      <input name="title" class="input" placeholder="Tiêu đề thông báo..." required />
                      <textarea name="body" class="textarea" placeholder="Nội dung ngắn gọn, rõ ràng..." required></textarea>
                      <button type="submit" class="btn btn-primary btn-sm">Gửi thông báo</button>
                    </form>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>`;
  }

  const TUTOR_SUBJECTS = [
    'Toán',
    'Ngữ văn',
    'Tiếng Anh',
    'Vật lý',
    'Hóa học',
    'Sinh học',
    'Lịch sử',
    'Địa lý',
  ];

  const TUTOR_PROMPTS_BY_SUBJECT = {
    Toán: [
      'Tìm đỉnh Parabol y = x² - 4x + 3',
      'Cách tìm trục đối xứng',
      'Giải phương trình x² - 5x + 6 = 0',
    ],
    'Vật lý': [
      'Định luật II Newton là gì?',
      'Phân biệt Định luật I và III Newton',
      'Vật 4 kg chịu lực 12 N, tính gia tốc',
    ],
    'Ngữ văn': [
      'Cách phân biệt ẩn dụ và hoán dụ',
      'Dàn ý nghị luận xã hội ngắn gọn',
      'Cách phân tích nhân vật trong truyện ngắn',
    ],
    'Tiếng Anh': [
      'Phân biệt Hiện tại hoàn thành và Quá khứ đơn',
      'Cấu trúc câu điều kiện loại 1 và 2',
      'Cách chuyển câu chủ động sang bị động',
    ],
    'Hóa học': [
      'Cách tính số mol theo khối lượng và thể tích',
      'Phân biệt liên kết ion và cộng hóa trị',
      'Cách cân bằng phương trình oxi hóa - khử',
    ],
  };

  const TUTOR_GRADES = ['6', '7', '8', '9', '10', '11', '12'];

  function renderTutorView(state) {
    const t = state.tutorState;
    const user = global.BanNha.store.getCurrentUser();
    const minTries = CONFIG.aiTutor.minAttemptsForSolution;
    const unlockedSolution = t.attemptCount >= minTries;
    const remaining = Math.max(0, CONFIG.aiTutor.dailyLimit - t.usedToday);
    const gradeLevel = t.gradeLevel || '';
    const currentSubject = t.subject || '';
    const isReady = Boolean(gradeLevel && currentSubject);
    const suggestedGrade = String(user?.className || '').match(/^(1[0-2]|[6-9])/)?.[1] || '';
    const pendingAttachment = t.pendingAttachment || null;

    const quickPrompts = TUTOR_PROMPTS_BY_SUBJECT[currentSubject] || [
      `Tóm tắt trọng tâm bài học môn ${currentSubject} lớp ${gradeLevel}`,
      `Cho ví dụ minh họa dễ hiểu môn ${currentSubject} lớp ${gradeLevel}`,
      `Em cần kiểm tra bước làm bài môn ${currentSubject}`,
    ];
    const quizAnswers = state.ui.quizAnswers || {};

    let leftPanelBody = '';
    if (!gradeLevel) {
      leftPanelBody = `
        <div class="panel-body" style="justify-content:center">
          <div class="card-sunken stack-md" style="max-width:560px;margin:auto;padding:1.25rem">
            <span class="chip" style="align-self:flex-start">Bước 1 / 2 · Xác định chương trình học</span>
            <h3 style="margin:0">Em đang học lớp mấy?</h3>
            <p class="text-muted">Chọn đúng khối lớp để thầy cô hướng dẫn theo đúng chuẩn sách giáo khoa GDPT 2018.</p>
            <div class="row-wrap" style="gap:0.5rem">
              ${TUTOR_GRADES.map(
                (gr) => `
                <button
                  type="button"
                  class="btn ${gr === suggestedGrade ? 'btn-primary' : 'btn-secondary'}"
                  data-action="tutor-pick-grade"
                  data-grade="${gr}"
                >
                  Lớp ${gr}${gr === suggestedGrade ? ' (Lớp của em)' : ''}
                </button>`,
              ).join('')}
            </div>
          </div>
        </div>`;
    } else if (!currentSubject) {
      leftPanelBody = `
        <div class="panel-body" style="justify-content:center">
          <div class="card-sunken stack-md" style="max-width:580px;margin:auto;padding:1.25rem">
            <div class="row-between">
              <span class="chip">Bước 2 / 2 · Lớp ${esc(gradeLevel)}</span>
              <button type="button" class="btn btn-ghost btn-sm" data-action="tutor-change-setup" data-reset="grade">
                Đổi lớp
              </button>
            </div>
            <h3 style="margin:0">Em cần trợ giúp môn học nào?</h3>
            <p class="text-muted">Sau khi chọn môn, em có thể nhập câu hỏi hoặc tải ảnh / tệp PDF bài tập lên để thầy cô hướng dẫn.</p>
            <div class="grid-2" style="gap:0.5rem">
              ${TUTOR_SUBJECTS.map(
                (subj) => `
                <button
                  type="button"
                  class="btn btn-secondary"
                  style="justify-content:flex-start"
                  data-action="tutor-pick-subject"
                  data-subject="${esc(subj)}"
                >
                  Môn ${esc(subj)}
                </button>`,
              ).join('')}
            </div>
          </div>
        </div>`;
    } else {
      leftPanelBody = `
        <div class="step-meter" aria-label="Tiến độ giải bài">
          <div class="step-pill" data-active="${t.attemptCount >= 1}">1. Nêu đề & dữ kiện</div>
          <div class="step-pill" data-active="${t.attemptCount >= 2}">2. Thử bước tính</div>
          <div class="step-pill" data-active="${unlockedSolution}">3. Đối chiếu lời giải</div>
        </div>

        <div class="chat-log" id="tutor-chat-log">
          ${t.messages
            .map(
              (m) => `
            <div class="chat-bubble" data-sender="${m.sender}">
              <p style="white-space:pre-line">${esc(m.text)}</p>
            </div>`,
            )
            .join('')}
        </div>

        <div class="prompt-strip" aria-label="Gợi ý câu hỏi nhanh">
          ${quickPrompts
            .map(
              (prompt) => `
            <button
              type="button"
              class="prompt-chip"
              data-action="quick-tutor-prompt"
              data-prompt="${esc(prompt)}"
            >
              ${esc(prompt)}
            </button>`,
            )
            .join('')}
        </div>

        <form class="chat-composer" data-form="ask-tutor">
          ${
            pendingAttachment
              ? `<div class="row-between" style="margin-bottom:0.35rem;padding:0.25rem 0.5rem;border-radius:var(--radius-sm);background:var(--color-surface-subtle);font-size:0.8rem">
                  <span>Tệp bài tập đã chọn: <strong>${esc(pendingAttachment.name)}</strong></span>
                  <button type="button" class="btn btn-ghost btn-sm" data-action="clear-tutor-attachment">Bỏ tệp</button>
                </div>`
              : ''
          }
          <div class="chat-composer-row">
            <label
              class="btn btn-secondary btn-sm"
              style="cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center"
              title="Đính kèm ảnh chụp hoặc tệp PDF đề bài tập (tối đa 5 MB)"
            >
              <span>Đưa bài tập</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,.pdf"
                data-change="tutor-exercise-file"
                style="display:none"
              />
            </label>
            <input
              id="tutor-input"
              name="question"
              class="chat-composer-input"
              placeholder="${pendingAttachment ? 'Ghi chú thêm về bài tập (không bắt buộc)...' : `Nhập đề bài môn ${esc(currentSubject)} lớp ${esc(gradeLevel)}...`}"
              autocomplete="off"
              ${pendingAttachment ? '' : 'required'}
            />
            <button type="submit" name="mode" value="ask" class="btn btn-primary">
              Gửi
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              data-action="unlock-tutor-solution"
              ${!unlockedSolution ? 'disabled' : ''}
              title="${unlockedSolution ? 'Xem lời giải đầy đủ' : `Cần thử thêm ${minTries - t.attemptCount} lượt`}"
            >
              ${unlockedSolution ? 'Xem lời giải' : `Lời giải (${t.attemptCount}/${minTries})`}
            </button>
          </div>
        </form>`;
    }

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Gia sư buổi tối</h1>
            <span class="text-muted">Hướng dẫn đúng trọng tâm theo SGK GDPT 2018</span>
          </div>
          <div class="row-wrap">
            <span class="chip ${state.online ? 'chip-success' : 'chip-amber'}">
              ${state.online ? 'Sẵn sàng hỗ trợ' : 'Hỗ trợ ngoại tuyến'}
            </span>
            <span class="chip chip-muted tabular">Còn ${remaining}/${CONFIG.aiTutor.dailyLimit} lượt</span>
          </div>
        </div>

        <div class="workspace-grid workspace-main-aside">
          <section class="panel-card">
            <div class="row-between" style="flex-shrink:0;gap:0.5rem">
              <div class="row-wrap" style="align-items:center;gap:0.5rem">
                <h3>Phòng tự học</h3>
                ${
                  isReady
                    ? `<span class="chip">Lớp ${esc(gradeLevel)} · Môn ${esc(currentSubject)}</span>
                       <button type="button" class="btn btn-ghost btn-sm" data-action="tutor-change-setup" data-reset="all">Đổi lớp / môn</button>`
                    : `<span class="chip chip-muted">${gradeLevel ? `Lớp ${esc(gradeLevel)} · Chọn môn` : 'Chọn lớp trước khi hỏi'}</span>`
                }
              </div>
              <div class="row-wrap" style="align-items:center;gap:0.45rem">
                ${
                  isReady
                    ? `<span class="text-muted" style="font-size:0.78rem">Thử ${minTries} bước để mở lời giải</span>`
                    : ''
                }
                ${
                  isReady && t.attemptCount > 0
                    ? `<button type="button" class="btn btn-secondary btn-sm" data-action="reset-tutor-problem">Bài mới</button>`
                    : ''
                }
              </div>
            </div>

            ${leftPanelBody}
          </section>

          <aside class="panel-card">
            <div class="row-between">
              <h3>Bài học tuần này & Tự luyện</h3>
              ${state.ui.activePracticeQuiz ? '<span class="chip">5 câu ôn tập</span>' : ''}
            </div>
            <div class="panel-body">
              ${
                state.lessonTopics.length
                  ? state.lessonTopics
                      .map(
                        (tp) => `
                      <div class="card-sunken stack-sm">
                        <strong>${esc(tp.subject)} · ${esc(tp.title)}</strong>
                        <p class="text-muted">${esc(tp.summary)}</p>
                        <div>
                          <button type="button" class="btn btn-secondary btn-sm" data-action="generate-quiz" data-topic-id="${tp.id}">
                            Làm 5 câu tự luyện
                          </button>
                        </div>
                      </div>`,
                      )
                      .join('')
                  : '<p class="text-muted">Chưa có chủ đề bài học tuần này. Em có thể nhập câu hỏi trực tiếp ở khung bên trái.</p>'
              }

              ${
                state.ui.activePracticeQuiz
                  ? `<div class="stack-sm" style="padding-top:0.45rem;border-top:1px solid var(--color-line)">
                      <h4>${esc(state.ui.activePracticeQuiz.title)}</h4>
                      ${state.ui.activePracticeQuiz.questions
                        .map((q, qIdx) => {
                          const chosen = quizAnswers[qIdx];
                          return `
                            <div class="card-sunken stack-sm">
                              <strong style="font-size:0.84rem">${esc(q.q)}</strong>
                              <div class="stack-sm">
                                ${q.options
                                  .map((opt, optIdx) => {
                                    let stateAttr = '';
                                    if (chosen !== undefined) {
                                      if (optIdx === q.correct) stateAttr = 'correct';
                                      else if (optIdx === chosen) stateAttr = 'wrong';
                                    }
                                    return `
                                      <button
                                        type="button"
                                        class="quiz-option"
                                        data-action="answer-quiz"
                                        data-q-index="${qIdx}"
                                        data-opt-index="${optIdx}"
                                        ${stateAttr ? `data-state="${stateAttr}"` : ''}
                                      >
                                        ${esc(opt)}
                                      </button>`;
                                  })
                                  .join('')}
                              </div>
                              ${
                                chosen !== undefined && q.explanation
                                  ? `<p class="text-muted" style="font-size:0.78rem;padding-top:0.2rem;border-top:1px dashed var(--color-line)"><strong>Giải thích:</strong> ${esc(q.explanation)}</p>`
                                  : ''
                              }
                            </div>`;
                        })
                        .join('')}
                    </div>`
                  : ''
              }
            </div>
          </aside>
        </div>
      </div>`;
  }

  function renderHealthView(state) {
    const profilesMap = global.BanNha.store.getProfilesMap();
    const user = global.BanNha.store.getCurrentUser();
    const role = state.session.activeRole;
    const checks =
      role === 'student'
        ? state.healthChecks.filter((h) => h.studentId === user.id)
        : state.healthChecks;

    return `
      <div class="page-frame">
        <div class="sos-banner">
          <div class="stack-sm">
            <div class="row-wrap">
              <strong style="color:var(--color-danger)">Gọi hỗ trợ khẩn cấp (SOS)</strong>
              <a class="btn btn-secondary btn-sm" href="tel:0987410229">${icon('phone', 14)} Gọi Quản sinh</a>
              <a class="btn btn-secondary btn-sm" href="tel:0976112334">${icon('phone', 14)} Gọi Phòng Y tế</a>
            </div>
            <p class="text-muted">Nhấn giữ nút đỏ đủ 2 giây để báo ngay tới Quản sinh và Phòng Y tế.</p>
          </div>
          <div class="stack-sm">
            <button type="button" class="sos-hold-btn" style="min-height:2.85rem;font-size:0.9rem" data-hold-sos="2000">
              <span class="hold-fill"></span>
              <span class="hold-label">Nhấn giữ 2 giây phát tín hiệu SOS</span>
            </button>
            ${
              state.sosAlerts.length > 0
                ? `<span class="text-muted" style="color:var(--color-danger);font-weight:600">
                    Đã gửi SOS lúc ${esc(state.sosAlerts[0].time)} — Cán bộ trực đang đến hỗ trợ.
                  </span>`
                : ''
            }
          </div>
        </div>

        <div class="workspace-grid workspace-aside-main">
          <form class="panel-card" data-form="report-sick">
            <h3>Báo ốm tại phòng</h3>
            <div class="field">
              <label for="sk-sym">Triệu chứng đang gặp</label>
              <textarea id="sk-sym" name="symptoms" class="textarea" placeholder="Ví dụ: Sốt nhẹ, đau đầu, ho khan..." required></textarea>
            </div>
            <div class="field">
              <label for="sk-sev">Mức độ</label>
              <select id="sk-sev" name="severity" class="select">
                <option value="Nhẹ">Nhẹ — Tự xuống Phòng Y tế được</option>
                <option value="Cần hỗ trợ tại phòng">Mệt nhiều — Nhờ cán bộ Y tế lên phòng</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Gửi báo ốm</button>
          </form>

          <div class="panel-card">
            <div class="row-between">
              <h3>${role === 'student' ? 'Lịch khám & Tiếp nhận y tế' : 'Lịch khám, tiếp nhận & thể chất'}</h3>
              ${
                role === 'student'
                  ? `<button type="button" class="btn btn-ghost btn-sm" data-nav="/account">Xem thể chất ở Hồ sơ</button>`
                  : `<span class="chip chip-muted">Hồ sơ bảo mật</span>`
              }
            </div>
            <div class="panel-body">
              ${state.medicalReminders
                .map(
                  (m) => `
                <div class="card-sunken row-between">
                  <div>
                    <strong>${esc(m.title)}</strong>
                    <p class="text-muted tabular">Thời gian: ${esc(m.dueAt)}</p>
                  </div>
                  <span class="chip chip-amber">Sắp tới</span>
                </div>`,
                )
                .join('')}
              ${state.healthReports
                .map((hr) => {
                  const st = profilesMap[hr.studentId];
                  return `
                    <div class="card-sunken stack-sm">
                      <div class="row-between">
                        <strong>${esc(st ? st.fullName : hr.studentId)} · ${esc(hr.severity)}</strong>
                        <span class="chip">${esc(hr.status)}</span>
                      </div>
                      <p class="text-muted">${esc(hr.symptoms)}</p>
                    </div>`;
                })
                .join('')}
              ${
                role !== 'student' && checks.length
                  ? `<div class="table-wrap">
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Đợt khám</th>
                            <th>Học sinh</th>
                            <th class="num-col">Chiều cao</th>
                            <th class="num-col">Cân nặng</th>
                            <th>Ghi chú</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${checks
                            .map((c) => {
                              const st = profilesMap[c.studentId];
                              return `
                                <tr>
                                  <td>${esc(c.term)}</td>
                                  <td><strong>${esc(st ? st.fullName : c.studentId)}</strong></td>
                                  <td class="num-col">${esc(c.heightCm)} cm</td>
                                  <td class="num-col">${esc(c.weightKg)} kg</td>
                                  <td class="text-muted">${esc(c.note)}</td>
                                </tr>`;
                            })
                            .join('')}
                        </tbody>
                      </table>
                    </div>`
                  : ''
              }
              ${
                !state.medicalReminders.length && !state.healthReports.length && (role === 'student' || !checks.length)
                  ? '<p class="text-muted">Chưa có lịch khám hoặc ghi nhận y tế nào.</p>'
                  : ''
              }
            </div>
          </div>
        </div>
      </div>`;
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.modulesStudyHealth = {
    renderContactBookView,
    renderTutorView,
    renderHealthView,
  };
})(window);
