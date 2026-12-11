/**
 * Home nest — Bộ điều phối trung tâm
 * Router (hash), đồng bộ phiên làm việc, xử lý biểu mẫu và ủy quyền sự kiện.
 */
(function initApp(global) {
  const IS_FILE = global.location.protocol === 'file:';
  const { store, authAdapter, aiTutorApi, shell, authViews, dashboards, landing, accountView } =
    global.BanNha;
  const { modulesLife, modulesStudyHealth, modulesCommunityAdmin } = global.BanNha;
  const { renderQrSvg, makeQrToken } = global.BanNha.utils;
  const REDUCED_MOTION = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let loginPrefillCode = '';
  let registerDraft = {};
  let authError = '';
  let lastRenderedRoute = null;
  let enteringTimer = null;

  function showToast(message) {
    if (!message) return;
    const region = document.getElementById('toast-region');
    if (!region) return;
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    const bar = document.createElement('span');
    bar.className = 'toast-progress';
    item.appendChild(bar);
    region.appendChild(item);
    global.setTimeout(() => item.classList.add('is-leaving'), 2950);
    global.setTimeout(() => item.remove(), 3150);
  }

  function currentRoute() {
    const h = global.location.hash.replace(/^#/, '');
    if (h.startsWith('/')) return h;
    return '/';
  }

  function updateLocationRoute(route, replace = false) {
    const target = `#${route}`;
    if (global.location.hash !== target) {
      if (replace) global.history.replaceState({}, '', target);
      else global.history.pushState({}, '', target);
    }
  }

  function hydrateDynamicWidgets() {
    document.querySelectorAll('[data-qr]').forEach((el) => {
      const tok = el.getAttribute('data-qr') || '';
      if (tok) el.innerHTML = renderQrSvg(tok);
    });
    const chatLog = document.getElementById('tutor-chat-log');
    if (chatLog) {
      chatLog.scrollTop = chatLog.scrollHeight;
    }
  }

  function markEntering(appEl) {
    appEl.setAttribute('data-entering', '');
    if (enteringTimer) global.clearTimeout(enteringTimer);
    enteringTimer = global.setTimeout(() => appEl.removeAttribute('data-entering'), 400);
  }

  function renderApp() {
    const appEl = document.getElementById('app');
    if (!appEl) return;
    const state = store.getState();

    if (state.session.textSize === 'large') {
      document.documentElement.setAttribute('data-text-size', 'large');
    } else {
      document.documentElement.removeAttribute('data-text-size');
    }

    let route = currentRoute();
    const user = store.getCurrentUser();

    let html = '';
    if (route === '/dang-nhap' && !user) {
      html = authViews.renderLoginView(state, loginPrefillCode, authError);
    } else if (route === '/dang-ky' && !user) {
      html = authViews.renderRegisterView(authError, registerDraft);
    } else if (!user) {
      route = '/';
      updateLocationRoute('/', true);
      html = landing.renderLandingView(state);
    } else if (user.mustChangePassword || route === '/doi-mat-khau') {
      route = '/doi-mat-khau';
      updateLocationRoute('/doi-mat-khau', true);
      html = authViews.renderChangePasswordView(user, authError);
    } else if (!state.session.activeRole || route === '/chon-vai-tro') {
      route = '/chon-vai-tro';
      updateLocationRoute('/chon-vai-tro', true);
      html = authViews.renderRolePickerView(user);
    } else {
      let inner = '';
      if (route === '/account' || (route === '/dorm' && state.session.activeRole === 'student')) {
        route = '/account';
        updateLocationRoute('/account', true);
        inner = accountView.renderAccountView(state);
      } else if (route === '/dorm') inner = modulesLife.renderDormView(state);
      else if (route === '/kitchen') inner = modulesLife.renderKitchenView(state);
      else if (route === '/contact') inner = modulesStudyHealth.renderContactBookView(state);
      else if (route === '/tutor') inner = modulesStudyHealth.renderTutorView(state);
      else if (route === '/health') inner = modulesStudyHealth.renderHealthView(state);
      else if (route === '/donations') inner = modulesCommunityAdmin.renderDonationsView(state);
      else if (route === '/scholarships')
        inner = modulesCommunityAdmin.renderScholarshipsView(state);
      else if (route === '/culture') inner = modulesCommunityAdmin.renderCultureView(state);
      else if (route === '/admin') inner = modulesCommunityAdmin.renderAdminView(state);
      else {
        route = '/';
        updateLocationRoute('/', true);
        inner = dashboards.renderDashboard(state);
      }
      html = shell.wrapShell(state, route, inner);
    }

    const routeKey = `${user ? 'u' : 'g'}:${route}`;
    const isNewScreen = routeKey !== lastRenderedRoute;
    lastRenderedRoute = routeKey;

    if (isNewScreen) markEntering(appEl);
    appEl.innerHTML = html;
    hydrateDynamicWidgets();
  }

  function navigateTo(path) {
    authError = '';
    updateLocationRoute(path);
    renderApp();
    global.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function completeServerLogin(res) {
    const session = { accessToken: res.accessToken, authProvider: 'supabase', activeRole: null };
    try {
      const { profile, children } = await global.BanNha.serverSync.loadMe(session);
      await store.mutateAndFlushIdb((s) => {
        global.BanNha.serverSync.resetToServerState(s, profile, children);
        s.session.userId = profile.id;
        s.session.accessToken = res.accessToken;
        s.session.refreshToken = res.refreshToken || null;
        s.session.authProvider = 'supabase';
        s.session.activeRole = profile.roles.length === 1 ? profile.roles[0] : null;
        s.session.textSize = profile.roles.includes('parent') ? 'large' : 'normal';
      });
      return true;
    } catch (error) {
      authError =
        error?.status === 401 || error?.status === 403
          ? 'Tài khoản chưa được nhà trường kích hoạt hồ sơ.'
          : 'Không thể kết nối tới máy chủ nhà trường. Vui lòng thử lại sau.';
      renderApp();
      return false;
    }
  }

  async function handleFormSubmit(form, submitter) {
    const kind = form.getAttribute('data-form');
    const fd = new FormData(form);
    const state = store.getState();
    const user = store.getCurrentUser();

    if (kind === 'register') {
      const draft = {
        role: String(fd.get('role') || 'student'),
        fullName: String(fd.get('fullName') || '').trim(),
        ethnicity: String(fd.get('ethnicity') || '').trim(),
        username: String(fd.get('username') || '').trim().toLowerCase(),
      };
      const password = String(fd.get('password') || '');
      registerDraft = draft;
      if (password !== String(fd.get('password2') || '')) {
        authError = 'Hai lần nhập mật khẩu chưa khớp nhau.';
        renderApp();
        return;
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      const reg = await authAdapter.getActiveProvider().register({ ...draft, password });
      if (submitBtn) submitBtn.disabled = false;
      if (!reg.ok) {
        authError = reg.error;
        renderApp();
        return;
      }
      registerDraft = {};
      showToast('Đăng ký thành công! Đang đăng nhập…');
    }

    if (kind === 'login' || kind === 'register') {
      const code =
        kind === 'register'
          ? String(fd.get('username') || '').trim().toLowerCase()
          : String(fd.get('code') || '').trim();
      const password = String(fd.get('password') || '');
      const provider = authAdapter.getActiveProvider();
      const res = await provider.signIn(code, password);
      if (!res.ok) {
        authError = res.error;
        loginPrefillCode = code;
        if (kind === 'register') updateLocationRoute('/dang-nhap');
        renderApp();
        return;
      }
      authError = '';
      const ok = await completeServerLogin(res);
      if (!ok) return;
      const serverUser = store.getCurrentUser();
      if (serverUser.mustChangePassword) navigateTo('/doi-mat-khau');
      else if (serverUser.roles.length > 1) navigateTo('/chon-vai-tro');
      else navigateTo('/');
      void store.flushOutbox();
      return;
    }

    if (kind === 'change-password') {
      const curPw = String(fd.get('currentPassword') || '');
      const newPw = String(fd.get('newPassword') || '');
      const res = await authAdapter
        .getActiveProvider()
        .changePassword(state.session.accessToken, curPw, newPw);
      if (!res.ok) {
        authError = res.error;
        renderApp();
        return;
      }
      authError = '';
      await store.mutateAndFlushIdb((s) => {
        const p = s.profiles.find((x) => x.id === s.session.userId);
        if (p) p.mustChangePassword = false;
      });
      showToast('Đã cập nhật mật khẩu mới.');
      navigateTo('/');
      return;
    }

    if (kind === 'manual-qr-scan') {
      handleQrScan(String(fd.get('token') || ''));
      return;
    }

    if (kind === 'create-leave') {
      const fromDate = String(fd.get('fromDate') || '');
      const toDate = String(fd.get('toDate') || '');
      const reason = String(fd.get('reason') || '').trim();
      const studentId = String(fd.get('studentId') || user.id);
      const id = store.helpers.uid('lv');
      store.mutate((s) => {
        s.leaveRequests.unshift({
          id,
          studentId,
          kind: 'go_home',
          fromDate,
          toDate,
          reason,
          status: 'pending',
          reviewedBy: null,
        });
        store.enqueueOp('leave_request.create', {
          id,
          student_id: studentId,
          kind: 'go_home',
          from_date: fromDate,
          to_date: toDate,
          reason,
        });
      });
      showToast(
        state.online
          ? 'Đã gửi đơn xin phép về bản tới thầy cô Quản sinh.'
          : 'Đơn đã lưu trên máy, sẽ tự gửi khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'create-room-issue') {
      const category = String(fd.get('category') || '');
      const description = String(fd.get('description') || '').trim();
      const roomIssueId = store.helpers.uid('rm');
      store.mutate((s) => {
        s.roomReports.unshift({
          id: roomIssueId,
          room: user?.room || '',
          reportedBy: user?.id || '',
          category,
          description,
          status: 'open',
          createdAt: 'Vừa xong',
        });
        store.enqueueOp('room_issue.create', {
          id: roomIssueId,
          room: user?.room || '',
          category,
          description,
        });
      });
      showToast('Đã ghi nhận báo hỏng phòng ở.');
      renderApp();
      return;
    }

    if (kind === 'meal-feedback') {
      const feedback = {
        id: store.helpers.uid('fb'),
        studentId: user?.id || '',
        dishSuggestion: String(fd.get('dishSuggestion') || '').trim(),
        rating: 5,
        note: String(fd.get('note') || '').trim(),
      };
      store.mutate((s) => {
        s.mealFeedback.unshift(feedback);
        store.enqueueOp('meal_feedback.create', {
          id: feedback.id,
          dish_suggestion: feedback.dishSuggestion,
          note: feedback.note,
        });
      });
      showToast('Đã gửi góp ý tới Nhà bếp.');
      renderApp();
      return;
    }

    if (kind === 'add-grade') {
      const parseOptScore = (name) => {
        const raw = String(fd.get(name) || '').trim();
        if (!raw) return null;
        const n = Number(raw);
        return Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : null;
      };
      const targetStudentId =
        String(fd.get('studentId') || '') ||
        state.ui.selectedContactStudentId ||
        store.getStudents()[0]?.id ||
        user?.id ||
        '';
      const subject = String(fd.get('subject') || '').trim();
      const oral = parseOptScore('oral');
      const quiz15 = parseOptScore('quiz15');
      const midterm = parseOptScore('midterm');
      const finalExam = parseOptScore('finalExam');
      if (!subject || finalExam === null) return;

      store.mutate((s) => {
        const existing = s.grades.find(
          (g) =>
            g.studentId === targetStudentId &&
            String(g.subject || '').toLowerCase() === subject.toLowerCase(),
        );
        if (existing) {
          if (oral !== null) existing.oral = oral;
          if (quiz15 !== null) existing.quiz15 = quiz15;
          if (midterm !== null) existing.midterm = midterm;
          existing.finalExam = finalExam;
        } else {
          s.grades.push({
            id: store.helpers.uid('gr'),
            studentId: targetStudentId,
            subject,
            oral,
            quiz15,
            midterm,
            finalExam,
          });
        }
        const entries = [];
        if (oral !== null) entries.push({ student_id: targetStudentId, subject, kind: 'oral', seq: 1, score: oral });
        if (quiz15 !== null) entries.push({ student_id: targetStudentId, subject, kind: 'quiz15', seq: 1, score: quiz15 });
        if (midterm !== null) entries.push({ student_id: targetStudentId, subject, kind: 'midterm', seq: 1, score: midterm });
        entries.push({ student_id: targetStudentId, subject, kind: 'final', seq: 1, score: finalExam });
        store.enqueueOp('grades.upsert_bulk', { term: 'HK1', entries });
      });
      showToast(`Đã lưu điểm môn ${subject} vào Sổ liên lạc.`);
      renderApp();
      return;
    }

    if (kind === 'create-scholarship') {
      const title = String(fd.get('title') || '').trim();
      const amount = String(fd.get('amount') || '').trim();
      const deadline = String(fd.get('deadline') || '').trim();
      const sponsor = String(fd.get('sponsor') || '').trim();
      const criteria = String(fd.get('criteria') || '').trim();
      if (!title || !criteria) return;
      const newId = store.helpers.uid('sc-school');
      const apiPayload = {
        title,
        provider: sponsor || 'Nhà trường',
        amount_text: amount || null,
        eligibility: criteria,
        for_ethnic_minority: true,
        deadline: deadline || null,
      };
      store.mutate((s) => {
        s.scholarships.unshift({
          id: newId,
          title,
          sponsor: sponsor || 'Nhà trường',
          tag: 'Học bổng nhà trường',
          amount: amount || 'Theo quy định trường',
          deadline: deadline || 'Đang mở',
          criteria,
        });
        store.enqueueOp('scholarship.create', apiPayload);
      });
      showToast(
        state.online
          ? 'Đã đăng học bổng mới của nhà trường.'
          : 'Đã lưu học bổng trên máy, sẽ tự đăng lên máy chủ khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'create-announcement') {
      const anId = store.helpers.uid('an');
      const title = String(fd.get('title') || '').trim();
      const body = String(fd.get('body') || '').trim();
      store.mutate((s) => {
        s.announcements.unshift({
          id: anId,
          className: user?.className || 'Toàn trường',
          authorId: user?.id || '',
          title,
          body,
          createdAt: 'Vừa xong',
        });
        store.enqueueOp('announcement.create', { id: anId, title, body });
      });
      showToast(
        state.online
          ? 'Đã gửi thông báo tới phụ huynh.'
          : 'Thông báo đã lưu ngoại tuyến, sẽ tự gửi khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'ask-tutor') {
      const rawQuestion = String(fd.get('question') || '').trim();
      const attachment = state.tutorState.pendingAttachment || null;
      if (!rawQuestion && !attachment) return;
      const question = rawQuestion || `Em gửi bài tập đính kèm (${attachment.name}), nhờ thầy cô hướng dẫn.`;
      const activeTopic =
        state.lessonTopics.find((tp) => tp.id === state.tutorState.topicId) ||
        state.lessonTopics[0];
      const currentAttempt = state.tutorState.attemptCount;
      const subjectHistory = state.tutorState.messages.filter(
        (m) => m.mode !== 'welcome' && (!m.subject || m.subject === state.tutorState.subject),
      );
      const replyObj = await aiTutorApi.askTutor({
        gradeLevel: state.tutorState.gradeLevel,
        subject: state.tutorState.subject,
        topicTitle: activeTopic?.title,
        action: 'ask',
        question,
        attemptCount: currentAttempt,
        history: subjectHistory,
        attachment,
        accessToken: state.session.accessToken,
        online: state.online,
      });
      store.mutate((s) => {
        s.tutorState.pendingAttachment = null;
        s.tutorState.messages.push(
          {
            id: store.helpers.uid('tm'),
            sender: 'student',
            text: attachment ? `[Tệp: ${attachment.name}] ${question}` : question,
            subject: s.tutorState.subject,
          },
          {
            id: store.helpers.uid('tm'),
            sender: 'tutor',
            text: replyObj.reply,
            mode: replyObj.step,
            subject: s.tutorState.subject,
          },
        );
        // Chỉ tăng tiến độ giải bài khi đang gợi mở bài tập (không tăng với tra công thức / từ chối / chăm sóc tâm lý)
        if (replyObj.step === 'hint' || replyObj.step === 'question') {
          s.tutorState.attemptCount += 1;
        }
        if (typeof replyObj.remainingToday === 'number') {
          s.tutorState.usedToday = Math.max(
            0,
            global.BanNha.CONFIG.aiTutor.dailyLimit - replyObj.remainingToday,
          );
        } else if (replyObj.step !== 'refusal' && replyObj.step !== 'care') {
          s.tutorState.usedToday += 1;
        }
      });
      renderApp();
      return;
    }

    if (kind === 'report-sick') {
      const report = {
        id: store.helpers.uid('hr'),
        studentId: user?.id || '',
        symptoms: String(fd.get('symptoms') || ''),
        severity: String(fd.get('severity') || 'Nhẹ'),
        status: 'Phòng Y tế đã tiếp nhận',
        createdAt: 'Vừa xong',
      };
      store.mutate((s) => {
        s.healthReports.unshift(report);
        store.enqueueOp('health_report.create', {
          id: report.id,
          symptoms: report.symptoms,
          severity: report.severity,
        });
      });
      showToast('Đã gửi báo ốm tới Phòng Y tế.');
      renderApp();
      return;
    }

    if (kind === 'create-donation') {
      const dnId = store.helpers.uid('dn');
      const category = String(fd.get('category') || 'winter_coat');
      const sizeOrGrade = String(fd.get('sizeOrGrade') || 'Size M');
      const title = String(fd.get('title') || '');
      store.mutate((s) => {
        s.donations.unshift({
          id: dnId,
          donorId: user?.id || '',
          category,
          sizeOrGrade,
          title,
          status: 'available',
        });
        store.enqueueOp('donation.create', {
          id: dnId,
          category,
          title,
          size_or_grade: sizeOrGrade,
        });
      });
      showToast(
        state.online
          ? 'Đã đăng món đồ lên Ngân hàng đồ cũ.'
          : 'Đã lưu món đồ trên máy, sẽ tự đồng bộ khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'create-item-request') {
      const rqId = store.helpers.uid('rq');
      const category = String(fd.get('category') || 'winter_coat');
      const sizeOrGrade = String(fd.get('sizeOrGrade') || 'Size M');
      const note = String(fd.get('note') || '');
      store.mutate((s) => {
        s.itemRequests.unshift({
          id: rqId,
          studentId: user?.id || '',
          category,
          sizeOrGrade,
          urgency: 'high',
          note,
          status: 'open',
        });
        store.enqueueOp('item_request.create', {
          id: rqId,
          category,
          size_or_grade: sizeOrGrade,
          urgency: 'high',
          note,
        });
      });
      showToast(
        state.online
          ? 'Đã gửi đăng ký kín đáo tới thầy cô Quản sinh.'
          : 'Đã lưu đăng ký trên máy, sẽ tự gửi khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'submit-riasec') {
      const scores = {
        R: fd.get('R'),
        I: fd.get('I'),
        A: fd.get('A'),
        S: fd.get('S'),
        E: fd.get('E'),
        C: fd.get('C'),
      };
      store.mutate((s) => {
        s.careerResult = store.helpers.scoreRiasec(scores);
      });
      showToast('Đã hoàn tất gợi ý nhóm ngành phù hợp.');
      renderApp();
      return;
    }

    if (kind === 'create-culture-post') {
      const cuId = store.helpers.uid('cu');
      const ethnicity = String(fd.get('ethnicity') || 'Mông');
      const category = String(fd.get('category') || 'Lễ hội truyền thống');
      const title = String(fd.get('title') || '');
      const story = String(fd.get('story') || '');
      store.mutate((s) => {
        s.culturePosts.unshift({
          id: cuId,
          authorId: user?.id || '',
          ethnicity,
          category,
          title,
          story,
          approved: false,
        });
        store.enqueueOp('culture_post.create', {
          id: cuId,
          ethnicity,
          category,
          title,
          body: story,
        });
      });
      showToast(
        state.online
          ? 'Đã gửi bài viết chờ thầy cô duyệt đăng.'
          : 'Bài viết đã lưu ngoại tuyến, sẽ tự gửi khi có sóng.',
      );
      renderApp();
      return;
    }

    if (kind === 'csv-import') {
      const mode = submitter?.value || 'dry-run';
      const lines = String(fd.get('csvText') || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const validRows = [];
      let errorCount = 0;
      for (const line of lines) {
        const cols = line.split(',').map((c) => c.trim());
        if (cols.length >= 3 && cols[0] && cols[1]) validRows.push(cols);
        else errorCount += 1;
      }
      store.mutate((s) => {
        s.ui.csvPreview = { validCount: validRows.length, errorCount };
        if (mode === 'commit') {
          for (const [code, fullName, role, className, room, ethnicity] of validRows) {
            if (!s.profiles.some((p) => p.code.toUpperCase() === code.toUpperCase())) {
              s.profiles.push({
                id: store.helpers.uid('stu'),
                code: code.toUpperCase(),
                fullName,
                roles: [role || 'student'],
                className: className || '10A1',
                room: room || 'A201',
                ethnicity: ethnicity || 'Mông',
                mustChangePassword: true,
                qrToken: makeQrToken(global.BanNha.CONFIG.schoolId, code.toUpperCase(), 1),
              });
            }
          }
        }
      });
      showToast(
        mode === 'commit'
          ? `Đã tạo thành công ${validRows.length} tài khoản mới.`
          : `Kiểm tra hoàn tất: ${validRows.length} dòng hợp lệ.`,
      );
      renderApp();
    }
  }

  function handleQrScan(token) {
    const check = store.helpers.verifyQrToken(token, global.BanNha.CONFIG.schoolId);
    if (!check.ok) {
      showToast(check.reason);
      return;
    }
    const today = store.helpers.vnTodayIso();
    let matchedName = '';
    store.mutate((s) => {
      const student = s.profiles.find((p) => p.code === check.studentCode);
      if (!student) return;
      matchedName = student.fullName;
      s.ui.lastScannedName = student.fullName;
      if (!s.dormAttendance.some((a) => a.studentId === student.id && a.date === today)) {
        s.dormAttendance.unshift({
          id: store.helpers.uid('att'),
          studentId: student.id,
          date: today,
          time: '20:55',
          method: 'qr',
        });
        store.enqueueOp('dorm_checkin.record', { student_code: student.code, date: today });
      }
    });
    if (matchedName) {
      showToast(`Đã điểm danh: ${matchedName}`);
      renderApp();
    }
  }

  async function handleActionClick(btn) {
    const act = btn.getAttribute('data-action');
    const state = store.getState();

    if (act === 'scroll-to') {
      const targetId = btn.getAttribute('data-target') || 'top';
      const el = document.getElementById(targetId);
      if (targetId === 'top' || !el) {
        global.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
      } else {
        el.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'start' });
      }
      return;
    }
    if (act === 'pick-role') {
      const role = btn.getAttribute('data-role') || 'teacher';
      store.mutate((s) => {
        s.session.activeRole = role;
        s.session.textSize = role === 'parent' ? 'large' : 'normal';
      });
      navigateTo('/');
      void store.flushOutbox();
      return;
    }
    if (act === 'logout') {
      await store.logoutAndWipe();
      loginPrefillCode = '';
      navigateTo('/dang-nhap');
      showToast('Đã đăng xuất và xóa dữ liệu tạm trên thiết bị.');
      return;
    }
    if (act === 'toggle-text-size') {
      store.mutate((s) => {
        s.session.textSize = s.session.textSize === 'large' ? 'normal' : 'large';
      });
      renderApp();
      return;
    }
    if (act === 'switch-tab') {
      const mod = btn.getAttribute('data-module');
      const tab = btn.getAttribute('data-tab');
      store.mutate((s) => {
        if (mod && tab) s.ui.activeTabs[mod] = tab;
      });
      renderApp();
      return;
    }
    if (act === 'select-child') {
      store.mutate((s) => {
        s.session.selectedChildId = btn.getAttribute('data-child-id') || null;
      });
      renderApp();
      return;
    }
    if (act === 'scan-qr') {
      handleQrScan(btn.getAttribute('data-token') || '');
      return;
    }
    if (act === 'review-leave') {
      const id = btn.getAttribute('data-id');
      const status = btn.getAttribute('data-status');
      let cutCount = 0;
      store.mutate((s) => {
        const lv = s.leaveRequests.find((x) => x.id === id);
        if (!lv) return;
        lv.status = status;
        lv.reviewedBy = s.session.userId;
        cutCount = store.syncLeaveMealCuts(lv);
        store.enqueueOp('leave_request.review', { id, status });
      });
      showToast(
        status === 'approved'
          ? `Đã duyệt đơn và tự động báo cắt ${cutCount} bữa ăn với Nhà bếp.`
          : 'Đã cập nhật từ chối đơn xin phép.',
      );
      renderApp();
      return;
    }
    if (act === 'resolve-room') {
      const id = btn.getAttribute('data-id');
      store.mutate((s) => {
        const r = s.roomReports.find((x) => x.id === id);
        if (r) r.status = 'resolved';
        store.enqueueOp('room_issue.resolve', { id });
      });
      showToast('Đã đánh dấu sửa xong thiết bị phòng ở.');
      renderApp();
      return;
    }
    if (act === 'toggle-meal-cut') {
      const date = btn.getAttribute('data-date') || '';
      const meal = btn.getAttribute('data-meal') || 'dinner';
      const userId = store.getCurrentUser()?.id || '';
      store.mutate((s) => {
        const idx = s.mealCuts.findIndex(
          (c) => c.studentId === userId && c.date === date && c.meal === meal,
        );
        const cutId = store.helpers.uid('mc');
        if (idx >= 0) s.mealCuts.splice(idx, 1);
        else
          s.mealCuts.push({
            id: cutId,
            studentId: userId,
            date,
            meal,
            source: 'manual',
            leaveId: null,
          });
        store.enqueueOp('meal_cancellation.toggle', {
          id: cutId,
          student_id: userId,
          date,
          meal,
          cancelled: idx < 0,
        });
      });
      showToast('Đã cập nhật suất ăn với Nhà bếp.');
      renderApp();
      return;
    }
    if (act === 'quick-tutor-prompt') {
      const prompt = btn.getAttribute('data-prompt') || '';
      const input = document.getElementById('tutor-input');
      if (input) {
        input.value = prompt;
        input.focus();
      }
      return;
    }
    if (act === 'tutor-pick-grade') {
      const grade = btn.getAttribute('data-grade') || '';
      if (!grade) return;
      store.mutate((s) => {
        s.tutorState.gradeLevel = grade;
        s.tutorState.subject = '';
        s.tutorState.attemptCount = 0;
        s.tutorState.pendingAttachment = null;
      });
      renderApp();
      return;
    }
    if (act === 'tutor-pick-subject') {
      const subj = btn.getAttribute('data-subject') || '';
      if (!subj) return;
      store.mutate((s) => {
        s.tutorState.subject = subj;
        s.tutorState.attemptCount = 0;
        s.tutorState.pendingAttachment = null;
        s.tutorState.messages.push({
          id: store.helpers.uid('tm'),
          sender: 'tutor',
          text: `Thầy cô đã sẵn sàng hỗ trợ em môn ${subj} (Lớp ${s.tutorState.gradeLevel}). Em hãy nhập đề bài, câu hỏi lý thuyết hoặc bấm "Đưa bài tập" để gửi ảnh/PDF nhé.`,
          mode: 'welcome',
          subject: subj,
        });
      });
      renderApp();
      return;
    }
    if (act === 'tutor-change-setup') {
      const resetMode = btn.getAttribute('data-reset') || 'all';
      store.mutate((s) => {
        if (resetMode === 'grade' || resetMode === 'all') s.tutorState.gradeLevel = '';
        s.tutorState.subject = '';
        s.tutorState.attemptCount = 0;
        s.tutorState.pendingAttachment = null;
      });
      renderApp();
      return;
    }
    if (act === 'clear-tutor-attachment') {
      store.mutate((s) => {
        s.tutorState.pendingAttachment = null;
      });
      renderApp();
      return;
    }
    if (act === 'confirm-ocr-grades') {
      const preview = state.ui.ocrPreview;
      if (!preview || !Array.isArray(preview.grades) || !preview.grades.length) return;
      const targetStudentId = preview.studentId || store.getCurrentUser()?.id || '';
      store.mutate((s) => {
        for (const row of preview.grades) {
          const existing = s.grades.find(
            (g) =>
              g.studentId === targetStudentId &&
              String(g.subject || '').toLowerCase() === String(row.subject || '').toLowerCase(),
          );
          if (existing) {
            if (row.oral !== null) existing.oral = row.oral;
            if (row.quiz15 !== null) existing.quiz15 = row.quiz15;
            if (row.midterm !== null) existing.midterm = row.midterm;
            if (row.finalExam !== null) existing.finalExam = row.finalExam;
          } else {
            s.grades.push({
              id: store.helpers.uid('gr'),
              studentId: targetStudentId,
              subject: row.subject,
              oral: row.oral,
              quiz15: row.quiz15,
              midterm: row.midterm,
              finalExam: row.finalExam,
            });
          }
        }
        s.ui.ocrPreview = null;
        s.ui.ocrStatus = '';
        if (s.careerResult && s.ui.holland?.answers) {
          const scores = modulesCommunityAdmin.computeHollandScores(s.ui.holland.answers);
          const stuGrades = s.grades.filter((g) => g.studentId === targetStudentId);
          s.careerResult = global.BanNha.domain.scoreCareerWithAcademics(scores, stuGrades);
        }
      });
      showToast(`Đã lưu ${preview.grades.length} môn từ bảng điểm OCR vào Sổ liên lạc.`);
      renderApp();
      return;
    }
    if (act === 'cancel-ocr-grades') {
      store.mutate((s) => {
        s.ui.ocrPreview = null;
        s.ui.ocrStatus = '';
      });
      renderApp();
      return;
    }
    if (act === 'reset-tutor-problem') {
      store.mutate((s) => {
        s.tutorState.attemptCount = 0;
      });
      showToast('Đã sẵn sàng cho bài tập mới.');
      renderApp();
      const input = document.getElementById('tutor-input');
      if (input) input.focus();
      return;
    }
    if (act === 'unlock-tutor-solution') {
      const activeTopic =
        state.lessonTopics.find((tp) => tp.id === state.tutorState.topicId) ||
        state.lessonTopics[0];
      const subjectHistory = state.tutorState.messages.filter(
        (m) => m.mode !== 'welcome' && (!m.subject || m.subject === state.tutorState.subject),
      );
      const lastStudentMsg =
        [...subjectHistory].reverse().find((m) => m.sender === 'student')?.text ||
        'Bài tập đang làm';
      const replyObj = await aiTutorApi.askTutor({
        gradeLevel: state.tutorState.gradeLevel,
        subject: state.tutorState.subject,
        topicTitle: activeTopic?.title || '',
        action: 'solution',
        question: lastStudentMsg,
        attemptCount: state.tutorState.attemptCount,
        history: subjectHistory,
        accessToken: state.session.accessToken,
        online: state.online,
      });
      store.mutate((s) => {
        s.tutorState.messages.push({
          id: store.helpers.uid('tm'),
          sender: 'tutor',
          text: replyObj.reply,
          mode: 'solution',
          subject: s.tutorState.subject,
        });
        if (typeof replyObj.remainingToday === 'number') {
          s.tutorState.usedToday = Math.max(
            0,
            global.BanNha.CONFIG.aiTutor.dailyLimit - replyObj.remainingToday,
          );
        }
      });
      renderApp();
      return;
    }
    if (act === 'generate-quiz') {
      const topicId = btn.getAttribute('data-topic-id');
      const topic = state.lessonTopics.find((tp) => tp.id === topicId) || state.lessonTopics[0];
      if (!topic) return;
      store.mutate((s) => {
        s.ui.activePracticeQuiz = aiTutorApi.buildPracticeQuiz(topic);
        s.ui.quizAnswers = {};
      });
      showToast('Đã tạo 5 câu tự luyện theo bài trên lớp.');
      renderApp();
      return;
    }
    if (act === 'answer-quiz') {
      const qIdx = Number(btn.getAttribute('data-q-index'));
      const optIdx = Number(btn.getAttribute('data-opt-index'));
      store.mutate((s) => {
        s.ui.quizAnswers = s.ui.quizAnswers || {};
        s.ui.quizAnswers[qIdx] = optIdx;
      });
      renderApp();
      return;
    }
    if (act === 'confirm-donation-match') {
      const offerId = btn.getAttribute('data-offer-id');
      const reqId = btn.getAttribute('data-req-id');
      store.mutate((s) => {
        const off = s.donations.find((o) => o.id === offerId);
        const req = s.itemRequests.find((r) => r.id === reqId);
        if (off) off.status = 'matched';
        if (req) req.status = 'fulfilled';
      });
      showToast('Đã xác nhận trao đồ tận tay cho học sinh.');
      renderApp();
      return;
    }
    if (act === 'toggle-save-scholarship') {
      const id = btn.getAttribute('data-id');
      let nowSaved = false;
      store.mutate((s) => {
        const i = s.savedScholarshipIds.indexOf(id);
        if (i >= 0) {
          s.savedScholarshipIds.splice(i, 1);
          nowSaved = false;
        } else {
          s.savedScholarshipIds.push(id);
          nowSaved = true;
        }
        store.enqueueOp(nowSaved ? 'scholarship.bookmark' : 'scholarship.unbookmark', {
          scholarship_id: id,
        });
      });
      showToast('Đã cập nhật nhắc hạn nộp hồ sơ học bổng.');
      renderApp();
      return;
    }
    if (act === 'holland-step') {
      const nextStep = Number(btn.getAttribute('data-step') || '0');
      store.mutate((s) => {
        s.ui.holland = s.ui.holland || { step: 0, answers: {} };
        s.ui.holland.step = Math.max(0, Math.min(5, nextStep));
      });
      renderApp();
      return;
    }
    if (act === 'holland-answer') {
      const qid = btn.getAttribute('data-qid');
      const val = Number(btn.getAttribute('data-val') || '0');
      if (!qid || val < 1 || val > 5) return;
      store.mutate((s) => {
        s.ui.holland = s.ui.holland || { step: 0, answers: {} };
        s.ui.holland.answers[qid] = val;
      });
      renderApp();
      return;
    }
    if (act === 'holland-submit') {
      const answers = state.ui.holland?.answers || {};
      const scores = modulesCommunityAdmin.computeHollandScores(answers);
      const curUser = store.getCurrentUser();
      const studentGrades = curUser ? state.grades.filter((g) => g.studentId === curUser.id) : [];
      store.mutate((s) => {
        s.careerResult = global.BanNha.domain.scoreCareerWithAcademics(scores, studentGrades);
      });
      showToast('Đã phân tích xong kết quả định hướng Holland kết hợp Học lực!');
      renderApp();
      return;
    }
    if (act === 'holland-reset') {
      store.mutate((s) => {
        s.ui.holland = { step: 0, answers: {} };
        s.careerResult = null;
      });
      showToast('Đã làm mới bài trắc nghiệm Holland.');
      renderApp();
      return;
    }
    if (act === 'approve-culture') {
      const id = btn.getAttribute('data-id');
      store.mutate((s) => {
        const post = s.culturePosts.find((c) => c.id === id);
        if (post) post.approved = true;
        store.enqueueOp('culture_post.review', { id, status: 'published' });
      });
      showToast(
        state.online
          ? 'Đã duyệt đăng bài viết lên Kho văn hóa.'
          : 'Đã ghi nhận duyệt bài ngoại tuyến, sẽ tự đồng bộ khi có sóng.',
      );
      renderApp();
      return;
    }
    if (act === 'sync-now') {
      const liveOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
      if (!liveOnline || !store.getState().online) {
        showToast(
          `Thiết bị đang ngoại tuyến (${store.getState().outbox.length} thao tác chờ gửi). Hệ thống sẽ tự động đồng bộ ngay khi có sóng.`,
        );
        return;
      }
      showToast('Đang đồng bộ dữ liệu với máy chủ…');
      const res = await store.flushOutbox();
      if (res?.syncedCount > 0) {
        showToast(`Đã đồng bộ xong ${res.syncedCount} thao tác ngoại tuyến lên máy chủ.`);
      } else if (res?.error) {
        showToast(`Chưa thể đồng bộ lúc này (${res.error}). Dữ liệu vẫn được giữ an toàn trên máy.`);
      } else {
        showToast('Dữ liệu của bạn đã được đồng bộ mới nhất.');
      }
      renderApp();
      return;
    }
    if (act === 'print-a4') {
      global.print();
    }
  }

  function bindGlobalEvents() {
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        e.preventDefault();
        navigateTo(navBtn.getAttribute('data-nav') || '/');
        return;
      }
      const actBtn = e.target.closest('[data-action]');
      if (actBtn && !actBtn.disabled) {
        e.preventDefault();
        void handleActionClick(actBtn);
      }
    });

    document.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-form]');
      if (!form) return;
      e.preventDefault();
      void handleFormSubmit(form, e.submitter);
    });

    document.addEventListener('change', async (e) => {
      const sel = e.target.closest('[data-change="tutor-subject"]');
      if (sel) {
        const nextSubject = String(sel.value || 'Toán');
        store.mutate((s) => {
          s.tutorState.subject = nextSubject;
          s.tutorState.attemptCount = 0;
        });
        renderApp();
        return;
      }

      const contactStudentSel = e.target.closest('[data-change="contact-student"]');
      if (contactStudentSel) {
        store.mutate((s) => {
          s.ui.selectedContactStudentId = String(contactStudentSel.value || '');
          s.ui.ocrPreview = null;
          s.ui.ocrStatus = '';
        });
        renderApp();
        return;
      }

      const ocrInput = e.target.closest('[data-change="ocr-grade-file"]');
      if (ocrInput) {
        const file = ocrInput.files?.[0];
        const targetStudentId = ocrInput.getAttribute('data-student-id') || store.getCurrentUser()?.id || '';
        ocrInput.value = '';
        if (!file) return;
        const st = store.getState();
        store.mutate((s) => {
          s.ui.ocrStatus = `Đang trích xuất điểm từ "${file.name}"...`;
          s.ui.ocrPreview = null;
        });
        renderApp();
        const result = await global.BanNha.gradeOcr.extractGradesFromFile(file, {
          accessToken: st.session.accessToken,
          online: st.online,
        });
        store.mutate((s) => {
          s.ui.ocrStatus = result.message || '';
          s.ui.ocrPreview = result.ok
            ? { filename: file.name, studentId: targetStudentId, grades: result.grades }
            : null;
        });
        if (!result.ok) showToast(result.message || 'Không trích xuất được điểm từ tệp này.');
        renderApp();
        return;
      }

      const tutorFileInput = e.target.closest('[data-change="tutor-exercise-file"]');
      if (tutorFileInput) {
        const file = tutorFileInput.files?.[0];
        tutorFileInput.value = '';
        if (!file) return;
        const mimeType = global.BanNha.gradeOcr.inferMimeType(file);
        if (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
          showToast('Chỉ hỗ trợ ảnh chụp PNG/JPG/WEBP hoặc tệp PDF.');
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          showToast('Tệp bài tập tối đa 5 MB.');
          return;
        }
        const base64 = await global.BanNha.gradeOcr.fileToBase64(file);
        store.mutate((s) => {
          s.tutorState.pendingAttachment = { name: file.name, mimeType, base64 };
        });
        showToast(`Đã đính kèm bài tập "${file.name}". Bấm Gửi để thầy cô hướng dẫn.`);
        renderApp();
      }
    });

    document.addEventListener('input', (e) => {
      const range = e.target.closest('[data-range-output]');
      if (!range) return;
      const code = range.getAttribute('data-range-output');
      const badge = document.querySelector(`[data-range-value="${code}"]`);
      if (badge) badge.textContent = `${range.value}/25`;
    });

    // Nút giữ SOS 2 giây
    let holdTimer = null;
    let holdRaf = null;
    let holdStart = 0;

    const resetHold = (btn) => {
      if (holdTimer) global.clearTimeout(holdTimer);
      if (holdRaf) global.cancelAnimationFrame(holdRaf);
      holdTimer = null;
      holdRaf = null;
      if (btn) {
        btn.removeAttribute('data-holding');
        const fill = btn.querySelector('.hold-fill');
        if (fill) fill.style.transform = 'scaleX(0)';
      }
    };

    document.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-hold-sos]');
      if (!btn) return;
      const duration = Number(btn.getAttribute('data-hold-sos') || '2000');
      btn.setAttribute('data-holding', 'true');
      holdStart = performance.now();
      const fill = btn.querySelector('.hold-fill');

      const tick = (now) => {
        const ratio = Math.min(1, (now - holdStart) / duration);
        if (fill) fill.style.transform = `scaleX(${ratio.toFixed(3)})`;
        if (ratio < 1) holdRaf = global.requestAnimationFrame(tick);
      };
      holdRaf = global.requestAnimationFrame(tick);

      holdTimer = global.setTimeout(() => {
        resetHold(btn);
        store.mutate((s) => {
          const sosId = store.helpers.uid('sos');
          s.sosAlerts.unshift({
            id: sosId,
            studentId: store.getCurrentUser()?.id || '',
            time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
          });
          store.enqueueOp('sos.trigger', { id: sosId });
        });
        showToast('Đã phát tín hiệu SOS khẩn cấp tới Quản sinh và Phòng Y tế.');
        renderApp();
      }, duration);

      const stop = () => {
        resetHold(btn);
        global.removeEventListener('pointerup', stop);
        global.removeEventListener('pointercancel', stop);
      };
      global.addEventListener('pointerup', stop, { once: true });
      global.addEventListener('pointercancel', stop, { once: true });
    });

    global.addEventListener('popstate', () => renderApp());
    global.addEventListener('hashchange', () => renderApp());
    global.addEventListener('online', () => {
      const pending = store.getState().outbox.length;
      store.mutate((s) => {
        s.online = true;
      });
      showToast(
        pending > 0
          ? `Đã có sóng trở lại! Đang tự động đồng bộ ${pending} thao tác lên máy chủ…`
          : 'Đã kết nối lại mạng trực tuyến.',
      );
      void store.flushOutbox();
      renderApp();
    });
    global.addEventListener('offline', () => {
      store.mutate((s) => {
        s.online = false;
      });
      showToast(
        'Mất kết nối mạng — đã chuyển sang chế độ ngoại tuyến. Mọi thao tác vẫn lưu trên máy và tự đồng bộ khi có sóng.',
      );
      renderApp();
    });

    if (typeof store.onSyncComplete === 'function') {
      store.onSyncComplete(({ syncedCount }) => {
        showToast(`Đã tự động đồng bộ thành công ${syncedCount} thao tác lên máy chủ!`);
        renderApp();
      });
    }

    if (typeof store.onSessionExpired === 'function') {
      store.onSessionExpired(() => {
        authError = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
        navigateTo('/dang-nhap');
      });
    }
  }

  async function start() {
    await store.hydrateFromIdb();
    bindGlobalEvents();
    store.startAutoSyncLoop();
    renderApp();
    if (store.getCurrentUser() && store.getState().online) {
      void store.flushOutbox();
    }
    if (!IS_FILE && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    }
  }

  void start();
})(window);
