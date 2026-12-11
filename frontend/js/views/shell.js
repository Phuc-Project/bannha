/**
 * Home nest — Khung ứng dụng cố định (Sidebar desktop, Topbar gọn, BottomNav di động)
 */
(function initShell(global) {
  const { esc } = global.BanNha.utils;
  const { ROLE_LABELS } = global.BanNha.domain;
  const { icon, brandLogo } = global.BanNha.icons;
  const { CONFIG } = global.BanNha;

  const ROUTE_TITLES = {
    '/': 'Trang chủ',
    '/account': 'Hồ sơ cá nhân & Ký túc xá',
    '/dorm': 'Quản lý Ký túc xá',
    '/kitchen': 'Bếp ăn minh bạch',
    '/contact': 'Sổ liên lạc Bản – Trường',
    '/tutor': 'Gia sư buổi tối',
    '/health': 'Y tế & Khẩn cấp SOS',
    '/donations': 'Ngân hàng đồ cũ',
    '/scholarships': 'Học bổng & Hướng nghiệp',
    '/culture': 'Kho văn hóa Bản tôi',
    '/admin': 'Quản trị nhà trường',
  };

  function getInitials(name) {
    const parts = String(name || 'BN')
      .trim()
      .split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function navItemsForRole(role) {
    switch (role) {
      case 'parent':
        return [
          { path: '/', label: 'Hôm nay', icon: 'home' },
          { path: '/contact', label: 'Sổ liên lạc', icon: 'contact' },
          { path: '/account', label: 'Hồ sơ & KTX', icon: 'dorm' },
          { path: '/kitchen', label: 'Thực đơn', icon: 'kitchen' },
          { path: '/health', label: 'Y tế', icon: 'health' },
        ];
      case 'dorm_staff':
        return [
          { path: '/', label: 'Tổng quan', icon: 'home' },
          { path: '/dorm', label: 'Quản lý KTX', icon: 'dorm' },
          { path: '/kitchen', label: 'Suất ăn', icon: 'kitchen' },
          { path: '/donations', label: 'Đồ cũ', icon: 'donations' },
          { path: '/health', label: 'Y tế & SOS', icon: 'health' },
        ];
      case 'teacher':
        return [
          { path: '/', label: 'Tổng quan', icon: 'home' },
          { path: '/contact', label: 'Sổ liên lạc & Điểm', icon: 'contact' },
          { path: '/scholarships', label: 'Học bổng trường', icon: 'scholarships' },
          { path: '/dorm', label: 'Quản lý KTX', icon: 'dorm' },
          { path: '/tutor', label: 'Gia sư & Bài học', icon: 'tutor' },
          { path: '/culture', label: 'Kho văn hóa', icon: 'culture' },
        ];
      case 'medical_staff':
        return [
          { path: '/', label: 'Tổng quan', icon: 'home' },
          { path: '/health', label: 'Y tế & SOS', icon: 'health' },
          { path: '/dorm', label: 'Quản lý KTX', icon: 'dorm' },
          { path: '/contact', label: 'Liên lạc PH', icon: 'contact' },
        ];
      case 'kitchen_staff':
        return [
          { path: '/', label: 'Tổng quan', icon: 'home' },
          { path: '/kitchen', label: 'Bếp ăn', icon: 'kitchen' },
          { path: '/dorm', label: 'Đơn về bản', icon: 'dorm' },
        ];
      case 'admin':
        return [
          { path: '/', label: 'Tổng quan', icon: 'home' },
          { path: '/admin', label: 'Tài khoản & QR', icon: 'admin' },
          { path: '/dorm', label: 'Quản lý KTX', icon: 'dorm' },
          { path: '/kitchen', label: 'Bếp ăn', icon: 'kitchen' },
          { path: '/scholarships', label: 'Học bổng', icon: 'scholarships' },
        ];
      default:
        return [
          { path: '/', label: 'Hôm nay', icon: 'home' },
          { path: '/account', label: 'Hồ sơ & KTX', icon: 'dorm' },
          { path: '/kitchen', label: 'Bếp ăn', icon: 'kitchen' },
          { path: '/tutor', label: 'Gia sư', icon: 'tutor' },
          { path: '/health', label: 'Y tế', icon: 'health' },
        ];
    }
  }

  function sidebarGroupsForRole(role) {
    if (role === 'student') {
      return [
        {
          title: 'Sinh hoạt hằng ngày',
          items: [
            { path: '/', label: 'Hôm nay của em', icon: 'home' },
            { path: '/account', label: 'Hồ sơ & Ký túc xá', icon: 'dorm' },
            { path: '/kitchen', label: 'Bếp ăn minh bạch', icon: 'kitchen' },
            { path: '/health', label: 'Y tế & Khẩn cấp SOS', icon: 'health' },
          ],
        },
        {
          title: 'Học tập & Kết nối',
          items: [
            { path: '/contact', label: 'Sổ liên lạc', icon: 'contact' },
            { path: '/tutor', label: 'Gia sư buổi tối', icon: 'tutor' },
            { path: '/scholarships', label: 'Học bổng & Hướng nghiệp', icon: 'scholarships' },
          ],
        },
        {
          title: 'Cộng đồng nội trú',
          items: [
            { path: '/donations', label: 'Ngân hàng đồ cũ', icon: 'donations' },
            { path: '/culture', label: 'Kho văn hóa Bản tôi', icon: 'culture' },
          ],
        },
      ];
    }
    return [{ title: 'Danh mục chức năng', items: navItemsForRole(role) }];
  }

  function renderSyncBadge(state) {
    const status = global.BanNha.store.getSyncStatus();
    const pending = status.pendingCount;
    const timeLabel = status.lastSyncedAt
      ? new Date(status.lastSyncedAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    if (!state.online) {
      return `<button type="button" class="sync-badge" data-state="offline" data-action="sync-now" title="Đang mất mạng — thao tác được lưu an toàn trên máy và tự đồng bộ khi có sóng"><span class="sync-dot"></span><span>Ngoại tuyến${pending > 0 ? ` · ${pending} chờ gửi` : ''}</span></button>`;
    }
    if (status.flushing) {
      return `<span class="sync-badge" data-state="pending"><span class="sync-dot"></span><span>Đang đồng bộ${pending > 0 ? ` (${pending})` : ''}…</span></span>`;
    }
    if (pending > 0) {
      return `<button type="button" class="sync-badge" data-state="pending" data-action="sync-now" title="Bấm để đồng bộ ngay các thao tác đang chờ"><span class="sync-dot"></span><span>Chờ đồng bộ (${pending})</span></button>`;
    }
    return `<button type="button" class="sync-badge" data-state="synced" data-action="sync-now" title="${timeLabel ? `Đã đồng bộ lúc ${timeLabel} · Bấm để làm mới` : 'Đã kết nối · Bấm để đồng bộ dữ liệu mới nhất'}"><span class="sync-dot"></span><span>Đã đồng bộ</span></button>`;
  }

  function renderOfflineBanner(state) {
    const status = global.BanNha.store.getSyncStatus();
    const pending = status.pendingCount;
    if (!state.online) {
      return `
        <div role="status" style="background:#fef3c7;border-bottom:1px solid #f59e0b;color:#78350f;padding:0.35rem 1.25rem;font-size:0.8rem;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-shrink:0">
          <span><strong>Đang hoạt động ngoại tuyến:</strong> Mọi thao tác của bạn vẫn lưu an toàn trên thiết bị và sẽ <strong>tự động đồng bộ khi có sóng</strong>.</span>
          <span class="chip chip-amber tabular" style="flex-shrink:0">${pending} thao tác chờ gửi</span>
        </div>`;
    }
    if (pending > 0) {
      return `
        <div role="status" style="background:#e8f3ee;border-bottom:1px solid #86c5a7;color:#14533c;padding:0.35rem 1.25rem;font-size:0.8rem;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-shrink:0">
          <span><strong>Đã có sóng trở lại:</strong> Đang có <strong>${pending}</strong> thao tác ngoại tuyến chờ đồng bộ lên máy chủ.</span>
          <button type="button" class="btn btn-primary btn-sm" data-action="sync-now" style="padding:0.2rem 0.65rem;font-size:0.78rem">Đồng bộ ngay</button>
        </div>`;
    }
    return '';
  }

  function wrapShell(state, currentRoute, innerHtml) {
    const user = global.BanNha.store.getCurrentUser();
    const role = state.session.activeRole || 'student';
    const bottomItems = navItemsForRole(role);
    const sideGroups = sidebarGroupsForRole(role);
    const pageTitle = ROUTE_TITLES[currentRoute] || 'Home nest';

    return `
      <div class="app-shell">
        <div class="app-layout">
          <aside class="sidebar-nav" aria-label="Điều hướng chính">
            <div class="stack-sm">
              <button type="button" class="sidebar-brand" data-nav="/">
                <span class="brand-mark">${brandLogo(36)}</span>
                <span>
                  <span class="brand-name">Home nest</span>
                  <span class="brand-school">${esc(CONFIG.schoolName)}</span>
                </span>
              </button>

              <button
                type="button"
                class="sidebar-user"
                data-nav="/account"
                ${currentRoute === '/account' ? 'aria-current="page"' : ''}
                title="Mở trang Hồ sơ cá nhân & Ký túc xá"
              >
                <span class="user-avatar" aria-hidden="true">${esc(getInitials(user?.fullName))}</span>
                <div class="sidebar-user-meta">
                  <strong>${esc(user ? user.fullName : '')}</strong>
                  <span>${esc(ROLE_LABELS[role] || role)} · Xem hồ sơ</span>
                </div>
              </button>

              ${sideGroups
                .map(
                  (grp) => `
                <div class="sidebar-group">
                  <div class="sidebar-section-label">${esc(grp.title)}</div>
                  ${grp.items
                    .map(
                      (it) => `
                    <button type="button" class="sidebar-btn" data-nav="${it.path}" ${currentRoute === it.path ? 'aria-current="page"' : ''}>
                      ${icon(it.icon, 17)}
                      <span>${esc(it.label)}</span>
                    </button>`,
                    )
                    .join('')}
                </div>`,
                )
                .join('')}
            </div>

            <div class="sidebar-footer">
              ${
                user && user.roles.length > 1
                  ? `<button type="button" class="sidebar-btn" data-nav="/chon-vai-tro">
                      ${icon('users', 17)}
                      <span>Đổi vai trò làm việc</span>
                    </button>`
                  : ''
              }
              <button type="button" class="sidebar-btn" data-action="logout">
                ${icon('login', 17)}
                <span>Đăng xuất</span>
              </button>
            </div>
          </aside>

          <div class="app-content-col">
            <header class="app-topbar">
              <div class="topbar-inner">
                <div class="topbar-left">
                  <button type="button" class="topbar-brand-mobile" data-nav="/">
                    <span class="brand-mark">${brandLogo(32)}</span>
                    <span>
                      <span class="brand-name">Home nest</span>
                      <span class="brand-school">${esc(pageTitle)}</span>
                    </span>
                  </button>
                  <span class="topbar-title-desktop">${esc(pageTitle)}</span>
                </div>

                <div class="topbar-actions">
                  ${renderSyncBadge(state)}
                  <button
                    type="button"
                    class="topbar-btn"
                    data-nav="/account"
                    ${currentRoute === '/account' ? 'style="background:var(--color-brand-50);border-color:var(--color-brand-600);color:var(--color-brand-900);font-weight:600"' : ''}
                  >
                    Hồ sơ
                  </button>
                  ${
                    user && user.roles.length > 1
                      ? `<button type="button" class="topbar-btn" data-nav="/chon-vai-tro">Đổi vai</button>`
                      : ''
                  }
                  <button type="button" class="topbar-btn" data-action="logout">Đăng xuất</button>
                </div>
              </div>
            </header>

            ${renderOfflineBanner(state)}

            <main class="main-area" id="main-content">
              ${innerHtml}
            </main>
          </div>
        </div>

        <nav class="bottom-nav" aria-label="Điều hướng di động">
          ${bottomItems
            .map(
              (it) => `
            <button type="button" class="bottom-nav-btn" data-nav="${it.path}" ${currentRoute === it.path ? 'aria-current="page"' : ''}>
              ${icon(it.icon, 18)}
              <span>${esc(it.label)}</span>
            </button>`,
            )
            .join('')}
        </nav>
      </div>`;
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.shell = { wrapShell };
})(window);
