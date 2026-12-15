/* YBA Connect – Chi hội Thủ Đức. Member app on Cloudflare (API at /api/). */
(function () {
  'use strict';
  var C = window.YBA || {};
  var nonce = C.nonce;
  var app = document.getElementById('app');
  var S = { trade: 'all', help: 'all', cat: '', evMonth: 'all', evKind: 'all', branch: 0, q: '', sheet: null, profile: null, cache: {} };
  var deferredInstall = null;

  /* ---------- utils ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { u = String(u || ''); return /^https?:\/\//i.test(u) || /^\/(?!\/)/.test(u) ? esc(u) : ''; }
  function money(n) { return Number(n || 0).toLocaleString('vi-VN') + ' ₫'; }
  function toast(msg) { var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 3200); }
  var I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.2.6 3.5 2.8 3.5 6"/>',
    trade: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    dues: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    hand: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4 14a1.5 1.5 0 0 1 2.4-1.8L7 13"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
    fire: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
    gift: '<rect x="3" y="8" width="18" height="5"/><path d="M5 13v8h14v-8M12 8v13M12 8C10 4 6 4 6 7s6 1 6 1 6 2 6-1-4-3-6 1"/>',
    out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'
  };
  function ic(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (I[n] || '') + '</svg>'; }
  function av(m, size) {
    if (!m) return '<span class="av" style="background:#64748b">?</span>';
    var st = 'background-color:' + esc(m.color || '#64748b') + (m.avatar ? ';background-image:url(' + url(m.avatar) + ')' : '') + (size ? ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.36) + 'px' : '');
    return '<span class="av" style="' + st + '">' + (m.avatar ? '' : esc(m.ini)) + '</span>';
  }
  function avs(list) { return '<span class="avs">' + (list || []).slice(0, 4).map(function (m) { return av(m); }).join('') + '</span>'; }
  function last(name) { var w = String(name || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
  var TRADE = { buy: 'Cần mua', sell: 'Cần bán', co: 'Hợp tác' };
  var STY = { branch: ['Theo màu chi hội', null], classic: ['Doanh nhân', '#1f3a5f'], bold: ['Năng động', '#be185d'], green: ['Xanh bền vững', '#2b7a4b'], minimal: ['Tối giản', '#334155'] };
  var COV = { grid: 'Lưới', lines: 'Sọc chéo', dots: 'Chấm bi', wave: 'Vầng sáng' };

  function api(path, opt) {
    opt = opt || {};
    var o = { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'X-YBA': '1' } };
    if (opt.form) { o.body = opt.form; }
    else if (opt.body) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opt.body); }
    return fetch(C.rest + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          if (r.status === 428) { C.mustChange = true; scrForce(); }
          var e = new Error((j && j.message) || 'Có lỗi xảy ra, vui lòng thử lại.'); e.status = r.status; throw e;
        }
        return j;
      });
    });
  }
  function q(path, params) {
    var s = Object.keys(params || {}).filter(function (k) { return params[k] !== '' && params[k] != null && params[k] !== 'all' && params[k] !== 0; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return path + (s ? '?' + s : '');
  }

  /* ---------- layout ---------- */
  var TABS = [['home', 'Trang chủ', 'home'], ['events', 'Sự kiện', 'cal'], ['chat', 'Tin nhắn', 'chat'], ['trade', 'Giao thương', 'trade'], ['help', 'Tương trợ', 'hand']];
  var DX = [['stories', 'Câu chuyện', 'book'], ['members', 'Danh bạ hội viên', 'users'], ['notices', 'Thông báo', 'bell'], ['dues', 'Hội phí', 'dues'], ['profile', 'Trang của tôi', 'me']];
  function nav(active) {
    var cur = location.hash.replace(/^#/, '').replace(/-\d+$/, '');
    var known = TABS.concat(DX).some(function (t) { return t[0] === cur; }) || /^adm/.test(cur) || /^(event|story|member)$/.test(cur);
    var link = function (t, extra) { var on = known ? (cur === t[0] || (t[0] === 'admin' && /^adm/.test(cur)) || (cur === 'event' && t[0] === 'events') || (cur === 'story' && t[0] === 'stories') || (cur === 'member' && t[0] === 'members')) : active === t[0]; return '<a href="#' + t[0] + '"' + (on ? ' aria-current="page"' : '') + (extra ? ' class="' + extra + '"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === 'chat' ? '<em class="tbadge" data-chatbadge hidden></em>' : '') + '</a>'; };
    return '<nav class="tabs" aria-label="Menu chính"><a class="brand dx" href="/"><img src="/logo.png" alt=""><span>YBA Thủ Đức<small>YBA Connect</small></span></a>' +
      TABS.map(function (t) { return link(t); }).join('') +
      '<span class="dx sep"></span>' + DX.map(function (t) { return link(t, 'dx'); }).join('') +
      (C.admin ? link(['admin', 'Quản trị', 'gear'], 'dx') : '') +
      '<a href="/" class="dx">' + ic('web') + '<span>Xem trang web</span></a>' +
      '<a href="#" class="dx out" data-a="logout">' + ic('out') + '<span>Đăng xuất</span></a></nav>';
  }
  /* Ảnh: thu nhỏ & nén trên máy trước khi tải lên (nhẹ, vẫn nét). */
  function compress(file, max, q) {
    max = max || 1600; q = q || 0.82;
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) { no(new Error('Tệp “' + (file && file.name) + '” không phải ảnh.')); return; }
      var src = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * k); h = Math.round(h * k);
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(src);
        (function go(qq) {
          cv.toBlob(function (b) {
            if (!b) { no(new Error('Không nén được ảnh.')); return; }
            if (b.size > 1400 * 1024 && qq > 0.55) { go(qq - 0.1); return; }
            var f = new File([b], String(file.name || 'anh').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
            f.w = w; f.h = h; f.before = file.size; ok(f);
          }, 'image/jpeg', qq);
        })(q);
      };
      im.onerror = function () { URL.revokeObjectURL(src); no(new Error('Không đọc được ảnh “' + file.name + '”. Hãy chọn ảnh JPG hoặc PNG.')); };
      im.src = src;
    });
  }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  /* Video: link YouTube / Facebook / TikTok / Vimeo → khung phát. */
  function embed(link) {
    var u; try { u = new URL(String(link || '').trim()); } catch (e) { return null; }
    var h = u.hostname.replace(/^www\.|^m\./, ''), id;
    if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (h === 'youtube.com') id = u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1];
    if (id) return { src: 'https://www.youtube-nocookie.com/embed/' + id, tall: /shorts/.test(u.pathname), thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg', name: 'YouTube' };
    if (h === 'facebook.com' || h === 'fb.watch') return { src: 'https://www.facebook.com/plugins/video.php?show_text=false&href=' + encodeURIComponent(u.toString()), tall: /\/reel/.test(u.pathname), name: 'Facebook' };
    var m;
    if (h === 'tiktok.com' && (m = u.pathname.match(/video\/(\d+)/))) return { src: 'https://www.tiktok.com/embed/v2/' + m[1], tall: true, name: 'TikTok' };
    if (h === 'vimeo.com' && (m = u.pathname.match(/(\d{5,})/))) return { src: 'https://player.vimeo.com/video/' + m[1], tall: false, name: 'Vimeo' };
    return null;
  }
  function videoBox(link) { var v = embed(link); if (!v) return ''; return '<div class="vid' + (v.tall ? ' tall' : '') + '"><iframe src="' + esc(v.src) + '" title="Video ' + v.name + '" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'; }
  function paint(html, tab) {
    app.classList.toggle('nonav', !(C.logged && tab !== false));
    app.innerHTML = '<div class="screen">' + html + '</div>' + (C.logged && tab !== false ? nav(tab) : '') + (S.sheet ? sheetHtml() : '');
    afterPaint();
  }
  function afterPaint() {
    if (window.YBAChat) window.YBAChat.badge();
    var box = document.getElementById('qr');
    if (box && box.dataset.code) {
      if (window.qrcode) { var qr = window.qrcode(0, 'M'); qr.addData(box.dataset.code); qr.make(); box.innerHTML = qr.createSvgTag(4, 0); }
      else { box.textContent = box.dataset.code; }
    }
    var f = app.querySelector('.sheet input:not([type=checkbox]):not([type=file]), .sheet textarea');
    if (f && S.sheetFocus) { f.focus(); S.sheetFocus = false; }
  }
  function back(href) { return '<a class="btn icon backb" href="' + href + '" data-a="back" aria-label="Quay lại">' + ic('back') + '</a>'; }
  function loading(tab) { paint('<div class="top"><h2>&nbsp;</h2></div><div class="empty">Đang tải…</div>', tab); }

  /* ---------- auth screens ---------- */
  function scrLogin(forgot) {
    paint('<div class="hero"><img class="lg" src="/logo.png" alt="Logo YBA Chi hội Thủ Đức"><h1>YBA Connect</h1><div>' + esc(C.org) + '</div></div><div class="pad">' +
      (forgot ?
        '<form class="card fld" data-form="forgot"><div class="t">Quên mật khẩu</div><p class="m" style="margin:4px 0 0">Nhập số điện thoại đăng nhập. Ban điều hành sẽ đặt lại mật khẩu tạm và báo cho anh/chị qua Zalo.</p><label for="fl">Số điện thoại</label><input id="fl" name="login" required inputmode="tel" autocomplete="username"><button class="btn y full big acc" style="margin-top:12px">Gửi yêu cầu</button><p class="err" id="ferr"></p></form><p style="text-align:center"><a href="#">Quay lại đăng nhập</a></p>' :
        '<form class="card fld" data-form="login"><div class="t">Đăng nhập</div><label for="ll">Số điện thoại</label><input id="ll" name="login" required autocomplete="username" inputmode="tel" placeholder="VD: 0903 123 456"><label for="lp">Mật khẩu</label><input id="lp" name="password" type="password" required autocomplete="current-password"><label class="check"><input type="checkbox" data-a="showLp"> Hiện mật khẩu</label><button class="btn y full big acc" style="margin-top:12px">Đăng nhập</button><p class="err" id="lerr"></p></form>' +
        '<p style="text-align:center"><a href="#forgot">Quên mật khẩu?</a></p><p class="m" style="text-align:center;padding:0 10px">Lần đầu đăng nhập, anh/chị dùng mật khẩu tạm do Ban điều hành gửi. Vào xong, app sẽ yêu cầu đặt mật khẩu mới của riêng mình.</p><p class="m" style="text-align:center"><a href="' + (nextUrl() || '/') + '">← Về trang Chi hội Thủ Đức</a></p>') +
      '</div>', false);
  }
  function nextUrl() {
    var n = new URLSearchParams(location.search).get('next') || '';
    try { if (n) sessionStorage.setItem('ybaNext', n); else n = sessionStorage.getItem('ybaNext') || ''; } catch (e) { /* ignore */ }
    return /^\/(?!\/)\S*$/.test(n) && n.indexOf('/app') !== 0 ? n : '';
  }
  function scrForce() {
    paint('<div class="top"><small>Bước bắt buộc · lần đầu đăng nhập</small><h2>Chào ' + esc(C.name) + ', hãy đặt mật khẩu mới</h2></div><div class="pad">' +
      '<div class="card"><p style="margin:0">Anh/chị đang dùng mật khẩu tạm. Để bảo vệ tài khoản, vui lòng đặt mật khẩu của riêng mình trước khi vào app.</p></div>' +
      '<form class="card fld" data-form="force"><label for="pw1">Mật khẩu mới</label><input type="password" id="pw1" name="password" autocomplete="new-password" required><label for="pw2">Nhập lại mật khẩu mới</label><input type="password" id="pw2" name="password2" autocomplete="new-password" required>' +
      '<ul class="rules"><li data-r="len">Ít nhất 8 ký tự</li><li data-r="up">Có chữ in hoa</li><li data-r="num">Có chữ số</li><li data-r="eq">Hai lần nhập khớp nhau</li></ul><button class="btn y full big acc" id="pwbtn" disabled>Lưu mật khẩu và vào app</button><p class="err" id="aerr"></p></form>' +
      '<p style="text-align:center"><a href="#" data-a="logout">Đăng xuất</a></p></div>', false);
  }
  function scrActivate() {
    paint('<div class="top"><small>Kích hoạt tài khoản</small><h2>Đang kiểm tra link…</h2></div>', false);
    api(q('auth/token', { uid: C.act.uid, token: C.act.token })).then(function (r) {
      if (!r.valid) {
        paint('<div class="top"><small>Kích hoạt tài khoản</small><h2>Link không còn hiệu lực</h2></div><div class="pad"><div class="card"><p style="margin:0">Link đã được dùng hoặc đã hết hạn. Hãy nhờ Ban điều hành chi hội gửi link mới, hoặc đăng nhập nếu bạn đã đặt mật khẩu.</p></div><a class="btn y full big" href="' + esc(C.app) + '">Đến trang đăng nhập</a></div>', false);
        return;
      }
      paint('<div class="top"><small>Bước 1/2 · Kích hoạt tài khoản</small><h2>Chào ' + esc(r.name) + '</h2></div><div class="pad">' +
        '<div class="card"><div class="kv"><span>Đăng nhập</span><span>' + esc(r.login) + '</span><span>Mã HV</span><span>' + esc(r.code) + '</span><span>Chi hội</span><span>' + esc(r.branch) + '</span></div></div>' +
        '<form class="card fld" data-form="activate"><div class="t">Đặt mật khẩu của bạn</div><label for="pw1">Mật khẩu mới</label><input type="password" id="pw1" autocomplete="new-password" required><label for="pw2">Nhập lại mật khẩu</label><input type="password" id="pw2" autocomplete="new-password" required>' +
        '<ul class="rules"><li data-r="len">Ít nhất 8 ký tự</li><li data-r="up">Có chữ in hoa</li><li data-r="num">Có chữ số</li><li data-r="eq">Hai lần nhập khớp nhau</li></ul><button class="btn y full big" id="pwbtn" disabled>Kích hoạt tài khoản</button><p class="err" id="aerr"></p></form>' +
        '<p class="m" style="padding:0 4px">Không ai khác biết mật khẩu này, kể cả ban quản trị. Quên mật khẩu thì nhận lại link qua email hoặc Zalo.</p></div>', false);
    }).catch(function (e) { toast(e.message); });
  }

  /* ---------- home ---------- */
  function scrHome() {
    loading('home');
    api('home').then(function (h) {
      S.cache.home = h;
      var cards = [];
      if (h.match && h.match[0]) {
        var m = h.match[0];
        cards.push('<a class="card mini" href="#trade"><span class="kind">Cơ hội phù hợp ' + m.score + '%</span><span class="t">' + esc(m.post.title) + '</span><span class="m">' + esc(m.why) + '</span></a>');
      }
      if (h.help) {
        cards.push('<a class="card mini" href="#help"><span class="urg ' + (h.help.level === 'Gấp' ? 'hot' : '') + '">' + esc(h.help.level === 'Gấp' ? 'Cần giúp gấp' : 'Cần hỗ trợ') + '</span><span class="t">' + esc(h.help.title) + '</span><span class="m">' + h.help.count + ' hội viên đang giúp · bạn có thể là người tiếp theo</span></a>');
      }
      if (h.events && h.events[0]) {
        var e = h.events[0];
        cards.push('<a class="card mini" href="#event-' + e.id + '"><span class="kind">' + esc(e.kind) + (e.seats ? ' · còn ' + Math.max(0, e.seats - e.regd) + ' chỗ' : '') + '</span><span class="t">' + esc(e.title) + '</span><span class="m">' + esc(e.day + '/' + e.month.replace('Th', '')) + (e.going.length ? ' · ' + e.going.length + ' người quen sẽ đi' : '') + '</span></a>');
      }
      if (!h.profileDone) {
        cards.unshift('<a class="card mini" href="#design"><span class="kind">+30 điểm</span><span class="t">Hoàn thiện trang cá nhân</span><span class="m">Thêm câu giới thiệu, sản phẩm và mong muốn kết nối để hệ thống gợi ý đúng đối tác cho bạn.</span></a>');
      }
      var tier = h.tier || {};
      var pct = tier.next ? Math.min(100, Math.round(h.points / tier.next * 100)) : 100;
      var html = '<div class="top"><div class="row sb"><div><small>' + esc(C.short) + '</small><h2>Chào ' + esc(last(h.hello)) + '</h2></div><div class="row" style="gap:8px">' +
        '<a class="btn icon" href="/" aria-label="Xem trang web Chi hội" title="Xem trang web Chi hội">' + ic('web') + '</a>' +
        '<a class="btn icon bell" href="#chat" aria-label="Tin nhắn">' + ic('chat') + '<em data-chatbadge hidden></em></a>' +
        (h.manage ? '<a class="btn icon" href="#admin" aria-label="Quản trị">' + ic('gear') + '</a>' : '') + '<a class="btn icon bell" href="#notices" aria-label="Thông báo">' + ic('bell') + (h.unread ? '<em>' + h.unread + '</em>' : '') + '</a><a class="btn icon" href="#profile" aria-label="Trang của tôi" style="padding:0;overflow:hidden">' + av(h.me, 40) + '</a></div></div>' +
        (h.stories.length ? '<div class="rings">' + h.stories.map(function (s) {
          var a = s.author || {};
          return '<a class="ringb" href="#story-' + s.id + '"><span class="ring" style="background:conic-gradient(' + esc(a.branch ? a.branch.color : '#fff') + ',#fff,' + esc(a.branch ? a.branch.color : '#fff') + ')">' + av(a) + '</span><span>' + esc(last(a.name)) + '</span></a>';
        }).join('') + '</div>' : '') + '</div><div class="pad">' +
        '<a class="card row webcard" href="/">' + ic('web') + '<span style="flex:1"><span class="t" style="display:block">Trang web Chi hội Thủ Đức</span><span class="m">Xem tin tức, sự kiện, album ảnh. Bạn vẫn đang đăng nhập.</span></span><span class="go" aria-hidden="true">›</span></a>' +
        '<a class="card memcard" href="#profile"><div class="row sb"><div><div class="m">Điểm kết nối · ' + esc(h.code) + '</div><div style="font-size:26px;font-weight:700;line-height:1.2">' + h.points + ' <span class="m" style="font-size:14px">điểm · hạng ' + esc(tier.name) + '</span></div></div><span class="medal">' + ic('star') + '</span></div><div class="prog"><i style="width:' + pct + '%"></i></div><div class="m" style="margin-top:6px">' + (tier.next ? 'Còn ' + (tier.next - h.points) + ' điểm lên hạng tiếp theo · ' : '') + 'giúp đỡ +20, dự sự kiện +10, câu chuyện +30</div></a>' +
        (h.dues.status !== 'paid' ? '<div class="card row sb"><div><div style="font-size:14px;font-weight:600;color:var(--warn)">' + (h.dues.status === 'claimed' ? 'Hội phí ' + h.dues.year + ': chờ xác nhận' : 'Hội phí ' + h.dues.year + ' chưa đóng') + '</div><div class="m">Thanh toán nhanh bằng VietQR</div></div><a class="btn y" href="#dues">' + (h.dues.status === 'claimed' ? 'Xem' : 'Đóng ngay') + '</a></div>' : '') +
        (cards.length ? '<div class="h3">Hôm nay dành cho bạn</div><div class="hs">' + cards.join('') + '</div>' : '') +
        '<div class="qa"><a href="#members">' + ic('users') + 'Danh bạ</a><a href="#dues">' + ic('dues') + 'Hội phí</a><a href="#profile">' + ic('me') + 'Trang tôi</a><a href="#stories">' + ic('book') + 'Câu chuyện</a></div>' +
        (h.events.length ? '<div class="h3 row sb">Sự kiện sắp tới <a class="chip" href="#events">Xem tất cả</a></div>' + h.events.map(evRow).join('') : '') +
        (h.stories.length ? '<div class="h3 row sb">Câu chuyện mới <a class="chip" href="#stories">Xem thêm</a></div>' + storyHero(h.stories[0]) : '') +
        installCard() +
        (h.manage ? '<a class="card row admin-entry" href="#admin" style="text-decoration:none;color:inherit">' + ic('gear') + '<span style="flex:1"><span class="t" style="display:block">Quản trị</span><span class="m">Tạo tài khoản, xác nhận hội phí, sự kiện, duyệt bài</span></span></a>' : '') +
        '<button class="btn ghost full" data-a="logout" style="margin:6px 0 16px">' + ic('out') + 'Đăng xuất</button></div>';
      paint(html, 'home');
    }).catch(fail);
  }
  /* ---------- cài app & thông báo đẩy ---------- */
  var UA = navigator.userAgent || '';
  var DEV = {
    ios: /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    android: /android/i.test(UA),
    inapp: /zalo|fban|fbav|instagram|line\//i.test(UA),
    iosOther: /crios|fxios|edgios/i.test(UA),
    standalone: (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true
  };
  function bip() { return window.__bip || deferredInstall; }
  function pushOK() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function installCard() {
    if (DEV.standalone) return pushCard();
    if (!DEV.ios && !DEV.android && !bip()) return pushCard();
    return '<a class="card install row" href="#install">' + ic('phone') + '<span style="flex:1"><span class="t" style="display:block">Cài app YBA Thủ Đức lên điện thoại</span><span class="m">' + (DEV.ios ? 'iPhone: 3 bước, không cần App Store' : 'Android: một chạm là cài xong') + ' · nhận thông báo tin nhắn, cuộc gọi</span></span><span class="go">›</span></a>' + pushCard();
  }
  function pushCard() {
    if (!pushOK() || Notification.permission === 'granted' && S.pushOn !== false) return '';
    if (DEV.ios && !DEV.standalone) return '';
    if (Notification.permission === 'denied') return '<div class="card pushc off"><div class="t">Thông báo đang bị chặn</div><div class="m">Vào Cài đặt của điện thoại → Thông báo → YBA Thủ Đức (hoặc trình duyệt) để bật lại.</div></div>';
    return '<div class="card pushc">' + ic('bell') + '<span style="flex:1"><span class="t" style="display:block">Bật thông báo</span><span class="m">Báo ngay khi có tin nhắn, cuộc gọi, thư mời sự kiện, kể cả khi đang đóng app.</span></span><button class="btn y acc" data-a="pushOn">Bật</button></div>';
  }
  function enablePush(btn) {
    if (!pushOK()) { toast('Máy này chưa hỗ trợ thông báo. Trên iPhone, hãy cài app vào màn hình chính trước.'); return; }
    if (btn) btn.disabled = true;
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Anh/chị đã chặn thông báo. Vào Cài đặt điện thoại để bật lại.' : 'Chưa bật thông báo.');
      return Promise.all([navigator.serviceWorker.register('/sw.js'), api('push/key')]);
    }).then(function (r) {
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (old) {
          return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64key(r[1].key) });
        });
      });
    }).then(function (sub) {
      return api('push/sub', { method: 'POST', body: Object.assign(sub.toJSON(), { test: 1 }) });
    }).then(function () { S.pushOn = true; toast('Đã bật thông báo.'); rerender(); })
      .catch(function (x) { toast(x.message || 'Không bật được thông báo.'); if (btn) btn.disabled = false; });
  }
  function syncPush() {
    if (!pushOK() || Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (sub) api('push/sub', { method: 'POST', body: sub.toJSON() }).catch(function () {});
      else enablePush();
    }).catch(function () {});
  }
  function b64key(k) { var s = k.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var raw = atob(s), out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; }
  function scrInstall() {
    var step = function (n, title, body, art) { return '<div class="istep"><span class="inum">' + n + '</span><div style="flex:1"><div class="t">' + title + '</div><div class="m">' + body + '</div>' + (art || '') + '</div></div>'; };
    var share = '<svg viewBox="0 0 24 24" class="i ishare"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v9h14v-9h-1"/></svg>';
    var html = '<div class="top"><div class="row sb"><div><small>Không cần CH Play hay App Store</small><h2>Cài app lên điện thoại</h2></div>' + back('#home') + '</div></div><div class="pad">' +
      '<div class="card iapp"><img src="/apple-touch-icon.png" alt=""><div><div class="t" style="font-size:17px">YBA Thủ Đức</div><div class="m">App hội viên Chi hội Doanh nhân trẻ Thủ Đức</div></div></div>';
    if (DEV.standalone) html += '<div class="card ok-c">' + ic('check') + '<span>App đã được cài trên máy này. Anh/chị đang dùng app.</span></div>';
    else if (DEV.inapp) html += '<div class="card warnc"><div class="t">Đang mở trong Zalo / Facebook</div><div class="m">Trình duyệt bên trong Zalo, Facebook không cài được app. Bấm nút ⋯ ở góc trên → <b>Mở bằng trình duyệt</b> (' + (DEV.ios ? 'Safari' : 'Chrome') + '), rồi làm theo hướng dẫn.</div><button class="btn y full" style="margin-top:10px" data-a="copy" data-v="' + esc(location.origin + '/app/#install') + '">Sao chép đường link</button></div>';
    else if (DEV.ios && DEV.iosOther) html += '<div class="card warnc"><div class="t">Hãy mở bằng Safari</div><div class="m">Trên iPhone chỉ cài được app từ Safari. Sao chép link rồi dán vào Safari.</div><button class="btn y full" style="margin-top:10px" data-a="copy" data-v="' + esc(location.origin + '/app/#install') + '">Sao chép đường link</button></div>';
    else if (DEV.ios) html += '<div class="card"><div class="sec">iPhone / iPad (Safari)</div>' +
      step(1, 'Bấm nút Chia sẻ', 'Nút hình vuông có mũi tên ' + share + ' ở thanh dưới cùng (hoặc trên cùng) của Safari.') +
      step(2, 'Chọn “Thêm vào MH chính”', 'Kéo danh sách xuống một chút để thấy dòng <b>Thêm vào MH chính</b> (Add to Home Screen).') +
      step(3, 'Bấm “Thêm”', 'Biểu tượng YBA Thủ Đức xuất hiện trên màn hình chính. Mở app từ biểu tượng đó.') +
      step(4, 'Bật thông báo', 'Lần đầu mở app, bấm <b>Bật</b> ở thẻ “Bật thông báo” trên trang chủ rồi chọn <b>Cho phép</b>.') +
      '<p class="m" style="margin:8px 0 0">Cần iOS 16.4 trở lên để nhận thông báo.</p></div>';
    else if (bip()) html += '<div class="card"><div class="sec">' + (DEV.android ? 'Android' : 'Máy tính') + '</div><p class="m" style="margin:0 0 12px">Bấm nút dưới đây, rồi chọn <b>Cài đặt</b>. App sẽ có biểu tượng riêng như app thường.</p><button class="btn y acc full big" data-a="install">' + ic('phone') + 'Cài app ngay</button></div>';
    else html += '<div class="card"><div class="sec">' + (DEV.android ? 'Android (Chrome)' : 'Máy tính (Chrome, Edge)') + '</div>' +
      step(1, 'Mở menu trình duyệt', 'Bấm nút ⋮ ở góc trên bên phải của Chrome.') +
      step(2, 'Chọn “Cài đặt ứng dụng”', 'Hoặc “Thêm vào màn hình chính”.') +
      step(3, 'Bấm “Cài đặt”', 'Biểu tượng YBA Thủ Đức xuất hiện trên màn hình chính.') + '</div>';
    html += '<div class="card"><div class="sec">Sau khi cài</div><ul class="ilist"><li>Mở app bằng biểu tượng YBA Thủ Đức, không cần gõ địa chỉ web.</li><li>Bấm <b>Bật thông báo</b> để nhận báo tin nhắn, cuộc gọi, thông báo và thư mời sự kiện, kể cả khi đang đóng app.</li><li>Đăng nhập một lần, lần sau tự vào.</li></ul>' +
      (pushOK() && (DEV.standalone || !DEV.ios) && Notification.permission !== 'granted' ? '<button class="btn y acc full" data-a="pushOn" style="margin-top:6px">' + ic('bell') + 'Bật thông báo trên máy này</button>' : '') +
      (pushOK() && Notification.permission === 'granted' ? '<div class="ok-c" style="margin-top:6px">' + ic('check') + '<span>Thông báo đã bật trên máy này.</span></div>' : '') + '</div></div>';
    paint(html, 'home');
  }


  /* ---------- events ---------- */
  function evRow(e) {
    return '<a class="card evc" href="#event-' + e.id + '">' + (e.image ? '<span class="evth" style="background-image:url(' + url(e.image) + ')"><span class="date"><span style="font-size:11px">' + esc(e.month) + '</span><b>' + esc(e.day) + '</b></span></span>' : '<span class="date" style="background:' + esc(e.branch.color) + '"><span style="font-size:12px">' + esc(e.month) + '</span><b>' + esc(e.day) + '</b></span>') + '<span style="flex:1"><span class="row wrap" style="gap:6px;margin-bottom:4px"><span class="kind">' + esc(e.kind) + '</span><span class="m">' + esc(e.branch.name) + '</span></span><span class="t" style="display:block">' + esc(e.title) + '</span><span class="m" style="display:block">' + esc([e.time, e.place].filter(Boolean).join(' · ')) + '</span><span class="row" style="gap:8px;margin-top:6px">' + avs(e.going) + '<span class="m">' + e.regd + (e.seats ? '/' + e.seats : '') + ' tham gia</span>' + (e.answer === 'yes' ? '<span class="rs yes">✓ Bạn tham gia</span>' : e.answer === 'no' ? '<span class="rs no">Bạn không tham gia</span>' : (e.daysTo == null || e.daysTo >= 0 ? '<span class="rs ask">Chưa trả lời</span>' : '')) + '</span></span></a>';
  }
  function heroStyle(img, color, pattern) {
    return img ? { cls: 'has-img', st: 'background-image:url(' + url(img) + ')' } : { cls: 'cover-pat-' + (pattern || 'wave'), st: 'background-color:' + esc(color) };
  }
  function scrEvents() {
    loading('events');
    Promise.all([api('events'), api('events?past=1')]).then(function (r) {
      var list = r[0], past = r[1];
      var f = list.filter(function (e) { return e.featured; })[0] || list[0];
      var months = []; list.forEach(function (e) { if (e.ym && months.indexOf(e.ym) < 0) months.push(e.ym); });
      var kinds = []; list.forEach(function (e) { if (kinds.indexOf(e.kind) < 0) kinds.push(e.kind); });
      var shown = list.filter(function (e) {
        return (S.evMonth === 'all' || e.ym === S.evMonth) && (S.evKind === 'all' || (S.evKind === 'mine' ? e.mine : S.evKind === 'ask' ? !e.answer : e.kind === S.evKind));
      });
      var html = '<div class="top"><small>Của chi hội và toàn hội</small><h2>Sự kiện &amp; chương trình</h2></div><div class="pad">';
      if (f) {
        var hs = heroStyle(f.image, f.branch.color, 'wave');
        html += '<a class="evhero big ' + hs.cls + '" style="' + hs.st + '" href="#event-' + f.id + '"><span class="row sb"><span class="ribbon">Nổi bật</span>' + (f.daysTo != null ? '<span class="cdn">' + (f.daysTo <= 0 ? '<b>Hôm nay</b>' : '<b>' + f.daysTo + '</b> ngày nữa') + '</span>' : '') + '</span><span><span class="cd">' + esc(f.day + ' ' + f.month + ' · ' + f.branch.name) + '</span><span style="display:block;font-size:21px;font-weight:700;line-height:1.2;margin:4px 0 8px">' + esc(f.title) + '</span><span class="row">' + avs(f.going) + '<span style="font-size:13px">' + f.regd + ' người đã đăng ký' + (f.seats ? ' · còn ' + Math.max(0, f.seats - f.regd) + ' chỗ' : '') + '</span></span></span></a>';
      }
      html += '<div class="chips" style="margin:14px 0 8px">' + [['all', 'Tất cả tháng']].concat(months.map(function (m) { return [m, 'Tháng ' + Number(m.slice(5)) + '/' + m.slice(2, 4)]; })).map(function (x) { return '<button class="chip" data-a="evMonth" data-v="' + esc(x[0]) + '" aria-pressed="' + (S.evMonth === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
      html += '<div class="chips" style="margin-bottom:12px">' + [['all', 'Tất cả']].concat(kinds.map(function (k) { return [k, k]; })).concat([['ask', 'Chưa trả lời'], ['mine', 'Tôi tham gia']]).map(function (x) { return '<button class="chip" data-a="evKind" data-v="' + esc(x[0]) + '" aria-pressed="' + (S.evKind === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
      html += shown.length ? shown.map(evRow).join('') : '<p class="empty">' + (list.length ? 'Không có mục nào khớp bộ lọc.' : 'Chưa có sự kiện sắp tới. Ban điều hành sẽ đăng sớm!') + '</p>';
      if (past.length) {
        html += '<div class="h3">Đã diễn ra</div><div class="hs">' + past.map(function (e) {
          var p = heroStyle(e.image, e.branch.color, 'dots');
          return '<a class="card mini" href="#event-' + e.id + '"><span class="' + p.cls + '" style="display:block;width:100%;height:96px;border-radius:10px;background-size:cover;background-position:center;' + p.st + '"></span><span class="t">' + esc(e.title) + '</span><span class="m">' + esc(e.day + '/' + e.month.replace('Th', '')) + ' · ' + e.regd + ' người tham gia</span></a>';
        }).join('') + '</div>';
      }
      paint(html + '</div>', 'events');
    }).catch(fail);
  }
  function rsvpBox(e, left, top) {
    if (top && e.answer) return '';
    if (!top && !e.answer) return '';
    var full = left !== null && left <= 0 && e.answer !== 'yes';
    var st = e.answer === 'yes' ? '<div class="rsv-st yes">✓ Bạn đã chọn <b>Tham gia</b>. Vé QR ở bên dưới.</div>' : e.answer === 'no' ? '<div class="rsv-st no">Bạn đã chọn <b>Không tham gia</b>. Ban điều hành đã nhận được.</div>' : '<div class="sec" style="margin-bottom:4px">Anh/chị có tham gia không?</div><div class="m" style="margin-bottom:10px">Chọn để Ban điều hành biết số người và chuẩn bị chu đáo.</div>';
    return '<div class="card rsvp">' + st +
      '<div class="rsv-b"><button class="btn big ' + (e.answer === 'yes' ? 'on yes' : 'y acc') + '" data-a="rsvp" data-v="yes" data-id="' + e.id + '" aria-pressed="' + (e.answer === 'yes') + '"' + (full ? ' disabled' : '') + '>' + ic('check') + (full ? 'Hết chỗ' : 'Tham gia') + '</button>' +
      '<button class="btn big ' + (e.answer === 'no' ? 'on no' : 'ghost') + '" data-a="rsvp" data-v="no" data-id="' + e.id + '" aria-pressed="' + (e.answer === 'no') + '">Không tham gia</button></div>' +
      (e.answer ? '<form class="fld rsv-note" data-form="rsvpNote" data-id="' + e.id + '" data-v="' + e.answer + '"><label for="rn">Lời nhắn cho Ban điều hành <span class="m">(không bắt buộc)</span></label><div class="row" style="gap:8px"><input id="rn" name="note" maxlength="300" placeholder="' + (e.answer === 'no' ? 'VD: Em bận công tác, hẹn dịp sau' : 'VD: Em đi cùng 1 khách') + '"><button class="btn">Gửi</button></div></form>' : '') +
      '</div>';
  }
  function scrEvent(id) {
    loading('events');
    api('events/' + id).then(function (e) {
      var hs = heroStyle(e.image, e.branch.color, 'wave');
      var left = e.seats ? e.seats - e.regd : null;
      var html = '<div class="evhero ' + hs.cls + '" style="' + hs.st + '"><div class="row sb">' + back('#events') + '<span class="ribbon">' + esc(e.kind) + '</span></div><div><div class="cd">' + esc(e.day + ' ' + e.month + (e.daysTo > 0 ? ' · còn ' + e.daysTo + ' ngày' : '')) + '</div><h2 style="margin:4px 0 0;font-size:22px;line-height:1.2">' + esc(e.title) + '</h2><small style="color:#e6eeff">' + esc(e.branch.name) + '</small></div></div><div class="pad">';
      if (e.daysTo == null || e.daysTo >= 0) html += rsvpBox(e, left, true);
      if (e.mine) html += '<div class="ticket"><div class="t">Vé điện tử của bạn</div><div class="qrbox" id="qr" data-code="' + esc(e.ticket) + '" role="img" aria-label="Mã QR check-in"></div><div style="font-weight:700;letter-spacing:.05em">' + esc(e.ticket) + '</div><div class="m">Đưa mã này cho ban tổ chức khi check-in</div></div>';
      html += '<div class="card"><div class="kv">' + (e.time ? '<span>Thời gian</span><span>' + esc(e.time) + '</span>' : '') + '<span>Ngày</span><span>' + esc(e.date.split('-').reverse().join('/')) + (e.endDate ? ' – ' + esc(e.endDate.split('-').reverse().join('/')) : '') + '</span>' + (e.place ? '<span>Địa điểm</span><span>' + esc(e.place) + '</span>' : '') + (e.fee ? '<span>Phí</span><span>' + esc(e.fee) + '</span>' : '') + '</div>' +
        (e.seats ? '<div class="row sb" style="margin-top:10px"><span class="m">' + e.regd + '/' + e.seats + ' chỗ đã đăng ký</span>' + (left <= Math.max(5, e.seats * 0.15) ? '<span style="color:var(--warn);font-size:13px;font-weight:600">' + (left > 0 ? 'Sắp hết chỗ' : 'Hết chỗ') + '</span>' : '') + '</div><div class="prog"><i style="width:' + Math.min(100, Math.round(e.regd / e.seats * 100)) + '%"></i></div>' : '') + '</div>';
      if (e.going.length) html += '<div class="card"><div class="sec">Ai sẽ đi</div><div class="row">' + avs(e.going) + '<span class="m">' + esc(e.going.map(function (m) { return last(m.name); }).join(', ')) + (e.regd > e.going.length + (e.mine ? 1 : 0) ? ' và ' + (e.regd - e.going.length - (e.mine ? 1 : 0)) + ' hội viên khác' : '') + '</span></div></div>';
      if (e.agenda.length) html += '<div class="card"><div class="sec">' + (e.kind === 'Sự kiện' ? 'Diễn biến' : 'Nội dung chương trình') + '</div>' + e.agenda.map(function (a) { return '<div class="agi"><span class="adot"></span><span>' + esc(a) + '</span></div>'; }).join('') + '</div>';
      if (e.content && e.content.replace(/<[^>]+>/g, '').trim()) html += '<div class="card story">' + e.content + '</div>';
      if (e.daysTo == null || e.daysTo >= 0) html += rsvpBox(e, left);
      paint(html + '<div style="height:16px"></div></div>', 'events');
    }).catch(fail);
  }

  /* ---------- trade ---------- */
  function postCard(p) {
    var a = p.author || {};
    return '<div class="card"><div class="row sb wrap" style="gap:8px"><span class="row" style="gap:8px"><span class="tag ' + p.type + '">' + TRADE[p.type] + '</span>' + (p.done ? '<span class="st ok">Đã chốt nhờ YBA Connect</span>' : '') + (p.status === 'pending' ? '<span class="st warn">Chờ duyệt</span>' : '') + '</span><span class="m">' + esc(p.ago) + '</span></div>' +
      '<div class="t" style="margin:8px 0 4px;font-size:16px">' + esc(p.title) + '</div>' + (p.desc ? '<div class="m">' + esc(p.desc) + '</div>' : '') +
      (p.value || p.daysLeft != null ? '<div class="row wrap" style="gap:8px;margin-top:8px">' + (p.value ? '<span class="badge2">Giá trị: ' + esc(p.value) + '</span>' : '') + (p.daysLeft != null && !p.done ? '<span class="badge2" style="color:var(--warn)">' + (p.daysLeft > 0 ? 'Còn ' + p.daysLeft + ' ngày' : p.daysLeft === 0 ? 'Hạn hôm nay' : 'Đã quá hạn') + '</span>' : '') + '</div>' : '') +
      '<div class="row sb" style="margin-top:10px;gap:8px"><a class="chip" style="padding-left:4px;text-decoration:none;color:inherit" href="#member-' + a.id + '">' + av(a, 28) + esc(a.name || '') + '</a><span class="row" style="gap:6px"><span class="m">' + p.interest + ' quan tâm</span>' +
      (p.own ? (p.done ? '' : '<button class="btn" data-a="tradeDone" data-id="' + p.id + '">Đã chốt</button>') : (p.done ? '' : '<button class="btn ' + (p.liked ? 'ghost' : 'y') + '" data-a="interest" data-id="' + p.id + '">' + (p.liked ? 'Đã quan tâm' : 'Quan tâm') + '</button>')) + '</span></div></div>';
  }
  function scrTrade() {
    loading('trade');
    api(q('trade', { type: S.trade })).then(function (r) {
      var html = '<div class="top"><div class="row sb"><div><small>Cần mua · Cần bán · Hợp tác</small><h2>Giao thương</h2></div><button class="btn y" data-a="sheet" data-v="trade">+ Đăng tin</button></div>' +
        '<div class="statrow"><div><b>' + r.stats.doneMonth + '</b><span>thương vụ chốt tháng này</span></div><div><b>' + r.stats.open + '</b><span>cơ hội đang mở</span></div><div><b>' + r.stats.members + '</b><span>hội viên trong mạng</span></div></div></div><div class="pad">';
      if (r.matches.length) {
        html += '<div class="h3" style="margin-top:4px">Phù hợp với bạn</div><div class="hs">' + r.matches.map(function (m) {
          var a = m.post.author || {};
          return '<div class="card mini"><span class="row sb" style="width:100%"><a class="row" style="gap:8px;text-decoration:none;color:inherit" href="#member-' + a.id + '">' + av(a, 32) + '<span class="m">' + esc(a.name) + '</span></a><span class="score" style="background:conic-gradient(var(--y) ' + (m.score * 3.6) + 'deg,var(--soft) 0)"><span>' + m.score + '%</span></span></span><span class="t">' + esc(m.post.title) + '</span><span class="m">' + esc(m.why) + '</span><span class="row" style="gap:6px"><button class="btn y" data-a="coffee" data-id="' + a.id + '" data-name="' + esc(a.name) + '">' + ic('coffee') + 'Hẹn cà phê 1-1</button>' + (m.post.liked ? '' : '<button class="btn" data-a="interest" data-id="' + m.post.id + '">Quan tâm</button>') + '</span></div>';
        }).join('') + '</div>';
      } else {
        html += '<a class="card" href="#design" style="text-decoration:none;color:inherit"><div class="t">Bật gợi ý đối tác</div><div class="m">Ghi sản phẩm, thế mạnh và mong muốn kết nối trong trang cá nhân; hệ thống sẽ tự ghép cơ hội phù hợp cho bạn.</div></a>';
      }
      html += '<div class="chips" style="margin:12px 0">' + [['all', 'Tất cả'], ['buy', 'Cần mua'], ['sell', 'Cần bán'], ['co', 'Hợp tác']].map(function (x) { return '<button class="chip" data-a="tradeType" data-v="' + x[0] + '" aria-pressed="' + (S.trade === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
      html += r.items.length ? r.items.map(postCard).join('') : '<p class="empty">Chưa có tin nào. Hãy là người đầu tiên đăng nhu cầu!</p>';
      paint(html + '</div>', 'trade');
    }).catch(fail);
  }

  /* ---------- help ---------- */
  function helpCard(h) {
    var a = h.author;
    return '<div class="card"><div class="row sb wrap" style="gap:8px"><span class="kind">' + esc(h.cat || 'Khác') + '</span>' + (h.solved ? '<span class="st ok">Đã giải quyết</span>' : h.status === 'pending' ? '<span class="st warn">Chờ duyệt</span>' : '<span class="urg ' + (h.level === 'Gấp' ? 'hot' : '') + '">' + esc(h.level) + '</span>') + '</div>' +
      '<div class="t" style="margin:8px 0 4px;font-size:16px">' + esc(h.title) + '</div>' + (h.desc ? '<div class="m" style="white-space:pre-line">' + esc(h.desc) + '</div>' : '') +
      '<div class="row" style="margin-top:10px">' + (a && !h.anon ? '<a class="row" style="gap:8px;text-decoration:none;color:inherit" href="#member-' + a.id + '">' + av(a, 32) + '<span class="m">' + esc(a.name) + ' · ' + esc(h.branch.name) + ' · ' + esc(h.ago) + '</span></a>' : '<span class="av" style="width:32px;height:32px;font-size:12px;background:#64748b">?</span><span class="m">' + (h.own ? 'Bạn (đăng ẩn danh)' : 'Hội viên ẩn danh') + ' · ' + esc(h.branch.name) + ' · ' + esc(h.ago) + '</span>') + '</div>' +
      (h.solved ? '<div class="solved">' + esc(h.result) + '</div>' :
        '<div class="row sb wrap" style="margin-top:10px;gap:8px"><span class="row" style="gap:6px">' + avs(h.helpers) + '<span class="m">' + h.count + ' người đang giúp</span></span>' +
        (h.own ? '<button class="btn" data-a="sheet" data-v="solve" data-id="' + h.id + '">Đã giải quyết</button>' : '<button class="btn ' + (h.offered ? 'ghost' : 'y') + '" data-a="' + (h.offered ? 'offer' : 'sheet') + '" data-v="offer" data-id="' + h.id + '">' + (h.offered ? 'Đã nhận giúp' : 'Tôi giúp được') + '</button>') + '</div>') + '</div>';
  }
  function scrHelp() {
    loading('help');
    api(q('help', { filter: S.help })).then(function (r) {
      var html = '<div class="top"><div class="row sb"><div><small>Hội viên giúp hội viên</small><h2>Tương trợ</h2></div><button class="btn y" data-a="sheet" data-v="help">+ Nhờ giúp</button></div><div class="statrow"><div><b>' + r.stats.solvedMonth + '</b><span>vấn đề được giải quyết tháng này</span></div><div><b>' + r.items.filter(function (x) { return !x.solved; }).length + '</b><span>đang cần một bàn tay</span></div></div></div><div class="pad">';
      if (r.leaders.length) {
        html += '<div class="card"><div class="sec">Người truyền lửa</div>' + r.leaders.slice(0, 3).map(function (m, i) {
          return '<a class="row" style="padding:6px 0;text-decoration:none;color:inherit" href="#member-' + m.id + '"><span class="rank">' + (i + 1) + '</span>' + av(m, 32) + '<span style="flex:1"><span class="t" style="display:block;font-size:14px">' + esc(m.name) + '</span><span class="m">' + esc(m.branch.name) + '</span></span><b>' + m.points + ' điểm</b></a>';
        }).join('') + '</div>';
      }
      html += '<div class="chips" style="margin:12px 0">' + [['all', 'Đang cần giúp'], ['urgent', 'Gấp'], ['solved', 'Đã giải quyết']].map(function (x) { return '<button class="chip" data-a="helpFilter" data-v="' + x[0] + '" aria-pressed="' + (S.help === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
      html += r.items.length ? r.items.map(helpCard).join('') : '<p class="empty">Chưa có mục nào ở đây.</p>';
      html += '<p class="m" style="padding:0 4px 12px">Vấn đề nhạy cảm (nhân sự, tài chính, gia đình) có thể đăng ẩn danh: hội viên không thấy tên bạn, chỉ ban quản trị biết.</p>';
      paint(html + '</div>', 'help');
    }).catch(fail);
  }

  /* ---------- stories ---------- */
  function storyHero(s) {
    var a = s.author || {};
    var hs = heroStyle(s.image, a.color, 'wave');
    return '<a class="evhero big ' + hs.cls + '" style="' + hs.st + '" href="#story-' + s.id + '"><span class="ribbon">' + esc(s.cat) + '</span><span><span style="display:block;font-size:20px;font-weight:700;line-height:1.25;margin-bottom:6px">' + esc(s.title) + '</span><span style="display:block;font-size:14px;color:#eef3ff">' + esc(s.excerpt) + '</span><span class="row" style="margin-top:10px">' + av(a, 30) + '<span style="font-size:13px">' + esc(a.name) + ' · ' + s.fire + ' lượt truyền lửa</span></span></span></a>';
  }
  function scrStories() {
    loading('stories');
    api(q('stories', { cat: S.cat })).then(function (list) {
      var pub = list.filter(function (s) { return s.status === 'publish'; });
      var html = '<div class="top"><div class="row sb"><div><small>Hội viên kể chuyện hội viên</small><h2>Câu chuyện</h2></div><button class="btn y" data-a="sheet" data-v="story">+ Viết</button></div></div><div class="pad">';
      if (pub[0] && !S.cat) html += storyHero(pub[0]);
      html += '<div class="chips" style="margin:12px 0">' + [''].concat(C.storyCats).map(function (c) { return '<button class="chip" data-a="storyCat" data-v="' + esc(c) + '" aria-pressed="' + (S.cat === c) + '">' + esc(c || 'Tất cả') + '</button>'; }).join('') + '</div>';
      html += list.map(function (s) {
        var a = s.author || {};
        var hs = heroStyle(s.image, a.color, 'dots');
        return '<a class="card scard" href="#story-' + s.id + '"><span class="sthumb ' + hs.cls + '" style="' + hs.st + '"></span><span style="flex:1"><span class="row" style="gap:6px"><span class="kind">' + esc(s.cat) + '</span>' + (s.status === 'pending' ? '<span class="st warn">Chờ duyệt</span>' : '') + '</span><span class="t" style="display:block;margin:6px 0 4px">' + esc(s.title) + '</span><span class="m" style="display:block">' + esc(a.name) + ' · ' + s.read + ' phút đọc</span><span class="m" style="display:flex;gap:10px;margin-top:4px;align-items:center">' + ic('fire') + s.fire + ' ' + ic('chat') + s.cmt + '</span></span></a>';
      }).join('') || '<p class="empty">Chưa có câu chuyện ở chủ đề này.</p>';
      html += '<div class="card" style="background:var(--soft);border:1.5px dashed var(--line)"><div class="t">Bạn có câu chuyện nào muốn kể?</div><div class="m">Một thương vụ nhờ hội, một lần vấp ngã, một chuyến thiện nguyện… Mỗi câu chuyện được duyệt cộng 30 điểm kết nối.</div><button class="btn y" style="margin-top:10px" data-a="sheet" data-v="story">Viết câu chuyện</button></div>';
      paint(html + '</div>', 'stories');
    }).catch(fail);
  }
  function scrStory(id) {
    loading('stories');
    api('stories/' + id).then(function (s) {
      var a = s.author || {};
      var hs = heroStyle(s.image, a.color, 'wave');
      var html = '<div class="evhero ' + hs.cls + '" style="' + hs.st + '"><div class="row sb">' + back('#stories') + '<span class="ribbon">' + esc(s.cat) + '</span></div><h2 style="margin:0;font-size:23px;line-height:1.25">' + esc(s.title) + '</h2></div><div class="pad">' +
        '<a class="row" style="margin:4px 0 12px;text-decoration:none;color:inherit" href="#member-' + a.id + '">' + av(a, 40) + '<span style="flex:1"><span class="t" style="display:block;font-size:14px">' + esc(a.name) + '</span><span class="m">' + esc([a.company, a.branch && a.branch.name, s.read + ' phút đọc'].filter(Boolean).join(' · ')) + '</span></span></a>' +
        (s.status === 'pending' ? '<div class="card" style="background:var(--soft)">Câu chuyện đang chờ Ban Truyền thông duyệt.</div>' : '') +
        '<div class="card story">' + s.content + '</div>' +
        '<div class="row wrap" style="gap:8px;margin-bottom:10px"><button class="react" data-a="react" data-v="fire" data-id="' + s.id + '" aria-pressed="' + s.myFire + '">' + ic('fire') + 'Truyền lửa · ' + s.fire + '</button><button class="react" data-a="react" data-v="thx" data-id="' + s.id + '" aria-pressed="' + s.myThx + '">' + ic('heart') + 'Cảm ơn · ' + s.thx + '</button></div>' +
        (a.id && a.id !== C.uid ? '<a class="btn y full big" href="#member-' + a.id + '">Kết nối với ' + esc(last(a.name)) + '</a>' : '') +
        '<div class="card" style="margin-top:12px"><div class="sec">Bình luận (' + s.comments.length + ')</div>' + s.comments.map(function (c) { return '<div class="cmt">' + av(c.author, 32) + '<div><div class="t" style="font-size:14px">' + esc(c.author.name) + ' <span class="m">· ' + esc(c.ago) + '</span></div><div style="white-space:pre-line">' + esc(c.text) + '</div></div></div>'; }).join('') +
        (s.status === 'publish' ? '<form class="fld" data-form="comment" data-id="' + s.id + '"><label for="cmt">Viết bình luận</label><textarea id="cmt" name="text" rows="2" required></textarea><button class="btn y" style="margin-top:8px">Gửi</button></form>' : '') + '</div></div>';
      paint(html, 'stories');
    }).catch(fail);
  }

  /* ---------- members ---------- */
  function scrMembers() {
    var draw = function (r) {
      var html = '<div class="top"><div class="row sb"><div><small>' + r.total + ' hội viên · Chi hội Thủ Đức</small><h2>Danh bạ hội viên</h2></div>' + back('#home') + '</div></div><div class="pad">' +
        '<label class="search">' + ic('search') + '<input id="mq" value="' + esc(S.q) + '" placeholder="Tên, công ty, sản phẩm, ngành…" aria-label="Tìm hội viên" autocomplete="off"></label>' +
        (C.branches.length < 2 ? '' : '<div class="hs" style="margin-bottom:12px"><span style="flex:0 0 auto;display:flex;gap:6px">' + [{ id: 0, short: 'Tất cả', color: '' }].concat(C.branches).map(function (b) { return '<button class="chip" data-a="branch" data-v="' + b.id + '" aria-pressed="' + (S.branch === b.id) + '">' + (b.color ? '<span class="cdot" style="width:12px;height:12px;background:' + esc(b.color) + '"></span>' : '') + esc(b.short) + '</button>'; }).join('') + '</span></div>') +
        (r.items.length ? r.items.map(function (m) {
          return '<a class="card row" href="#member-' + m.id + '" style="text-decoration:none;color:inherit">' + av(m) + '<span style="flex:1"><span class="t" style="display:block">' + esc(m.name) + '</span><span class="m" style="display:block">' + esc([m.position, m.company].filter(Boolean).join(' · ')) + '</span><span class="row wrap" style="gap:6px;margin-top:4px">' + (m.fields || []).slice(0, 3).map(function (x) { return '<span class="tag ftag">' + esc(x) + '</span>'; }).join('') + '</span></span></a>';
        }).join('') : '<p class="empty">Không tìm thấy hội viên phù hợp.</p>') + '</div>';
      paint(html, 'home');
      var inp = document.getElementById('mq');
      if (S.focusSearch) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); S.focusSearch = false; }
    };
    api(q('members', { q: S.q, branch: S.branch })).then(draw).catch(fail);
  }

  /* ---------- profile wall ---------- */
  function wallHtml(p) {
    var c = p.color;
    var cv = p.coverImg ? { cls: 'has-img', st: 'background-image:url(' + url(p.coverImg) + ');background-color:' + esc(c) } : { cls: 'cover-pat-' + p.cover, st: 'background-color:' + esc(c) };
    var big = p.avatarL ? '<span class="av big" style="background-color:' + esc(c) + ';background-image:url(' + url(p.avatarL) + ')"></span>' : '<span class="av big" style="background:' + esc(c) + '">' + esc(p.ini) + '</span>';
    var phone = (p.phone || '').replace(/\D/g, '');
    var html = '<div style="--pc:' + esc(c) + ';--pc2:color-mix(in srgb,' + esc(c) + ' 13%,var(--card))">' +
      '<div class="cover ' + cv.cls + '" style="' + cv.st + '"><div class="row sb">' + back(p.me ? '#home' : '#members') + '<span class="ribbon" style="background:' + esc(p.branch.color) + '">' + esc(p.branch.name) + '</span></div><div class="wm" aria-hidden="true">' + esc(p.field) + '</div></div>' +
      '<div class="pad" style="padding-top:0"><div class="card head ' + esc(p.layout) + '">' + big +
      '<div><div class="t" style="font-size:20px">' + esc(p.name) + '</div><div class="m">' + esc([p.position, p.company].filter(Boolean).join(' · ')) + '</div></div>' +
      (p.slogan ? '<p class="slogan">“' + esc(p.slogan) + '”</p>' : '') +
      '<div class="chips">' + (p.field ? '<span class="badge">' + esc(p.field) + '</span>' : '') + (p.years ? '<span class="badge">Hội viên ' + p.years + ' năm</span>' : '') + p.badges.map(function (b) { return '<span class="badge">' + esc(b) + '</span>'; }).join('') + (p.points ? '<span class="badge">' + p.points + ' điểm kết nối</span>' : '') + '</div>' +
      (p.me ? '<div class="row" style="gap:8px;width:100%"><button class="btn pcb" style="flex:1" data-a="sheet" data-v="custom">Tuỳ biến trang</button><button class="btn" style="flex:1;border-color:var(--pc);color:var(--pc)" data-a="sheet" data-v="edit">Sửa thông tin</button></div>'
        : '<div class="pacts"><a class="btn pcb" href="#chat-' + p.id + '">' + ic('chat') + 'Nhắn tin</a><button class="btn pcb" data-a="callStartTo" data-v="audio" data-id="' + p.id + '">' + ic('phone') + 'Gọi</button><button class="btn pcb" data-a="callStartTo" data-v="video" data-id="' + p.id + '">' + (window.YBAChat ? window.YBAChat.ico('video') : '') + 'Gọi video</button></div><div class="row" style="gap:8px;width:100%;margin-top:8px">' + (phone ? '<a class="btn" style="flex:1;border-color:var(--pc);color:var(--pc)" href="tel:' + esc(phone) + '">Gọi số điện thoại</a><a class="btn" style="flex:1;border-color:var(--pc);color:var(--pc)" href="https://zalo.me/' + esc(phone) + '" target="_blank" rel="noopener">Zalo</a>' : '') + '<button class="btn" style="flex:1;border-color:var(--pc);color:var(--pc)" data-a="coffee" data-id="' + p.id + '" data-name="' + esc(p.name) + '">' + ic('coffee') + 'Hẹn cà phê</button></div>' +
          (phone || p.email ? '<button class="chip" data-a="vcard">Lưu danh thiếp vào danh bạ</button>' : '')) +
      '</div>';
    if (p.show.help && p.help.length) {
      html += p.help.map(function (h) {
        return '<div class="help"><div class="row sb" style="gap:8px"><span class="sec" style="margin:0">Đang cần hỗ trợ</span><span class="badge" style="background:var(--card)">' + esc(h.level) + '</span></div><div class="t" style="margin:8px 0 4px">' + esc(h.title) + '</div><div class="m">' + esc(h.desc) + '</div>' +
          (p.me ? '<div class="m" style="margin-top:8px">' + h.count + ' hội viên đã đề nghị giúp · xem trong Thông báo</div>' : '<button class="btn ' + (h.offered ? 'ghost' : 'pcb') + ' full" style="margin-top:10px" data-a="' + (h.offered ? 'offer' : 'sheet') + '" data-v="offer" data-id="' + h.id + '">' + (h.offered ? 'Đã nhận giúp' : 'Tôi có thể giúp') + '</button>') + '</div>';
      }).join('');
    } else if (p.me && p.show.help) {
      html += '<a class="help" href="#help" style="display:block;text-decoration:none;color:inherit"><div class="sec">Bạn đang cần hỗ trợ điều gì?</div><div class="m">Đăng ở mục Tương trợ (có thể ẩn danh); vấn đề công khai sẽ hiện ở đây để hội viên chủ động giúp.</div></a>';
    }
    if (p.about) html += '<div class="card"><div class="sec">Giới thiệu</div><div style="white-space:pre-line">' + esc(p.about) + '</div></div>';
    if (p.show.prod && p.products.length) html += '<div class="card"><div class="sec">Ngành nghề &amp; sản phẩm</div><div class="prods">' + p.products.map(function (x) { return '<div class="prod"><div style="font-size:14px;font-weight:600">' + esc(x.name) + '</div>' + (x.desc ? '<div class="m">' + esc(x.desc) + '</div>' : '') + '</div>'; }).join('') + '</div>' + (p.area ? '<div class="m" style="margin-top:8px">Khu vực: ' + esc(p.area) + '</div>' : '') + (p.website ? '<div class="m">Website: ' + esc(p.website) + '</div>' : '') + '</div>';
    if (p.needs.length || p.gives.length) html += '<div class="card">' + (p.needs.length ? '<div class="sec">Mong muốn kết nối</div><div class="chips">' + p.needs.map(function (x) { return '<span class="tag buy">' + esc(x) + '</span>'; }).join('') + '</div>' : '') + (p.gives.length ? '<div class="sec" style="margin-top:12px">Có thể hỗ trợ hội viên</div><div class="chips">' + p.gives.map(function (x) { return '<span class="tag co">' + esc(x) + '</span>'; }).join('') + '</div>' : '') + '</div>';
    else if (p.me) html += '<button class="card" data-a="sheet" data-v="edit" style="border:1.5px dashed var(--line)"><div class="t">Thêm sản phẩm và mong muốn kết nối</div><div class="m">Để hệ thống gợi ý đúng đối tác cho bạn (+30 điểm khi hoàn thiện).</div></button>';
    if (p.show.wall) {
      html += '<div class="card"><div class="sec">Tường</div>' + (p.me ? '<form class="row" data-form="wall" style="gap:8px;margin-bottom:6px"><input name="text" aria-label="Viết lên tường" placeholder="Chia sẻ tin mới với hội viên…" style="flex:1;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--soft);font-size:16px" required><button class="btn pcb">Đăng</button></form>' : '') +
        (p.wall.length ? p.wall.map(function (w, i) { return '<div class="post"><div class="row sb"><span class="m">' + esc(w.ago) + '</span>' + (p.me ? '<button class="chip" data-a="wallDel" data-id="' + i + '" aria-label="Xoá bài">Xoá</button>' : '') + '</div><div style="white-space:pre-line">' + esc(w.t) + '</div></div>'; }).join('') : '<p class="m" style="margin:0">Chưa có bài đăng.</p>') + '</div>';
    }
    if (p.stories && p.stories.length) html += '<div class="card"><div class="sec">Câu chuyện</div>' + p.stories.map(function (s) { return '<a class="post" href="#story-' + s.id + '" style="display:block;text-decoration:none;color:inherit"><div class="t">' + esc(s.title) + '</div><div class="m">' + esc(s.cat) + ' · ' + s.fire + ' truyền lửa</div></a>'; }).join('') + '</div>';
    if (p.me || p.phone || p.email) html += '<div class="card"><div class="sec">Liên hệ</div>' + (p.phone ? '<div>' + esc(p.phone) + '</div>' : '') + (p.email ? '<div>' + esc(p.email) + '</div>' : '') + (p.me ? '<div class="m" style="margin-top:6px">' + (p.show.phone ? 'Hội viên đã đăng nhập thấy được số điện thoại và email của bạn.' : 'Bạn đang ẩn số điện thoại và email.') + '</div>' : '') + '</div>';
    return html + '<div style="height:16px"></div></div></div>';
  }
  function scrProfile(id, openSheet) {
    loading('home');
    api(id ? 'members/' + id : 'me').then(function (p) {
      S.profile = p;
      if (openSheet) { S.sheet = { kind: openSheet }; }
      paint(wallHtml(p), 'home');
    }).catch(fail);
  }

  /* ---------- dues ---------- */
  function scrDues() {
    loading('home');
    api('dues').then(function (d) {
      var st = { paid: ['Đã đóng', 'ok'], claimed: ['Chờ xác nhận', 'warn'], unpaid: ['Chưa đóng', 'warn'] }[d.status];
      var html = '<div class="top"><div class="row sb"><div><small>' + esc(d.branch.name) + '</small><h2>Hội phí</h2></div>' + back('#home') + '</div></div><div class="pad">' +
        '<div class="card"><div class="row sb"><span class="m">Hội phí năm ' + d.year + '</span><span class="st ' + st[1] + '">' + st[0] + '</span></div><div style="font-size:30px;font-weight:700;margin:4px 0">' + money(d.amount) + '</div><div class="m">Nội dung chuyển khoản: <b style="color:var(--ink)">' + esc(d.info) + '</b> <button class="chip" data-a="copy" data-v="' + esc(d.info) + '">Sao chép</button></div></div>';
      if (d.status === 'paid') {
        html += '<div class="card"><div class="t" style="color:var(--ok)">Cảm ơn bạn đã hoàn thành hội phí ' + d.year + '</div><div class="m">Ghi nhận ngày ' + esc(d.date) + '.</div></div>';
      } else if (d.status === 'claimed') {
        html += '<div class="card"><div class="t">Đang chờ thủ quỹ xác nhận</div><div class="m">Bạn đã báo thanh toán ngày ' + esc(d.date) + '. Khi thủ quỹ xác nhận, bạn sẽ nhận thông báo trên app.</div></div>';
      } else {
        if (d.qr) html += '<div class="card" style="text-align:center"><div class="t">Quét mã bằng app ngân hàng</div><img class="qrpay" src="' + url(d.qr) + '" alt="Mã VietQR chuyển khoản hội phí"><div class="m">' + esc(d.bank.holder) + ' · ' + esc(d.bank.acc) + ' · ' + esc(String(d.bank.id).toUpperCase()) + '</div><div class="m">Số tiền và nội dung đã điền sẵn trong mã.</div></div>';
        else html += '<div class="card"><div class="m">Hội chưa cài tài khoản nhận hội phí trên hệ thống. Vui lòng liên hệ thủ quỹ chi hội.</div></div>';
        html += '<button class="btn y full big" data-a="claim" data-v="qr" style="margin-bottom:8px">Tôi đã chuyển khoản</button><button class="btn ghost full" data-a="claim" data-v="cash">Tôi đã nộp tiền mặt cho thủ quỹ</button>';
      }
      if (d.history.length) html += '<div class="h3">Lịch sử</div><div class="card">' + d.history.map(function (h, i) { return '<div class="row sb" style="padding:8px 0;' + (i ? 'border-top:1px solid var(--line)' : '') + '"><span>Hội phí ' + h.year + '</span><span style="font-weight:600;color:' + (h.status === 'paid' ? 'var(--ok)' : 'var(--warn)') + '">' + (h.status === 'paid' ? 'Đã đóng' : h.status === 'claimed' ? 'Chờ xác nhận' : 'Chưa đóng') + (h.date ? ' · ' + esc(h.date) : '') + '</span></div>'; }).join('') + '</div>';
      paint(html + '<div style="height:16px"></div></div>', 'home');
    }).catch(fail);
  }

  /* ---------- notices ---------- */
  function scrNotices() {
    loading('home');
    var tab = S.annTab || 'all';
    Promise.all([api('ann'), tab === 'act' ? api('notices') : Promise.resolve([])]).then(function (res) {
      var anns = res[0], acts = res[1];
      var cnt = function (a) { var n = anns.filter(function (x) { return x.aud === a && !x.read; }).length; return n ? ' <span class="dotn">' + n + '</span>' : ''; };
      var tabs = [['all', 'Thông báo chung' + cnt('all')]];
      if (C.board) tabs.push(['board', 'Nội bộ BĐH' + cnt('board')]);
      tabs.push(['act', 'Hoạt động']);
      var html = '<div class="top"><div class="row sb"><div><small>' + esc(C.org) + '</small><h2>Thông báo</h2></div>' + back('#home') + '</div></div><div class="pad">' +
        '<div class="chips" style="margin-bottom:10px">' + tabs.map(function (t) { return '<button class="chip" data-a="annTab" data-v="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>';
      if (tab === 'act') {
        html += '<div class="card">' + (acts.length ? acts.map(function (n) { var link = /^#[a-z0-9-]+$/.test(n.l || '') ? n.l : '#home'; return '<a class="notice ' + (n.r ? '' : 'new') + '" href="' + link + '"><span style="flex:1"><span class="t" style="display:block;font-weight:' + (n.r ? 500 : 600) + '">' + esc(n.t) + '</span><span class="m">' + esc(n.ago) + '</span></span></a>'; }).join('') : '<div class="empty">Chưa có hoạt động nào.</div>') + '</div>';
        if (acts.some(function (n) { return !n.r; })) api('notices/read', { method: 'POST' }).catch(function () {});
      } else {
        var list = anns.filter(function (a) { return a.aud === tab; });
        S.anns = {}; list.forEach(function (a) { S.anns[a.id] = a; });
        html += list.length ? list.map(function (a) {
          var open = S.annOpen === a.id;
          return '<div class="card ann' + (a.read ? '' : ' new') + '"><button class="annh" data-a="annOpen" data-id="' + a.id + '" aria-expanded="' + open + '"><span style="flex:1"><span class="t" style="display:block">' + (a.pin ? '<span class="tag pin">Ghim</span> ' : '') + esc(a.title) + '</span><span class="m">' + esc(a.date) + (a.read ? ' · Đã đọc' : ' · Chưa đọc') + '</span></span>' + (a.read ? '' : '<span class="rdot" aria-label="Chưa đọc"></span>') + '</button>' + (open ? '<div class="annb">' + a.body + '</div>' : '') + '</div>';
        }).join('') : '<div class="card"><div class="empty">' + (tab === 'board' ? 'Chưa có thông báo nội bộ Ban điều hành.' : 'Chưa có thông báo nào.') + '</div></div>';
      }
      paint(html + '</div>', 'home');
    }).catch(fail);
  }

  /* ---------- sheets ---------- */
  function opts(list, sel) { return list.map(function (o) { return '<option' + (o === sel ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }
  function sheetHtml() {
    var k = S.sheet.kind, p = S.profile || {}, h = '';
    var close = '<button type="button" class="btn ghost" data-a="close">Đóng</button>';
    if (k === 'trade') h = '<form class="fld" data-form="trade"><div class="row sb"><div class="t" style="font-size:17px">Đăng tin giao thương</div>' + close + '</div><label for="tt">Loại tin</label><select id="tt" name="type"><option value="buy">Cần mua</option><option value="sell">Cần bán</option><option value="co">Hợp tác</option></select><label for="ti">Tiêu đề</label><input id="ti" name="title" required minlength="6" placeholder="VD: Tìm xưởng in bao bì 50.000 hộp"><label for="td">Mô tả</label><textarea id="td" name="desc" rows="4" placeholder="Số lượng, khu vực, yêu cầu…"></textarea><label for="tv">Giá trị ước tính (không bắt buộc)</label><input id="tv" name="value" placeholder="VD: 300 triệu/năm"><label for="tl">Hạn chót (không bắt buộc)</label><input id="tl" name="deadline" type="date"><button class="btn y full big" style="margin-top:14px">Đăng tin</button></form>';
    if (k === 'help') h = '<form class="fld" data-form="help"><div class="row sb"><div class="t" style="font-size:17px">Nhờ hội viên giúp</div>' + close + '</div><label for="hc">Lĩnh vực</label><select id="hc" name="cat">' + opts(C.helpCats) + '</select><label for="hl">Mức độ</label><select id="hl" name="level">' + opts(['Gấp', 'Cần trong tháng', 'Không gấp', 'Cần lời khuyên'], 'Không gấp') + '</select><label for="ht">Bạn đang gặp vấn đề gì?</label><input id="ht" name="title" required minlength="6" placeholder="VD: Cần người tư vấn gọi vốn vòng đầu"><label for="hd">Chi tiết</label><textarea id="hd" name="desc" rows="4"></textarea><label class="check"><input type="checkbox" name="anon" value="1"> Đăng ẩn danh</label><button class="btn y full big" style="margin-top:12px">Gửi đến hội viên</button></form>';
    if (k === 'story') h = '<form class="fld" data-form="story"><div class="row sb"><div class="t" style="font-size:17px">Viết câu chuyện</div>' + close + '</div><label for="sc">Chủ đề</label><select id="sc" name="cat">' + opts(C.storyCats) + '</select><label for="st">Tiêu đề</label><input id="st" name="title" required minlength="6" placeholder="VD: Hợp đồng đầu tiên nhờ một buổi cà phê chi hội"><label for="sb">Câu chuyện của bạn</label><textarea id="sb" name="content" rows="8" required minlength="40" placeholder="Chuyện gì đã xảy ra? Ai đã giúp bạn? Bạn rút ra điều gì?"></textarea><button class="btn y full big" style="margin-top:12px">Gửi câu chuyện · +30 điểm</button></form>';
    if (k === 'offer') h = '<form class="fld" data-form="offer" data-id="' + S.sheet.id + '"><div class="row sb"><div class="t" style="font-size:17px">Bạn giúp được gì?</div>' + close + '</div><label for="om">Lời nhắn cho người cần giúp (không bắt buộc)</label><textarea id="om" name="message" rows="3" placeholder="VD: Mình từng làm hồ sơ này, gọi mình chiều nay nhé"></textarea><p class="m">Người đăng nhận thông báo kèm số điện thoại của bạn. +20 điểm kết nối.</p><button class="btn y full big">Gửi đề nghị giúp</button></form>';
    if (k === 'solve') h = '<form class="fld" data-form="solve" data-id="' + S.sheet.id + '"><div class="row sb"><div class="t" style="font-size:17px">Đánh dấu đã giải quyết</div>' + close + '</div><label for="sn">Kết quả (hiện công khai, để cảm ơn người đã giúp)</label><input id="sn" name="note" placeholder="VD: Đã giải quyết nhờ anh Tâm giới thiệu 2 đại lý"><button class="btn y full big" style="margin-top:12px">Xác nhận</button></form>';
    if (k === 'coffee') h = '<form class="fld" data-form="coffee" data-id="' + S.sheet.id + '"><div class="row sb"><div class="t" style="font-size:17px">Hẹn cà phê với ' + esc(S.sheet.name) + '</div>' + close + '</div><label for="cm">Lời nhắn</label><textarea id="cm" name="message" rows="3">Chào anh/chị, mình muốn hẹn cà phê 1-1 để tìm hiểu cơ hội hợp tác. Anh/chị rảnh khi nào ạ?</textarea><p class="m">Người nhận thấy thông báo trên app (và email nếu có), kèm số điện thoại của bạn.</p><button class="btn y full big">Gửi lời mời</button></form>';
    if (k === 'edit') h = '<form class="fld" data-form="edit"><div class="row sb"><div class="t" style="font-size:17px">Sửa thông tin</div>' + close + '</div>' +
      '<label for="en">Họ tên</label><input id="en" name="name" value="' + esc(p.name) + '"><label for="ec">Công ty</label><input id="ec" name="company" value="' + esc(p.company) + '"><label for="ep">Chức vụ</label><input id="ep" name="position" value="' + esc(p.position) + '"><label for="ef">Ngành nghề</label><input id="ef" name="field" value="' + esc(p.field) + '"><label for="es">Câu giới thiệu (slogan)</label><input id="es" name="slogan" value="' + esc(p.slogan) + '" placeholder="VD: Tự động hoá cho nhà máy Việt">' +
      '<label for="ea">Giới thiệu ngắn</label><textarea id="ea" name="about" rows="3">' + esc(p.about) + '</textarea><label for="epr">Sản phẩm / dịch vụ (mỗi dòng: Tên | mô tả)</label><textarea id="epr" name="products" rows="4" placeholder="Băng tải công nghiệp | Thiết kế theo mặt bằng xưởng">' + esc((p.products || []).map(function (x) { return x.name + (x.desc ? ' | ' + x.desc : ''); }).join('\n')) + '</textarea>' +
      '<label for="enw">Mong muốn kết nối (mỗi dòng một ý)</label><textarea id="enw" name="needs" rows="3" placeholder="Nhà cung cấp thép tấm">' + esc((p.needs || []).join('\n')) + '</textarea><label for="eg">Có thể hỗ trợ hội viên (mỗi dòng một ý)</label><textarea id="eg" name="gives" rows="3" placeholder="Khảo sát dây chuyền miễn phí">' + esc((p.gives || []).join('\n')) + '</textarea>' +
      '<label for="ear">Khu vực hoạt động</label><input id="ear" name="area" value="' + esc(p.area) + '"><label for="ew">Website</label><input id="ew" name="website" value="' + esc(p.website) + '">' +
      '<label class="check"><input type="checkbox" name="showPhone" value="1"' + (p.show && p.show.phone ? ' checked' : '') + '> Cho hội viên thấy số điện thoại và email</label>' +
      '<button class="btn y full big" style="margin-top:12px">Lưu</button><button type="button" class="btn ghost full" style="margin-top:8px" data-a="sheet" data-v="password">Đổi mật khẩu</button></form>';
    if (k === 'password') h = '<form class="fld" data-form="password"><div class="row sb"><div class="t" style="font-size:17px">Đổi mật khẩu</div>' + close + '</div><label for="cp0">Mật khẩu hiện tại</label><input id="cp0" name="current" type="password" autocomplete="current-password" required><label for="cp1">Mật khẩu mới</label><input id="cp1" name="password" type="password" autocomplete="new-password" required><label for="cp2">Nhập lại mật khẩu mới</label><input id="cp2" name="password2" type="password" autocomplete="new-password" required><div class="m">Ít nhất 8 ký tự, có chữ in hoa và chữ số.</div><button class="btn y full big" style="margin-top:12px">Đổi mật khẩu</button></form>';
    if (k === 'custom') {
      var g = function (title, inner) { return '<div class="sec" style="margin:14px 0 6px">' + title + '</div><div class="chips">' + inner + '</div>'; };
      h = '<div class="row sb"><div class="t" style="font-size:17px">Tuỳ biến trang cá nhân</div><button type="button" class="btn y" data-a="close">Xong</button></div>' +
        g('Giao diện', Object.keys(STY).map(function (s) { return '<button class="sw" data-a="theme" data-k="style" data-v="' + s + '" aria-pressed="' + (p.style === s) + '"><span class="cdot" style="background:' + esc(STY[s][1] || p.branch.color) + '"></span>' + STY[s][0] + '</button>'; }).join('')) +
        '<p class="m" style="margin:6px 0 0">“Theo màu chi hội”: trang mang màu ' + esc(p.branch.name) + ' để mọi người nhận ra ngay bạn thuộc chi hội nào. Giao diện khác vẫn giữ nhãn màu chi hội trên ảnh bìa.</p>' +
        g('Hoạ tiết ảnh bìa', Object.keys(COV).map(function (s) { return '<button class="sw" data-a="theme" data-k="cover" data-v="' + s + '" aria-pressed="' + (p.cover === s && !p.coverImg) + '"><span class="cdot cover-pat-' + s + '" style="border-radius:4px;background-color:' + esc(p.color) + '"></span>' + COV[s] + '</button>'; }).join('')) +
        g('Bố cục', [['center', 'Căn giữa'], ['left', 'Căn trái']].map(function (x) { return '<button class="sw" data-a="theme" data-k="layout" data-v="' + x[0] + '" aria-pressed="' + (p.layout === x[0]) + '">' + x[1] + '</button>'; }).join('')) +
        g('Hiển thị trên trang', [['help', 'Đang cần hỗ trợ'], ['prod', 'Sản phẩm'], ['wall', 'Tường']].map(function (x) { return '<button class="sw" data-a="show" data-v="' + x[0] + '" aria-pressed="' + !!p.show[x[0]] + '">' + (p.show[x[0]] ? 'Hiện' : 'Ẩn') + ' · ' + x[1] + '</button>'; }).join('')) +
        '<div class="sec" style="margin:14px 0 6px">Ảnh</div><div class="fld"><label for="fa">Ảnh đại diện / logo</label><input type="file" id="fa" accept="image/*" data-up="avatar"><label for="fc">Ảnh bìa (thay hoạ tiết)</label><input type="file" id="fc" accept="image/*" data-up="cover">' + (p.coverImg ? '<button class="chip" style="margin-top:8px" data-a="removeCover">Bỏ ảnh bìa, dùng hoạ tiết</button>' : '') + '</div>';
    }
    return '<div class="sheet' + (k === 'custom' ? ' half' : '') + '" data-a="closeBg"><div role="dialog" aria-modal="true">' + h + '</div></div>';
  }

  /* ---------- actions ---------- */
  function rerender() { route(); }
  function fail(e) {
    if (e && e.status === 401) { C.logged = false; scrLogin(); return; }
    paint('<div class="top"><h2>Có lỗi</h2></div><div class="pad"><div class="card">' + esc(e && e.message) + '</div><button class="btn y full" data-a="retry">Thử lại</button></div>', 'home');
  }
  function formData(f) { var o = {}; new FormData(f).forEach(function (v, k) { o[k] = v; }); return o; }
  function saveProfile(body) {
    return api('me', { method: 'POST', body: body }).then(function (p) { S.profile = p; paint(wallHtml(p), 'home'); return p; }).catch(function (e) { toast(e.message); });
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]');
    if (!el) return;
    var a = el.dataset.a, v = el.dataset.v, id = el.dataset.id;
    if (a === 'closeBg' && ev.target !== el) return;
    if (el.tagName !== 'INPUT') ev.preventDefault();
    switch (a) {
      case 'close': case 'closeBg': S.sheet = null; var s = app.querySelector('.sheet'); if (s) s.remove(); if (location.hash === '#design') history.replaceState(null, '', '#profile'); break;
      case 'retry': rerender(); break;
      case 'showLp': var lp = document.getElementById('lp'); if (lp) lp.type = el.checked ? 'text' : 'password'; return;
      case 'annTab': S.annTab = v; S.annOpen = 0; scrNotices(); break;
      case 'annOpen': id = Number(id); S.annOpen = S.annOpen === id ? 0 : id; if (S.anns[id] && !S.anns[id].read) { api('ann/' + id + '/read', { method: 'POST' }).catch(function () {}); } scrNotices(); break;
      case 'back': if (S.navCount > 1) { history.back(); } else { location.hash = el.getAttribute('href'); } break;
      case 'logout': (pushOK() && navigator.serviceWorker.controller ? navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); }).then(function (sb) { if (sb) return api('push/unsub', { method: 'POST', body: { endpoint: sb.endpoint } }); }).catch(function () {}) : Promise.resolve()).then(function () { return api('auth/logout', { method: 'POST' }); }).finally(function () { location.href = C.app; }); break;
      case 'install': var p0 = bip(); if (p0) { p0.prompt(); p0.userChoice.then(function (r) { window.__bip = deferredInstall = null; if (r.outcome === 'accepted') toast('Đang cài app. Mở app từ biểu tượng YBA Thủ Đức trên màn hình chính.'); scrInstall(); }); } else scrInstall(); break;
      case 'pushOn': enablePush(el); break;
      case 'evMonth': S.evMonth = v; scrEvents(); break;
      case 'evKind': S.evKind = v; scrEvents(); break;
      case 'tradeType': S.trade = v; scrTrade(); break;
      case 'helpFilter': S.help = v; scrHelp(); break;
      case 'storyCat': S.cat = v; scrStories(); break;
      case 'branch': S.branch = Number(v); scrMembers(); break;
      case 'sheet': var old = app.querySelector('.sheet'); if (old) old.remove(); S.sheet = { kind: v, id: id, name: el.dataset.name }; S.sheetFocus = true; app.insertAdjacentHTML('beforeend', sheetHtml()); afterPaint(); break;
      case 'coffee': S.sheet = { kind: 'coffee', id: id, name: el.dataset.name }; S.sheetFocus = true; app.insertAdjacentHTML('beforeend', sheetHtml()); afterPaint(); break;
      case 'rsvp': el.disabled = true; api('events/' + id + '/rsvp', { method: 'POST', body: { answer: v } }).then(function (e) { toast(v === 'yes' ? 'Đã ghi nhận anh/chị tham gia. +10 điểm. Vé QR đã sẵn sàng.' : 'Đã báo Ban điều hành anh/chị không tham gia.'); scrEvent(id); }).catch(function (x) { el.disabled = false; toast(x.message); }); break;
      case 'register': el.disabled = true; api('events/' + id + '/register', { method: 'POST' }).then(function (e) { toast(e.mine ? 'Đã đăng ký! Vé QR của bạn ở đầu trang.' : 'Đã huỷ đăng ký.'); scrEvent(id); window.scrollTo(0, 0); }).catch(function (e) { el.disabled = false; toast(e.message); }); break;
      case 'interest': el.disabled = true; api('trade/' + id + '/interest', { method: 'POST' }).then(function (p) { toast(p.liked ? 'Đã báo cho người đăng. Họ sẽ liên hệ bạn.' : 'Đã bỏ quan tâm.'); scrTrade(); }).catch(function (e) { el.disabled = false; toast(e.message); }); break;
      case 'tradeDone': api('trade/' + id + '/done', { method: 'POST' }).then(function () { toast('Chúc mừng thương vụ! +30 điểm.'); scrTrade(); }).catch(function (e) { toast(e.message); }); break;
      case 'offer': api('help/' + id + '/offer', { method: 'POST' }).then(function () { toast('Đã rút đề nghị giúp.'); rerender(); }).catch(function (e) { toast(e.message); }); break;
      case 'react': api('stories/' + id + '/react', { method: 'POST', body: { type: v } }).then(function () { scrStory(id); }).catch(function (e) { toast(e.message); }); break;
      case 'claim': el.disabled = true; api('dues/claim', { method: 'POST', body: { method: v } }).then(function () { toast('Đã báo thanh toán. Thủ quỹ sẽ xác nhận.'); scrDues(); }).catch(function (e) { el.disabled = false; toast(e.message); }); break;
      case 'copy': if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { toast('Đã sao chép.'); }, function () { toast(v); }); else toast(v); break;
      case 'theme': var b = {}; b[el.dataset.k] = v; if (el.dataset.k === 'cover') b.removeCover = 1; saveProfile(b); break;
      case 'show': var sh = Object.assign({}, S.profile.show); sh[v] = !sh[v]; saveProfile({ show: sh }); break;
      case 'removeCover': saveProfile({ removeCover: 1 }); break;
      case 'wallDel': api('me/wall/' + id, { method: 'DELETE' }).then(function (p) { S.profile = p; paint(wallHtml(p), 'home'); }).catch(function (e) { toast(e.message); }); break;
      case 'vcard': vcard(S.profile); break;
      default: if (window.YBAAdmin) window.YBAAdmin.click(a, el, ev);
    }
  });

  document.addEventListener('submit', function (ev) {
    var f = ev.target, k = f.dataset.form;
    if (!k) return;
    ev.preventDefault();
    var d = formData(f), btn = f.querySelector('button:not([type=button])');
    if (btn) btn.disabled = true;
    var done = function () { if (btn) btn.disabled = false; };
    var closeAnd = function (msg, fn) { S.sheet = null; toast(msg); fn(); };
    var p;
    switch (k) {
      case 'login':
        p = api('auth/login', { method: 'POST', body: d }).then(function (r) { if (!r.mustChange && nextUrl()) { var nx = nextUrl(); try { sessionStorage.removeItem('ybaNext'); } catch (e) { /* ignore */ } location.href = nx; return; } location.href = C.app + '#home'; location.reload(); }).catch(function (e) { document.getElementById('lerr').textContent = e.message; done(); }); break;
      case 'forgot':
        p = api('auth/forgot', { method: 'POST', body: d }).then(function (r) { document.getElementById('ferr').style.color = 'var(--ok)'; document.getElementById('ferr').textContent = r.message; done(); }).catch(function (e) { document.getElementById('ferr').textContent = e.message; done(); }); break;
      case 'activate':
        p = api('auth/activate', { method: 'POST', body: { uid: C.act.uid, token: C.act.token, password: document.getElementById('pw1').value } }).then(function () { location.href = C.app + '#design'; }).catch(function (e) { document.getElementById('aerr').textContent = e.message; done(); }); break;
      case 'trade':
        p = api('trade', { method: 'POST', body: d }).then(function (r) { S.trade = 'all'; closeAnd(r.message, scrTrade); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'help':
        d.anon = !!d.anon;
        p = api('help', { method: 'POST', body: d }).then(function (r) { S.help = 'all'; closeAnd(r.message, scrHelp); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'story':
        p = api('stories', { method: 'POST', body: d }).then(function (r) { S.cat = ''; closeAnd(r.message, scrStories); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'offer':
        p = api('help/' + f.dataset.id + '/offer', { method: 'POST', body: d }).then(function () { closeAnd('Đã gửi! Người cần giúp sẽ liên hệ bạn. +20 điểm.', rerender); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'solve':
        p = api('help/' + f.dataset.id + '/solve', { method: 'POST', body: d }).then(function () { closeAnd('Tuyệt vời! Đã báo cho những người đã giúp.', scrHelp); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'coffee':
        p = api('members/' + f.dataset.id + '/coffee', { method: 'POST', body: d }).then(function (r) { S.sheet = null; var s = app.querySelector('.sheet'); if (s) s.remove(); toast(r.message); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'comment':
        p = api('stories/' + f.dataset.id + '/comments', { method: 'POST', body: d }).then(function () { scrStory(f.dataset.id); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'wall':
        p = api('me/wall', { method: 'POST', body: d }).then(function (pr) { S.profile = pr; paint(wallHtml(pr), 'home'); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'edit':
        var sh = Object.assign({}, (S.profile || {}).show || {}); sh.phone = !!d.showPhone; delete d.showPhone; d.show = sh;
        p = api('me', { method: 'POST', body: d }).then(function (pr) { S.profile = pr; S.sheet = null; paint(wallHtml(pr), 'home'); toast('Đã lưu trang cá nhân.'); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'force':
        p = api('me/password', { method: 'POST', body: d }).then(function () { C.mustChange = false; toast('Đã lưu mật khẩu mới. Chào mừng anh/chị!'); setTimeout(function () { if (nextUrl()) { var nx = nextUrl(); try { sessionStorage.removeItem('ybaNext'); } catch (e) { /* ignore */ } location.href = nx; return; } location.href = C.app + '#home'; location.reload(); }, 700); }).catch(function (e) { document.getElementById('aerr').textContent = e.message; done(); }); break;
      case 'rsvpNote':
        p = api('events/' + f.dataset.id + '/rsvp', { method: 'POST', body: { answer: f.dataset.v, note: d.note } }).then(function () { toast('Đã gửi lời nhắn tới Ban điều hành.'); f.reset(); done(); }).catch(function (e) { toast(e.message); done(); }); break;
      case 'password':
        p = api('me/password', { method: 'POST', body: d }).then(function (r) { toast(r.message); setTimeout(function () { location.reload(); }, 900); }).catch(function (e) { toast(e.message); done(); }); break;
      default: if (window.YBAChat && window.YBAChat.submit(k, f, d, done)) break; if (window.YBAAdmin) window.YBAAdmin.submit(k, f, d, done); else done();
    }
  });

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'pw1' || t.id === 'pw2') {
      var a = document.getElementById('pw1').value, b = document.getElementById('pw2').value;
      var r = { len: a.length >= 8, up: /[A-Z]/.test(a), num: /\d/.test(a), eq: !!a && a === b };
      app.querySelectorAll('.rules li').forEach(function (li) { li.classList.toggle('okr', r[li.dataset.r]); });
      document.getElementById('pwbtn').disabled = !(r.len && r.up && r.num && r.eq);
    }
    if (window.YBAAdmin && t.dataset.ain) { window.YBAAdmin.input(t); }
    if (t.id === 'mq') {
      clearTimeout(S.qt); S.q = t.value;
      S.qt = setTimeout(function () { S.focusSearch = true; scrMembers(); }, 350);
    }
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (window.YBAAdmin && window.YBAAdmin.change) window.YBAAdmin.change(t);
    if (!t.dataset.up || !t.files[0]) return;
    toast('Đang nén ảnh…');
    compress(t.files[0], t.dataset.up === 'cover' ? 1600 : 640, 0.85).then(function (f) {
      var fd = new FormData(); fd.append('file', f); fd.append('kind', t.dataset.up);
      toast('Đang tải ảnh lên (' + kb(f.size) + ')…');
      return api('me/image', { method: 'POST', form: fd });
    }).then(function (p) { S.profile = p; paint(wallHtml(p), 'home'); toast('Đã cập nhật ảnh.'); }).catch(function (e) { toast(e.message); });
  });

  function vcard(p) {
    var lines = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + p.name, 'ORG:' + (p.company || ''), 'TITLE:' + (p.position || '')];
    if (p.phone) lines.push('TEL;TYPE=CELL:' + p.phone);
    if (p.email) lines.push('EMAIL:' + p.email);
    lines.push('NOTE:Hội viên ' + p.branch.name + ' – ' + C.short, 'END:VCARD');
    var blob = new Blob([lines.join('\r\n')], { type: 'text/vcard' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (p.name || 'hoi-vien') + '.vcf'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- router ---------- */
  function route() {
    S.navCount = (S.navCount || 0) + 1;
    var h = (location.hash || '').replace(/^#/, '');
    if (C.act && C.act.token && !C.logged) { scrActivate(); return; }
    if (!C.logged) { scrLogin(h === 'forgot'); return; }
    if (C.mustChange) { scrForce(); return; }
    if (h !== 'design') S.sheet = null;
    window.scrollTo(0, 0);
    var m = h.match(/^([a-z]+)(?:-(\d+))?$/) || ['', 'home'];
    switch (m[1]) {
      case 'events': return scrEvents();
      case 'event': return scrEvent(m[2]);
      case 'trade': return scrTrade();
      case 'help': return scrHelp();
      case 'stories': return scrStories();
      case 'story': return scrStory(m[2]);
      case 'members': return scrMembers();
      case 'member': return Number(m[2]) === C.uid ? scrProfile(0) : scrProfile(m[2]);
      case 'profile': return scrProfile(0);
      case 'design': return scrProfile(0, 'custom');
      case 'dues': return scrDues();
      case 'notices': return scrNotices();
      case 'install': return scrInstall();
      case 'chat': if (window.YBAChat) return window.YBAChat.route('chat', m[2]); return scrHome();
      case 'admin': case 'admposts': case 'admpost': case 'admann': case 'admannd': case 'admroles': case 'admmembers': case 'admdues': case 'admevents': case 'admevent': case 'admmod': case 'admsettings':
        if (window.YBAAdmin && C.admin) return window.YBAAdmin.route(m[1], m[2]);
        return scrHome();
      default: return scrHome();
    }
  }
  window.YBAApp = { compress: compress, kb: kb, embed: embed, videoBox: videoBox, C: C, S: S, esc: esc, url: url, api: api, q: q, paint: paint, toast: toast, ic: ic, av: av, avs: avs, back: back, money: money, loading: loading, fail: fail, last: last, afterPaint: afterPaint, route: route };
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
  if ('serviceWorker' in navigator && C.sw) { navigator.serviceWorker.register(C.sw).then(function () { if (C.logged && !C.mustChange) syncPush(); }).catch(function () {}); }
  window.addEventListener('appinstalled', function () { window.__bip = deferredInstall = null; toast('Đã cài app YBA Thủ Đức.'); });
  if (C.act && C.logged) { history.replaceState(null, '', C.app + '#home'); C.act = null; }
  if (C.admin && !window.YBAAdmin) { window.addEventListener('yba-admin-ready', route, { once: true }); }
  route();
})();
