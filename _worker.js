/*
 * YBA Thủ Đức – Cloudflare Pages (advanced mode) worker.
 * Static files are served from the project; everything under /api/ is handled here, data lives in D1 (binding DB).
 * Secrets / vars: SETUP_KEY (one-time code to create the first administrator).
 */

const TZ_OFFSET = 7 * 3600 * 1000; // Vietnam time
const PBKDF2_ITER = 20000;
const SESSION_DAYS = 60;

/* ---------------- schema ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT UNIQUE, email TEXT, pw_hash TEXT, pw_salt TEXT, role TEXT DEFAULT 'member', company TEXT DEFAULT '', position TEXT DEFAULT '', field TEXT DEFAULT '', slogan TEXT DEFAULT '', about TEXT DEFAULT '', website TEXT DEFAULT '', area TEXT DEFAULT '', products TEXT DEFAULT '', needs TEXT DEFAULT '', gives TEXT DEFAULT '', badges TEXT DEFAULT '', joined INTEGER, style TEXT DEFAULT 'branch', cover TEXT DEFAULT 'grid', layout TEXT DEFAULT 'center', show_json TEXT DEFAULT '{"help":true,"prod":true,"wall":true,"phone":true}', avatar_id INTEGER, cover_img_id INTEGER, points INTEGER DEFAULT 0, act_hash TEXT, act_exp INTEGER, activated_at INTEGER, created_at INTEGER, must_change INTEGER DEFAULT 0, salutation TEXT DEFAULT '', phone2 TEXT DEFAULT '', address TEXT DEFAULT '', member_type TEXT DEFAULT '', board_title TEXT DEFAULT '', stt INTEGER)`,
  `CREATE TABLE IF NOT EXISTS announcements (id INTEGER PRIMARY KEY AUTOINCREMENT, aud TEXT DEFAULT 'all', title TEXT, body TEXT, pin INTEGER DEFAULT 0, by_user INTEGER, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS ann_receipts (ann_id INTEGER, user_id INTEGER, delivered_at INTEGER, read_at INTEGER, PRIMARY KEY (ann_id, user_id))`,
  `CREATE INDEX IF NOT EXISTS idx_rcpt_user ON ann_receipts(user_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER, exp INTEGER)`,
  `CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, text TEXT, link TEXT, read INTEGER DEFAULT 0, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS wall (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, text TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS points_log (user_id INTEGER, k TEXT, at INTEGER, PRIMARY KEY (user_id, k))`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, kind TEXT DEFAULT 'Sự kiện', date TEXT, end_date TEXT DEFAULT '', time TEXT DEFAULT '', place TEXT DEFAULT '', fee TEXT DEFAULT '', seats INTEGER DEFAULT 0, agenda TEXT DEFAULT '', content TEXT DEFAULT '', featured INTEGER DEFAULT 0, public_reg INTEGER DEFAULT 1, image_id INTEGER, status TEXT DEFAULT 'publish', created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS event_regs (event_id INTEGER, user_id INTEGER, checked INTEGER DEFAULT 0, at INTEGER, PRIMARY KEY (event_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS event_guests (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id INTEGER, name TEXT, phone TEXT, email TEXT, company TEXT, checked INTEGER DEFAULT 0, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS trades (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, type TEXT, title TEXT, descr TEXT, value TEXT DEFAULT '', deadline TEXT DEFAULT '', status TEXT DEFAULT 'open', mod TEXT DEFAULT 'publish', done_at INTEGER, created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS trade_int (trade_id INTEGER, user_id INTEGER, PRIMARY KEY (trade_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS helps (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, cat TEXT, level TEXT, anon INTEGER DEFAULT 0, title TEXT, descr TEXT, status TEXT DEFAULT 'open', result TEXT DEFAULT '', mod TEXT DEFAULT 'publish', solved_at INTEGER, created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS help_offers (help_id INTEGER, user_id INTEGER, at INTEGER, PRIMARY KEY (help_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS stories (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, cat TEXT, title TEXT, content TEXT, image_id INTEGER, mod TEXT DEFAULT 'pending', created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS story_react (story_id INTEGER, user_id INTEGER, type TEXT, PRIMARY KEY (story_id, user_id, type))`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, story_id INTEGER, user_id INTEGER, text TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS dues (user_id INTEGER, year INTEGER, status TEXT, method TEXT DEFAULT '', at INTEGER, PRIMARY KEY (user_id, year))`,
  `CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT DEFAULT 'news', title TEXT, excerpt TEXT DEFAULT '', content TEXT DEFAULT '', image_id INTEGER, gallery TEXT DEFAULT '[]', date TEXT, status TEXT DEFAULT 'publish', created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS board (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, title TEXT DEFAULT '', company TEXT DEFAULT '', photo_id INTEGER, grp TEXT DEFAULT 'member', ord INTEGER DEFAULT 99)`,
  `CREATE TABLE IF NOT EXISTS partners (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, url TEXT DEFAULT '', logo_id INTEGER, tier TEXT DEFAULT 'Đối tác', ord INTEGER DEFAULT 99)`,
  `CREATE TABLE IF NOT EXISTS clubs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, chair TEXT DEFAULT '', description TEXT DEFAULT '', schedule TEXT DEFAULT '', image_id INTEGER, ord INTEGER DEFAULT 99)`,
  `CREATE TABLE IF NOT EXISTS club_members (club_id INTEGER, user_id INTEGER, PRIMARY KEY (club_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS join_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT, email TEXT, company TEXT, position TEXT, field TEXT, note TEXT, status TEXT DEFAULT 'new', at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS subscribers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, phone TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS files (id INTEGER PRIMARY KEY AUTOINCREMENT, mime TEXT, data BLOB, size INTEGER, owner INTEGER, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER, exp INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_notices_user ON notices(user_id, id)`,
  `CREATE INDEX IF NOT EXISTS idx_events_date ON events(date)`,
];

const MIGRATIONS = ["ALTER TABLE posts ADD COLUMN video TEXT DEFAULT ''", "ALTER TABLE event_regs ADD COLUMN note TEXT DEFAULT ''", "CREATE TABLE IF NOT EXISTS event_decline (event_id INTEGER, user_id INTEGER, note TEXT DEFAULT '', at INTEGER, PRIMARY KEY (event_id, user_id))",
  "ALTER TABLE users ADD COLUMN last_seen INTEGER DEFAULT 0",
  "CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER, b INTEGER, from_id INTEGER, text TEXT, kind TEXT DEFAULT 'text', at INTEGER, read_at INTEGER)",
  "CREATE INDEX IF NOT EXISTS idx_msg_pair ON messages(a, b, id)",
  "CREATE INDEX IF NOT EXISTS idx_msg_b ON messages(b, read_at)",
  "CREATE INDEX IF NOT EXISTS idx_msg_a ON messages(a, read_at)",
  "CREATE TABLE IF NOT EXISTS calls (id INTEGER PRIMARY KEY AUTOINCREMENT, caller INTEGER, callee INTEGER, kind TEXT, status TEXT DEFAULT 'ringing', offer TEXT, answer TEXT, created_at INTEGER, updated_at INTEGER, ended_by INTEGER)",
  "CREATE INDEX IF NOT EXISTS idx_calls_callee ON calls(callee, status)",
  "CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id INTEGER, p256dh TEXT, auth TEXT, ua TEXT DEFAULT '', at INTEGER)",
  "CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)",
  "ALTER TABLE messages ADD COLUMN recalled INTEGER DEFAULT 0",
  "ALTER TABLE messages ADD COLUMN del_a INTEGER DEFAULT 0",
  "ALTER TABLE messages ADD COLUMN del_b INTEGER DEFAULT 0",
  "ALTER TABLE messages ADD COLUMN upd INTEGER DEFAULT 0"];

const DEFAULTS = {
  org_name: 'Chi hội Doanh nhân trẻ Thủ Đức',
  parent_name: 'Hội Doanh nhân trẻ TP.HCM (YBA HCM)',
  short_name: 'YBA Thủ Đức',
  primary_color: '#253E7F',
  hero_title: 'Kết nối – Sẻ chia – Cùng phát triển',
  hero_sub: 'Cộng đồng doanh nhân trẻ khu vực Thủ Đức: kết nối giao thương, học hỏi lẫn nhau và cùng đóng góp cho xã hội.',
  hero_image: '',
  founded: '',
  stat_members: '',
  intro: 'Chi hội Thủ Đức là một trong 12 chi hội của Hội Doanh nhân trẻ TP.HCM, tập hợp các doanh nhân trẻ đang hoạt động tại khu vực Thủ Đức và lân cận.',
  vision: '', mission: '', values: '',
  directions: 'Kết nối và tạo giá trị cho hội viên\nXây dựng hình ảnh chuyên nghiệp\nTrách nhiệm với cộng đồng\nVận hành hiệu quả\nMở rộng và phát triển hội viên',
  chair_message: '',
  benefits: JSON.stringify([
    ['Kết nối', 'Gặp gỡ doanh nhân cùng khu vực qua cà phê kết nối, thăm doanh nghiệp, sự kiện của Hội.'],
    ['Đào tạo & phát triển', 'Lớp quản trị, chia sẻ chuyên đề, chương trình mentor.'],
    ['Xúc tiến thương mại', 'Đăng nhu cầu mua – bán – hợp tác, hệ thống gợi ý đối tác phù hợp.'],
    ['Hỗ trợ pháp lý', 'Hội viên chuyên môn hỗ trợ tư vấn pháp lý, tài chính, nhân sự.'],
    ['Ưu đãi nội bộ', 'Ưu đãi sản phẩm, dịch vụ giữa các hội viên.'],
  ]),
  address: '', phone: '', email: '', zalo: '', facebook: '', tiktok: '', youtube: '', map_url: '',
  dues_year: '', dues_amount: '0', bank_id: '', bank_acc: '', bank_holder: '',
  turn_urls: '', turn_user: '', turn_pass: '',
  link_hours: '72', moderate_trade: '0', moderate_help: '0', moderate_story: '1',
  invite_template: 'Chào {name}, tài khoản YBA Connect – Chi hội Thủ Đức của anh/chị đã được tạo. Bấm link để kích hoạt và tự đặt mật khẩu: {link}\nLink dùng một lần, hết hạn sau {hours} giờ.',
};

const ROLE_NAMES = { super: 'Admin tổng', admin: 'Quản trị (BĐH)', board: 'Thành viên BĐH', member: 'Hội viên' };
const TEMP_PW = '12345678@';
const HELP_CATS = ['Pháp lý', 'Tài chính – Vốn', 'Nhân sự', 'Mặt bằng', 'Sản xuất', 'Bán hàng – Thị trường', 'Công nghệ', 'Gia đình – Cân bằng', 'Khác'];
const STORY_CATS = ['Từ kết nối đến hợp tác', 'Hành trình khởi nghiệp', 'Bài học kinh doanh', 'Bài học thất bại', 'Thiện nguyện', 'Đời sống doanh nhân'];
const KINDS = ['Sự kiện', 'Chương trình', 'Đào tạo', 'Thiện nguyện', 'Xúc tiến thương mại', 'Thể thao – CLB'];
const STYLES = { classic: '#1f3a5f', bold: '#be185d', green: '#2b7a4b', minimal: '#334155' };

/* ---------------- tiny helpers ---------------- */
const now = () => Math.floor(Date.now() / 1000);
const today = () => new Date(Date.now() + TZ_OFFSET).toISOString().slice(0, 10);
const J = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
class HttpError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const fail = (msg, status = 400) => { throw new HttpError(msg, status); };
const s = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const area = (v, max = 5000) => String(v == null ? '' : v).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const lines = (v) => String(v || '').split(/\n/).map((x) => x.trim()).filter(Boolean);
const phoneNorm = (p) => { p = String(p || '').replace(/\D+/g, ''); if (p.startsWith('84') && p.length > 9) p = '0' + p.slice(2); return p; };
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
const initials = (n) => String(n || '').trim().split(/\s+/).slice(-2).map((w) => w[0] ? w[0].toUpperCase() : '').join('') || '?';
const unaccent = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function ago(ts) {
  const d = Math.max(0, now() - Number(ts || 0));
  if (d < 60) return 'Vừa xong';
  if (d < 3600) return Math.floor(d / 60) + ' phút trước';
  if (d < 86400) return Math.floor(d / 3600) + ' giờ trước';
  if (d < 172800) return 'Hôm qua';
  if (d < 30 * 86400) return Math.floor(d / 86400) + ' ngày trước';
  return fmtDate(ts);
}
function fmtDate(ts) { const d = new Date(Number(ts) * 1000 + TZ_OFFSET); return d.toISOString().slice(0, 10).split('-').reverse().join('/'); }
function fmtDateTime(ts) { const d = new Date(Number(ts) * 1000 + TZ_OFFSET).toISOString(); return d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) + ' ' + d.slice(11, 16); }
/** Plain text → safe HTML: paragraphs, line breaks, **bold**, links. */
function inline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
/** Plain text → safe HTML: "## " headings, "- " bullet lists, **bold**, links, paragraphs. */
function rich(text) {
  return String(text || '').replace(/\r\n/g, '\n').split(/\n{2,}/).map((blk) => {
    const b = blk.trim(); if (!b) return '';
    if (/^#{2,3} /.test(b) && !b.includes('\n')) return '<h3>' + inline(b.replace(/^#+ /, '')) + '</h3>';
    const ls = b.split('\n');
    if (ls.every((l) => /^\s*[-•*] /.test(l))) return '<ul>' + ls.map((l) => '<li>' + inline(l.replace(/^\s*[-•*] /, '')) + '</li>').join('') + '</ul>';
    return '<p>' + ls.map(inline).join('<br>') + '</p>';
  }).join('');
}
const words = (t) => [...new Set(unaccent(t).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)))];
const STOP = new Set(['cho', 'cua', 'can', 'tim', 'cac', 'mot', 'the', 'theo', 'khu', 'vuc', 'hoi', 'vien', 'tai', 'voi', 'nha', 'cung', 'cap', 'doi', 'tac', 'dich', 'san', 'pham', 'thang', 'nam', 'ngay', 'gia', 'dai']);
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const randToken = (n = 24) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); };
async function sha256(t) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (x) => x.toString(16).padStart(2, '0')).join(''); }
async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITER }, key, 256);
  return b64(bits);
}
function pwError(pw, pw2) {
  pw = String(pw || '');
  if (pw.length < 8 || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần ít nhất 8 ký tự, có chữ in hoa và chữ số.';
  if (pw2 !== undefined && pw2 !== null && pw !== String(pw2)) return 'Hai lần nhập mật khẩu chưa khớp.';
  return '';
}
function timingSafeEq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

/* ---------------- context ---------------- */
class Ctx {
  constructor(req, env, url) { this.req = req; this.env = env; this.url = url; this.db = env.DB; this.user = null; this.cookies = []; this._settings = null; }
  q(sql, ...a) { return this.db.prepare(sql).bind(...a); }
  async all(sql, ...a) { return (await this.q(sql, ...a).all()).results || []; }
  async one(sql, ...a) { return await this.q(sql, ...a).first(); }
  async run(sql, ...a) { return await this.q(sql, ...a).run(); }
  async settings() {
    if (!this._settings) {
      const rows = await this.all('SELECT k, v FROM settings');
      this._settings = { ...DEFAULTS };
      rows.forEach((r) => { this._settings[r.k] = r.v; });
      if (!Number(this._settings.dues_year) || Number(this._settings.dues_year) < 2000) this._settings.dues_year = today().slice(0, 4);
    }
    return this._settings;
  }
  async opt(k) { return (await this.settings())[k]; }
  get isAdmin() { return !!this.user && (this.user.role === 'admin' || this.user.role === 'super'); }
  get isSuper() { return !!this.user && this.user.role === 'super'; }
  get isBoard() { return !!this.user && this.user.role !== 'member'; }
  origin() { return this.url.origin; }
  appUrl() { return this.url.origin + '/app/'; }
}

let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q)));
  for (const q of MIGRATIONS) { try { await env.DB.prepare(q).run(); } catch (e) { /* column already exists */ } }
  schemaReady = true;
}

/* ---------------- auth ---------------- */
function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
}
async function loadUser(c) {
  const tok = getCookie(c.req, 'yba_s');
  if (!tok) return;
  const row = await c.one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.exp > ?', await sha256(tok), now());
  if (row) c.user = row;
}
async function startSession(c, uid) {
  const tok = randToken(32);
  await c.run('INSERT INTO sessions (token, user_id, exp) VALUES (?, ?, ?)', await sha256(tok), uid, now() + SESSION_DAYS * 86400);
  c.cookies.push(`yba_s=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`);
}
async function endSessions(c, uid, keepCurrent = false) {
  const cur = keepCurrent ? await sha256(getCookie(c.req, 'yba_s')) : '';
  await c.run('DELETE FROM sessions WHERE user_id = ? AND token != ?', uid, cur);
}
async function throttle(c, bucket, limit = 10) {
  const ip = c.req.headers.get('cf-connecting-ip') || 'x';
  const k = bucket + ':' + ip;
  const r = await c.one('SELECT n, exp FROM rate WHERE k = ?', k);
  if (r && r.exp > now()) {
    if (r.n >= limit) fail('Bạn thử quá nhiều lần. Vui lòng đợi 15 phút.', 429);
    await c.run('UPDATE rate SET n = n + 1 WHERE k = ?', k);
  } else {
    await c.run('INSERT OR REPLACE INTO rate (k, n, exp) VALUES (?, 1, ?)', k, now() + 900);
  }
}
async function findUser(c, login) {
  login = String(login || '').trim();
  if (!login) return null;
  if (isEmail(login)) return await c.one('SELECT * FROM users WHERE lower(email) = lower(?)', login);
  const p = phoneNorm(login);
  return p ? await c.one('SELECT * FROM users WHERE phone = ?', p) : null;
}
async function makeActivation(c, uid) {
  const tok = randToken(20);
  const hours = Math.max(1, Number(await c.opt('link_hours')) || 72);
  await c.run('UPDATE users SET act_hash = ?, act_exp = ? WHERE id = ?', await sha256(tok), now() + hours * 3600, uid);
  return c.appUrl() + '?activate=' + tok + '&uid=' + uid;
}
async function checkActivation(c, uid, tok) {
  const u = await c.one('SELECT * FROM users WHERE id = ?', Number(uid) || 0);
  if (!u || !u.act_hash || !tok || (u.act_exp || 0) < now()) return null;
  return timingSafeEq(u.act_hash, await sha256(String(tok))) ? u : null;
}
function accountStatus(u) { if (u.activated_at && !u.must_change) return 'active'; if (u.must_change) return 'temp'; return u.act_exp && u.act_exp < now() ? 'expired' : 'pending'; }

/* ---------------- shared builders ---------------- */
async function branch(c) { const st = await c.settings(); return { id: 1, name: 'Chi hội Thủ Đức', short: 'Thủ Đức', color: st.primary_color || '#253E7F' }; }
const img = (id) => (id ? '/api/img/' + id : '');
function cleanFields(f) {
  const out = [];
  String(f || '').split(/[;\n]+/).forEach((x) => { x = x.replace(/^\s*(\d+\s*[.,]\s*)+/, '').replace(/\s+/g, ' ').trim(); if (x && !out.some((y) => y.toLowerCase() === x.toLowerCase())) out.push(x.charAt(0).toUpperCase() + x.slice(1)); });
  return out;
}
async function mini(c, u) {
  if (!u) return null;
  const b = await branch(c);
  const fields = cleanFields(u.field);
  return { id: u.id, name: u.name, ini: initials(u.name), company: u.company || '', position: u.position || '', field: fields.join(' · '), fields, branch: b, color: STYLES[u.style] || b.color, avatar: img(u.avatar_id) };
}
async function miniById(c, id) { return mini(c, await c.one('SELECT * FROM users WHERE id = ?', id)); }
const memberCode = (u) => 'YBA-TD-' + String(u.id).padStart(4, '0');
async function addPoints(c, uid, n, key) {
  if (!uid) return;
  if (key) {
    const r = await c.run('INSERT OR IGNORE INTO points_log (user_id, k, at) VALUES (?, ?, ?)', uid, key, now());
    if (!r.meta || !r.meta.changes) return;
  }
  await c.run('UPDATE users SET points = MAX(0, points + ?) WHERE id = ?', n, uid);
}
async function notify(c, uid, text, link = '') {
  if (!uid) return;
  await c.run('INSERT INTO notices (user_id, text, link, at) VALUES (?, ?, ?, ?)', uid, s(text, 400), link, now());
}
function tier(p) { if (p >= 1000) return { name: 'Kim cương', next: 0 }; if (p >= 500) return { name: 'Vàng', next: 1000 }; if (p >= 200) return { name: 'Bạc', next: 500 }; return { name: 'Đồng', next: 200 }; }
async function inviteText(c, u, link) {
  return String(await c.opt('invite_template')).replace(/\{name\}/g, u.name).replace(/\{link\}/g, link).replace(/\{hours\}/g, String(await c.opt('link_hours'))).replace(/\{branch\}/g, 'Chi hội Thủ Đức');
}
async function duesStatus(c, uid, year) {
  year = year || Number(await c.opt('dues_year'));
  const r = await c.one('SELECT status, method, at FROM dues WHERE user_id = ? AND year = ?', uid, year);
  return r && (r.status === 'paid' || r.status === 'claimed') ? r : { status: 'unpaid', method: '', at: 0 };
}

/* ---------------- files ---------------- */
async function saveFile(c, file, owner) {
  if (!file || typeof file === 'string') return 0;
  const type = file.type || '';
  if (!/^image\/(jpeg|png|webp)$/.test(type)) fail('Chỉ nhận ảnh JPG, PNG hoặc WEBP.');
  const buf = await file.arrayBuffer();
  if (buf.byteLength > 1800 * 1024) fail('Ảnh quá lớn (tối đa 1,8 MB sau khi nén).');
  const r = await c.run('INSERT INTO files (mime, data, size, owner, at) VALUES (?, ?, ?, ?, ?)', type, buf, buf.byteLength, owner || 0, now());
  return r.meta.last_row_id;
}
async function delFile(c, id) { if (id) await c.run('DELETE FROM files WHERE id = ?', id); }

/* ---------------- member profile ---------------- */
async function helpItem(c, h) {
  const uid = c.user ? c.user.id : 0;
  const own = h.user_id === uid;
  const offers = await c.all('SELECT user_id FROM help_offers WHERE help_id = ? ORDER BY at', h.id);
  const helpers = [];
  for (const o of offers.slice(0, 4)) { const m = await miniById(c, o.user_id); if (m) helpers.push(m); }
  return {
    id: h.id, title: h.title, desc: h.descr || '', cat: h.cat || 'Khác', level: h.level || 'Không gấp', anon: !!h.anon, own,
    author: h.anon && !own ? null : await miniById(c, h.user_id), branch: await branch(c), solved: h.status === 'solved', result: h.result || '',
    count: offers.length, helpers, offered: offers.some((o) => o.user_id === uid), ago: ago(h.created_at), status: h.mod === 'pending' ? 'pending' : 'publish',
  };
}
async function profile(c, u) {
  const m = await mini(c, u);
  const me = c.user && c.user.id === u.id;
  let show = {}; try { show = JSON.parse(u.show_json || '{}'); } catch (e) { show = {}; }
  show = { help: show.help !== false, prod: show.prod !== false, wall: show.wall !== false, phone: show.phone !== false };
  const wall = await c.all('SELECT id, text, at FROM wall WHERE user_id = ? ORDER BY id DESC LIMIT 20', u.id);
  const helps = await c.all("SELECT * FROM helps WHERE user_id = ? AND status != 'solved' AND anon = 0 AND mod = 'publish' ORDER BY id DESC LIMIT 3", u.id);
  const help = []; for (const h of helps) help.push(await helpItem(c, h));
  const year = new Date().getFullYear();
  return {
    ...m, me, code: memberCode(u), slogan: u.slogan || '', about: u.about || '', website: u.website || '', area: u.area || '',
    products: lines(u.products).map((l) => { const [n, ...d] = l.split('|'); return { name: n.trim(), desc: d.join('|').trim() }; }),
    needs: lines(u.needs), gives: lines(u.gives), badges: lines(u.badges),
    years: u.joined ? Math.max(1, year - u.joined + 1) : 0, style: u.style || 'branch', cover: u.cover || 'grid', layout: u.layout || 'center',
    coverImg: img(u.cover_img_id), avatarL: img(u.avatar_id), show, wall: wall.map((w) => ({ id: w.id, t: w.text, ago: ago(w.at) })), help,
    phone: show.phone || me ? u.phone || '' : '', email: show.phone || me ? u.email || '' : '', points: u.points || 0,
  };
}

/* ---------------- events ---------------- */
function dayParts(date) {
  if (!date) return { day: '', month: '', ym: '', daysTo: null };
  const [y, mo, d] = date.split('-');
  const diff = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
  return { day: d, month: 'Th' + mo, ym: y + '-' + mo, daysTo: diff };
}
async function eventItem(c, e, detail = false) {
  const uid = c.user ? c.user.id : 0;
  const regs = await c.all('SELECT user_id FROM event_regs WHERE event_id = ?', e.id);
  const guests = await c.one('SELECT COUNT(*) n FROM event_guests WHERE event_id = ?', e.id);
  const going = [];
  if (uid) for (const r of regs.filter((r) => r.user_id !== uid).slice(0, 5)) { const m = await miniById(c, r.user_id); if (m) going.push(m); }
  const b = await branch(c);
  const item = {
    id: e.id, title: e.title, date: e.date, ...dayParts(e.date), time: e.time || '', place: e.place || '', fee: e.fee || '', seats: e.seats || 0,
    kind: e.kind || 'Sự kiện', branch: b, regd: regs.length + (guests ? guests.n : 0), mine: regs.some((r) => r.user_id === uid), going,
    featured: !!e.featured, image: img(e.image_id), publicReg: !!e.public_reg,
    answer: regs.some((r) => r.user_id === uid) ? 'yes' : uid && (await c.one('SELECT 1 x FROM event_decline WHERE event_id = ? AND user_id = ?', e.id, uid)) ? 'no' : '',
  };
  if (detail) {
    item.agenda = lines(e.agenda);
    item.content = rich(e.content);
    item.endDate = e.end_date || '';
    item.ticket = item.mine ? 'E' + e.id + '-' + (await sha256(e.id + ':' + uid + ':' + (c.env.SETUP_KEY || 'yba'))).slice(0, 6).toUpperCase() : '';
  }
  return item;
}
async function ticketCode(c, eid, uid) { return 'E' + eid + '-' + (await sha256(eid + ':' + uid + ':' + (c.env.SETUP_KEY || 'yba'))).slice(0, 6).toUpperCase(); }

/* ---------------- trade ---------------- */
async function tradeItem(c, t) {
  const uid = c.user ? c.user.id : 0;
  const ints = await c.all('SELECT user_id FROM trade_int WHERE trade_id = ?', t.id);
  const left = t.deadline ? Math.round((Date.parse(t.deadline + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000) : null;
  return {
    id: t.id, type: ['buy', 'sell', 'co'].includes(t.type) ? t.type : 'co', title: t.title, desc: (t.descr || '').slice(0, 280), value: t.value || '', daysLeft: left,
    done: t.status === 'done', interest: ints.length, liked: ints.some((i) => i.user_id === uid), own: t.user_id === uid, author: await miniById(c, t.user_id),
    ago: ago(t.created_at), status: t.mod === 'pending' ? 'pending' : 'publish',
  };
}
async function matches(c) {
  const u = c.user;
  const offerLines = {}; [...lines(u.products), ...lines(u.gives), u.field || ''].forEach((l) => { const t = l.split('|')[0].trim(); if (t) offerLines[t] = words(t); });
  const needLines = {}; lines(u.needs).forEach((l) => { needLines[l] = words(l); });
  const offer = new Set(Object.values(offerLines).flat()), need = new Set(Object.values(needLines).flat());
  if (!offer.size && !need.size) return [];
  const posts = await c.all("SELECT * FROM trades WHERE user_id != ? AND status != 'done' AND mod = 'publish' ORDER BY id DESC LIMIT 80", u.id);
  const out = [];
  for (const p of posts) {
    const w = words(p.title + ' ' + p.descr);
    const pool = p.type === 'sell' ? need : offer;
    const hit = w.filter((x) => pool.has(x));
    if (!hit.length) continue;
    const labels = Object.entries(p.type === 'sell' ? needLines : offerLines).filter(([, ws]) => ws.some((x) => hit.includes(x))).map(([l]) => l);
    out.push({ score: Math.min(98, 55 + 12 * hit.length), post: await tradeItem(c, p), why: (p.type === 'sell' ? 'Khớp mong muốn “' : 'Khớp thế mạnh “') + labels.slice(0, 2).join('”, “') + '” của bạn' });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}

/* ---------------- stories ---------------- */
async function storyItem(c, st, detail = false) {
  const uid = c.user ? c.user.id : 0;
  const re = await c.all('SELECT user_id, type FROM story_react WHERE story_id = ?', st.id);
  const cmt = await c.one('SELECT COUNT(*) n FROM comments WHERE story_id = ?', st.id);
  const text = String(st.content || '');
  const item = {
    id: st.id, title: st.title, cat: st.cat || 'Đời sống doanh nhân', excerpt: text.replace(/\s+/g, ' ').slice(0, 180) + (text.length > 180 ? '…' : ''),
    read: Math.max(1, Math.ceil(text.split(/\s+/).length / 200)), fire: re.filter((r) => r.type === 'fire').length, thx: re.filter((r) => r.type === 'thx').length,
    myFire: re.some((r) => r.type === 'fire' && r.user_id === uid), myThx: re.some((r) => r.type === 'thx' && r.user_id === uid), cmt: cmt ? cmt.n : 0,
    author: await miniById(c, st.user_id), image: img(st.image_id), ago: ago(st.created_at), status: st.mod === 'pending' ? 'pending' : 'publish',
  };
  if (detail) {
    item.content = rich(text);
    const cs = await c.all('SELECT * FROM comments WHERE story_id = ? ORDER BY id LIMIT 200', st.id);
    item.comments = [];
    for (const x of cs) item.comments.push({ text: x.text, author: (await miniById(c, x.user_id)) || { name: 'Hội viên' }, ago: ago(x.at) });
  }
  return item;
}

/* ---------------- member creation ---------------- */
async function createMember(c, d) {
  const name = s(d.name, 80);
  const phone = phoneNorm(d.phone);
  const email = s(d.email, 120).toLowerCase();
  if (!name) fail('Thiếu họ tên.');
  if (!phone || phone.length < 9) fail('Cần số điện thoại hợp lệ (là tên đăng nhập).');
  if (email && !isEmail(email)) fail('Email không hợp lệ.');
  if (await c.one('SELECT id FROM users WHERE phone = ?', phone)) fail('Số điện thoại ' + phone + ' đã có tài khoản.');
  if (email && await c.one('SELECT id FROM users WHERE lower(email) = ?', email)) fail('Email ' + email + ' đã có tài khoản.');
  const password = d.password ? String(d.password) : '';
  if (password) { const pe = pwError(password, d.password2); if (pe) fail(pe); }
  const role = d.role === 'super' && d._setup ? 'super' : d.role === 'admin' && c.isSuper ? 'admin' : d.role === 'board' && c.isAdmin ? 'board' : 'member';
  const salt = randToken(12);
  const hash = password ? await hashPw(password, salt) : '';
  const r = await c.run('INSERT INTO users (name, phone, email, pw_hash, pw_salt, role, company, position, field, joined, activated_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    name, phone, email, hash, salt, role, s(d.company, 120), s(d.position, 80), s(d.field, 80), Number(d.joined) || new Date().getFullYear(), password ? now() : null, now());
  const uid = r.meta.last_row_id;
  if (password) { await addPoints(c, uid, 50, 'welcome'); return { uid, passwordSet: true }; }
  return { uid, link: await makeActivation(c, uid) };
}
async function linkPayload(c, uid, link) {
  const u = await c.one('SELECT * FROM users WHERE id = ?', uid);
  const text = await inviteText(c, u, link);
  return { id: uid, name: u.name, phone: u.phone || '', email: u.email || '', link, mail: false, text, subject: 'Kích hoạt tài khoản YBA Connect – Chi hội Thủ Đức' };
}
async function loginPayload(c, uid) {
  const u = await c.one('SELECT * FROM users WHERE id = ?', uid);
  const role = ROLE_NAMES[u.role] || 'Hội viên';
  return { id: uid, name: u.name, phone: u.phone, email: u.email || '', passwordSet: true, login: u.phone, role, subject: 'Tài khoản YBA Connect – Chi hội Thủ Đức',
    text: 'Chào ' + u.name + ', tài khoản YBA Connect (' + role + ') của anh/chị đã sẵn sàng. Đăng nhập tại ' + c.appUrl() + ' – Tên đăng nhập: ' + u.phone + ' – Mật khẩu: như đã trao đổi. Sau khi vào, anh/chị nên đổi mật khẩu ở Trang tôi → Sửa thông tin → Đổi mật khẩu.' };
}

/* =========================================================
 * ROUTES
 * ======================================================= */
const routes = [];
const R = (method, path, fn, auth = 'member') => {
  const keys = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, fn, auth });
};

/* ---- public ---- */
R('GET', '/api/config', async (c) => {
  const b = await branch(c);
  const st = await c.settings();
  const users = await c.one('SELECT COUNT(*) n FROM users');
  return {
    logged: !!c.user, uid: c.user ? c.user.id : 0, name: c.user ? c.user.name : '', admin: c.isAdmin, siteAdmin: c.isAdmin, super: c.isSuper, board: c.isBoard, role: c.user ? c.user.role : '', mustChange: !!(c.user && c.user.must_change), wpAdmin: false, ice: c.user ? await iceServers(c) : [],
    org: st.org_name, short: st.short_name, color: st.primary_color, app: c.appUrl(), branches: [b], helpCats: HELP_CATS, storyCats: STORY_CATS, kinds: KINDS,
    needSetup: !users || !users.n,
  };
}, 'public');

R('GET', '/api/site', async (c) => {
  const st = await c.settings();
  const t = today();
  const members = await c.one("SELECT COUNT(*) n FROM users");
  const evCount = await c.one("SELECT COUNT(*) n FROM events WHERE status = 'publish'");
  const upcoming = await c.all("SELECT * FROM events WHERE status = 'publish' AND date >= ? ORDER BY date LIMIT 6", t);
  const ev = []; for (const e of upcoming) ev.push(await eventItem(c, e));
  const news = await c.all("SELECT id, type, title, excerpt, image_id, date FROM posts WHERE status = 'publish' ORDER BY date DESC, id DESC LIMIT 6");
  const board = await c.all("SELECT * FROM board ORDER BY CASE grp WHEN 'chair' THEN 0 WHEN 'vice' THEN 1 WHEN 'member' THEN 2 ELSE 3 END, ord, id");
  const partners = await c.all('SELECT * FROM partners ORDER BY ord, id');
  const clubs = await c.all('SELECT cl.*, (SELECT COUNT(*) FROM club_members m WHERE m.club_id = cl.id) n FROM clubs cl ORDER BY ord, id');
  let benefits = []; try { benefits = JSON.parse(st.benefits || '[]'); } catch (e) { benefits = []; }
  return {
    settings: {
      org_name: st.org_name, parent_name: st.parent_name, short_name: st.short_name, hero_title: st.hero_title, hero_sub: st.hero_sub, hero_image: st.hero_image,
      founded: st.founded, intro: st.intro, vision: st.vision, mission: st.mission, values: st.values, chair_message: st.chair_message, directions: lines(st.directions),
      address: st.address, phone: st.phone, email: st.email, zalo: st.zalo, facebook: st.facebook, tiktok: st.tiktok, youtube: st.youtube, map_url: st.map_url,
    },
    stats: { members: st.stat_members || String(members ? members.n : 0), events: evCount ? evCount.n : 0, founded: st.founded, clubs: clubs.length },
    benefits, events: ev,
    news: news.map((n) => ({ id: n.id, type: n.type, title: n.title, excerpt: n.excerpt, image: img(n.image_id), date: n.date })),
    board: board.map((b) => ({ id: b.id, name: b.name, title: b.title, company: b.company, photo: img(b.photo_id), grp: b.grp })),
    partners: partners.map((p) => ({ id: p.id, name: p.name, url: p.url, logo: img(p.logo_id), tier: p.tier })),
    clubs: clubs.map((x) => ({ id: x.id, name: x.name, chair: x.chair, description: x.description, schedule: x.schedule, image: img(x.image_id), members: x.n, joined: false })),
  };
}, 'public');

R('GET', '/api/posts', async (c) => {
  const type = c.url.searchParams.get('type');
  const page = Math.max(1, Number(c.url.searchParams.get('page')) || 1);
  const lim = Math.min(48, Number(c.url.searchParams.get('limit')) || 24);
  const rows = type ? await c.all("SELECT id, type, title, excerpt, image_id, date, gallery, video FROM posts WHERE status = 'publish' AND type = ? ORDER BY date DESC, id DESC LIMIT ? OFFSET ?", type, lim, (page - 1) * lim)
    : await c.all("SELECT id, type, title, excerpt, image_id, date, gallery, video FROM posts WHERE status = 'publish' ORDER BY date DESC, id DESC LIMIT ? OFFSET ?", lim, (page - 1) * lim);
  return rows.map((n) => { let g = []; try { g = JSON.parse(n.gallery || '[]'); } catch (e) { g = []; } return { id: n.id, type: n.type, title: n.title, excerpt: n.excerpt, image: img(n.image_id || g[0]), date: n.date, photos: g.length, video: n.video || '' }; });
}, 'public');

R('GET', '/api/posts/:id', async (c, p) => {
  const n = await c.one("SELECT * FROM posts WHERE id = ? AND (status = 'publish' OR ?)", Number(p.id), c.isAdmin ? 1 : 0);
  if (!n) fail('Không tìm thấy bài viết.', 404);
  let g = []; try { g = JSON.parse(n.gallery || '[]'); } catch (e) { g = []; }
  return { id: n.id, type: n.type, title: n.title, excerpt: n.excerpt, content: rich(n.content), image: img(n.image_id), date: n.date, gallery: g.map(img), video: n.video || '' };
}, 'public');

R('GET', '/api/public/events', async (c) => {
  const past = c.url.searchParams.get('past');
  const rows = await c.all(`SELECT * FROM events WHERE status = 'publish' AND date ${past ? '<' : '>='} ? ORDER BY date ${past ? 'DESC' : 'ASC'} LIMIT 50`, today());
  const out = []; for (const e of rows) out.push(await eventItem(c, e));
  return out;
}, 'public');

R('GET', '/api/public/events/:id', async (c, p) => {
  const e = await c.one("SELECT * FROM events WHERE id = ? AND status = 'publish'", Number(p.id));
  if (!e) fail('Không tìm thấy sự kiện.', 404);
  return eventItem(c, e, true);
}, 'public');

R('POST', '/api/public/events/:id/guest', async (c, p, b) => {
  await throttle(c, 'guest', 20);
  const e = await c.one("SELECT * FROM events WHERE id = ? AND status = 'publish'", Number(p.id));
  if (!e || !e.public_reg) fail('Sự kiện này chỉ dành cho hội viên đăng ký trong app.');
  if (e.date < today()) fail('Sự kiện đã diễn ra.');
  const name = s(b.name, 80), phone = phoneNorm(b.phone);
  if (!name || phone.length < 9) fail('Vui lòng nhập họ tên và số điện thoại.');
  const item = await eventItem(c, e);
  if (e.seats && item.regd >= e.seats) fail('Sự kiện đã hết chỗ.');
  if (await c.one('SELECT id FROM event_guests WHERE event_id = ? AND phone = ?', e.id, phone)) return { ok: true, message: 'Số điện thoại này đã đăng ký. Hẹn gặp anh/chị tại sự kiện!' };
  await c.run('INSERT INTO event_guests (event_id, name, phone, email, company, at) VALUES (?,?,?,?,?,?)', e.id, name, phone, s(b.email, 120), s(b.company, 120), now());
  return { ok: true, message: 'Đăng ký thành công! Ban tổ chức sẽ liên hệ xác nhận qua số điện thoại.' };
}, 'public');

R('POST', '/api/join', async (c, p, b) => {
  await throttle(c, 'join', 10);
  const name = s(b.name, 80), phone = phoneNorm(b.phone);
  if (!name || phone.length < 9) fail('Vui lòng nhập họ tên và số điện thoại.');
  await c.run('INSERT INTO join_requests (name, phone, email, company, position, field, note, at) VALUES (?,?,?,?,?,?,?,?)', name, phone, s(b.email, 120), s(b.company, 120), s(b.position, 80), s(b.field, 80), area(b.note, 1000), now());
  const admins = await c.all("SELECT id FROM users WHERE role IN ('admin','super')");
  for (const a of admins) await notify(c, a.id, 'Có đăng ký gia nhập mới: ' + name + (b.company ? ' – ' + s(b.company, 80) : ''), '#admjoin');
  return { ok: true, message: 'Cảm ơn anh/chị! Ban điều hành Chi hội Thủ Đức sẽ liên hệ trong thời gian sớm nhất.' };
}, 'public');

R('POST', '/api/subscribe', async (c, p, b) => {
  await throttle(c, 'sub', 10);
  const email = s(b.email, 120).toLowerCase(), phone = phoneNorm(b.phone);
  if (!isEmail(email) && phone.length < 9) fail('Vui lòng nhập email hoặc số Zalo.');
  if (!(await c.one('SELECT id FROM subscribers WHERE (email != "" AND email = ?) OR (phone != "" AND phone = ?)', email, phone))) {
    await c.run('INSERT INTO subscribers (name, email, phone, at) VALUES (?,?,?,?)', s(b.name, 80), isEmail(email) ? email : '', phone, now());
  }
  return { ok: true, message: 'Đã đăng ký nhận bản tin. Cảm ơn anh/chị!' };
}, 'public');

/* ---- auth ---- */
R('POST', '/api/auth/login', async (c, p, b) => {
  await throttle(c, 'login', 10);
  const u = await findUser(c, b.login);
  if (!u || !u.pw_hash || !timingSafeEq(u.pw_hash, await hashPw(String(b.password || ''), u.pw_salt))) fail('Số điện thoại/email hoặc mật khẩu chưa đúng.', 401);
  await startSession(c, u.id);
  return { ok: true, mustChange: !!u.must_change };
}, 'public');

R('POST', '/api/auth/logout', async (c) => {
  await c.run('DELETE FROM sessions WHERE token = ?', await sha256(getCookie(c.req, 'yba_s')));
  c.cookies.push('yba_s=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return { ok: true };
}, 'public');

R('GET', '/api/auth/token', async (c) => {
  const u = await checkActivation(c, c.url.searchParams.get('uid'), c.url.searchParams.get('token'));
  if (!u) return { valid: false };
  return { valid: true, name: u.name, code: memberCode(u), branch: 'Chi hội Thủ Đức', login: u.phone ? u.phone.slice(0, 4) + ' xxx ' + u.phone.slice(-3) : u.email };
}, 'public');

R('POST', '/api/auth/activate', async (c, p, b) => {
  await throttle(c, 'act', 10);
  const u = await checkActivation(c, b.uid, b.token);
  if (!u) fail('Link kích hoạt không hợp lệ hoặc đã hết hạn. Hãy nhờ Ban điều hành gửi link mới.');
  const pe = pwError(b.password); if (pe) fail(pe);
  const salt = randToken(12);
  await c.run('UPDATE users SET pw_hash = ?, pw_salt = ?, act_hash = NULL, act_exp = NULL, activated_at = COALESCE(activated_at, ?) WHERE id = ?', await hashPw(String(b.password), salt), salt, now(), u.id);
  await endSessions(c, u.id);
  if (!u.activated_at) {
    await addPoints(c, u.id, 50, 'welcome');
    await notify(c, u.id, 'Chào mừng đến với YBA Connect! +50 điểm kết nối. Hãy hoàn thiện trang cá nhân để hội viên dễ tìm thấy bạn.', '#profile');
  }
  await startSession(c, u.id);
  return { ok: true };
}, 'public');

R('POST', '/api/auth/forgot', async (c, p, b) => {
  await throttle(c, 'forgot', 10);
  const fu = await findUser(c, b.login);
  if (fu) for (const a of await c.all("SELECT id FROM users WHERE role IN ('admin','super')")) await notify(c, a.id, fu.name + ' (' + fu.phone + ') báo quên mật khẩu – vào Quản trị → Hội viên → Đặt lại mật khẩu tạm.', '#admmembers');
  const st = await c.settings();
  return { ok: true, message: 'Vui lòng liên hệ Ban điều hành Chi hội Thủ Đức' + (st.zalo || st.phone ? ' qua Zalo/điện thoại ' + (st.zalo || st.phone) : '') + ' nếu cần gấp. Ban điều hành đã nhận yêu cầu và sẽ đặt lại mật khẩu tạm cho anh/chị.' };
}, 'public');

R('POST', '/api/auth/setup', async (c, p, b) => {
  await throttle(c, 'setup', 5);
  const n = await c.one('SELECT COUNT(*) n FROM users');
  if (n && n.n) fail('Hệ thống đã có tài khoản.', 403);
  if (!c.env.SETUP_KEY || !timingSafeEq(String(b.key || ''), String(c.env.SETUP_KEY))) fail('Mã cài đặt chưa đúng.', 403);
  const list = Array.isArray(b.members) ? b.members.slice(0, 1000) : [];
  if (!list.length) fail('Thiếu danh sách hội viên.');
  let ok = 0; const errors = [];
  for (const m of list) {
    try { await insertSeed(c, m); ok++; } catch (e) { errors.push((m.name || '?') + ': ' + e.message); }
  }
  for (const [i, m] of list.filter((x) => x.board_title).entries()) {
    await c.run('INSERT INTO board (name, title, company, grp, ord) VALUES (?,?,?,?,?)', s(m.name, 80), s(m.board_title, 80), s(m.company, 120), m.grp || 'member', i + 1);
  }
  await c.run("INSERT OR REPLACE INTO settings (k, v) VALUES ('stat_members', ?)", String(ok));
  return { ok, errors };
}, 'public');
async function iceServers(c) {
  const st = await c.settings();
  const list = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  if (st.turn_urls) list.push({ urls: String(st.turn_urls).split(/[\s,]+/).filter(Boolean), username: st.turn_user || '', credential: st.turn_pass || '' });
  return list;
}
async function insertSeed(c, m) {
  const phone = phoneNorm(m.phone);
  if (phone.length < 9) fail('SĐT không hợp lệ');
  const salt = randToken(12);
  const role = ['super', 'admin', 'board'].includes(m.role) ? m.role : 'member';
  await c.run(`INSERT INTO users (name, phone, email, pw_hash, pw_salt, role, company, position, field, products, website, area, joined, must_change, salutation, phone2, address, member_type, board_title, stt, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?)`, s(m.name, 80), phone, s(m.email, 120).toLowerCase(), await hashPw(TEMP_PW, salt), salt, role,
    s(m.company, 160), s(m.position, 120), s(m.field, 200), area(m.products, 2000), s(m.website, 160), s(m.area, 160), Number(m.joined) || null,
    s(m.salutation, 10), s(m.phone2, 60), s(m.address, 300), s(m.member_type, 60), s(m.board_title, 80), Number(m.stt) || null, now());
}

/* ---- me ---- */
R('GET', '/api/home', async (c) => {
  const u = c.user;
  const year = Number(await c.opt('dues_year'));
  let help = await c.one("SELECT * FROM helps WHERE user_id != ? AND status != 'solved' AND mod = 'publish' AND level = 'Gấp' ORDER BY id DESC", u.id);
  if (!help) help = await c.one("SELECT * FROM helps WHERE user_id != ? AND status != 'solved' AND mod = 'publish' ORDER BY id DESC", u.id);
  const evs = await c.all("SELECT * FROM events WHERE status = 'publish' AND date >= ? ORDER BY date LIMIT 3", today());
  const events = []; for (const e of evs) events.push(await eventItem(c, e));
  const sts = await c.all("SELECT * FROM stories WHERE mod = 'publish' ORDER BY id DESC LIMIT 8");
  const stories = []; for (const x of sts) stories.push(await storyItem(c, x));
  await deliver(c);
  const nu = await c.one('SELECT COUNT(*) n FROM notices WHERE user_id = ? AND read = 0', u.id);
  const au = await c.one('SELECT COUNT(*) n FROM ann_receipts WHERE user_id = ? AND read_at IS NULL', u.id);
  const unread = { n: (nu ? nu.n : 0) + (au ? au.n : 0) };
  return {
    me: await mini(c, u), code: memberCode(u), points: u.points || 0, tier: tier(u.points || 0), unread: unread ? unread.n : 0,
    dues: { status: Number(await c.opt('dues_amount')) > 0 ? (await duesStatus(c, u.id, year)).status : 'paid', year }, match: (await matches(c)).slice(0, 1), help: help ? await helpItem(c, help) : null,
    events, stories, profileDone: !!(u.slogan && u.products), manage: c.isAdmin, hello: u.name,
  };
});
R('GET', '/api/me', async (c) => profile(c, c.user));
R('POST', '/api/me', async (c, p, b) => {
  const u = c.user, set = [], val = [];
  const text = { company: 120, position: 80, field: 80, slogan: 160, website: 160, area: 160, name: 80 };
  for (const k in text) if (b[k] !== undefined && (k !== 'name' || s(b[k]))) { set.push(k + ' = ?'); val.push(s(b[k], text[k])); }
  for (const k of ['about', 'products', 'needs', 'gives']) if (b[k] !== undefined) { set.push(k + ' = ?'); val.push(area(b[k], 3000)); }
  const en = { style: ['branch', 'classic', 'bold', 'green', 'minimal'], cover: ['grid', 'lines', 'dots', 'wave'], layout: ['center', 'left'] };
  for (const k in en) if (en[k].includes(b[k])) { set.push(k + ' = ?'); val.push(b[k]); }
  if (b.show && typeof b.show === 'object') { set.push('show_json = ?'); val.push(JSON.stringify({ help: !!b.show.help, prod: !!b.show.prod, wall: !!b.show.wall, phone: !!b.show.phone })); }
  if (b.removeCover) { await delFile(c, u.cover_img_id); set.push('cover_img_id = NULL'); }
  if (set.length) await c.run('UPDATE users SET ' + set.join(', ') + ' WHERE id = ?', ...val, u.id);
  const nu = await c.one('SELECT * FROM users WHERE id = ?', u.id);
  if (nu.slogan && nu.products && nu.needs) { await addPoints(c, u.id, 30, 'profile_done'); }
  return profile(c, await c.one('SELECT * FROM users WHERE id = ?', u.id));
});
R('POST', '/api/me/image', async (c, p, b) => {
  const kind = b.kind === 'cover' ? 'cover' : 'avatar';
  const id = await saveFile(c, b.file, c.user.id);
  if (!id) fail('Chưa chọn ảnh.');
  const col = kind === 'cover' ? 'cover_img_id' : 'avatar_id';
  await delFile(c, c.user[col]);
  await c.run(`UPDATE users SET ${col} = ? WHERE id = ?`, id, c.user.id);
  return profile(c, await c.one('SELECT * FROM users WHERE id = ?', c.user.id));
});
R('POST', '/api/me/password', async (c, p, b) => {
  const u = c.user;
  if (!u.must_change && (!u.pw_hash || !timingSafeEq(u.pw_hash, await hashPw(String(b.current || ''), u.pw_salt)))) fail('Mật khẩu hiện tại chưa đúng.');
  // || !timingSafeEq(u.pw_hash, await hashPw(String(b.current || ''), u.pw_salt))) fail('Mật khẩu hiện tại chưa đúng.');
  const pe = pwError(b.password, b.password2); if (pe) fail(pe);
  if (String(b.password) === TEMP_PW || String(b.password) === String(b.current)) fail('Hãy chọn mật khẩu mới khác mật khẩu cũ.');
  const salt = randToken(12);
  await c.run('UPDATE users SET pw_hash = ?, pw_salt = ?, must_change = 0, activated_at = COALESCE(activated_at, ?) WHERE id = ?', await hashPw(String(b.password), salt), salt, now(), u.id);
  if (u.must_change) { await addPoints(c, u.id, 50, 'welcome'); await notify(c, u.id, 'Chào mừng đến với YBA Connect – Chi hội Thủ Đức! +50 điểm kết nối. Hãy hoàn thiện trang cá nhân để hội viên dễ tìm thấy bạn.', '#profile'); }
  await endSessions(c, u.id, true);
  return { ok: true, message: 'Đã đổi mật khẩu.' };
});
R('POST', '/api/me/wall', async (c, p, b) => {
  const t = area(b.text, 1000); if (!t) fail('Nội dung trống.');
  await c.run('INSERT INTO wall (user_id, text, at) VALUES (?, ?, ?)', c.user.id, t, now());
  return profile(c, c.user);
});
R('DELETE', '/api/me/wall/:i', async (c, p) => {
  const rows = await c.all('SELECT id FROM wall WHERE user_id = ? ORDER BY id DESC LIMIT 20', c.user.id);
  const r = rows[Number(p.i)]; if (r) await c.run('DELETE FROM wall WHERE id = ? AND user_id = ?', r.id, c.user.id);
  return profile(c, c.user);
});
R('GET', '/api/notices', async (c) => (await c.all('SELECT * FROM notices WHERE user_id = ? ORDER BY id DESC LIMIT 50', c.user.id)).map((n) => ({ t: n.text, l: n.link, ago: ago(n.at), r: n.read })));
R('POST', '/api/notices/read', async (c) => { await c.run('UPDATE notices SET read = 1 WHERE user_id = ?', c.user.id); return { ok: true }; });

/* ---- announcements (2 luồng: chung / nội bộ BĐH) ---- */
async function deliver(c) {
  await c.run('UPDATE ann_receipts SET delivered_at = ? WHERE user_id = ? AND delivered_at IS NULL', now(), c.user.id);
}
R('GET', '/api/ann', async (c) => {
  await deliver(c);
  const rows = await c.all(`SELECT a.*, r.read_at FROM ann_receipts r JOIN announcements a ON a.id = r.ann_id WHERE r.user_id = ? ORDER BY a.pin DESC, a.id DESC LIMIT 100`, c.user.id);
  return rows.map((a) => ({ id: a.id, aud: a.aud, title: a.title, body: rich(a.body), pin: !!a.pin, ago: ago(a.at), date: fmtDateTime(a.at), read: !!a.read_at }));
});
R('POST', '/api/ann/:id/read', async (c, p) => {
  await c.run('UPDATE ann_receipts SET read_at = COALESCE(read_at, ?), delivered_at = COALESCE(delivered_at, ?) WHERE ann_id = ? AND user_id = ?', now(), now(), Number(p.id), c.user.id);
  return { ok: true };
});
async function annSummary(c, a) {
  const r = await c.one('SELECT COUNT(*) n, SUM(CASE WHEN delivered_at IS NOT NULL THEN 1 ELSE 0 END) d, SUM(CASE WHEN read_at IS NOT NULL THEN 1 ELSE 0 END) rd FROM ann_receipts WHERE ann_id = ?', a.id);
  const by = a.by_user ? await c.one('SELECT name FROM users WHERE id = ?', a.by_user) : null;
  return { id: a.id, aud: a.aud, title: a.title, bodyText: a.body, pin: !!a.pin, date: fmtDateTime(a.at), ago: ago(a.at), by: by ? by.name : '', total: r.n || 0, delivered: r.d || 0, read: r.rd || 0 };
}
R('GET', '/api/admin/ann', async (c) => {
  const rows = await c.all('SELECT * FROM announcements ORDER BY id DESC LIMIT 100');
  const out = []; for (const a of rows) out.push(await annSummary(c, a));
  const all = await c.one('SELECT COUNT(*) n FROM users'), board = await c.one("SELECT COUNT(*) n FROM users WHERE role != 'member'");
  return { items: out, counts: { all: all.n, board: board.n } };
}, 'admin');
R('POST', '/api/admin/ann', async (c, p, b) => {
  const aud = b.aud === 'board' ? 'board' : 'all';
  const title = s(b.title, 160), body = area(b.body, 5000);
  if (!title || !body) fail('Cần nhập tiêu đề và nội dung.');
  const r = await c.run('INSERT INTO announcements (aud, title, body, pin, by_user, at) VALUES (?,?,?,?,?,?)', aud, title, body, b.pin ? 1 : 0, c.user.id, now());
  const id = r.meta.last_row_id;
  await c.run(`INSERT INTO ann_receipts (ann_id, user_id) SELECT ?, id FROM users ${aud === 'board' ? "WHERE role != 'member'" : ''}`, id);
  pushTo(c, (await c.all(`SELECT id FROM users ${aud === 'board' ? "WHERE role != 'member'" : ''}`)).map((x) => x.id), { title: (aud === 'board' ? 'Nội bộ BĐH: ' : 'Chi hội Thủ Đức: ') + title, body: body.replace(/\*\*/g, '').slice(0, 160), url: '/app/#notices', tag: 'ann-' + id, kind: 'ann' });
  await c.run('UPDATE ann_receipts SET delivered_at = ?, read_at = ? WHERE ann_id = ? AND user_id = ?', now(), now(), id, c.user.id);
  return annSummary(c, await c.one('SELECT * FROM announcements WHERE id = ?', id));
}, 'admin');
R('GET', '/api/admin/ann/:id', async (c, p) => {
  const a = await c.one('SELECT * FROM announcements WHERE id = ?', Number(p.id)); if (!a) fail('Không tìm thấy.', 404);
  const rows = await c.all('SELECT u.id, u.name, u.phone, u.email, u.role, u.company, r.delivered_at, r.read_at FROM ann_receipts r JOIN users u ON u.id = r.user_id WHERE r.ann_id = ? ORDER BY (r.read_at IS NULL) DESC, (r.delivered_at IS NULL) DESC, u.name', a.id);
  return { ...(await annSummary(c, a)), people: rows.map((x) => ({ id: x.id, name: x.name, phone: x.phone, email: x.email || '', company: x.company || '', role: ROLE_NAMES[x.role] || '', delivered: x.delivered_at ? fmtDateTime(x.delivered_at) : '', read: x.read_at ? fmtDateTime(x.read_at) : '' })) };
}, 'admin');
R('DELETE', '/api/admin/ann/:id', async (c, p) => {
  await c.run('DELETE FROM ann_receipts WHERE ann_id = ?', Number(p.id)); await c.run('DELETE FROM announcements WHERE id = ?', Number(p.id)); return { ok: true };
}, 'admin');

/* ---- Web Push (VAPID + aes128gcm, RFC 8291/8292) ---- */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (str) => { str = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; return Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0)); };
const cat = (...arrs) => { const n = arrs.reduce((a, x) => a + x.length, 0), out = new Uint8Array(n); let o = 0; for (const x of arrs) { out.set(x, o); o += x.length; } return out; };
const enc = (t) => new TextEncoder().encode(t);
async function vapidKeys(c) {
  let pub = await c.opt('vapid_public'), priv = await c.opt('vapid_private');
  if (!pub || !priv) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    priv = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    await c.run("INSERT OR IGNORE INTO settings (k, v) VALUES ('vapid_public', ?)", pub);
    await c.run("INSERT OR IGNORE INTO settings (k, v) VALUES ('vapid_private', ?)", priv);
    c._settings = null; pub = await c.opt('vapid_public'); priv = await c.opt('vapid_private');
  }
  return { pub, priv };
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
async function pushOne(c, sub, payload, opts = {}) {
  const v = await vapidKeys(c);
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc(JSON.stringify(payload)), new Uint8Array([2]))));
  const body = cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
  const aud = new URL(sub.endpoint).origin;
  const head = b64u(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc(JSON.stringify({ aud, exp: now() + 12 * 3600, sub: 'mailto:thuduc@ybahcm.vn' })));
  const sk = await crypto.subtle.importKey('jwk', JSON.parse(v.priv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sk, enc(head + '.' + claims)));
  const res = await fetch(sub.endpoint, { method: 'POST', body, headers: {
    'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(opts.ttl || 86400), Urgency: opts.urgent ? 'high' : 'normal',
    Authorization: 'vapid t=' + head + '.' + claims + '.' + sig + ', k=' + v.pub,
    ...(opts.topic ? { Topic: opts.topic } : {}),
  } });
  if (res.status === 404 || res.status === 410) await c.run('DELETE FROM push_subs WHERE endpoint = ?', sub.endpoint);
  return res.status;
}
/** Send a notification to users (ids or SQL filter). Runs after the response (waitUntil). */
function pushTo(c, userIds, payload, opts = {}) {
  const job = (async () => {
    const ids = [...new Set(userIds)].filter((x) => x && (!c.user || x !== c.user.id || opts.self));
    if (!ids.length) return;
    const subs = [];
    for (let i = 0; i < ids.length; i += 80) subs.push(...(await c.all(`SELECT * FROM push_subs WHERE user_id IN (${ids.slice(i, i + 80).map(() => '?').join(',')})`, ...ids.slice(i, i + 80))));
    await Promise.all(subs.map((sb) => pushOne(c, sb, payload, opts).catch((e) => console.error('push', e && e.message))));
  })();
  if (c.ctx && c.ctx.waitUntil) c.ctx.waitUntil(job); else return job;
}
R('GET', '/api/push/key', async (c) => ({ key: (await vapidKeys(c)).pub }));
R('POST', '/api/push/sub', async (c, p, b) => {
  const ep = s(b.endpoint, 1000), k = b.keys || {};
  if (!/^https:\/\//.test(ep) || !k.p256dh || !k.auth) fail('Đăng ký nhận thông báo không hợp lệ.');
  await c.run('INSERT OR REPLACE INTO push_subs (endpoint, user_id, p256dh, auth, ua, at) VALUES (?,?,?,?,?,?)', ep, c.user.id, s(k.p256dh, 200), s(k.auth, 100), s(c.req.headers.get('user-agent'), 200), now());
  if (b.test) pushTo(c, [c.user.id], { title: 'YBA Thủ Đức', body: 'Đã bật thông báo. Anh/chị sẽ nhận tin nhắn, cuộc gọi và thông báo của Chi hội tại đây.', url: '/app/#home', tag: 'welcome' }, { self: true });
  return { ok: true };
});
R('POST', '/api/push/unsub', async (c, p, b) => { await c.run('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?', s(b.endpoint, 1000), c.user.id); return { ok: true }; });

/* ---- chat 1-1 (chỉ chữ) + gọi thoại / video (WebRTC, báo hiệu qua API) ---- */
const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const CALL_RING = 45;
async function chatPeer(c, id) {
  const u = await c.one('SELECT * FROM users WHERE id = ?', Number(id) || 0);
  if (!u || u.id === c.user.id) fail('Không tìm thấy hội viên.', 404);
  return u;
}
async function sysMsg(c, x, y, from, text) {
  const [a, b] = pair(x, y);
  await c.run("INSERT INTO messages (a, b, from_id, text, kind, at) VALUES (?, ?, ?, ?, 'call', ?)", a, b, from, text, now());
}
async function expireCalls(c) {
  const old = await c.all("SELECT * FROM calls WHERE status = 'ringing' AND created_at < ?", now() - CALL_RING);
  for (const k of old) {
    await c.run("UPDATE calls SET status = 'missed', updated_at = ? WHERE id = ? AND status = 'ringing'", now(), k.id);
    await sysMsg(c, k.caller, k.callee, k.caller, k.kind === 'video' ? 'Cuộc gọi video nhỡ' : 'Cuộc gọi nhỡ');
  }
  await c.run("UPDATE calls SET status = 'ended', updated_at = ? WHERE status = 'accepted' AND updated_at < ?", now(), now() - 4 * 3600);
}
const online = (u) => !!u.last_seen && now() - u.last_seen < 60;
R('GET', '/api/ping', async (c) => {
  const uid = c.user.id;
  await c.run('UPDATE users SET last_seen = ? WHERE id = ?', now(), uid);
  await expireCalls(c);
  const un = await c.one(`SELECT COUNT(*) n FROM messages WHERE from_id != ? AND read_at IS NULL AND recalled = 0 AND ${visible(uid)}`, uid);
  const inc = await c.one("SELECT * FROM calls WHERE callee = ? AND status = 'ringing' ORDER BY id DESC LIMIT 1", uid);
  return { chat: un ? un.n : 0, call: inc ? { id: inc.id, kind: inc.kind, from: await mini(c, await c.one('SELECT * FROM users WHERE id = ?', inc.caller)) } : null };
});
/* Tin nhắn chỉ người gửi và người nhận đọc được: mọi API đều lọc theo người đang đăng nhập,
   không có API quản trị nào đọc tin nhắn. Nội dung được mã hoá AES-GCM khi lưu nếu có biến bí mật MSG_KEY. */
const RECALL_SECS = 24 * 3600;
let msgKeyP = null;
function msgKey(c) {
  if (!c.env.MSG_KEY) return null;
  if (!msgKeyP) msgKeyP = crypto.subtle.digest('SHA-256', enc(String(c.env.MSG_KEY))).then((h) => crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']));
  return msgKeyP;
}
async function sealMsg(c, text) {
  const k = await msgKey(c); if (!k) return text;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return 'enc1:' + b64u(cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc(text)))));
}
async function openMsg(c, t) {
  t = String(t || ''); if (!t.startsWith('enc1:')) return t;
  const k = await msgKey(c); if (!k) return '(không giải mã được)';
  try { const raw = unb64u(t.slice(5)); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, k, raw.slice(12))); } catch (e) { return '(không giải mã được)'; }
}
const mySide = (m, uid) => (m.a === uid ? 'del_a' : 'del_b');
const visible = (uid) => `((a = ${Number(uid)} AND del_a = 0) OR (b = ${Number(uid)} AND del_b = 0))`;
async function msgOut(c, m) {
  const mine = m.from_id === c.user.id;
  return { id: m.id, mine, kind: m.kind, recalled: !!m.recalled, text: m.recalled ? '' : await openMsg(c, m.text), at: m.at, time: fmtDateTime(m.at),
    canRecall: mine && m.kind === 'text' && !m.recalled && now() - m.at < RECALL_SECS };
}
R('GET', '/api/chat', async (c) => {
  const uid = c.user.id;
  const rows = await c.all(`SELECT m.* FROM messages m JOIN (SELECT a, b, MAX(id) mid FROM messages WHERE ${visible(uid)} GROUP BY a, b) t ON m.id = t.mid ORDER BY m.id DESC LIMIT 200`);
  const out = [];
  for (const m of rows) {
    const other = m.a === uid ? m.b : m.a;
    const u = await c.one('SELECT * FROM users WHERE id = ?', other); if (!u) continue;
    const un = await c.one(`SELECT COUNT(*) n FROM messages WHERE a = ? AND b = ? AND from_id = ? AND read_at IS NULL AND recalled = 0 AND ${visible(uid)}`, m.a, m.b, other);
    out.push({ user: { ...(await mini(c, u)), online: online(u) }, last: { text: m.recalled ? 'Tin nhắn đã được thu hồi' : await openMsg(c, m.text), kind: m.kind, mine: m.from_id === uid, ago: ago(m.at) }, unread: un ? un.n : 0 });
  }
  return out;
});
R('GET', '/api/chat/:uid', async (c, p) => {
  const u = await chatPeer(c, p.uid); const [a, b] = pair(c.user.id, u.id); const vis = visible(c.user.id);
  const after = Number(c.url.searchParams.get('after')) || 0, before = Number(c.url.searchParams.get('before')) || 0, since = Number(c.url.searchParams.get('since')) || 0;
  const rows = after ? await c.all(`SELECT * FROM messages WHERE a = ? AND b = ? AND id > ? AND ${vis} ORDER BY id LIMIT 200`, a, b, after)
    : before ? (await c.all(`SELECT * FROM messages WHERE a = ? AND b = ? AND id < ? AND ${vis} ORDER BY id DESC LIMIT 50`, a, b, before)).reverse()
    : (await c.all(`SELECT * FROM messages WHERE a = ? AND b = ? AND ${vis} ORDER BY id DESC LIMIT 50`, a, b)).reverse();
  const older = rows.length ? await c.one(`SELECT 1 x FROM messages WHERE a = ? AND b = ? AND id < ? AND ${vis}`, a, b, rows[0].id) : null;
  await c.run('UPDATE messages SET read_at = ? WHERE a = ? AND b = ? AND from_id = ? AND read_at IS NULL', now(), a, b, u.id);
  const seen = await c.one('SELECT MAX(id) x FROM messages WHERE a = ? AND b = ? AND from_id = ? AND read_at IS NOT NULL', a, b, c.user.id);
  const changed = since ? (await c.all('SELECT id, recalled FROM messages WHERE a = ? AND b = ? AND upd >= ?', a, b, since - 2)).map((x) => ({ id: x.id, recalled: !!x.recalled })) : [];
  const items = []; for (const m of rows) items.push(await msgOut(c, m));
  return { more: !!older, now: now(), changed, user: { ...(await mini(c, u)), online: online(u), phone: u.phone || '' }, seenUpTo: seen ? seen.x || 0 : 0, items };
});
R('POST', '/api/chat/:uid', async (c, p, b) => {
  const u = await chatPeer(c, p.uid); const [a, bb] = pair(c.user.id, u.id);
  const text = area(b.text, 2000); if (!text) fail('Tin nhắn trống.');
  const recent = await c.one('SELECT COUNT(*) n FROM messages WHERE from_id = ? AND at > ?', c.user.id, now() - 60);
  if (recent && recent.n >= 40) fail('Bạn gửi quá nhanh, vui lòng đợi một chút.', 429);
  const r = await c.run("INSERT INTO messages (a, b, from_id, text, kind, at) VALUES (?, ?, ?, ?, 'text', ?)", a, bb, c.user.id, await sealMsg(c, text), now());
  pushTo(c, [u.id], { title: c.user.name, body: text.length > 140 ? text.slice(0, 137) + '…' : text, url: '/app/#chat-' + c.user.id, tag: 'chat-' + c.user.id, kind: 'chat' });
  return msgOut(c, await c.one('SELECT * FROM messages WHERE id = ?', r.meta.last_row_id));
});
async function myMsg(c, id) {
  const m = await c.one('SELECT * FROM messages WHERE id = ?', Number(id) || 0);
  if (!m || (m.a !== c.user.id && m.b !== c.user.id)) fail('Không tìm thấy tin nhắn.', 404);
  return m;
}
R('POST', '/api/chat/msg/:id/recall', async (c, p) => {
  const m = await myMsg(c, p.id);
  if (m.from_id !== c.user.id) fail('Chỉ thu hồi được tin nhắn của chính mình.', 403);
  if (m.recalled) return { ok: true };
  if (m.kind !== 'text') fail('Không thu hồi được mục này.');
  if (now() - m.at >= RECALL_SECS) fail('Chỉ thu hồi được tin nhắn trong vòng 24 giờ. Anh/chị vẫn có thể xoá ở phía mình.');
  await c.run("UPDATE messages SET recalled = 1, text = '', upd = ? WHERE id = ?", now(), m.id);
  return { ok: true };
});
R('POST', '/api/chat/msg/:id/delete', async (c, p) => {
  const m = await myMsg(c, p.id);
  await c.run(`UPDATE messages SET ${mySide(m, c.user.id)} = 1 WHERE id = ?`, m.id);
  await c.run('DELETE FROM messages WHERE id = ? AND del_a = 1 AND del_b = 1', m.id);
  return { ok: true };
});
R('POST', '/api/chat/:uid/clear', async (c, p) => {
  const u = await chatPeer(c, p.uid); const [a, b] = pair(c.user.id, u.id);
  await c.run(`UPDATE messages SET ${a === c.user.id ? 'del_a' : 'del_b'} = 1 WHERE a = ? AND b = ?`, a, b);
  await c.run('DELETE FROM messages WHERE a = ? AND b = ? AND del_a = 1 AND del_b = 1', a, b);
  return { ok: true };
});
R('POST', '/api/calls', async (c, p, b) => {
  const u = await chatPeer(c, b.to);
  const offer = String(b.offer || ''); if (offer.length < 20 || offer.length > 60000) fail('Không tạo được cuộc gọi.');
  await expireCalls(c);
  if (await c.one("SELECT id FROM calls WHERE ((caller = ? OR callee = ?) AND status IN ('ringing','accepted'))", u.id, u.id)) fail(u.name + ' đang có cuộc gọi khác. Vui lòng thử lại sau.');
  await c.run("UPDATE calls SET status = 'ended', updated_at = ? WHERE (caller = ? OR callee = ?) AND status IN ('ringing','accepted')", now(), c.user.id, c.user.id);
  const r = await c.run('INSERT INTO calls (caller, callee, kind, offer, created_at, updated_at) VALUES (?,?,?,?,?,?)', c.user.id, u.id, b.kind === 'video' ? 'video' : 'audio', offer, now(), now());
  pushTo(c, [u.id], { title: (b.kind === 'video' ? 'Cuộc gọi video từ ' : 'Cuộc gọi từ ') + c.user.name, body: 'Bấm để mở app và nghe máy', url: '/app/#chat-' + c.user.id, tag: 'call', kind: 'call' }, { urgent: true, ttl: 45 });
  return { id: r.meta.last_row_id, online: online(u) };
});
async function myCall(c, id) {
  const k = await c.one('SELECT * FROM calls WHERE id = ?', Number(id) || 0);
  if (!k || (k.caller !== c.user.id && k.callee !== c.user.id)) fail('Không tìm thấy cuộc gọi.', 404);
  return k;
}
R('GET', '/api/calls/:id', async (c, p) => {
  await expireCalls(c);
  const k = await myCall(c, p.id); const me = k.caller === c.user.id;
  const other = await c.one('SELECT * FROM users WHERE id = ?', me ? k.callee : k.caller);
  return { id: k.id, kind: k.kind, status: k.status, role: me ? 'caller' : 'callee', offer: me ? '' : k.offer, answer: me ? k.answer || '' : '', other: await mini(c, other) };
});
R('POST', '/api/calls/:id/answer', async (c, p, b) => {
  const k = await myCall(c, p.id);
  if (k.callee !== c.user.id) fail('Không hợp lệ.', 403);
  if (k.status !== 'ringing') fail('Cuộc gọi đã kết thúc.');
  const ans = String(b.answer || ''); if (ans.length < 20 || ans.length > 60000) fail('Không kết nối được.');
  await c.run("UPDATE calls SET status = 'accepted', answer = ?, updated_at = ? WHERE id = ?", ans, now(), k.id);
  return { ok: true };
});
R('POST', '/api/calls/:id/end', async (c, p, b) => {
  const k = await myCall(c, p.id);
  if (k.status === 'ringing' || k.status === 'accepted') {
    const st = k.status === 'ringing' ? (k.callee === c.user.id ? 'declined' : 'cancelled') : 'ended';
    await c.run('UPDATE calls SET status = ?, ended_by = ?, updated_at = ? WHERE id = ?', st, c.user.id, now(), k.id);
    const label = k.kind === 'video' ? 'Cuộc gọi video' : 'Cuộc gọi thoại';
    const secs = Math.max(0, Number(b.secs) || 0);
    const text = st === 'ended' ? label + (secs ? ' · ' + Math.floor(secs / 60) + ' phút ' + (secs % 60) + ' giây' : '') : st === 'declined' ? label + ' bị từ chối' : label + ' nhỡ';
    await sysMsg(c, k.caller, k.callee, k.caller, text);
  }
  return { ok: true };
});

/* ---- members ---- */
R('GET', '/api/members', async (c) => {
  const q = s(c.url.searchParams.get('q'), 60);
  let rows;
  if (q) {
    const like = '%' + q + '%';
    rows = await c.all('SELECT * FROM users WHERE name LIKE ? OR company LIKE ? OR field LIKE ? OR products LIKE ? OR gives LIKE ? OR position LIKE ? ORDER BY name LIMIT 200', like, like, like, like, like, like);
    if (!rows.length) {
      const all = await c.all('SELECT * FROM users ORDER BY name');
      const nq = unaccent(q).toLowerCase();
      rows = all.filter((u) => unaccent([u.name, u.company, u.field, u.products, u.gives].join(' ')).toLowerCase().includes(nq)).slice(0, 200);
    }
  } else rows = await c.all('SELECT * FROM users ORDER BY name LIMIT 300');
  const total = await c.one('SELECT COUNT(*) n FROM users');
  const items = []; for (const u of rows) items.push(await mini(c, u));
  return { total: total ? total.n : 0, items };
});
R('GET', '/api/members/:id', async (c, p) => {
  const u = await c.one('SELECT * FROM users WHERE id = ?', Number(p.id));
  if (!u) fail('Không tìm thấy hội viên.', 404);
  const pr = await profile(c, u);
  const sts = await c.all("SELECT * FROM stories WHERE user_id = ? AND mod = 'publish' ORDER BY id DESC LIMIT 3", u.id);
  pr.stories = []; for (const x of sts) pr.stories.push(await storyItem(c, x));
  return pr;
});
R('POST', '/api/members/:id/coffee', async (c, p, b) => {
  const to = Number(p.id);
  if (to === c.user.id || !(await c.one('SELECT id FROM users WHERE id = ?', to))) fail('Không gửi được lời mời.');
  const key = 'coffee_' + to + '_' + today();
  const r = await c.run('INSERT OR IGNORE INTO points_log (user_id, k, at) VALUES (?, ?, ?)', c.user.id, key, now());
  if (!r.meta.changes) return { ok: true, message: 'Bạn đã gửi lời mời cho người này hôm nay.' };
  const msg = area(b.message, 500);
  await notify(c, to, c.user.name + ' muốn hẹn cà phê 1-1 với bạn' + (msg ? ': “' + msg + '”' : '.') + (c.user.phone ? ' SĐT: ' + c.user.phone : ''), '#member-' + c.user.id);
  await addPoints(c, c.user.id, 5, 'coffee_' + to);
  return { ok: true, message: 'Đã gửi lời mời. Người nhận sẽ thấy thông báo trên app.' };
});
R('GET', '/api/leaderboard', async (c) => {
  const rows = await c.all('SELECT * FROM users WHERE points > 0 ORDER BY points DESC LIMIT 5');
  const out = []; for (const u of rows) out.push({ ...(await mini(c, u)), points: u.points });
  return out;
});
R('POST', '/api/clubs/:id/join', async (c, p) => {
  const cl = await c.one('SELECT * FROM clubs WHERE id = ?', Number(p.id)); if (!cl) fail('Không tìm thấy CLB.', 404);
  const ex = await c.one('SELECT 1 x FROM club_members WHERE club_id = ? AND user_id = ?', cl.id, c.user.id);
  if (ex) await c.run('DELETE FROM club_members WHERE club_id = ? AND user_id = ?', cl.id, c.user.id);
  else await c.run('INSERT INTO club_members (club_id, user_id) VALUES (?, ?)', cl.id, c.user.id);
  return { joined: !ex, message: ex ? 'Đã rời CLB.' : 'Đã tham gia CLB ' + cl.name + '!' };
});
R('GET', '/api/clubs/mine', async (c) => (await c.all('SELECT club_id FROM club_members WHERE user_id = ?', c.user.id)).map((r) => r.club_id));

/* ---- events (members) ---- */
R('GET', '/api/events', async (c) => {
  const past = c.url.searchParams.get('past');
  const rows = await c.all(`SELECT * FROM events WHERE status = 'publish' AND date ${past ? '<' : '>='} ? ORDER BY date ${past ? 'DESC' : 'ASC'} LIMIT ${past ? 10 : 60}`, today());
  const out = []; for (const e of rows) out.push(await eventItem(c, e)); return out;
});
R('GET', '/api/events/:id', async (c, p) => {
  const e = await c.one("SELECT * FROM events WHERE id = ? AND status = 'publish'", Number(p.id)); if (!e) fail('Không tìm thấy sự kiện.', 404);
  return eventItem(c, e, true);
});
R('POST', '/api/events/:id/register', async (c, p) => {
  const e = await c.one("SELECT * FROM events WHERE id = ? AND status = 'publish'", Number(p.id)); if (!e) fail('Không tìm thấy sự kiện.', 404);
  const mine = await c.one('SELECT 1 x FROM event_regs WHERE event_id = ? AND user_id = ?', e.id, c.user.id);
  if (mine) await c.run('DELETE FROM event_regs WHERE event_id = ? AND user_id = ?', e.id, c.user.id);
  else {
    const it = await eventItem(c, e);
    if (e.seats && it.regd >= e.seats) fail('Sự kiện đã hết chỗ.');
    await c.run('INSERT INTO event_regs (event_id, user_id, at) VALUES (?, ?, ?)', e.id, c.user.id, now());
    await addPoints(c, c.user.id, 10, 'event_' + e.id);
  }
  return eventItem(c, e, true);
});

R('POST', '/api/events/:id/rsvp', async (c, p, b) => {
  const e = await c.one("SELECT * FROM events WHERE id = ? AND status = 'publish'", Number(p.id)); if (!e) fail('Không tìm thấy sự kiện.', 404);
  if (e.date < today() && !(e.end_date && e.end_date >= today())) fail('Sự kiện đã diễn ra.');
  const uid = c.user.id, note = s(b.note, 300);
  if (b.answer === 'yes') {
    if (!(await c.one('SELECT 1 x FROM event_regs WHERE event_id = ? AND user_id = ?', e.id, uid))) {
      const it = await eventItem(c, e);
      if (e.seats && it.regd >= e.seats) fail('Sự kiện đã hết chỗ.');
      await c.run('INSERT INTO event_regs (event_id, user_id, at, note) VALUES (?, ?, ?, ?)', e.id, uid, now(), note);
      await addPoints(c, uid, 10, 'event_' + e.id);
    } else if (b.note !== undefined) await c.run('UPDATE event_regs SET note = ? WHERE event_id = ? AND user_id = ?', note, e.id, uid);
    await c.run('DELETE FROM event_decline WHERE event_id = ? AND user_id = ?', e.id, uid);
  } else if (b.answer === 'no') {
    await c.run('DELETE FROM event_regs WHERE event_id = ? AND user_id = ?', e.id, uid);
    await c.run('INSERT OR REPLACE INTO event_decline (event_id, user_id, note, at) VALUES (?, ?, ?, ?)', e.id, uid, note, now());
  } else fail('Chọn Tham gia hoặc Không tham gia.');
  return eventItem(c, e, true);
});

/* ---- trade ---- */
R('GET', '/api/trade', async (c) => {
  const type = c.url.searchParams.get('type');
  const rows = ['buy', 'sell', 'co'].includes(type) ? await c.all("SELECT * FROM trades WHERE mod = 'publish' AND type = ? ORDER BY id DESC LIMIT 50", type) : await c.all("SELECT * FROM trades WHERE mod = 'publish' ORDER BY id DESC LIMIT 50");
  const mine = await c.all("SELECT * FROM trades WHERE mod = 'pending' AND user_id = ? ORDER BY id DESC", c.user.id);
  const items = []; for (const t of [...mine, ...rows]) items.push(await tradeItem(c, t));
  const month = Math.floor(Date.parse(today().slice(0, 8) + '01T00:00:00Z') / 1000) - 7 * 3600;
  const done = await c.one("SELECT COUNT(*) n FROM trades WHERE status = 'done' AND done_at >= ?", month);
  const open = await c.one("SELECT COUNT(*) n FROM trades WHERE status != 'done' AND mod = 'publish'");
  const mem = await c.one('SELECT COUNT(*) n FROM users');
  return { items, matches: await matches(c), stats: { doneMonth: done.n, open: open.n, members: mem.n } };
});
R('POST', '/api/trade', async (c, p, b) => {
  const title = s(b.title, 140); if (title.length < 6) fail('Tiêu đề cần rõ hơn (ít nhất 6 ký tự).');
  const mod = (await c.opt('moderate_trade')) === '1' && !c.isAdmin ? 'pending' : 'publish';
  const dl = /^\d{4}-\d{2}-\d{2}$/.test(b.deadline || '') ? b.deadline : '';
  const r = await c.run('INSERT INTO trades (user_id, type, title, descr, value, deadline, mod, created_at) VALUES (?,?,?,?,?,?,?,?)', c.user.id, ['buy', 'sell', 'co'].includes(b.type) ? b.type : 'co', title, area(b.desc, 3000), s(b.value, 80), dl, mod, now());
  await addPoints(c, c.user.id, 5, 'trade_' + r.meta.last_row_id);
  const it = await tradeItem(c, await c.one('SELECT * FROM trades WHERE id = ?', r.meta.last_row_id));
  it.message = mod === 'pending' ? 'Tin đã gửi, chờ Ban điều hành duyệt.' : 'Đã đăng tin.';
  return it;
});
R('POST', '/api/trade/:id/interest', async (c, p) => {
  const t = await c.one("SELECT * FROM trades WHERE id = ? AND mod = 'publish'", Number(p.id)); if (!t) fail('Không tìm thấy tin.', 404);
  if (t.user_id === c.user.id) fail('Đây là tin của bạn.');
  const ex = await c.one('SELECT 1 x FROM trade_int WHERE trade_id = ? AND user_id = ?', t.id, c.user.id);
  if (ex) await c.run('DELETE FROM trade_int WHERE trade_id = ? AND user_id = ?', t.id, c.user.id);
  else { await c.run('INSERT INTO trade_int (trade_id, user_id) VALUES (?, ?)', t.id, c.user.id); await notify(c, t.user_id, c.user.name + ' quan tâm tin “' + t.title + '”' + (c.user.phone ? '. SĐT: ' + c.user.phone : ''), '#member-' + c.user.id); }
  return tradeItem(c, t);
});
R('POST', '/api/trade/:id/done', async (c, p) => {
  const t = await c.one('SELECT * FROM trades WHERE id = ?', Number(p.id));
  if (!t || t.user_id !== c.user.id) fail('Chỉ người đăng mới đánh dấu được.', 403);
  await c.run("UPDATE trades SET status = 'done', done_at = ? WHERE id = ?", now(), t.id);
  await addPoints(c, c.user.id, 30, 'deal_' + t.id);
  for (const i of await c.all('SELECT user_id FROM trade_int WHERE trade_id = ?', t.id)) await notify(c, i.user_id, 'Tin “' + t.title + '” đã chốt. Cảm ơn bạn đã quan tâm!', '#trade');
  return tradeItem(c, await c.one('SELECT * FROM trades WHERE id = ?', t.id));
});

/* ---- help ---- */
R('GET', '/api/help', async (c) => {
  const f = c.url.searchParams.get('filter');
  let rows;
  if (f === 'solved') rows = await c.all("SELECT * FROM helps WHERE mod = 'publish' AND status = 'solved' ORDER BY id DESC LIMIT 50");
  else if (f === 'urgent') rows = await c.all("SELECT * FROM helps WHERE mod = 'publish' AND status != 'solved' AND level = 'Gấp' ORDER BY id DESC LIMIT 50");
  else rows = await c.all("SELECT * FROM helps WHERE mod = 'publish' AND status != 'solved' ORDER BY id DESC LIMIT 50");
  const mine = f === 'solved' ? [] : await c.all("SELECT * FROM helps WHERE mod = 'pending' AND user_id = ?", c.user.id);
  const items = []; for (const h of [...mine, ...rows]) items.push(await helpItem(c, h));
  const month = Math.floor(Date.parse(today().slice(0, 8) + '01T00:00:00Z') / 1000) - 7 * 3600;
  const sol = await c.one("SELECT COUNT(*) n FROM helps WHERE status = 'solved' AND solved_at >= ?", month);
  const lb = await c.all('SELECT * FROM users WHERE points > 0 ORDER BY points DESC LIMIT 5');
  const leaders = []; for (const u of lb) leaders.push({ ...(await mini(c, u)), points: u.points });
  return { items, leaders, stats: { solvedMonth: sol.n } };
});
R('POST', '/api/help', async (c, p, b) => {
  const title = s(b.title, 160); if (title.length < 6) fail('Hãy mô tả vấn đề rõ hơn (ít nhất 6 ký tự).');
  const mod = (await c.opt('moderate_help')) === '1' && !c.isAdmin ? 'pending' : 'publish';
  const r = await c.run('INSERT INTO helps (user_id, cat, level, anon, title, descr, mod, created_at) VALUES (?,?,?,?,?,?,?,?)', c.user.id,
    HELP_CATS.includes(b.cat) ? b.cat : 'Khác', ['Gấp', 'Cần trong tháng', 'Không gấp', 'Cần lời khuyên'].includes(b.level) ? b.level : 'Không gấp', b.anon ? 1 : 0, title, area(b.desc, 3000), mod, now());
  const it = await helpItem(c, await c.one('SELECT * FROM helps WHERE id = ?', r.meta.last_row_id));
  it.message = mod === 'pending' ? 'Đã gửi, chờ Ban điều hành duyệt.' : 'Đã đăng. Hội viên sẽ thấy ngay trên app.';
  return it;
});
R('POST', '/api/help/:id/offer', async (c, p, b) => {
  const h = await c.one("SELECT * FROM helps WHERE id = ? AND mod = 'publish'", Number(p.id)); if (!h) fail('Không tìm thấy.', 404);
  if (h.user_id === c.user.id) fail('Đây là vấn đề của bạn.');
  const ex = await c.one('SELECT 1 x FROM help_offers WHERE help_id = ? AND user_id = ?', h.id, c.user.id);
  if (ex) await c.run('DELETE FROM help_offers WHERE help_id = ? AND user_id = ?', h.id, c.user.id);
  else {
    await c.run('INSERT INTO help_offers (help_id, user_id, at) VALUES (?, ?, ?)', h.id, c.user.id, now());
    const msg = area(b.message, 500);
    await notify(c, h.user_id, c.user.name + ' có thể giúp: “' + h.title + '”' + (msg ? ' – ' + msg : '') + (c.user.phone ? '. SĐT: ' + c.user.phone : ''), '#member-' + c.user.id);
    await addPoints(c, c.user.id, 20, 'help_' + h.id);
  }
  return helpItem(c, h);
});
R('POST', '/api/help/:id/solve', async (c, p, b) => {
  const h = await c.one('SELECT * FROM helps WHERE id = ?', Number(p.id));
  if (!h || h.user_id !== c.user.id) fail('Chỉ người đăng mới đánh dấu được.', 403);
  await c.run("UPDATE helps SET status = 'solved', solved_at = ?, result = ? WHERE id = ?", now(), s(b.note, 200) || 'Đã giải quyết nhờ hội viên YBA.', h.id);
  for (const o of await c.all('SELECT user_id FROM help_offers WHERE help_id = ?', h.id)) await notify(c, o.user_id, 'Vấn đề “' + h.title + '” đã được giải quyết. Cảm ơn bạn đã giúp!', '#help');
  return helpItem(c, await c.one('SELECT * FROM helps WHERE id = ?', h.id));
});

/* ---- stories ---- */
R('GET', '/api/stories', async (c) => {
  const cat = s(c.url.searchParams.get('cat'), 80);
  const rows = cat ? await c.all("SELECT * FROM stories WHERE mod = 'publish' AND cat = ? ORDER BY id DESC LIMIT 30", cat) : await c.all("SELECT * FROM stories WHERE mod = 'publish' ORDER BY id DESC LIMIT 30");
  const mine = cat ? [] : await c.all("SELECT * FROM stories WHERE mod = 'pending' AND user_id = ?", c.user.id);
  const out = []; for (const x of [...mine, ...rows]) out.push(await storyItem(c, x)); return out;
});
R('GET', '/api/stories/:id', async (c, p) => {
  const x = await c.one('SELECT * FROM stories WHERE id = ?', Number(p.id));
  if (!x || (x.mod !== 'publish' && x.user_id !== c.user.id && !c.isAdmin)) fail('Không tìm thấy câu chuyện.', 404);
  return storyItem(c, x, true);
});
R('POST', '/api/stories', async (c, p, b) => {
  const title = s(b.title, 160), body = area(b.content, 20000);
  if (title.length < 6 || body.length < 40) fail('Câu chuyện cần tiêu đề và nội dung (ít nhất vài câu).');
  const mod = (await c.opt('moderate_story')) === '1' && !c.isAdmin ? 'pending' : 'publish';
  const r = await c.run('INSERT INTO stories (user_id, cat, title, content, mod, created_at) VALUES (?,?,?,?,?,?)', c.user.id, STORY_CATS.includes(b.cat) ? b.cat : 'Đời sống doanh nhân', title, body, mod, now());
  if (mod === 'publish') await addPoints(c, c.user.id, 30, 'story_' + r.meta.last_row_id);
  const it = await storyItem(c, await c.one('SELECT * FROM stories WHERE id = ?', r.meta.last_row_id));
  it.message = mod === 'pending' ? 'Đã gửi. Ban điều hành sẽ duyệt và bạn nhận +30 điểm khi câu chuyện lên app.' : 'Đã đăng câu chuyện. +30 điểm!';
  return it;
});
R('POST', '/api/stories/:id/react', async (c, p, b) => {
  const x = await c.one("SELECT * FROM stories WHERE id = ? AND mod = 'publish'", Number(p.id)); if (!x) fail('Không tìm thấy.', 404);
  const type = b.type === 'thx' ? 'thx' : 'fire';
  const ex = await c.one('SELECT 1 x FROM story_react WHERE story_id = ? AND user_id = ? AND type = ?', x.id, c.user.id, type);
  if (ex) await c.run('DELETE FROM story_react WHERE story_id = ? AND user_id = ? AND type = ?', x.id, c.user.id, type);
  else { await c.run('INSERT INTO story_react (story_id, user_id, type) VALUES (?,?,?)', x.id, c.user.id, type); if (x.user_id !== c.user.id) await addPoints(c, x.user_id, 1, 'react_' + x.id + '_' + c.user.id + type); }
  return storyItem(c, x, true);
});
R('POST', '/api/stories/:id/comments', async (c, p, b) => {
  const x = await c.one("SELECT * FROM stories WHERE id = ? AND mod = 'publish'", Number(p.id)); if (!x) fail('Không tìm thấy.', 404);
  const t = area(b.text, 1000); if (!t) fail('Bình luận trống.');
  await c.run('INSERT INTO comments (story_id, user_id, text, at) VALUES (?,?,?,?)', x.id, c.user.id, t, now());
  if (x.user_id !== c.user.id) await notify(c, x.user_id, c.user.name + ' bình luận câu chuyện “' + x.title + '”', '#story-' + x.id);
  return storyItem(c, x, true);
});

/* ---- dues ---- */
R('GET', '/api/dues', async (c) => {
  const st = await c.settings();
  const year = Number(st.dues_year), amount = Number(st.dues_amount) || 0, u = c.user;
  const info = 'YBA ' + memberCode(u) + ' HP' + year;
  const qr = st.bank_id && st.bank_acc ? 'https://img.vietqr.io/image/' + encodeURIComponent(st.bank_id) + '-' + encodeURIComponent(st.bank_acc) + '-compact2.png?' + new URLSearchParams({ amount: String(amount), addInfo: info, accountName: st.bank_holder || '' }) : '';
  const d = await duesStatus(c, u.id, year);
  const hist = (await c.all('SELECT * FROM dues WHERE user_id = ? AND year < ? ORDER BY year DESC LIMIT 4', u.id, year)).map((h) => ({ year: h.year, status: h.status, date: h.at ? fmtDate(h.at) : '' }));
  return { year, amount, status: d.status, date: d.at ? fmtDate(d.at) : '', qr, info, bank: { id: st.bank_id, acc: st.bank_acc, holder: st.bank_holder }, history: hist, branch: await branch(c) };
});
R('POST', '/api/dues/claim', async (c, p, b) => {
  const year = Number(await c.opt('dues_year'));
  const d = await duesStatus(c, c.user.id, year);
  if (d.status !== 'paid') await c.run('INSERT OR REPLACE INTO dues (user_id, year, status, method, at) VALUES (?, ?, ?, ?, ?)', c.user.id, year, 'claimed', b.method === 'cash' ? 'cash' : 'qr', now());
  for (const a of await c.all("SELECT id FROM users WHERE role IN ('admin','super')")) await notify(c, a.id, c.user.name + ' báo đã đóng hội phí ' + year + ' – cần xác nhận.', '#admdues');
  return R.handlers.dues(c);
});

/* =========================================================
 * ADMIN
 * ======================================================= */
async function memberRow(c, u) {
  const m = await mini(c, u);
  const d = await duesStatus(c, u.id);
  return { ...m, phone: u.phone || '', email: u.email || '', code: memberCode(u), account: accountStatus(u), dues: d.status, points: u.points || 0, role: u.role || 'member', roleName: ROLE_NAMES[u.role] || 'Hội viên', manager: u.role === 'admin' || u.role === 'super', mustChange: !!u.must_change, title: u.board_title || '', self: c.user.id === u.id, joined: u.joined || '' };
}
R('GET', '/api/admin/overview', async (c) => {
  const year = Number(await c.opt('dues_year'));
  const tot = await c.one('SELECT COUNT(*) n, SUM(CASE WHEN activated_at IS NOT NULL THEN 1 ELSE 0 END) a FROM users');
  const paid = await c.one("SELECT SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) p, SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) c FROM dues WHERE year = ?", year);
  const pend = await c.one("SELECT (SELECT COUNT(*) FROM trades WHERE mod = 'pending') + (SELECT COUNT(*) FROM helps WHERE mod = 'pending') + (SELECT COUNT(*) FROM stories WHERE mod = 'pending') n");
  const ev = await c.one("SELECT COUNT(*) n FROM events WHERE date >= ?", today());
  const jr = await c.one("SELECT COUNT(*) n FROM join_requests WHERE status = 'new'");
  return { scope: await branch(c), isAdmin: true, members: tot.n, active: tot.a || 0, paid: paid.p || 0, claimed: paid.c || 0, year, events: ev.n, pending: pend.n, joins: jr.n, wpAdmin: '' };
}, 'admin');

R('GET', '/api/admin/members', async (c) => {
  const q = unaccent(s(c.url.searchParams.get('q'), 60)).toLowerCase();
  const status = c.url.searchParams.get('status'), staff = c.url.searchParams.get('staff');
  const rows = await c.all('SELECT * FROM users ORDER BY name');
  const items = [];
  for (const u of rows) {
    if (q && !unaccent([u.name, u.phone, u.email, u.company, memberCode(u)].join(' ')).toLowerCase().includes(q)) continue;
    if (status && accountStatus(u) !== status) continue;
    if (staff && u.role === 'member') continue;
    items.push(await memberRow(c, u));
  }
  return { total: items.length, items: items.slice(0, 500) };
}, 'admin');
R('POST', '/api/admin/members', async (c, p, b) => {
  const r = await createMember(c, { ...b, password: b.pwmode === 'set' ? b.password : '' });
  return r.passwordSet ? loginPayload(c, r.uid) : linkPayload(c, r.uid, r.link);
}, 'admin');
R('POST', '/api/admin/members/import', async (c, p, b) => {
  const raw = typeof b.file === 'string' ? b.file : b.file ? await b.file.text() : '';
  if (!raw) fail('Chưa chọn file CSV.');
  const text = raw.replace(/^﻿/, '');
  const ls = text.split(/\r\n|\r|\n/);
  const first = ls.shift() || '';
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const parse = (line) => { const out = []; let cur = '', qd = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (qd) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') qd = false; else cur += ch; } else if (ch === '"') qd = true; else if (ch === delim) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  let ok = 0; const errors = [], rows = [];
  for (let i = 0; i < ls.length; i++) {
    if (!ls[i].trim()) continue;
    if (ok >= 300) { errors.push('Mỗi lần nhập tối đa 300 người.'); break; }
    const x = parse(ls[i]);
    try {
      const r = await createMember(c, { name: x[0], phone: x[1], email: x[2], company: x[4], position: x[5], field: x[6], joined: x[7] });
      ok++; rows.push(await linkPayload(c, r.uid, r.link));
    } catch (e) { errors.push('Dòng ' + (i + 2) + ': ' + e.message); }
  }
  return { ok, errors: errors.slice(0, 50), rows };
}, 'admin');
R('POST', '/api/admin/members/:id', async (c, p, b) => {
  const id = Number(p.id);
  const u = await c.one('SELECT * FROM users WHERE id = ?', id); if (!u) fail('Không tìm thấy.', 404);
  const set = [], val = [];
  if (s(b.name)) { set.push('name = ?'); val.push(s(b.name, 80)); }
  if (b.phone !== undefined) {
    const ph = phoneNorm(b.phone); if (ph.length < 9) fail('Số điện thoại không hợp lệ.');
    if (await c.one('SELECT id FROM users WHERE phone = ? AND id != ?', ph, id)) fail('Số điện thoại này đã thuộc tài khoản khác.');
    set.push('phone = ?'); val.push(ph);
  }
  if (b.email !== undefined) {
    const em = s(b.email, 120).toLowerCase(); if (em && !isEmail(em)) fail('Email không hợp lệ.');
    if (em && await c.one('SELECT id FROM users WHERE lower(email) = ? AND id != ?', em, id)) fail('Email này đã thuộc tài khoản khác.');
    set.push('email = ?'); val.push(em);
  }
  for (const k of ['company', 'position', 'field']) if (b[k] !== undefined) { set.push(k + ' = ?'); val.push(s(b[k], 120)); }
  if (b.joined !== undefined) { set.push('joined = ?'); val.push(Number(b.joined) || null); }
  if (['member', 'board', 'admin'].includes(b.role) && b.role !== u.role) {
    if (id === c.user.id) fail('Không thể tự đổi quyền của chính mình.');
    if (u.role === 'super') fail('Không thể đổi quyền Admin tổng.');
    if ((b.role === 'admin' || u.role === 'admin') && !c.isSuper) fail('Chỉ Admin tổng mới cấp hoặc thu quyền Quản trị.');
    set.push('role = ?'); val.push(b.role);
  }
  if (b.title !== undefined) { set.push('board_title = ?'); val.push(s(b.title, 80)); }
  if (b.resetTemp) {
    if (u.role === 'super' && !c.isSuper) fail('Không thể đặt lại mật khẩu Admin tổng.');
    if (u.role === 'admin' && !c.isSuper) fail('Chỉ Admin tổng mới đặt lại mật khẩu của Quản trị.');
    const salt = randToken(12);
    set.push('pw_hash = ?', 'pw_salt = ?', 'must_change = 1'); val.push(await hashPw(TEMP_PW, salt), salt);
    await endSessions(c, id);
  }
  if (b.password) {
    if (id === c.user.id) fail('Đổi mật khẩu của chính bạn ở Trang tôi → Sửa thông tin → Đổi mật khẩu.');
    const pe = pwError(b.password, b.password2); if (pe) fail(pe);
    const salt = randToken(12);
    set.push('pw_hash = ?', 'pw_salt = ?', 'act_hash = NULL', 'activated_at = COALESCE(activated_at, ?)'); val.push(await hashPw(String(b.password), salt), salt, now());
    await endSessions(c, id);
  }
  if (set.length) await c.run('UPDATE users SET ' + set.join(', ') + ' WHERE id = ?', ...val, id);
  return memberRow(c, await c.one('SELECT * FROM users WHERE id = ?', id));
}, 'admin');
R('DELETE', '/api/admin/members/:id', async (c, p) => {
  const id = Number(p.id); if (id === c.user.id) fail('Không thể xoá chính bạn.');
  const du = await c.one('SELECT role FROM users WHERE id = ?', id);
  if (du && du.role === 'super') fail('Không thể xoá Admin tổng.');
  if (du && du.role === 'admin' && !c.isSuper) fail('Chỉ Admin tổng mới xoá được tài khoản Quản trị.');
  await c.run('DELETE FROM ann_receipts WHERE user_id = ?', id);
  await c.run('DELETE FROM messages WHERE a = ? OR b = ?', id, id);
  await c.run('DELETE FROM push_subs WHERE user_id = ?', id);
  for (const t of ['sessions', 'notices', 'wall', 'points_log', 'event_regs', 'trade_int', 'help_offers', 'story_react', 'club_members', 'dues']) await c.run(`DELETE FROM ${t} WHERE user_id = ?`, id);
  for (const t of ['trades', 'helps', 'stories', 'comments']) await c.run(`DELETE FROM ${t} WHERE user_id = ?`, id);
  await c.run('DELETE FROM users WHERE id = ?', id);
  return { ok: true };
}, 'admin');
R('POST', '/api/admin/members/:id/link', async (c, p) => {
  const id = Number(p.id); if (!(await c.one('SELECT id FROM users WHERE id = ?', id))) fail('Không tìm thấy.', 404);
  return linkPayload(c, id, await makeActivation(c, id));
}, 'admin');

R('GET', '/api/admin/dues', async (c) => {
  const st = await c.settings();
  const year = Number(st.dues_year), amount = Number(st.dues_amount) || 0, filter = c.url.searchParams.get('status');
  const users = await c.all('SELECT * FROM users ORDER BY name');
  const sum = { branch: await branch(c), total: 0, paid: 0, claimed: 0 }, items = [];
  for (const u of users) {
    const d = await duesStatus(c, u.id, year);
    sum.total++; if (d.status === 'paid') sum.paid++; else if (d.status === 'claimed') sum.claimed++;
    if (filter && filter !== d.status) continue;
    items.push({ ...(await mini(c, u)), status: d.status, method: d.method || '', at: d.at ? fmtDateTime(d.at) : '', info: 'YBA ' + memberCode(u) + ' HP' + year, phone: u.phone || '', email: u.email || '' });
  }
  const order = { claimed: 0, unpaid: 1, paid: 2 };
  items.sort((a, b) => order[a.status] - order[b.status]);
  return { year, amount, summary: [sum], items };
}, 'admin');
R('POST', '/api/admin/dues/remind', async (c) => {
  const year = Number(await c.opt('dues_year'));
  const users = await c.all('SELECT * FROM users');
  const list = [];
  for (const u of users) {
    if ((await duesStatus(c, u.id, year)).status !== 'unpaid') continue;
    await notify(c, u.id, 'Nhắc hội phí ' + year + ': mở mục Hội phí để thanh toán bằng VietQR hoặc nộp tại chi hội.', '#dues');
    list.push({ name: u.name, phone: u.phone, email: u.email || '' });
  }
  const text = 'Kính gửi anh/chị, hội phí năm ' + year + ' của Chi hội Thủ Đức chưa được ghi nhận. Anh/chị vui lòng mở app ' + c.appUrl() + '#dues để thanh toán nhanh bằng VietQR. Trân trọng cảm ơn!';
  return { sent: list.length, list, text, message: 'Đã gửi thông báo trên app cho ' + list.length + ' hội viên. Có thể gửi thêm qua Zalo/email.' };
}, 'admin');
R('POST', '/api/admin/dues/:id', async (c, p, b) => {
  const id = Number(p.id), year = Number(await c.opt('dues_year'));
  if (!['paid', 'unpaid'].includes(b.status)) fail('Trạng thái không hợp lệ.');
  const d = await duesStatus(c, id, year);
  if (b.status === 'unpaid') await c.run('DELETE FROM dues WHERE user_id = ? AND year = ?', id, year);
  else { await c.run('INSERT OR REPLACE INTO dues (user_id, year, status, method, at) VALUES (?,?,?,?,?)', id, year, 'paid', d.method || 'confirmed', now()); await notify(c, id, 'Ban điều hành đã xác nhận hội phí ' + year + ' của bạn. Cảm ơn bạn!', '#dues'); }
  return { id, status: b.status };
}, 'admin');

async function eventRow(c, e) {
  const regs = await c.one('SELECT COUNT(*) n, SUM(checked) k FROM event_regs WHERE event_id = ?', e.id);
  const dec = await c.one('SELECT COUNT(*) n FROM event_decline WHERE event_id = ?', e.id);
  const gs = await c.one('SELECT COUNT(*) n, SUM(checked) k FROM event_guests WHERE event_id = ?', e.id);
  return { declinedN: dec ? dec.n : 0, id: e.id, title: e.title, content: e.content || '', status: e.status, image: img(e.image_id), date: e.date, end_date: e.end_date || '', time: e.time || '', place: e.place || '', fee: e.fee || '', seats: e.seats || 0, kind: e.kind, branch: 1, agenda: e.agenda || '', featured: !!e.featured, publicReg: !!e.public_reg, branchInfo: await branch(c), regd: regs.n + gs.n, checked: (regs.k || 0) + (gs.k || 0), canEdit: true };
}
R('GET', '/api/admin/events', async (c) => {
  const past = c.url.searchParams.get('past');
  const rows = await c.all(`SELECT * FROM events WHERE date ${past ? '<' : '>='} ? ORDER BY date ${past ? 'DESC' : 'ASC'} LIMIT 100`, today());
  const out = []; for (const e of rows) out.push(await eventRow(c, e)); return out;
}, 'admin');
R('GET', '/api/admin/events/:id', async (c, p) => {
  const e = await c.one('SELECT * FROM events WHERE id = ?', Number(p.id)); if (!e) fail('Không tìm thấy sự kiện.', 404);
  const row = await eventRow(c, e);
  row.regs = [];
  for (const r of await c.all('SELECT * FROM event_regs WHERE event_id = ? ORDER BY at', e.id)) {
    const u = await c.one('SELECT * FROM users WHERE id = ?', r.user_id); if (!u) continue;
    row.regs.push({ ...(await mini(c, u)), phone: u.phone || '', ticket: await ticketCode(c, e.id, u.id), checked: !!r.checked });
  }
  for (const r of row.regs) { const x = await c.one('SELECT note, at FROM event_regs WHERE event_id = ? AND user_id = ?', e.id, r.id); r.note = (x && x.note) || ''; r.at = x ? fmtDateTime(x.at) : ''; }
  row.declined = [];
  for (const d of await c.all('SELECT d.*, u.name, u.phone, u.company, u.position FROM event_decline d JOIN users u ON u.id = d.user_id WHERE d.event_id = ? ORDER BY d.at', e.id)) row.declined.push({ id: d.user_id, name: d.name, phone: d.phone, company: d.company || '', position: d.position || '', note: d.note || '', at: fmtDateTime(d.at) });
  row.pending = (await c.all('SELECT id, name, phone, company, email FROM users WHERE id NOT IN (SELECT user_id FROM event_regs WHERE event_id = ?) AND id NOT IN (SELECT user_id FROM event_decline WHERE event_id = ?) ORDER BY name', e.id, e.id)).map((u) => ({ id: u.id, name: u.name, phone: u.phone, company: u.company || '', email: u.email || '' }));
  row.guests = (await c.all('SELECT * FROM event_guests WHERE event_id = ? ORDER BY at', e.id)).map((g) => ({ id: g.id, name: g.name, phone: g.phone, email: g.email, company: g.company, checked: !!g.checked }));
  return row;
}, 'admin');
async function saveEvent(c, p, b) {
  const id = Number(p.id) || 0;
  const title = s(b.title, 200), date = String(b.date || '');
  if (title.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('Cần tên sự kiện và ngày diễn ra.');
  const v = [title, KINDS.includes(b.kind) ? b.kind : 'Sự kiện', date, /^\d{4}-\d{2}-\d{2}$/.test(b.end_date || '') ? b.end_date : '', s(b.time, 60), s(b.place, 200), s(b.fee, 120), Math.max(0, Number(b.seats) || 0), area(b.agenda, 3000), area(b.content, 20000), b.featured ? 1 : 0, b.publicReg === '0' || b.publicReg === false ? 0 : 1, b.status === 'draft' ? 'draft' : 'publish'];
  let eid = id;
  if (id) { if (!(await c.one('SELECT id FROM events WHERE id = ?', id))) fail('Không tìm thấy.', 404); await c.run('UPDATE events SET title=?, kind=?, date=?, end_date=?, time=?, place=?, fee=?, seats=?, agenda=?, content=?, featured=?, public_reg=?, status=? WHERE id = ?', ...v, id); }
  else eid = (await c.run('INSERT INTO events (title, kind, date, end_date, time, place, fee, seats, agenda, content, featured, public_reg, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ...v, now())).meta.last_row_id;
  if (b.image && typeof b.image !== 'string') {
    const fid = await saveFile(c, b.image, c.user.id);
    const old = await c.one('SELECT image_id FROM events WHERE id = ?', eid);
    await c.run('UPDATE events SET image_id = ? WHERE id = ?', fid, eid);
    if (old && old.image_id) await delFile(c, old.image_id);
  }
  if (b.featured) await c.run('UPDATE events SET featured = 0 WHERE id != ?', eid);
  if (b.announce && b.status !== 'draft') {
    const ev = await c.one('SELECT * FROM events WHERE id = ?', eid);
    const when = ev.date.split('-').reverse().join('/') + (ev.time ? ', ' + ev.time : '');
    const body = 'Kính mời anh/chị tham dự **' + ev.title + '**.\n\nThời gian: ' + when + (ev.place ? '\nĐịa điểm: ' + ev.place : '') + (ev.fee ? '\nPhí: ' + ev.fee : '') + '\n\nAnh/chị vui lòng bấm Tham gia hoặc Không tham gia để Ban điều hành chuẩn bị: ' + c.appUrl() + '#event-' + eid;
    const aud = b.announce === 'board' ? 'board' : 'all';
    const r = await c.run('INSERT INTO announcements (aud, title, body, pin, by_user, at) VALUES (?,?,?,?,?,?)', aud, s('Mời tham gia: ' + ev.title, 160), body, 0, c.user.id, now());
    await c.run(`INSERT INTO ann_receipts (ann_id, user_id) SELECT ?, id FROM users ${aud === 'board' ? "WHERE role != 'member'" : ''}`, r.meta.last_row_id);
    pushTo(c, (await c.all(`SELECT id FROM users ${aud === 'board' ? "WHERE role != 'member'" : ''}`)).map((x) => x.id), { title: 'Mời tham gia: ' + ev.title, body: when + (ev.place ? ' · ' + ev.place : '') + '. Bấm để trả lời Tham gia / Không tham gia.', url: '/app/#event-' + eid, tag: 'event-' + eid, kind: 'event' });
  }
  return eventRow(c, await c.one('SELECT * FROM events WHERE id = ?', eid));
}
R('POST', '/api/admin/events', saveEvent, 'admin');
R('POST', '/api/admin/events/:id', saveEvent, 'admin');
R('DELETE', '/api/admin/events/:id', async (c, p) => {
  const e = await c.one('SELECT * FROM events WHERE id = ?', Number(p.id)); if (!e) fail('Không tìm thấy.', 404);
  await c.run('DELETE FROM event_regs WHERE event_id = ?', e.id); await c.run('DELETE FROM event_guests WHERE event_id = ?', e.id);
  await delFile(c, e.image_id); await c.run('DELETE FROM events WHERE id = ?', e.id);
  return { ok: true };
}, 'admin');
R('POST', '/api/admin/events/:id/checkin', async (c, p, b) => {
  const eid = Number(p.id);
  if (b.guest) {
    const g = await c.one('SELECT * FROM event_guests WHERE id = ? AND event_id = ?', Number(b.guest), eid); if (!g) fail('Không tìm thấy khách.');
    await c.run('UPDATE event_guests SET checked = ? WHERE id = ?', g.checked ? 0 : 1, g.id);
    return { name: g.name, checked: !g.checked };
  }
  let uid = Number(b.uid) || 0;
  const regs = await c.all('SELECT * FROM event_regs WHERE event_id = ?', eid);
  if (!uid && b.code) { const code = String(b.code).toUpperCase().replace(/[^A-Z0-9-]/g, ''); for (const r of regs) if ((await ticketCode(c, eid, r.user_id)) === code) { uid = r.user_id; break; } }
  const reg = regs.find((r) => r.user_id === uid);
  if (!reg) fail('Mã vé không đúng hoặc người này chưa đăng ký sự kiện.');
  const u = await c.one('SELECT name FROM users WHERE id = ?', uid);
  if (b.toggle) { await c.run('UPDATE event_regs SET checked = ? WHERE event_id = ? AND user_id = ?', reg.checked ? 0 : 1, eid, uid); if (!reg.checked) await addPoints(c, uid, 10, 'attend_' + eid); return { uid, name: u.name, checked: !reg.checked, again: false }; }
  if (!reg.checked) { await c.run('UPDATE event_regs SET checked = 1 WHERE event_id = ? AND user_id = ?', eid, uid); await addPoints(c, uid, 10, 'attend_' + eid); }
  return { uid, name: u.name, checked: true, again: !!reg.checked };
}, 'admin');

R('GET', '/api/admin/moderation', async (c) => {
  const out = [];
  const add = async (rows, prefix, type) => { for (const r of rows) out.push({ id: prefix + r.id, type, title: r.title, text: String(r.descr || r.content || '').slice(0, 600), cat: r.cat || '', anon: !!r.anon, author: await miniById(c, r.user_id), ago: ago(r.created_at) }); };
  await add(await c.all("SELECT * FROM trades WHERE mod = 'pending'"), 't', 'Giao thương');
  await add(await c.all("SELECT * FROM helps WHERE mod = 'pending'"), 'h', 'Tương trợ');
  await add(await c.all("SELECT * FROM stories WHERE mod = 'pending'"), 's', 'Câu chuyện');
  return out;
}, 'admin');
R('POST', '/api/admin/moderation/:id', async (c, p, b) => {
  const m = String(p.id).match(/^([ths])(\d+)$/); if (!m) fail('Không hợp lệ.');
  const table = { t: 'trades', h: 'helps', s: 'stories' }[m[1]], id = Number(m[2]);
  const row = await c.one(`SELECT * FROM ${table} WHERE id = ?`, id); if (!row) fail('Không tìm thấy.', 404);
  if (b.action === 'approve') {
    await c.run(`UPDATE ${table} SET mod = 'publish' WHERE id = ?`, id);
    if (table === 'stories') { await addPoints(c, row.user_id, 30, 'story_' + id); await notify(c, row.user_id, 'Câu chuyện “' + row.title + '” đã được duyệt. +30 điểm kết nối.', '#story-' + id); }
    else await notify(c, row.user_id, 'Tin “' + row.title + '” đã được duyệt và hiển thị trên app.', table === 'trades' ? '#trade' : '#help');
    return { ok: true, message: 'Đã duyệt và hiển thị trên app.' };
  }
  await c.run(`DELETE FROM ${table} WHERE id = ?`, id);
  await notify(c, row.user_id, 'Bài “' + row.title + '” chưa được duyệt' + (b.reason ? ': ' + s(b.reason, 200) : '.'), '#hv');
  return { ok: true, message: 'Đã từ chối và báo cho người đăng.' };
}, 'admin');

const SETTING_KEYS = Object.keys(DEFAULTS);
R('GET', '/api/admin/settings', async (c) => ({ settings: { ...(await c.settings()), vapid_private: undefined }, branches: [await branch(c)], appUrl: c.appUrl() }), 'admin');
R('POST', '/api/admin/settings', async (c, p, b) => {
  const stmts = [];
  for (const k of SETTING_KEYS) {
    if (b[k] === undefined) continue;
    let v = b[k];
    if (k === 'primary_color') v = /^#[0-9a-f]{6}$/i.test(v) ? v : DEFAULTS.primary_color;
    else if (['dues_year', 'dues_amount', 'link_hours'].includes(k)) v = String(Math.max(0, parseInt(String(v).replace(/\D/g, ''), 10) || 0));
    else if (k.startsWith('moderate_')) v = v && v !== '0' ? '1' : '0';
    else if (k === 'benefits') v = typeof v === 'string' ? v : JSON.stringify(v);
    else v = area(v, 8000);
    stmts.push(c.q('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)', k, v));
  }
  if (stmts.length) await c.db.batch(stmts);
  c._settings = null;
  return { settings: await c.settings(), branches: [await branch(c)], appUrl: c.appUrl() };
}, 'admin');
R('POST', '/api/admin/hero', async (c, p, b) => {
  const fid = await saveFile(c, b.file, c.user.id); if (!fid) fail('Chưa chọn ảnh.');
  const old = await c.opt('hero_image');
  await c.run('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)', 'hero_image', img(fid));
  const m = String(old || '').match(/\/api\/img\/(\d+)/); if (m) await delFile(c, Number(m[1]));
  return { hero_image: img(fid) };
}, 'admin');

/* Generic content CRUD: posts, board, partners, clubs */
function videoUrl(v) {
  v = s(v, 500);
  if (!v) return '';
  let u; try { u = new URL(v); } catch (e) { fail('Link video không hợp lệ.'); }
  const h = u.hostname.replace(/^www\.|^m\./, '');
  if (!['youtube.com', 'youtu.be', 'facebook.com', 'fb.watch', 'tiktok.com', 'vimeo.com'].includes(h) || u.protocol !== 'https:') fail('Chỉ nhận link video YouTube, Facebook, TikTok hoặc Vimeo.');
  return u.toString();
}
const CONTENT = {
  posts: { table: 'posts', fields: { video: videoUrl, type: (v) => (['activity', 'video'].includes(v) ? v : 'news'), title: (v) => s(v, 200), excerpt: (v) => area(v, 400), content: (v) => area(v, 30000), date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : today()), status: (v) => (v === 'draft' ? 'draft' : 'publish') }, image: 'image_id', order: 'date DESC, id DESC', required: 'title' },
  board: { table: 'board', fields: { name: (v) => s(v, 80), title: (v) => s(v, 120), company: (v) => s(v, 160), grp: (v) => (['chair', 'vice', 'member', 'secretary'].includes(v) ? v : 'member'), ord: (v) => Number(v) || 99 }, image: 'photo_id', order: 'ord, id', required: 'name' },
  partners: { table: 'partners', fields: { name: (v) => s(v, 120), url: (v) => (/^https?:\/\//.test(v || '') ? s(v, 300) : ''), tier: (v) => s(v, 60) || 'Đối tác', ord: (v) => Number(v) || 99 }, image: 'logo_id', order: 'ord, id', required: 'name' },
  clubs: { table: 'clubs', fields: { name: (v) => s(v, 120), chair: (v) => s(v, 120), description: (v) => area(v, 2000), schedule: (v) => s(v, 200), ord: (v) => Number(v) || 99 }, image: 'image_id', order: 'ord, id', required: 'name' },
};
R('GET', '/api/admin/content/:kind', async (c, p) => {
  const d = CONTENT[p.kind]; if (!d) fail('Không hợp lệ.', 404);
  const rows = await c.all(`SELECT * FROM ${d.table} ORDER BY ${d.order} LIMIT 300`);
  return rows.map((r) => { const o = { ...r, image: img(r[d.image]) }; if (p.kind === 'posts') { try { o.gallery = JSON.parse(r.gallery || '[]').map((g) => ({ id: g, url: img(g) })); } catch (e) { o.gallery = []; } } return o; });
}, 'admin');
async function saveContent(c, p, b) {
  const d = CONTENT[p.kind]; if (!d) fail('Không hợp lệ.', 404);
  const id = Number(p.id) || 0;
  const vals = {}; for (const k in d.fields) if (b[k] !== undefined || !id) vals[k] = d.fields[k](b[k]);
  if (!id && !vals[d.required]) fail('Cần nhập ' + (d.required === 'title' ? 'tiêu đề' : 'tên') + '.');
  let rid = id;
  if (id) { const keys = Object.keys(vals); if (keys.length) await c.run(`UPDATE ${d.table} SET ${keys.map((k) => k + ' = ?').join(', ')} WHERE id = ?`, ...keys.map((k) => vals[k]), id); }
  else { if (d.table === 'posts') vals.created_at = now(); const keys = Object.keys(vals); rid = (await c.run(`INSERT INTO ${d.table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, ...keys.map((k) => vals[k]))).meta.last_row_id; }
  if (b.image && typeof b.image !== 'string') {
    const fid = await saveFile(c, b.image, c.user.id);
    const old = await c.one(`SELECT ${d.image} x FROM ${d.table} WHERE id = ?`, rid);
    await c.run(`UPDATE ${d.table} SET ${d.image} = ? WHERE id = ?`, fid, rid);
    if (old && old.x) await delFile(c, old.x);
  }
  if (b.removeImage) { const old = await c.one(`SELECT ${d.image} x FROM ${d.table} WHERE id = ?`, rid); await c.run(`UPDATE ${d.table} SET ${d.image} = NULL WHERE id = ?`, rid); if (old && old.x) await delFile(c, old.x); }
  if (p.kind === 'posts') {
    const row = await c.one('SELECT gallery FROM posts WHERE id = ?', rid);
    let g = []; try { g = JSON.parse(row.gallery || '[]'); } catch (e) { g = []; }
    if (b.removeGallery) { const rm = String(b.removeGallery).split(',').map(Number); for (const x of rm) await delFile(c, x); g = g.filter((x) => !rm.includes(x)); }
    const files = Array.isArray(b.gallery) ? b.gallery : b.gallery ? [b.gallery] : [];
    for (const f of files.slice(0, 20)) if (typeof f !== 'string') g.push(await saveFile(c, f, c.user.id));
    await c.run('UPDATE posts SET gallery = ? WHERE id = ?', JSON.stringify(g.slice(0, 60)), rid);
  }
  const r = await c.one(`SELECT * FROM ${d.table} WHERE id = ?`, rid);
  return { ...r, image: img(r[d.image]) };
}
R('POST', '/api/admin/content/:kind', saveContent, 'admin');
R('POST', '/api/admin/content/:kind/:id', saveContent, 'admin');
R('DELETE', '/api/admin/content/:kind/:id', async (c, p) => {
  const d = CONTENT[p.kind]; if (!d) fail('Không hợp lệ.', 404);
  const r = await c.one(`SELECT * FROM ${d.table} WHERE id = ?`, Number(p.id)); if (!r) fail('Không tìm thấy.', 404);
  await delFile(c, r[d.image]);
  if (p.kind === 'posts') { try { for (const g of JSON.parse(r.gallery || '[]')) await delFile(c, g); } catch (e) { /* ignore */ } }
  if (p.kind === 'clubs') await c.run('DELETE FROM club_members WHERE club_id = ?', r.id);
  await c.run(`DELETE FROM ${d.table} WHERE id = ?`, r.id);
  return { ok: true };
}, 'admin');

R('GET', '/api/admin/joins', async (c) => (await c.all('SELECT * FROM join_requests ORDER BY id DESC LIMIT 300')).map((j) => ({ ...j, ago: ago(j.at) })), 'admin');
R('POST', '/api/admin/joins/:id', async (c, p, b) => {
  const j = await c.one('SELECT * FROM join_requests WHERE id = ?', Number(p.id)); if (!j) fail('Không tìm thấy.', 404);
  if (b.action === 'delete') { await c.run('DELETE FROM join_requests WHERE id = ?', j.id); return { ok: true }; }
  if (b.action === 'contacted') { await c.run("UPDATE join_requests SET status = 'contacted' WHERE id = ?", j.id); return { ok: true }; }
  if (b.action === 'create') {
    const r = await createMember(c, { name: j.name, phone: j.phone, email: j.email, company: j.company, position: j.position, field: j.field });
    await c.run("UPDATE join_requests SET status = 'member' WHERE id = ?", j.id);
    return linkPayload(c, r.uid, r.link);
  }
  fail('Không hợp lệ.');
}, 'admin');
R('GET', '/api/admin/subscribers', async (c) => (await c.all('SELECT * FROM subscribers ORDER BY id DESC LIMIT 2000')).map((x) => ({ ...x, date: fmtDate(x.at) })), 'admin');
R('DELETE', '/api/admin/subscribers/:id', async (c, p) => { await c.run('DELETE FROM subscribers WHERE id = ?', Number(p.id)); return { ok: true }; }, 'admin');
R('GET', '/api/admin/clubmembers/:id', async (c, p) => {
  const rows = await c.all('SELECT u.* FROM club_members m JOIN users u ON u.id = m.user_id WHERE m.club_id = ? ORDER BY u.name', Number(p.id));
  const out = []; for (const u of rows) out.push({ ...(await mini(c, u)), phone: u.phone }); return out;
}, 'admin');

/* named handlers used internally */
R.handlers = {};
R.handlers.dues = async (c) => { const r = routes.find((x) => x.method === 'GET' && x.re.test('/api/dues')); return r.fn(c, {}, {}); };

/* =========================================================
 * dispatcher
 * ======================================================= */
async function readBody(req) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) { try { return await req.json(); } catch (e) { return {}; } }
  if (ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const fd = await req.formData(); const o = {};
    for (const [k, v] of fd.entries()) { if (o[k] !== undefined) { o[k] = [].concat(o[k], v); } else o[k] = v; }
    return o;
  }
  return {};
}

async function handleApi(req, env, url, ctx) {
  const c = new Ctx(req, env, url);
  c.ctx = ctx;
  try {
    if (!env.DB) fail('Chưa gắn cơ sở dữ liệu D1 (binding tên DB) cho dự án.', 500);
    await ensureSchema(env);
    // image files
    const im = url.pathname.match(/^\/api\/img\/(\d+)$/);
    if (im && req.method === 'GET') {
      const f = await c.one('SELECT mime, data FROM files WHERE id = ?', Number(im[1]));
      if (!f) return new Response('Not found', { status: 404 });
      return new Response(new Uint8Array(f.data), { headers: { 'content-type': f.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.get('x-yba') !== '1') fail('Yêu cầu không hợp lệ.', 403);
    await loadUser(c);
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re);
      if (!m) continue;
      const params = {}; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      if (r.auth === 'member' && !c.user) fail('Vui lòng đăng nhập.', 401);
      if (r.auth !== 'public' && c.user && c.user.must_change && url.pathname !== '/api/me/password') fail('Vui lòng đổi mật khẩu tạm trước khi dùng app.', 428);
      if (r.auth === 'admin' && !c.isAdmin) fail(c.user ? 'Chỉ Ban điều hành mới làm được việc này.' : 'Vui lòng đăng nhập.', c.user ? 403 : 401);
      const body = req.method === 'GET' ? {} : await readBody(req);
      const data = await r.fn(c, params, body);
      const res = J(data);
      c.cookies.forEach((ck) => res.headers.append('set-cookie', ck));
      return res;
    }
    fail('Không tìm thấy.', 404);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e && e.stack ? e.stack : e);
    const res = J({ code: 'yba_error', message: status === 500 ? 'Lỗi máy chủ, vui lòng thử lại.' : e.message }, status);
    c.cookies.forEach((ck) => res.headers.append('set-cookie', ck));
    return res;
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return handleApi(req, env, url, ctx);
    if (url.pathname === '/app' || url.pathname === '/app/') { const u = new URL(req.url); u.pathname = '/app'; const r = await env.ASSETS.fetch(new Request(u, req)); return new Response(r.body, { status: r.status, headers: r.headers }); }
    return env.ASSETS.fetch(req);
  },
};
