/**
 * Home nest — Cấu hình trung tâm (Central Configuration)
 * ============================================================================
 * Đồng đội phụ trách Auth (Supabase) hoặc AI API chỉ cần điền thông
 * số tại tệp này (hoặc gán `window.BANNHA_ENV` trước khi nạp trang).
 * Ứng dụng chỉ chạy trực tuyến: dữ liệu luôn lấy từ máy chủ sau khi đăng nhập.
 */
(function initConfig(global) {
  const env = global.BANNHA_ENV || {};

  const isLocal = ['localhost', '127.0.0.1'].includes(global.location.hostname);
  const primaryBaseUrl = (
    env.API_BASE_URL || (isLocal ? 'http://127.0.0.1:8010' : 'https://bannha-api.onrender.com')
  ).replace(/\/$/, '');
  const fallbackUrls = (
    env.API_FALLBACK_URLS
      ? String(env.API_FALLBACK_URLS)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : isLocal
        ? []
        : ['https://bannha-backend.vercel.app']
  ).map((u) => u.replace(/\/$/, ''));
  const apiUrls = [primaryBaseUrl, ...fallbackUrls].filter((u, i, a) => u && a.indexOf(u) === i);

  const CONFIG = {
    appVersion: '1.0.0',
    schoolId: 'ptdtnt-dong-giang-01',
    schoolName: 'Trường PTDTNT THCS Đông Giang',
    accountEmailDomain: env.ACCOUNT_EMAIL_DOMAIN || 'bannha.internal',

    /**
     * 1. ĐĂNG NHẬP SUPABASE (chỉ chạy trực tuyến)
     * - Tên đăng nhập (VD: `phuc2010`) tự ánh xạ thành `phuc2010@bannha.internal`.
     */
    auth: {
      supabase: {
        url: env.SUPABASE_URL || 'https://mncyojbematujepethhr.supabase.co',
        // Khóa publishable: an toàn để nằm ở trình duyệt (RLS bảo vệ dữ liệu)
        anonKey: env.SUPABASE_ANON_KEY || 'sb_publishable_I89pwKYERaCEFgTQX6GBSA_khw0e4l7',
      },
    },

    /**
     * 2. CẤU HÌNH BACKEND FASTAPI & ĐỒNG BỘ OFFLINE
     * - Khi `baseUrl` có giá trị, hàng đợi Outbox tự động đẩy lên `/api/v1/sync/push`
     *   và kéo dữ liệu mới từ `/api/v1/sync/pull`.
     */
    api: {
      // Chạy trên máy (Live Server) -> backend local; trên Vercel -> Render chính, fallback Vercel
      baseUrl: primaryBaseUrl,
      fallbackUrls,
      urls: apiUrls,
      timeoutMs: 10000,
    },

    /**
     * 3. CẤU HÌNH API GIA SƯ AI GỌN NHẸ
     * - `mode: 'backend'` -> gọi `POST {api.baseUrl}/api/v1/tutor/ask` (khuyên dùng, giấu API key).
     * - `mode: 'direct'`  -> gọi thẳng 1 API nhỏ (Gemini / OpenAI-compatible) khi test nhanh.
     * - Khi chưa cấu hình URL/Key hoặc mất sóng -> tự lùi về Gia sư Socratic nội bộ.
     */
    aiTutor: {
      mode: env.AI_TUTOR_MODE || 'backend', // 'backend' | 'direct' | 'local'
      endpoint: env.AI_TUTOR_ENDPOINT || '', // VD: 'https://api.openai.com/v1/chat/completions'
      apiKey: env.AI_TUTOR_API_KEY || '',
      model: env.AI_TUTOR_MODEL || 'gemini-flash-latest',
      dailyLimit: 30,
      minAttemptsForSolution: 2,
    },
  };

  let primaryDownUntil = 0;

  async function apiFetch(path, init = {}) {
    const urls = CONFIG.api.urls || [];
    if (!urls.length) {
      throw new Error('Chưa cấu hình máy chủ API.');
    }
    const ordered =
      urls.length > 1 && Date.now() < primaryDownUntil ? [...urls.slice(1), urls[0]] : urls;

    let lastError = null;
    let lastResponse = null;

    for (let i = 0; i < ordered.length; i++) {
      const base = ordered[i];
      const controller = new AbortController();
      const timeoutMs = Number(init.timeoutMs || CONFIG.api.timeoutMs || 10000);
      const timer = global.setTimeout(() => controller.abort(), timeoutMs);
      if (init.signal) {
        if (init.signal.aborted) {
          global.clearTimeout(timer);
          throw new DOMException('Aborted', 'AbortError');
        }
        init.signal.addEventListener('abort', () => controller.abort(), { once: true });
      }

      try {
        const { timeoutMs: _t, signal: _s, ...fetchInit } = init;
        const res = await fetch(`${base}${path}`, {
          ...fetchInit,
          signal: controller.signal,
        });
        if (res.status < 500) {
          if (base === primaryBaseUrl) primaryDownUntil = 0;
          return res;
        }
        lastResponse = res;
        if (base === primaryBaseUrl) primaryDownUntil = Date.now() + 120000;
      } catch (err) {
        lastError = err;
        if (base === primaryBaseUrl) primaryDownUntil = Date.now() + 120000;
      } finally {
        global.clearTimeout(timer);
      }
    }

    if (lastResponse) return lastResponse;
    throw lastError || new Error('Không thể kết nối tới máy chủ.');
  }

  global.BanNha = global.BanNha || {};
  global.BanNha.CONFIG = CONFIG;
  global.BanNha.apiFetch = apiFetch;
})(window);
