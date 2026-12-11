/**
 * Home nest — Trang Hồ sơ cá nhân & Ký túc xá số (/account)
 * Tập trung toàn bộ thông tin cá nhân, thẻ QR nội trú, điểm danh, xin phép,
 * báo hỏng phòng, thể chất định kỳ và đơn hỗ trợ riêng vào một trang cố định.
 */
(function initAccountView(global) {
  const { esc } = global.BanNha.utils;
  const { ROLE_LABELS, calcWeightedAverage } = global.BanNha.domain;
  const { icon, brandLogo } = global.BanNha.icons;
  const { CONFIG } = global.BanNha;

  const CAT_LABELS = {
    winter_coat: 'Áo ấm mùa đông',
    uniform: 'Đồng phục trường',
    textbook: 'Sách giáo khoa & Dụng cụ học tập',
  };

  function getInitials(name) {
    const parts = String(name || 'BN')
      .trim()
      .split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderAccountView(state) {
    const user = global.BanNha.store.getCurrentUser();
    if (!user) return '';
    const role = state.session.activeRole || 'student';
    const tab = state.ui.activeTabs.account || 'dorm';
    const profilesMap = global.BanNha.store.getProfilesMap();
    const today = global.BanNha.store.helpers.vnTodayIso();

    const isStudent = role === 'student';
    const isParent = role === 'parent';
    const canManage = role === 'dorm_staff' || role === 'teacher' || role === 'admin';

    const checkinIds = new Set(
      state.dormAttendance.filter((a) => a.date === today).map((a) => a.studentId),
    );
    const isCheckedToday = checkinIds.has(user.id);
    const myAttendance = state.dormAttendance.filter((a) => a.studentId === user.id);

    const myGrades = state.grades.filter((g) => g.studentId === user.id);
    const gpas = myGrades.map(calcWeightedAverage).filter((n) => n !== null);
    const avgGpa = gpas.length
      ? (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(1)
      : '—';

    const myLeaves = isStudent
      ? state.leaveRequests.filter((l) => l.studentId === user.id)
      : isParent
        ? state.leaveRequests.filter((l) => (user.childrenIds || []).includes(l.studentId))
        : state.leaveRequests;

    const myRoomReports =
      isStudent && user.room
        ? state.roomReports.filter((r) => r.room === user.room || r.reportedBy === user.id)
        : state.roomReports;

    const myHealthChecks = isStudent
      ? state.healthChecks.filter((h) => h.studentId === user.id)
      : isParent
        ? state.healthChecks.filter((h) => (user.childrenIds || []).includes(h.studentId))
        : state.healthChecks.slice(0, 5);

    const myReminders = isStudent
      ? state.medicalReminders.filter((m) => !m.studentId || m.studentId === user.id)
      : state.medicalReminders;

    const myItemRequests = state.itemRequests.filter((r) => r.studentId === user.id);

    const children = isParent
      ? (user.childrenIds || []).map((id) => profilesMap[id]).filter(Boolean)
      : [];

    const roleNames = (user.roles || [role]).map((r) => ROLE_LABELS[r] || r).join(' · ');

    // ---------- Cột phải theo từng tab ----------
    let rightTabHtml = '';
    if (tab === 'dorm') {
      if (isStudent) {
        rightTabHtml = `
          <div class="panel-body">
            <div class="stack-sm">
              <div class="row-between">
                <h4>Lịch sử điểm danh QR gần đây</h4>
                <span class="chip chip-muted">${myAttendance.length} lượt</span>
              </div>
              ${
                myAttendance.length
                  ? myAttendance
                      .slice(0, 5)
                      .map(
                        (a) => `
                      <div class="card-sunken row-between">
                        <div>
                          <strong class="tabular">Ngày ${esc(a.date)}</strong>
                          <span class="text-muted"> · Điểm danh QR</span>
                        </div>
                        <span class="chip chip-success tabular">${esc(a.time)} · Có mặt</span>
                      </div>`,
                      )
                      .join('')
                  : '<div class="card-sunken"><p class="text-muted">Chưa có lượt điểm danh hôm nay. Em chuẩn bị mã QR ở thẻ bên trái trước 20:30 nhé.</p></div>'
              }
            </div>

            <div class="stack-sm" style="padding-top:0.5rem;border-top:1px solid var(--color-line)">
              <div class="row-between">
                <h4>Báo hỏng thiết bị phòng ${esc(user.room || '')}</h4>
                <span class="chip chip-muted">${myRoomReports.length} phiếu</span>
              </div>

              <form class="card-sunken stack-sm" data-form="create-room-issue">
                <div class="grid-2">
                  <select name="category" class="select" aria-label="Hạng mục hư hỏng">
                    <option value="Điện chiếu sáng">Điện chiếu sáng / Quạt</option>
                    <option value="Nước sinh hoạt">Vòi nước / Nhà vệ sinh</option>
                    <option value="Giường tủ & Cửa">Giường tầng / Cửa sổ</option>
                  </select>
                  <div class="chat-composer-row">
                    <input name="description" class="input" placeholder="Mô tả vị trí cần sửa..." required />
                    <button type="submit" class="btn btn-primary btn-sm">Báo hỏng</button>
                  </div>
                </div>
              </form>

              ${
                myRoomReports.length
                  ? myRoomReports
                      .map(
                        (r) => `
                      <div class="card-sunken row-between">
                        <div>
                          <strong>Phòng ${esc(r.room)} · ${esc(r.category)}</strong>
                          <p class="text-muted">${esc(r.description)}</p>
                        </div>
                        <span class="chip ${r.status === 'resolved' ? 'chip-success' : r.status === 'in_progress' ? 'chip-sky' : 'chip-amber'}">
                          ${r.status === 'resolved' ? 'Đã sửa xong' : r.status === 'in_progress' ? 'Đang sửa' : 'Đã tiếp nhận'}
                        </span>
                      </div>`,
                      )
                      .join('')
                  : '<p class="text-muted">Phòng ở hiện không có phiếu báo hỏng nào.</p>'
              }
            </div>
          </div>`;
      } else if (isParent) {
        rightTabHtml = `
          <div class="panel-body">
            <h4>Con em đang theo dõi tại trường</h4>
            ${
              children.length
                ? children
                    .map((c) => {
                      const present = checkinIds.has(c.id);
                      const isSel = c.id === state.session.selectedChildId;
                      return `
                        <div class="card-sunken row-between">
                          <div>
                            <strong>${esc(c.fullName)}</strong>
                            <p class="text-muted">Lớp ${esc(c.className || '—')} · Phòng KTX ${esc(c.room || '—')}</p>
                          </div>
                          <div class="row-wrap">
                            <span class="chip ${present ? 'chip-success' : 'chip-amber'}">${present ? 'Đã điểm danh' : 'Chờ 20:30'}</span>
                            <button
                              type="button"
                              class="btn ${isSel ? 'btn-primary' : 'btn-secondary'} btn-sm"
                              data-action="select-child"
                              data-child-id="${c.id}"
                            >
                              ${isSel ? 'Đang xem' : 'Chọn xem'}
                            </button>
                          </div>
                        </div>`;
                    })
                    .join('')
                : '<p class="text-muted">Chưa có hồ sơ học sinh liên kết với tài khoản phụ huynh này.</p>'
            }
          </div>`;
      } else {
        const students = global.BanNha.store.getStudents();
        rightTabHtml = `
          <div class="panel-body">
            <div class="card-sunken row-between">
              <div>
                <strong>Điểm danh ký túc xá tối ${esc(today)}</strong>
                <p class="text-muted">Hiện đã quét ${checkinIds.size}/${students.length} học sinh nội trú.</p>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-nav="/dorm">Mở quét thẻ KTX</button>
            </div>

            <h4>Phiếu báo hỏng phòng gần đây</h4>
            ${
              myRoomReports.length
                ? myRoomReports
                    .map(
                      (r) => `
                    <div class="card-sunken row-between">
                      <div>
                        <strong>Phòng ${esc(r.room)} · ${esc(r.category)}</strong>
                        <p class="text-muted">${esc(r.description)}</p>
                      </div>
                      <div class="row-wrap">
                        <span class="chip ${r.status === 'resolved' ? 'chip-success' : 'chip-amber'}">${r.status === 'resolved' ? 'Đã sửa' : 'Đang mở'}</span>
                        ${
                          canManage && r.status !== 'resolved'
                            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="resolve-room" data-id="${r.id}">Xong</button>`
                            : ''
                        }
                      </div>
                    </div>`,
                    )
                    .join('')
                : '<p class="text-muted">Hiện không có phiếu báo hỏng nào.</p>'
            }
          </div>`;
      }
    } else if (tab === 'leave') {
      const targetStudentId = isParent ? state.session.selectedChildId || children[0]?.id || '' : user.id;
      rightTabHtml = `
        <div class="panel-body">
          ${
            isStudent || isParent
              ? `<form class="card-sunken stack-sm" data-form="create-leave">
                  <h4>Tạo đơn xin phép về bản</h4>
                  <input type="hidden" name="studentId" value="${esc(targetStudentId)}" />
                  <div class="grid-2">
                    <div class="field">
                      <label for="ac-lv-from">Từ ngày</label>
                      <input id="ac-lv-from" name="fromDate" type="date" class="input" value="2026-11-28" required />
                    </div>
                    <div class="field">
                      <label for="ac-lv-to">Đến ngày</label>
                      <input id="ac-lv-to" name="toDate" type="date" class="input" value="2026-11-29" required />
                    </div>
                  </div>
                  <div class="chat-composer-row">
                    <input name="reason" class="input" placeholder="Lý do xin về và tên người đón..." required />
                    <button type="submit" class="btn btn-primary btn-sm">Gửi đơn</button>
                  </div>
                </form>`
              : ''
          }

          <div class="row-between">
            <h4>Danh sách đơn xin phép</h4>
            <span class="chip chip-muted">${myLeaves.length} đơn</span>
          </div>
          ${
            myLeaves.length
              ? myLeaves
                  .map((lv) => {
                    const st = profilesMap[lv.studentId];
                    const badge =
                      lv.status === 'approved'
                        ? '<span class="chip chip-success">Đã duyệt · Đã cắt suất</span>'
                        : lv.status === 'rejected'
                          ? '<span class="chip chip-danger">Từ chối</span>'
                          : '<span class="chip chip-amber">Chờ duyệt</span>';
                    return `
                      <div class="card-sunken stack-sm">
                        <div class="row-between">
                          <strong>${esc(st ? st.fullName : user.fullName)} · ${esc(lv.fromDate)} → ${esc(lv.toDate)}</strong>
                          ${badge}
                        </div>
                        <p class="text-muted">${esc(lv.reason)}</p>
                        ${
                          canManage && lv.status === 'pending'
                            ? `<div class="row-wrap">
                                <button type="button" class="btn btn-primary btn-sm" data-action="review-leave" data-id="${lv.id}" data-status="approved">Duyệt</button>
                                <button type="button" class="btn btn-secondary btn-sm" data-action="review-leave" data-id="${lv.id}" data-status="rejected">Từ chối</button>
                              </div>`
                            : ''
                        }
                      </div>`;
                  })
                  .join('')
              : '<p class="text-muted">Chưa có đơn xin phép về bản nào.</p>'
          }
        </div>`;
    } else {
      rightTabHtml = `
        <div class="panel-body">
          <div class="stack-sm">
            <h4>Theo dõi thể chất định kỳ</h4>
            ${
              myHealthChecks.length
                ? `<div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Đợt khám</th>
                          <th class="num-col">Chiều cao</th>
                          <th class="num-col">Cân nặng</th>
                          <th>Nhận xét</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${myHealthChecks
                          .map(
                            (c) => `
                          <tr>
                            <td>${esc(c.term)}</td>
                            <td class="num-col">${esc(c.heightCm)} cm</td>
                            <td class="num-col">${esc(c.weightKg)} kg</td>
                            <td class="text-muted">${esc(c.note)}</td>
                          </tr>`,
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
                : '<p class="text-muted">Chưa có dữ liệu khám thể chất định kỳ.</p>'
            }
          </div>

          <div class="stack-sm" style="padding-top:0.45rem;border-top:1px solid var(--color-line)">
            <h4>Lịch khám sức khỏe sắp tới</h4>
            ${
              myReminders.length
                ? myReminders
                    .map(
                      (m) => `
                    <div class="card-sunken row-between">
                      <strong>${esc(m.title)}</strong>
                      <span class="chip chip-amber tabular">${esc(m.dueAt)}</span>
                    </div>`,
                    )
                    .join('')
                : '<p class="text-muted">Không có lịch khám sắp tới.</p>'
            }
          </div>

          ${
            isStudent
              ? `<div class="stack-sm" style="padding-top:0.45rem;border-top:1px solid var(--color-line)">
                  <div class="row-between">
                    <h4>Đơn hỗ trợ đồ cũ riêng của em</h4>
                    <button type="button" class="btn btn-ghost btn-sm" data-nav="/donations">Mở Ngân hàng đồ cũ</button>
                  </div>
                  ${
                    myItemRequests.length
                      ? myItemRequests
                          .map(
                            (r) => `
                          <div class="card-sunken row-between">
                            <span>${esc(CAT_LABELS[r.category] || r.category)} (${esc(r.sizeOrGrade)})</span>
                            <span class="chip ${r.status === 'fulfilled' ? 'chip-success' : 'chip-amber'}">
                              ${r.status === 'fulfilled' ? 'Đã nhận đồ' : 'Đang chờ ghép'}
                            </span>
                          </div>`,
                          )
                          .join('')
                      : '<p class="text-muted">Em chưa gửi đăng ký hỗ trợ kín đáo nào.</p>'
                  }
                </div>`
              : ''
          }
        </div>`;
    }

    return `
      <div class="page-frame">
        <div class="page-bar">
          <div class="page-bar-title">
            <h1>Hồ sơ cá nhân & Ký túc xá</h1>
            <span class="text-muted">Thông tin cá nhân, thẻ nội trú QR và hoạt động riêng của bạn</span>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-secondary btn-sm" data-nav="/doi-mat-khau">
              ${icon('key', 14)} Đổi mật khẩu
            </button>
            ${
              user.roles && user.roles.length > 1
                ? `<button type="button" class="btn btn-secondary btn-sm" data-nav="/chon-vai-tro">Đổi vai trò</button>`
                : ''
            }
          </div>
        </div>

        <div class="workspace-grid workspace-aside-main">
          <section class="panel-card" style="padding:0;overflow:hidden">
            <div class="student-id-header">
              <div style="display:flex;align-items:center;gap:0.6rem">
                <span style="width:1.95rem;height:1.95rem;display:inline-flex;flex-shrink:0">${brandLogo(31)}</span>
                <div>
                  <span>${isStudent ? 'Thẻ nội trú điện tử · Home nest' : 'Hồ sơ tài khoản · Home nest'}</span>
                  <strong>${esc(CONFIG.schoolName)}</strong>
                </div>
              </div>
              ${
                isStudent
                  ? `<span class="chip" style="background:rgb(255 255 255 / 0.16);color:#fff">
                      ${isCheckedToday ? 'Đã điểm danh' : 'Chưa điểm danh'}
                    </span>`
                  : ''
              }
            </div>

            <div class="panel-body" style="padding:0.9rem">
              <div class="row-between" style="align-items:flex-start;flex-wrap:nowrap">
                <div class="stack-sm" style="min-width:0;flex:1">
                  <div style="display:flex;align-items:center;gap:0.6rem">
                    <span class="user-avatar" style="width:2.4rem;height:2.4rem;font-size:0.9rem">${esc(getInitials(user.fullName))}</span>
                    <div style="min-width:0">
                      <h3 style="font-size:1.05rem">${esc(user.fullName)}</h3>
                      <span class="text-muted">${esc(roleNames)}</span>
                    </div>
                  </div>

                  <div class="meta-grid" style="margin-top:0.55rem">
                    <div class="meta-item"><span>Mã tài khoản</span><strong class="tabular">${esc(user.code || '—')}</strong></div>
                    <div class="meta-item"><span>Lớp</span><strong>${esc(user.className || user.homeroomClass || '—')}</strong></div>
                    <div class="meta-item"><span>Phòng KTX</span><strong>${esc(user.room || '—')}</strong></div>
                    <div class="meta-item"><span>Dân tộc</span><strong>${esc(user.ethnicity || '—')}</strong></div>
                    ${user.village ? `<div class="meta-item"><span>Quê quán / Bản</span><strong>${esc(user.village)}</strong></div>` : ''}
                    ${user.phone ? `<div class="meta-item"><span>Số điện thoại</span><strong class="tabular">${esc(user.phone)}</strong></div>` : ''}
                  </div>
                </div>

                ${
                  isStudent
                    ? `<div class="stack-sm" style="align-items:center;flex-shrink:0">
                        <div class="qr-box" style="width:7.8rem;height:7.8rem">
                          ${
                            user.qrToken
                              ? `<div style="width:100%;height:100%" data-qr="${esc(user.qrToken)}"></div>`
                              : `<span class="text-muted" style="margin:auto;text-align:center;font-size:0.75rem">Chờ cấp QR</span>`
                          }
                        </div>
                        <span class="text-muted" style="font-size:0.72rem">Quét lúc 20:30</span>
                      </div>`
                    : ''
                }
              </div>

              ${
                isStudent
                  ? `<div class="grid-3" style="margin-top:auto;padding-top:0.6rem;border-top:1px solid var(--color-line)">
                      <div class="card-sunken">
                        <span class="text-muted">Điểm TB HK1</span>
                        <div class="kpi-value" style="font-size:1.15rem">${avgGpa}</div>
                      </div>
                      <div class="card-sunken">
                        <span class="text-muted">Đã điểm danh</span>
                        <div class="kpi-value" style="font-size:1.15rem">${myAttendance.length} tối</div>
                      </div>
                      <div class="card-sunken">
                        <span class="text-muted">Học bổng lưu</span>
                        <div class="kpi-value" style="font-size:1.15rem">${state.savedScholarshipIds.length}</div>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          </section>

          <section class="panel-card">
            <div class="row-between" style="flex-shrink:0">
              <div class="tabs-bar" role="tablist" aria-label="Mục trong Hồ sơ cá nhân">
                <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'dorm'}" data-action="switch-tab" data-module="account" data-tab="dorm">
                  ${isStudent ? 'Ký túc xá & Phòng ở' : isParent ? 'Con em nội trú' : 'Ký túc xá & Sự cố'}
                </button>
                <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'leave'}" data-action="switch-tab" data-module="account" data-tab="leave">
                  Đơn xin phép (${myLeaves.length})
                </button>
                <button type="button" role="tab" class="tab-btn" aria-selected="${tab === 'personal'}" data-action="switch-tab" data-module="account" data-tab="personal">
                  Sức khỏe & Hỗ trợ
                </button>
              </div>
            </div>
            ${rightTabHtml}
          </section>
        </div>
      </div>`;
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.accountView = { renderAccountView };
})(window);
