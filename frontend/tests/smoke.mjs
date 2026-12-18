// Smoke test không cần trình duyệt: kiểm tra cú pháp JS, danh sách file của Service Worker
// và render thử các màn hình Hướng nghiệp / Kho văn hóa Cơ Tu.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error(`FAIL: ${msg}`);
};

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// 1. Cú pháp mọi file JS
for (const f of [...walk(join(root, 'js')), join(root, 'sw.js')].filter((p) => p.endsWith('.js'))) {
  try {
    new vm.Script(readFileSync(f, 'utf8'), { filename: f });
  } catch (e) {
    fail(`cú pháp ${f}: ${e.message}`);
  }
}

// 2. Mọi file trong SHELL_ASSETS của sw.js đều tồn tại
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const list = sw.match(/SHELL_ASSETS = \[([\s\S]*?)\];/);
if (!list) fail('không tìm thấy SHELL_ASSETS trong sw.js');
else {
  for (const m of list[1].matchAll(/'\.\/([^']*)'/g)) {
    if (m[1] && !existsSync(join(root, m[1]))) fail(`sw.js tham chiếu file thiếu: ${m[1]}`);
  }
}

// 3. Render thử các view
const ctx = { console };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['core/utils.js', 'core/domain.js']) {
  vm.runInContext(readFileSync(join(root, 'js', f), 'utf8'), ctx, { filename: f });
}
const { domain } = ctx.BanNha;
ctx.BanNha.store = {
  getCurrentUser: () => ({ id: 'u1' }),
  getProfilesMap: () => ({}),
  helpers: { scoreRiasec: domain.scoreRiasec },
};
vm.runInContext(readFileSync(join(root, 'js/views/modules-community-admin.js'), 'utf8'), ctx);
const view = ctx.BanNha.modulesCommunityAdmin;

const base = {
  grades: [],
  careerResult: null,
  culturePosts: [
    { id: '1', ethnicity: 'Cơ Tu', category: 'architecture', title: 'Gươl', story: 'x', approved: true, authorId: 'u' },
  ],
  ui: { activeTabs: {}, holland: { step: 0, answers: {} } },
  session: { activeRole: 'student' },
};
const bad = (html) => /undefined|\[object |NaN/.test(html);

for (const tab of ['thpt', 'nghe', 'holland']) {
  const html = view.renderCareerView({ ...base, ui: { ...base.ui, activeTabs: { career: tab } } });
  if (!html.includes('Hướng nghiệp sau THCS')) fail(`career/${tab}: thiếu tiêu đề`);
  if (bad(html)) fail(`career/${tab}: có giá trị undefined/NaN`);
  if (/[Hh]ọc bổng/.test(html)) fail(`career/${tab}: còn nhắc đến học bổng`);
}

const culture = view.renderCultureView(base);
for (const label of ['Kiến trúc', 'Trang phục', 'Nghệ thuật', 'Nghề thủ công', 'Lễ hội, tín ngưỡng', 'Ẩm thực', 'Phong tục tập quán']) {
  if (!culture.includes(label)) fail(`culture: thiếu nhóm "${label}"`);
}
if (!culture.includes('Kho văn hóa dân tộc Cơ Tu')) fail('culture: thiếu tiêu đề Cơ Tu');
if (bad(culture)) fail('culture: có giá trị undefined/NaN');

if (failures) {
  console.error(`\n${failures} lỗi.`);
  process.exit(1);
}
console.log('Frontend smoke test: OK');
