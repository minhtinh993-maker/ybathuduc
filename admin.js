/* YBA Connect – management screens inside the app (for Ban điều hành chi hội and administrators). */
(function () {
  'use strict';
  var T = { memQ: '', memBranch: 0, memStatus: '', duesStatus: '', duesBranch: 0, evPast: false, rows: {}, event: null, inviteRows: [] };
  function A() { return window.YBAApp; }
  function e(s) { return A().esc(s); }
  function pill(text, kind) { return '<span class="st ' + (kind || '') + '">' + e(text) + '</span>'; }
  var ACC = { active: ['Đã đổi mật khẩu', 'ok'], temp: ['Chưa đổi mật khẩu tạm', 'warn'], pending: ['Chờ kích hoạt', 'warn'], expired: ['Link hết hạn', 'bad'] };
  var ROLE = { super: 'Admin tổng', admin: 'Quản trị (BĐH)', board: 'Thành viên BĐH', member: '' };
  var ROLES = [['member', 'Hội viên', 'Nhận thông báo chung, dùng app hội viên.'], ['board', 'Thành viên BĐH', 'Nhận thêm thông báo nội bộ Ban điều hành.'], ['admin', 'Quản trị (BĐH)', 'Quản lý hội viên, hội phí, sự kiện, nội dung, gửi thông báo.']];
  var DUES = { paid: ['Đã đóng', 'ok'], claimed: ['Chờ xác nhận', 'warn'], unpaid: ['Chưa đóng', ''] };

  function head(title, sub, backTo, right) {
    return '<div class="top"><div class="row sb"><div><small>' + e(sub) + '</small><h2>' + e(title) + '</h2></div><div class="row" style="gap:8px">' + (right || '') + A().back(backTo || '#admin') + '</div></div></div>';
  }
  function openSheet(html, half) {
    closeSheet();
    document.getElementById('app').insertAdjacentHTML('beforeend', '<div class="sheet' + (half ? ' half' : '') + '" data-a="closeBg"><div role="dialog" aria-modal="true">' + html + '</div></div>');
    var f = document.querySelector('.sheet input:not([type=checkbox]):not([type=file]):not([readonly])');
    if (f) f.focus();
  }
  function closeSheet() { var s = document.querySelector('.sheet'); if (s) s.remove(); }
  function closeBtn() { return '<button type="button" class="btn ghost" data-a="close">Đóng</button>'; }
  function branchOptions(sel, withAll) {
    return (withAll ? '<option value="0">' + e(withAll) + '</option>' : '') + A().C.branches.map(function (b) { return '<option value="' + b.id + '"' + (Number(sel) === b.id ? ' selected' : '') + '>' + e(b.name) + '</option>'; }).join('');
  }
  function branchChips(action, current) {
    if (!A().C.siteAdmin) return '';
    return '<div class="hs" style="margin-bottom:10px"><span style="flex:0 0 auto;display:flex;gap:6px">' + [{ id: 0, short: 'Tất cả', color: '' }].concat(A().C.branches).map(function (b) {
      return '<button class="chip" data-a="' + action + '" data-v="' + b.id + '" aria-pressed="' + (Number(current) === b.id) + '">' + (b.color ? '<span class="cdot" style="width:12px;height:12px;background:' + e(b.color) + '"></span>' : '') + e(b.short) + '</button>';
    }).join('') + '</span></div>';
  }
  function confirmBtn(el) { if (el.dataset.sure) return true; el.dataset.sure = '1'; el.dataset.txt = el.textContent; el.textContent = 'Bấm lần nữa để xác nhận'; setTimeout(function () { if (el.isConnected) { delete el.dataset.sure; el.textContent = el.dataset.txt; } }, 4000); return false; }
  function err(x) { A().toast(x && x.message ? x.message : 'Có lỗi xảy ra.'); }

  /* ---------- overview ---------- */
  function overview() {
    A().loading('admin');
    A().api('admin/overview').then(function (o) {
      var pct = function (a, b) { return b ? Math.round(a / b * 100) : 0; };
      var tile = function (href, icon, title, sub, badge) { return '<a class="card row" href="' + href + '" style="text-decoration:none;color:inherit">' + A().ic(icon) + '<span style="flex:1"><span class="t" style="display:block">' + title + '</span><span class="m">' + sub + '</span></span>' + (badge ? '<span class="st warn">' + badge + '</span>' : '') + '</a>'; };
      var html = head('Quản trị', o.scope.name, '#home') + '<div class="pad">' +
        '<div class="kpis"><div class="card"><span class="m">Hội viên</span><b>' + o.members + '</b><span class="m">' + o.active + ' đã đổi mật khẩu (' + pct(o.active, o.members) + '%)</span></div>' +
        '<div class="card"><span class="m">Hội phí ' + o.year + '</span><b>' + pct(o.paid, o.members) + '%</b><span class="m">' + o.paid + '/' + o.members + ' đã đóng</span></div>' +
        '<div class="card"><span class="m">Chờ xác nhận phí</span><b style="color:var(--warn)">' + o.claimed + '</b><span class="m">hội viên báo đã chuyển</span></div>' +
        '<div class="card"><span class="m">Chờ duyệt bài</span><b>' + o.pending + '</b><span class="m">' + o.events + ' sự kiện sắp tới</span></div></div>' +
        '<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn y" style="flex:1" data-a="admNewMember">+ Thêm hội viên</button><button class="btn" style="flex:1" data-a="admNewEvent">+ Tạo sự kiện</button></div>' +
        tile('#admann', 'bell', 'Thông báo', 'Gửi tin chung hoặc nội bộ BĐH; xem ai đã nhận, đã đọc') +
        tile('#admroles', 'star', 'Phân quyền', A().C.super ? 'Cấp quyền Quản trị, Thành viên BĐH' : 'Thành viên BĐH ↔ Hội viên') +
        tile('#admmembers', 'users', 'Hội viên &amp; tài khoản', 'Tạo tài khoản, gửi link kích hoạt, nhập từ Excel') +
        tile('#admdues', 'dues', 'Hội phí', 'Xác nhận đã đóng, gửi nhắc phí', o.claimed ? o.claimed + ' chờ xác nhận' : '') +
        tile('#admevents', 'cal', 'Sự kiện &amp; check-in', 'Tạo, sửa sự kiện; danh sách đăng ký; check-in bằng mã vé') +
        tile('#admmod', 'check', 'Duyệt bài', 'Câu chuyện, tin giao thương, tương trợ', o.pending ? o.pending + ' chờ duyệt' : '') +
        (o.isAdmin ? tile('#admsettings', 'gear', 'Cài đặt', 'Thông tin Chi hội, hội phí, tài khoản VietQR') : '') +
        (o.wpAdmin ? '<p class="m" style="text-align:center;margin:14px 0">Cần chức năng nâng cao? <a href="' + A().url(o.wpAdmin) + '">Mở trang quản trị WordPress</a></p>' : '') + '</div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }

  /* ---------- announcements ---------- */
  function bar(n, total, color) { var w = total ? Math.round(n / total * 100) : 0; return '<div class="bar"><i style="width:' + w + '%' + (color ? ';background:' + color : '') + '"></i></div>'; }
  function annList() {
    A().loading('admin');
    A().api('admin/ann').then(function (r) {
      var html = head('Thông báo', 'Gửi & theo dõi đã nhận, đã đọc', '#admin') + '<div class="pad">' +
        '<form class="card fld" data-form="admAnn"><div class="t">Gửi thông báo mới</div><label for="aa">Gửi tới</label><select id="aa" name="aud"><option value="all">Tất cả hội viên (' + r.counts.all + ' tài khoản)</option><option value="board">Chỉ Ban điều hành (' + r.counts.board + ' tài khoản)</option></select>' +
        '<label for="at">Tiêu đề</label><input id="at" name="title" required maxlength="160" placeholder="VD: Lịch họp Ban điều hành tháng 1"><label for="ab">Nội dung</label><textarea id="ab" name="body" rows="5" required></textarea>' +
        '<label class="check"><input type="checkbox" name="pin" value="1"> Ghim lên đầu</label><button class="btn y full big acc" style="margin-top:10px">Gửi thông báo</button>' +
        '<div class="m" style="margin-top:6px">“Đã nhận”: thông báo đã về app của người đó (khi họ mở app). “Đã đọc”: họ đã bấm mở thông báo.</div></form>' +
        '<div class="sec" style="margin-top:16px">Đã gửi</div>' +
        (r.items.length ? r.items.map(function (a) {
          return '<a class="card" href="#admannd-' + a.id + '" style="text-decoration:none;color:inherit"><div class="row sb" style="align-items:flex-start"><span class="t">' + e(a.title) + '</span>' + pill(a.aud === 'board' ? 'Nội bộ BĐH' : 'Chung', a.aud === 'board' ? 'warn' : 'ok') + '</div>' +
            '<div class="annst"><span class="m">Đã nhận</span>' + bar(a.delivered, a.total) + '<span>' + a.delivered + '/' + a.total + '</span><span class="m">Đã đọc</span>' + bar(a.read, a.total, 'var(--ok)') + '<span>' + a.read + '/' + a.total + '</span></div>' +
            '<div class="m">' + e(a.date) + (a.by ? ' · ' + e(a.by) : '') + ' · bấm để xem từng tài khoản</div></a>';
        }).join('') : '<p class="empty">Chưa gửi thông báo nào.</p>') + '</div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }
  function annDetail(id) {
    A().loading('admin');
    A().api('admin/ann/' + id).then(function (a) {
      T.ann = a; var f = T.annF || 'all';
      var unread = a.people.filter(function (p) { return !p.read; }), unrecv = a.people.filter(function (p) { return !p.delivered; });
      var list = f === 'unread' ? unread : f === 'unrecv' ? unrecv : a.people;
      var html = head(a.title, (a.aud === 'board' ? 'Nội bộ BĐH' : 'Thông báo chung') + ' · ' + a.date, '#admann') + '<div class="pad">' +
        '<div class="kpis"><div class="card"><span class="m">Người nhận</span><b>' + a.total + '</b></div><div class="card"><span class="m">Đã nhận</span><b>' + a.delivered + '</b></div><div class="card"><span class="m">Đã đọc</span><b style="color:var(--ok)">' + a.read + '</b></div><div class="card"><span class="m">Chưa đọc</span><b style="color:var(--warn)">' + unread.length + '</b></div></div>' +
        '<div class="chips" style="margin-bottom:10px">' + [['all', 'Tất cả (' + a.total + ')'], ['unread', 'Chưa đọc (' + unread.length + ')'], ['unrecv', 'Chưa nhận (' + unrecv.length + ')']].map(function (x) { return '<button class="chip" data-a="admAnnF" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (unread.length ? '<button class="btn y full" style="margin-bottom:10px" data-a="admAnnRemind">Nhắc ' + unread.length + ' người chưa đọc qua Zalo / email</button>' : '') +
        '<div class="card">' + (list.length ? list.map(function (p) {
          return '<div class="prow"><span style="flex:1"><span class="t" style="display:block">' + e(p.name) + (p.role && p.role !== 'Hội viên' ? ' <span class="kind">' + e(p.role) + '</span>' : '') + '</span><span class="m">' + e(p.phone) + '</span></span><span style="text-align:right">' +
            (p.read ? pill('Đã đọc ' + p.read, 'ok') : p.delivered ? pill('Đã nhận ' + p.delivered, 'warn') : pill('Chưa nhận', 'bad')) + '</span></div>';
        }).join('') : '<p class="empty">Không có ai trong mục này.</p>') + '</div>' +
        '<button class="btn ghost full" style="margin:6px 0 14px" data-a="admAnnDel" data-id="' + a.id + '">Xoá thông báo này</button></div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }
  function remindSheet() {
    var a = T.ann, unread = a.people.filter(function (p) { return !p.read; });
    var msg = 'Chào anh/chị, Chi hội Thủ Đức có thông báo mới: “' + a.title + '”. Anh/chị mở app YBA Connect để xem: ' + A().C.app;
    T.remindMsg = msg;
    openSheet('<div class="row sb"><div class="t" style="font-size:17px">Nhắc người chưa đọc</div>' + closeBtn() + '</div><p class="m">Sao chép lời nhắn, rồi bấm Zalo hoặc Email ở từng người.</p><textarea rows="3" readonly style="width:100%">' + e(msg) + '</textarea><button class="btn y full" style="margin:8px 0" data-a="admCopyRemind">Sao chép lời nhắn</button>' +
      unread.map(function (p) { return '<div class="prow"><span style="flex:1"><span class="t" style="display:block">' + e(p.name) + '</span><span class="m">' + e(p.phone) + '</span></span><a class="btn" target="_blank" rel="noopener" href="https://zalo.me/' + e(p.phone) + '">Zalo</a>' + (p.email ? ' <a class="btn" href="mailto:' + e(p.email) + '?subject=' + encodeURIComponent('Thông báo Chi hội Thủ Đức: ' + a.title) + '&body=' + encodeURIComponent(msg) + '">Email</a>' : '') + '</div>'; }).join(''));
  }

  /* ---------- roles ---------- */
  function roles() {
    A().loading('admin');
    A().api('admin/members').then(function (r) {
      var C = A().C, order = { super: 0, admin: 1, board: 2, member: 3 };
      var items = r.items.slice().sort(function (a, b) { return (order[a.role] - order[b.role]) || a.name.localeCompare(b.name, 'vi'); });
      var html = head('Phân quyền', r.total + ' tài khoản', '#admin') + '<div class="pad">' +
        '<div class="card"><div class="kv2">' + [['Admin tổng', 'Toàn quyền, cấp quyền Quản trị cho người khác.']].concat(ROLES.slice().reverse().map(function (x) { return [x[1], x[2]]; })).map(function (x) { return '<b>' + x[0] + '</b><span class="m">' + x[1] + '</span>'; }).join('') + '</div>' +
        '<p class="m" style="margin:8px 0 0">' + (C.super ? 'Chỉ anh/chị (Admin tổng) cấp hoặc thu quyền Quản trị.' : 'Quản trị đổi được Hội viên ↔ Thành viên BĐH. Quyền Quản trị do Admin tổng cấp.') + '</p></div>' +
        '<label class="search">' + A().ic('search') + '<input id="rq" data-ain="roleq" value="' + e(T.roleQ || '') + '" placeholder="Tìm tên, SĐT" aria-label="Tìm tài khoản" autocomplete="off"></label>' +
        '<div class="card">' + items.filter(function (m) { var q = (T.roleQ || '').toLowerCase(); return !q || (m.name + ' ' + m.phone).toLowerCase().indexOf(q) !== -1; }).map(function (m) {
          var locked = m.role === 'super' || m.self || (m.role === 'admin' && !C.super);
          return '<div class="prow"><span style="flex:1"><span class="t" style="display:block">' + e(m.name) + '</span><span class="m">' + e(m.phone) + (m.title ? ' · ' + e(m.title) : '') + '</span></span>' +
            (locked ? pill(m.roleName, m.role === 'super' ? 'ok' : '') : '<select data-role="' + m.id + '" aria-label="Quyền của ' + e(m.name) + '">' + ROLES.filter(function (x) { return x[0] !== 'admin' || C.super; }).map(function (x) { return '<option value="' + x[0] + '"' + (m.role === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>') + '</div>';
        }).join('') + '</div></div>';
      A().paint(html, 'admin');
      if (T.focusR) { var i = document.getElementById('rq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); T.focusR = false; }
    }).catch(A().fail);
  }

  /* ---------- members ---------- */
  function members() {
    A().loading('admin');
    return A().api(A().q('admin/members', { q: T.memQ, branch: T.memBranch, status: T.memStatus === 'staff' ? '' : T.memStatus, staff: T.memStatus === 'staff' ? 1 : '' })).then(function (r) {
      T.rows = {}; r.items.forEach(function (m) { T.rows[m.id] = m; });
      var html = head('Hội viên', r.total + ' người', '#admin') + '<div class="pad">' +
        '<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn y" style="flex:1" data-a="admNewMember">+ Thêm hội viên</button><button class="btn" style="flex:1" data-a="admImport">Nhập từ Excel</button></div>' +
        '<label class="search">' + A().ic('search') + '<input id="amq" data-ain="memq" value="' + e(T.memQ) + '" placeholder="Tên, SĐT, email, công ty, mã HV" aria-label="Tìm hội viên" autocomplete="off"></label>' +
        branchChips('admMemBranch', T.memBranch) +
        '<div class="chips" style="margin-bottom:12px">' + [['', 'Tất cả'], ['staff', 'Ban điều hành'], ['temp', 'Chưa đổi mật khẩu tạm'], ['active', 'Đã đổi mật khẩu']].map(function (x) { return '<button class="chip" data-a="admMemStatus" data-v="' + x[0] + '" aria-pressed="' + (T.memStatus === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (r.items.length ? r.items.map(function (m) {
          return '<button class="card row" data-a="admMember" data-id="' + m.id + '">' + A().av(m) + '<span style="flex:1"><span class="t" style="display:block">' + e(m.name) + (ROLE[m.role] ? ' <span class="kind">' + ROLE[m.role] + '</span>' : '') + '</span><span class="m" style="display:block">' + e([m.phone, m.branch.name].filter(Boolean).join(' · ')) + '</span><span class="row wrap" style="gap:6px;margin-top:4px">' + pill(ACC[m.account][0], ACC[m.account][1]) + pill('Phí: ' + DUES[m.dues][0], DUES[m.dues][1]) + '</span></span></button>';
        }).join('') : '<p class="empty">Không có hội viên khớp bộ lọc.</p>') + '</div>';
      A().paint(html, 'admin');
      if (T.focus) { var i = document.getElementById('amq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); T.focus = false; }
    }).catch(A().fail);
  }
  function memberForm(m) {
    var C = A().C;
    m = m || { branch: { id: C.branches[0] ? C.branches[0].id : 0 }, joined: new Date().getFullYear() };
    return '<form class="fld" data-form="admMember"' + (m.id ? ' data-id="' + m.id + '"' : '') + '><div class="row sb"><div class="t" style="font-size:17px">' + (m.id ? e(m.name) : m.role === 'admin' ? 'Tạo tài khoản quản trị' : 'Thêm hội viên') + '</div>' + closeBtn() + '</div>' +
      (m.id ? '<div class="row wrap" style="gap:6px;margin-top:6px">' + pill(ACC[m.account][0], ACC[m.account][1]) + pill(m.code) + pill(m.points + ' điểm') + '</div>' : '<p class="m" style="margin:6px 0 0">Hệ thống tạo tài khoản với mật khẩu ngẫu nhiên và tạo link để hội viên tự đặt mật khẩu. Tên đăng nhập là số điện thoại.</p>') +
      '<label for="mn">Họ tên *</label><input id="mn" name="name" required value="' + e(m.name) + '">' +
      '<label for="mp">Số điện thoại *</label><input id="mp" name="phone" inputmode="tel" value="' + e(m.phone) + '"' + (m.id ? '' : ' required') + '>' +
      '<label for="me">Email (có email thì link được gửi tự động)</label><input id="me" name="email" type="email" value="' + e(m.email) + '">' +
      (C.siteAdmin ? '<label for="mb">Chi hội</label><select id="mb" name="branch">' + branchOptions(m.branch.id) + '</select>' : '') +
      '<label for="mc">Công ty</label><input id="mc" name="company" value="' + e(m.company) + '">' +
      '<label for="mo">Chức vụ</label><input id="mo" name="position" value="' + e(m.position) + '">' +
      '<label for="mf">Ngành nghề</label><input id="mf" name="field" value="' + e(m.field) + '">' +
      '<label for="mj">Năm gia nhập Hội</label><input id="mj" name="joined" type="number" value="' + e(m.joined || '') + '">' +
      (m.id && m.role !== 'super' && !m.self && (C.super || m.role !== 'admin') ? '<label for="mr">Quyền</label><select id="mr" name="role">' + ROLES.filter(function (r) { return r[0] !== 'admin' || C.super; }).map(function (r) { return '<option value="' + r[0] + '"' + ((m.role || 'member') === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>' : '') +
      (m.id ? '<label for="mt">Chức danh trong Ban điều hành</label><input id="mt" name="title" value="' + e(m.title) + '" placeholder="VD: Phó Chủ tịch Chi hội">' : '') +
      (m.id ? (m.self || m.role === 'super' || (m.role === 'admin' && !C.super) ? '' : '<button type="button" class="btn full" style="margin-top:12px" data-a="admResetTemp" data-id="' + m.id + '">Đặt lại mật khẩu tạm (buộc đổi khi đăng nhập)</button><details style="margin-top:12px"><summary class="t" style="cursor:pointer">Đặt lại mật khẩu cho người này</summary><label for="np1">Mật khẩu mới</label><input id="np1" name="password" type="password" autocomplete="new-password"><label for="np2">Nhập lại</label><input id="np2" name="password2" type="password" autocomplete="new-password"><div class="m">Ít nhất 8 ký tự, có chữ in hoa và chữ số. Để trống nếu không đổi.</div></details>')
        : '<label>Mật khẩu</label><label class="check"><input type="radio" name="pwmode" value="link"' + (m.role === 'admin' || m.role === 'branch' ? '' : ' checked') + ' data-a="admPwMode"> Gửi link để người dùng tự đặt mật khẩu</label><label class="check"><input type="radio" name="pwmode" value="set"' + (m.role === 'admin' || m.role === 'branch' ? ' checked' : '') + ' data-a="admPwMode"> Đặt mật khẩu ngay – đăng nhập được luôn bằng số điện thoại</label>' +
          '<div id="pwbox"' + (m.role === 'admin' || m.role === 'branch' ? '' : ' hidden') + '><label for="np1">Mật khẩu</label><input id="np1" name="password" type="password" autocomplete="new-password"><label for="np2">Nhập lại mật khẩu</label><input id="np2" name="password2" type="password" autocomplete="new-password"><label class="check"><input type="checkbox" data-a="admShowPw"> Hiện mật khẩu</label><div class="m">Ít nhất 8 ký tự, có chữ in hoa và chữ số.</div></div>') +
      '<button class="btn y full big" style="margin-top:12px">' + (m.id ? 'Lưu thay đổi' : 'Tạo tài khoản') + '</button>' +
      (m.id ? '<button type="button" class="btn full" style="margin-top:8px" data-a="admLink" data-id="' + m.id + '">' + (m.account === 'active' ? 'Gửi link đặt lại mật khẩu' : 'Gửi lại link kích hoạt') + '</button><a class="btn ghost full" style="margin-top:8px" href="#member-' + m.id + '">Xem trang cá nhân</a>' : '') +
      '</form>';
  }
  function inviteSheet(rows, extra) {
    T.inviteRows = rows;
    var smsSep = /iphone|ipad|ipod/i.test(navigator.userAgent) ? '&' : '?';
    var html = '<div class="row sb"><div class="t" style="font-size:17px">Gửi link cho hội viên</div><button type="button" class="btn y" data-a="close">Xong</button></div>' + (extra || '') +
      rows.map(function (r, i) {
        var ph = (r.phone || '').replace(/\D/g, '');
        return '<div class="card" style="background:var(--soft);margin-top:10px"><div class="row sb"><span class="t">' + e(r.name) + '</span>' + (r.mail ? pill('Đã gửi email', 'ok') : pill('Chưa có email', 'warn')) + '</div>' +
          '<textarea readonly rows="4" style="width:100%;margin-top:8px;font-size:14px;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--card)">' + e(r.text) + '</textarea>' +
          '<div class="row wrap" style="gap:6px;margin-top:8px"><button class="btn y" data-a="admCopy" data-i="' + i + '">Sao chép tin nhắn</button>' +
          (ph ? '<a class="btn" href="https://zalo.me/' + e(ph) + '" target="_blank" rel="noopener">Mở Zalo</a><a class="btn" href="sms:' + e(ph) + smsSep + 'body=' + encodeURIComponent(r.text) + '">Gửi SMS</a>' : '') + '</div></div>';
      }).join('') +
      (rows.length > 1 ? '<button class="btn ghost full" style="margin-top:10px" data-a="admCopyAll">Sao chép tất cả tin nhắn</button>' : '') +
      '<p class="m">Mẹo: bấm “Sao chép tin nhắn” rồi “Mở Zalo”, dán vào khung chat là xong. Link chỉ dùng một lần.</p>';
    openSheet(html);
  }
  function loginSheet(r) {
    T.inviteRows = [r];
    openSheet('<div class="row sb"><div class="t" style="font-size:17px">Đã tạo tài khoản</div><button type="button" class="btn y" data-a="close">Xong</button></div>' +
      '<div class="card" style="background:var(--soft);margin-top:10px"><div class="t">' + e(r.name) + '</div><div class="m">' + e(r.role) + '</div>' +
      '<div class="kv" style="margin-top:10px"><span>Đăng nhập tại</span><span style="word-break:break-all">' + e(A().C.app) + '</span><span>Tên đăng nhập</span><span><b>' + e(r.login) + '</b></span><span>Mật khẩu</span><span>Mật khẩu bạn vừa đặt</span></div></div>' +
      '<div class="row wrap" style="gap:6px;margin-top:10px"><button class="btn y" data-a="admCopy" data-i="0">Sao chép thông tin đăng nhập</button>' + (r.phone ? '<a class="btn" href="https://zalo.me/' + e(String(r.phone).replace(/\D/g, '')) + '" target="_blank" rel="noopener">Mở Zalo</a>' : '') + '</div>' +
      '<p class="m">Tin nhắn sao chép không chứa mật khẩu. Hãy báo mật khẩu riêng; người dùng nên tự đổi sau lần đăng nhập đầu.</p>');
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(function () { A().toast('Đã sao chép. Dán vào Zalo/SMS để gửi.'); }, function () { fallbackCopy(text); }); }
    else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); A().toast('Đã sao chép.'); } catch (x) { A().toast('Hãy chọn và sao chép thủ công.'); }
    t.remove();
  }

  /* ---------- dues ---------- */
  function dues() {
    A().loading('admin');
    A().api(A().q('admin/dues', { status: T.duesStatus, branch: T.duesBranch })).then(function (r) {
      var html = head('Hội phí ' + r.year, A().money(r.amount) + ' / hội viên', '#admin') + '<div class="pad">';
      html += '<div class="card"><div class="sec">Tiến độ theo chi hội</div>' + r.summary.map(function (s) {
        var p = s.total ? Math.round(s.paid / s.total * 100) : 0;
        return '<div style="padding:6px 0"><div class="row sb"><span class="row" style="gap:6px"><span class="cdot" style="width:12px;height:12px;background:' + e(s.branch.color) + '"></span>' + e(s.branch.name) + '</span><span class="m">' + s.paid + '/' + s.total + (s.claimed ? ' · ' + s.claimed + ' chờ' : '') + '</span></div><div class="prog"><i style="width:' + p + '%"></i></div></div>';
      }).join('') + '</div>';
      html += branchChips('admDuesBranch', T.duesBranch);
      html += '<div class="chips" style="margin-bottom:10px">' + [['', 'Tất cả'], ['claimed', 'Chờ xác nhận'], ['unpaid', 'Chưa đóng'], ['paid', 'Đã đóng']].map(function (x) { return '<button class="chip" data-a="admDuesStatus" data-v="' + x[0] + '" aria-pressed="' + (T.duesStatus === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
      html += '<button class="btn full" style="margin-bottom:12px" data-a="admRemind">Gửi nhắc phí cho người chưa đóng</button>';
      html += r.items.length ? r.items.map(function (m) {
        return '<div class="card"><div class="row">' + A().av(m, 40) + '<span style="flex:1"><span class="t" style="display:block">' + e(m.name) + '</span><span class="m">' + e(m.branch.name) + ' · ND: ' + e(m.info) + '</span></span></div>' +
          '<div class="row sb" style="margin-top:8px;gap:8px"><span class="row wrap" style="gap:6px">' + pill(DUES[m.status][0], DUES[m.status][1]) + (m.method === 'cash' ? pill('Tiền mặt') : m.method === 'qr' ? pill('Chuyển khoản') : '') + (m.at ? '<span class="m">' + e(m.at) + '</span>' : '') + '</span>' +
          (m.status === 'paid' ? '<button class="btn ghost" data-a="admDues" data-id="' + m.id + '" data-v="unpaid">Huỷ</button>' : '<button class="btn y" data-a="admDues" data-id="' + m.id + '" data-v="paid">Xác nhận đã đóng</button>') + '</div></div>';
      }).join('') : '<p class="empty">Không có hội viên ở mục này.</p>';
      html += '<p class="m" style="padding:0 4px 16px">Đối chiếu sao kê ngân hàng theo nội dung chuyển khoản (ND) có mã hội viên trước khi bấm xác nhận.</p>';
      A().paint(html + '</div>', 'admin');
    }).catch(A().fail);
  }

  /* ---------- events ---------- */
  function events() {
    A().loading('admin');
    A().api(A().q('admin/events', { past: T.evPast ? 1 : '' })).then(function (list) {
      var html = head('Sự kiện', T.evPast ? 'Đã diễn ra' : 'Sắp tới', '#admin') + '<div class="pad">' +
        '<button class="btn y full big" style="margin-bottom:10px" data-a="admNewEvent">+ Tạo sự kiện / chương trình</button>' +
        '<div class="chips" style="margin-bottom:12px"><button class="chip" data-a="admEvPast" data-v="" aria-pressed="' + !T.evPast + '">Sắp tới</button><button class="chip" data-a="admEvPast" data-v="1" aria-pressed="' + T.evPast + '">Đã diễn ra</button></div>' +
        (list.length ? list.map(function (ev) {
          var d = (ev.date || '').split('-');
          return '<a class="card evc" href="#admevent-' + ev.id + '"><span class="date" style="background:' + e(ev.branchInfo.color) + '"><span style="font-size:12px">Th' + e(d[1]) + '</span><b>' + e(d[2]) + '</b></span><span style="flex:1"><span class="row wrap" style="gap:6px;margin-bottom:4px"><span class="kind">' + e(ev.kind || 'Sự kiện') + '</span>' + (ev.status !== 'publish' ? pill('Bản nháp', 'warn') : '') + (ev.featured ? pill('Nổi bật', 'ok') : '') + '</span><span class="t" style="display:block">' + e(ev.title) + '</span><span class="m">' + e(ev.branchInfo.name) + ' · ' + ev.regd + (ev.seats ? '/' + ev.seats : '') + ' đăng ký · ' + ev.checked + ' đã check-in</span></span></a>';
        }).join('') : '<p class="empty">Chưa có sự kiện.</p>') + '</div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }
  function eventDetail(id) {
    A().loading('admin');
    A().api('admin/events/' + id).then(function (ev) {
      T.event = ev;
      var html = head(ev.title, (ev.date || '').split('-').reverse().join('/') + ' · ' + ev.branchInfo.name, '#admevents') + '<div class="pad">' +
        '<div class="row wrap" style="gap:8px;margin-bottom:10px">' + (ev.canEdit ? '<button class="btn y" data-a="admEditEvent">Sửa</button>' : '') + '<a class="btn" href="#event-' + ev.id + '">Xem trên app</a>' + (ev.regs.length ? '<button class="btn" data-a="admExport">Tải danh sách (CSV)</button>' : '') + (ev.canEdit ? '<button class="btn ghost" data-a="admDelEvent">Xoá</button>' : '') + '</div>' +
        '<form class="card fld" data-form="admCheckin" data-id="' + ev.id + '"><div class="sec">Check-in</div><div class="m">Nhập mã vé trên app của hội viên (ví dụ E12-AB34CD), hoặc bấm vào tên bên dưới.</div><div class="row" style="gap:8px;margin-top:8px"><input name="code" placeholder="Mã vé" autocomplete="off" style="flex:1;text-transform:uppercase"><button class="btn y">Check-in</button></div><p class="m" id="cimsg" style="margin:8px 0 0"></p></form>' +
        '<div class="card"><div class="row sb"><span class="sec" style="margin:0">Người đăng ký</span><span class="m">' + ev.regs.length + (ev.seats ? '/' + ev.seats : '') + ' · ' + ev.regs.filter(function (r) { return r.checked; }).length + ' đã đến</span></div>' +
        (ev.regs.length ? ev.regs.map(function (r) {
          return '<button class="post row" style="width:100%;border-left:0;border-right:0;border-bottom:0;background:transparent;text-align:left" data-a="admToggleIn" data-id="' + r.id + '">' + A().av(r, 36) + '<span style="flex:1"><span class="t" style="display:block;font-size:14px">' + e(r.name) + '</span><span class="m">' + e(r.phone) + ' · ' + e(r.ticket) + '</span></span>' + (r.checked ? pill('Đã đến', 'ok') : pill('Chưa đến')) + '</button>';
        }).join('') : '<p class="m">Chưa có ai đăng ký.</p>') + '</div></div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }
  function eventForm(ev) {
    var C = A().C;
    ev = ev || { kind: 'Sự kiện', branch: C.siteAdmin ? 0 : (C.branches[0] || {}).id, seats: 0, status: 'publish' };
    return '<form class="fld" data-form="admEvent"' + (ev.id ? ' data-id="' + ev.id + '"' : '') + '><div class="row sb"><div class="t" style="font-size:17px">' + (ev.id ? 'Sửa sự kiện' : 'Tạo sự kiện / chương trình') + '</div>' + closeBtn() + '</div>' +
      '<label for="et">Tên *</label><input id="et" name="title" required value="' + e(ev.title) + '" placeholder="VD: Cà phê kết nối Chi hội Thủ Đức">' +
      '<label for="ek">Loại</label><select id="ek" name="kind">' + C.kinds.map(function (k) { return '<option' + (k === ev.kind ? ' selected' : '') + '>' + e(k) + '</option>'; }).join('') + '</select>' +
      (C.siteAdmin ? '<label for="eb">Đơn vị tổ chức</label><select id="eb" name="branch">' + branchOptions(ev.branch, 'Toàn hội') + '</select>' : '') +
      '<div class="row" style="gap:8px"><span style="flex:1"><label for="ed">Ngày diễn ra *</label><input id="ed" name="date" type="date" required value="' + e(ev.date) + '"></span><span style="flex:1"><label for="ee">Đến ngày</label><input id="ee" name="end_date" type="date" value="' + e(ev.end_date) + '"></span></div>' +
      '<label for="eh">Giờ</label><input id="eh" name="time" value="' + e(ev.time) + '" placeholder="07:00–09:00">' +
      '<label for="ep">Địa điểm</label><input id="ep" name="place" value="' + e(ev.place) + '">' +
      '<div class="row" style="gap:8px"><span style="flex:2"><label for="ef">Phí tham dự</label><input id="ef" name="fee" value="' + e(ev.fee) + '" placeholder="Miễn phí cho hội viên"></span><span style="flex:1"><label for="es">Số chỗ</label><input id="es" name="seats" type="number" min="0" value="' + e(ev.seats || '') + '" placeholder="0 = không giới hạn"></span></div>' +
      '<label for="ea">Chương trình (mỗi dòng một mục)</label><textarea id="ea" name="agenda" rows="4" placeholder="07:00 Đón khách&#10;07:30 Giới thiệu 1 phút">' + e(ev.agenda) + '</textarea>' +
      '<label for="ec">Mô tả chi tiết</label><textarea id="ec" name="content" rows="4">' + e(ev.content) + '</textarea>' +
      '<label for="ei">Ảnh bìa' + (ev.image ? ' (đang có ảnh, chọn ảnh mới để thay)' : '') + '</label><input id="ei" name="image" type="file" accept="image/*">' +
      '<label class="check"><input type="checkbox" name="featured" value="1"' + (ev.featured ? ' checked' : '') + '> Ghim làm sự kiện nổi bật</label>' +
      '<label class="check"><input type="checkbox" name="draft" value="1"' + (ev.status === 'draft' ? ' checked' : '') + '> Lưu nháp (chưa hiện trên app)</label>' +
      '<button class="btn y full big" style="margin-top:12px">' + (ev.id ? 'Lưu' : 'Đăng sự kiện') + '</button></form>';
  }
  function exportCsv(ev) {
    var rows = [['STT', 'Họ tên', 'SĐT', 'Chi hội', 'Mã vé', 'Đã đến']].concat(ev.regs.map(function (r, i) { return [i + 1, r.name, r.phone, r.branch.name, r.ticket, r.checked ? 'x' : '']; }));
    var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'dang-ky-' + ev.id + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- moderation ---------- */
  function moderation() {
    A().loading('admin');
    A().api('admin/moderation').then(function (list) {
      var html = head('Duyệt bài', list.length + ' mục chờ duyệt', '#admin') + '<div class="pad">' +
        (list.length ? list.map(function (p) {
          return '<div class="card"><div class="row sb wrap" style="gap:6px"><span class="row" style="gap:6px"><span class="kind">' + e(p.type) + '</span>' + (p.cat ? pill(p.cat) : '') + (p.anon ? pill('Ẩn danh', 'warn') : '') + '</span><span class="m">' + e(p.ago) + '</span></div>' +
            '<div class="t" style="margin:8px 0 4px;font-size:16px">' + e(p.title) + '</div><div class="m" style="white-space:pre-line">' + e(p.text) + '</div>' +
            '<div class="row" style="margin-top:8px">' + A().av(p.author, 28) + '<span class="m">' + e(p.author ? p.author.name + ' · ' + p.author.branch.name : '') + '</span></div>' +
            '<div class="row" style="gap:8px;margin-top:10px"><button class="btn y" style="flex:1" data-a="admApprove" data-id="' + p.id + '">Duyệt</button><button class="btn ghost" style="flex:1" data-a="admReject" data-id="' + p.id + '">Từ chối</button></div></div>';
        }).join('') : '<p class="empty">Không có bài nào chờ duyệt.</p>') + '</div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }

  /* ---------- settings ---------- */
  function settings() {
    A().loading('admin');
    A().api('admin/settings').then(function (r) {
      var s = r.settings;
      var inp = function (k, label, type, help) { return '<label for="s-' + k + '">' + label + '</label><input id="s-' + k + '" name="' + k + '" type="' + (type || 'text') + '" value="' + e(s[k]) + '">' + (help ? '<div class="m">' + help + '</div>' : ''); };
      var chk = function (k, label) { return '<label class="check"><input type="checkbox" name="' + k + '" value="1"' + (Number(s[k]) ? ' checked' : '') + '> ' + label + '</label>'; };
      var html = head('Cài đặt', 'Chỉ quản trị viên', '#admin') + '<div class="pad">' +
        '<form class="card fld" data-form="admSettings"><div class="sec">Thông tin Hội</div>' + inp('org_name', 'Tên Hội') + inp('short_name', 'Tên ngắn') + inp('primary_color', 'Màu chủ đạo', 'color') +
        '<div class="sec" style="margin-top:16px">Hội phí</div>' + inp('dues_year', 'Năm đang thu', 'number') + inp('dues_amount', 'Mức hội phí (đồng)', 'number') +
        inp('bank_id', 'Mã ngân hàng VietQR', 'text', 'Ví dụ: vcb, tcb, mb, acb, bidv, 970436. Bỏ trống thì app không hiện mã QR.') + inp('bank_acc', 'Số tài khoản') + inp('bank_holder', 'Tên chủ tài khoản') +
        '<div class="sec" style="margin-top:16px">Tài khoản hội viên</div>' + inp('link_hours', 'Link kích hoạt hết hạn sau (giờ)', 'number') +
        '<label for="s-zt">Mẫu tin nhắn gửi link</label><textarea id="s-zt" name="zalo_template" rows="4">' + e(s.zalo_template) + '</textarea><div class="m">Dùng {name}, {branch}, {link}, {hours}.</div>' +
        '<div class="sec" style="margin-top:16px">Duyệt nội dung</div>' + chk('moderate_story', 'Duyệt câu chuyện trước khi hiển thị') + chk('moderate_trade', 'Duyệt tin giao thương') + chk('moderate_help', 'Duyệt tin tương trợ') +
        '<div class="sec" style="margin-top:16px">Giao diện</div>' + chk('front_admin', 'Quản trị ngay trong app (đăng nhập xong vào thẳng app)') + chk('app_home', 'Mở tên miền là vào thẳng app (dùng app làm trang chủ)') +
        '<button class="btn y full big" style="margin-top:14px">Lưu cài đặt</button></form>' +
        '<div class="card"><div class="sec">Chi hội &amp; màu nhận diện</div>' + r.branches.map(function (b) {
          return '<form class="row fld" data-form="admBranch" data-id="' + b.id + '" style="gap:8px;padding:6px 0"><input type="color" name="color" value="' + e(b.color) + '" aria-label="Màu" style="width:48px;height:44px;padding:2px;flex:none"><input name="name" value="' + e(b.name) + '" aria-label="Tên chi hội" style="flex:1"><button class="btn">Lưu</button></form>';
        }).join('') + '<form class="row fld" data-form="admBranch" style="gap:8px;padding:10px 0 0;border-top:1px solid var(--line);margin-top:6px"><input type="color" name="color" value="#0a5bd3" aria-label="Màu" style="width:48px;height:44px;padding:2px;flex:none"><input name="name" placeholder="Thêm chi hội mới" aria-label="Tên chi hội mới" style="flex:1"><button class="btn y">Thêm</button></form></div>' +
        '<div class="card"><div class="sec">Địa chỉ app</div><div style="word-break:break-all">' + e(r.appUrl) + '</div><button class="chip" style="margin-top:8px" data-a="admCopyUrl" data-v="' + e(r.appUrl) + '">Sao chép</button></div></div>';
      A().paint(html, 'admin');
    }).catch(A().fail);
  }

  /* ---------- wiring ---------- */
  var debounce;
  window.YBAAdmin = {
    route: function (name, id) {
      switch (name) {
        case 'admann': return annList();
        case 'admannd': return annDetail(id);
        case 'admroles': return roles();
        case 'admmembers': return members();
        case 'admdues': return dues();
        case 'admevents': return events();
        case 'admevent': return eventDetail(id);
        case 'admmod': return moderation();
        case 'admsettings': return settings();
        default: return overview();
      }
    },
    change: function (t) {
      if (t.dataset.role) { t.disabled = true; A().api('admin/members/' + t.dataset.role, { method: 'POST', body: { role: t.value } }).then(function (m) { A().toast('Đã đổi quyền ' + m.name + ' thành ' + m.roleName + '.'); roles(); }).catch(function (x) { err(x); roles(); }); return; }
      if (t.id === 'mr' && !t.form.dataset.id) {
        var set = t.value !== 'member';
        var r = t.form.querySelector('[name=pwmode][value=' + (set ? 'set' : 'link') + ']'); if (r) r.checked = true;
        var box = document.getElementById('pwbox'); if (box) box.hidden = !set;
      }
    },
    input: function (t) {
      if (t.dataset.ain === 'roleq') { clearTimeout(debounce); T.roleQ = t.value; debounce = setTimeout(function () { T.focusR = true; roles(); }, 300); return; }
      if (t.dataset.ain === 'memq') { clearTimeout(debounce); T.memQ = t.value; debounce = setTimeout(function () { T.focus = true; members(); }, 350); }
    },
    click: function (a, el) {
      var id = el.dataset.id, v = el.dataset.v;
      switch (a) {
        case 'admNewMember': openSheet(memberForm()); break;
        case 'admAnnF': T.annF = v; annDetail(T.ann.id); break;
        case 'admAnnRemind': remindSheet(); break;
        case 'admCopyRemind': copy(T.remindMsg); break;
        case 'admAnnDel': if (confirmBtn(el)) A().api('admin/ann/' + id, { method: 'DELETE' }).then(function () { A().toast('Đã xoá thông báo.'); location.hash = 'admann'; }).catch(err); break;
        case 'admResetTemp': if (confirmBtn(el)) A().api('admin/members/' + id, { method: 'POST', body: { resetTemp: 1 } }).then(function (m) { closeSheet(); A().toast('Đã đặt lại mật khẩu tạm cho ' + m.name + '. Báo họ đăng nhập bằng mật khẩu tạm và đổi mật khẩu mới.'); members(); }).catch(err); break;
        case 'admPwMode': var box = document.getElementById('pwbox'); if (box) box.hidden = el.value !== 'set'; break;
        case 'admShowPw': ['np1', 'np2'].forEach(function (x) { var i = document.getElementById(x); if (i) i.type = el.checked ? 'text' : 'password'; }); break;
        case 'admNewAdmin': openSheet(memberForm({ branch: { id: (A().C.branches[0] || {}).id }, joined: new Date().getFullYear(), role: 'admin' })); break;
        case 'admMember': openSheet(memberForm(T.rows[id])); break;
        case 'admImport':
          openSheet('<form class="fld" data-form="admImport"><div class="row sb"><div class="t" style="font-size:17px">Nhập hội viên từ Excel</div>' + closeBtn() + '</div><p class="m">Trong Excel chọn <b>Lưu thành → CSV UTF-8</b>. Dòng đầu là tiêu đề, các cột theo thứ tự:<br><code>ho_ten, so_dien_thoai, email, chi_hoi, cong_ty, chuc_vu, nganh_nghe, nam_gia_nhap</code></p><label for="if">File CSV</label><input id="if" name="file" type="file" accept=".csv,text/csv" required><label class="check"><input type="checkbox" name="send" value="1" checked> Tự gửi email link cho người có email</label><button class="btn y full big" style="margin-top:12px">Nhập danh sách</button><button type="button" class="btn ghost full" style="margin-top:8px" data-a="admSample">Tải file mẫu</button></form>');
          break;
        case 'admSample':
          var csv = '﻿ho_ten,so_dien_thoai,email,chi_hoi,cong_ty,chuc_vu,nganh_nghe,nam_gia_nhap\r\nNguyễn Văn A,0903000111,a@congty.vn,Thủ Đức,Công ty A,Giám đốc,Cơ khí,2022\r\n';
          var l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); l.download = 'mau-hoi-vien.csv'; document.body.appendChild(l); l.click(); l.remove(); break;
        case 'admLink':
          el.disabled = true;
          A().api('admin/members/' + id + '/link', { method: 'POST' }).then(function (r) { inviteSheet([r]); }).catch(function (x) { el.disabled = false; err(x); }); break;
        case 'admCopy': copy(T.inviteRows[Number(el.dataset.i)].text); break;
        case 'admCopyAll': copy(T.inviteRows.map(function (r) { return r.text; }).join('\n\n')); break;
        case 'admCopyUrl': copy(v); break;
        case 'admMemBranch': T.memBranch = Number(v); members(); break;
        case 'admMemStatus': T.memStatus = v; members(); break;
        case 'admDuesStatus': T.duesStatus = v; dues(); break;
        case 'admDuesBranch': T.duesBranch = Number(v); dues(); break;
        case 'admDues':
          el.disabled = true;
          A().api('admin/dues/' + id, { method: 'POST', body: { status: v } }).then(function () { A().toast(v === 'paid' ? 'Đã xác nhận. Hội viên nhận được thông báo.' : 'Đã huỷ xác nhận.'); dues(); }).catch(function (x) { el.disabled = false; err(x); }); break;
        case 'admRemind':
          openSheet('<div class="row sb"><div class="t" style="font-size:17px">Gửi nhắc hội phí?</div>' + closeBtn() + '</div><p>Mọi hội viên chưa đóng' + (T.duesBranch ? ' của chi hội đang chọn' : '') + ' sẽ nhận thông báo trên app và email (nếu có).</p><button class="btn y full big" data-a="admRemindGo">Gửi nhắc</button>', true); break;
        case 'admRemindGo':
          el.disabled = true;
          A().api('admin/dues/remind', { method: 'POST', body: { branch: T.duesBranch } }).then(function (r) { closeSheet(); A().toast(r.message); }).catch(err); break;
        case 'admNewEvent': openSheet(eventForm()); break;
        case 'admEditEvent': openSheet(eventForm(T.event)); break;
        case 'admEvPast': T.evPast = !!v; events(); break;
        case 'admExport': exportCsv(T.event); break;
        case 'admDelEvent':
          openSheet('<div class="row sb"><div class="t" style="font-size:17px">Xoá sự kiện này?</div>' + closeBtn() + '</div><p>“' + e(T.event.title) + '” sẽ vào thùng rác và không còn hiện trên app.</p><button class="btn y full big" data-a="admDelGo">Xoá sự kiện</button>', true); break;
        case 'admDelGo':
          A().api('admin/events/' + T.event.id, { method: 'DELETE' }).then(function () { closeSheet(); A().toast('Đã xoá.'); location.hash = 'admevents'; }).catch(err); break;
        case 'admToggleIn':
          A().api('admin/events/' + T.event.id + '/checkin', { method: 'POST', body: { uid: Number(id), toggle: 1 } }).then(function () { eventDetail(T.event.id); }).catch(err); break;
        case 'admApprove':
          el.disabled = true;
          A().api('admin/moderation/' + id, { method: 'POST', body: { action: 'approve' } }).then(function (r) { A().toast(r.message); moderation(); }).catch(function (x) { el.disabled = false; err(x); }); break;
        case 'admReject':
          openSheet('<form class="fld" data-form="admReject" data-id="' + id + '"><div class="row sb"><div class="t" style="font-size:17px">Từ chối bài này</div>' + closeBtn() + '</div><label for="rr">Lý do (gửi cho người đăng)</label><input id="rr" name="reason" placeholder="VD: Nội dung quảng cáo chưa phù hợp"><button class="btn y full big" style="margin-top:12px">Từ chối</button></form>', true); break;
      }
    },
    submit: function (k, f, d, done) {
      var id = f.dataset.id;
      switch (k) {
        case 'admAnn':
          d.pin = !!d.pin;
          A().api('admin/ann', { method: 'POST', body: d }).then(function (a) { A().toast('Đã gửi tới ' + a.total + ' tài khoản.'); annList(); }).catch(function (x) { err(x); done(); }); break;
        case 'admMember':
          if (!id && d.pwmode !== 'set') { delete d.password; delete d.password2; }
          A().api(id ? 'admin/members/' + id : 'admin/members', { method: 'POST', body: d }).then(function (r) {
            if (id) { closeSheet(); A().toast(d.password ? 'Đã lưu và đặt mật khẩu mới.' : 'Đã lưu.'); members(); }
            else if (r.passwordSet) { (location.hash === '#admmembers' ? members() : Promise.resolve()).then(function () { loginSheet(r); }); }
            else { (location.hash === '#admmembers' ? members() : Promise.resolve()).then(function () { inviteSheet([r], '<p class="m" style="color:var(--ok);font-weight:600">Đã tạo tài khoản cho ' + e(r.name) + '.</p>'); }); }
          }).catch(function (x) { err(x); done(); }); break;
        case 'admImport':
          var fd = new FormData(f); if (!f.send.checked) fd.delete('send');
          A().api('admin/members/import', { method: 'POST', form: fd }).then(function (r) {
            var extra = '<p><b>Đã tạo ' + r.ok + ' tài khoản.</b></p>' + (r.errors.length ? '<div class="card" style="background:var(--soft)"><div class="t">Dòng chưa nhập được</div>' + r.errors.map(function (x) { return '<div class="m">' + e(x) + '</div>'; }).join('') + '</div>' : '');
            members().then(function () { if (r.rows.length) inviteSheet(r.rows, extra); else openSheet('<div class="row sb"><div class="t" style="font-size:17px">Kết quả nhập</div>' + closeBtn() + '</div>' + extra); });
          }).catch(function (x) { err(x); done(); }); break;
        case 'admEvent':
          var ef = new FormData(f);
          ef.set('featured', f.featured.checked ? '1' : '');
          ef.set('status', f.draft.checked ? 'draft' : 'publish'); ef.delete('draft');
          if (!f.image.files.length) ef.delete('image');
          A().api(id ? 'admin/events/' + id : 'admin/events', { method: 'POST', form: ef }).then(function (r) { closeSheet(); A().toast(id ? 'Đã lưu sự kiện.' : 'Đã đăng sự kiện. Hội viên thấy ngay trên app.'); location.hash = 'admevent-' + r.id; if (id) eventDetail(r.id); }).catch(function (x) { err(x); done(); }); break;
        case 'admCheckin':
          A().api('admin/events/' + id + '/checkin', { method: 'POST', body: { code: d.code } }).then(function (r) {
            var msg = r.again ? r.name + ' đã check-in trước đó.' : 'Chào mừng ' + r.name + '! Đã check-in.';
            A().toast(msg); eventDetail(id);
          }).catch(function (x) { var m = document.getElementById('cimsg'); if (m) { m.style.color = 'var(--bad)'; m.textContent = x.message; } done(); }); break;
        case 'admReject':
          A().api('admin/moderation/' + id, { method: 'POST', body: { action: 'reject', reason: d.reason } }).then(function (r) { closeSheet(); A().toast(r.message); moderation(); }).catch(function (x) { err(x); done(); }); break;
        case 'admSettings':
          ['moderate_story', 'moderate_trade', 'moderate_help', 'front_admin', 'app_home'].forEach(function (x) { d[x] = d[x] ? 1 : 0; });
          A().api('admin/settings', { method: 'POST', body: d }).then(function () { A().toast('Đã lưu cài đặt.'); done(); }).catch(function (x) { err(x); done(); }); break;
        case 'admBranch':
          d.id = id ? Number(id) : 0;
          A().api('admin/branches', { method: 'POST', body: d }).then(function (r) { A().C.branches = r.branches.map(function (b) { return { id: b.id, name: b.name, short: b.short, color: b.color }; }); A().toast('Đã lưu chi hội.'); settings(); }).catch(function (x) { err(x); done(); }); break;
        default: done();
      }
    }
  };
})();
