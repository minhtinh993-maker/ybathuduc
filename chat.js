/* YBA Connect – Tin nhắn 1-1 (chỉ chữ) và gọi thoại / gọi video giữa hội viên.
   Tin nhắn: hỏi máy chủ mỗi 2,5 giây khi đang mở cuộc trò chuyện.
   Cuộc gọi: WebRTC trực tiếp giữa hai máy; lời mời/trả lời trao đổi qua API. */
(function () {
  'use strict';
  function A() { return window.YBAApp; }
  function e(s) { return A().esc(s); }
  var T = { peer: 0, last: 0, poll: null, ping: null, list: null, q: '', call: null, ringing: 0, unread: 0, members: null };

  /* ---------- global ping: unread badge + incoming call ---------- */
  function ping() {
    if (!A() || !A().C.logged || A().C.mustChange) return;
    fetch('/api/ping', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (p) {
      if (!p) return;
      T.unread = p.chat;
      badge();
      if (p.call && !T.call && T.ringing !== p.call.id) incoming(p.call);
    }).catch(function () {});
  }
  function badge() { document.querySelectorAll('[data-chatbadge]').forEach(function (b) { b.textContent = T.unread > 99 ? '99+' : (T.unread || ''); b.hidden = !T.unread; }); }
  function startPing() { if (T.ping) return; ping(); T.ping = setInterval(ping, 4000); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ping(); if (T.peer) pull(); } });

  /* ---------- conversation list ---------- */
  function list() {
    stopPoll();
    A().loading('chat');
    Promise.all([A().api('chat'), T.members ? Promise.resolve(T.members) : A().api('members').then(function (r) { T.members = r.items || r; return T.members; })]).then(function (res) {
      var convs = res[0], mem = res[1] || [];
      var nz = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); };
      var q = nz(T.q.trim());
      var html = '<div class="top"><div class="row sb"><div><small>Chỉ nhắn chữ · gọi thoại · gọi video</small><h2>Tin nhắn</h2></div>' + A().back('#home') + '</div></div><div class="pad">' +
        '<label class="search">' + A().ic('search') + '<input id="cq" data-chatq="1" value="' + e(T.q) + '" placeholder="Tìm hội viên để nhắn tin" aria-label="Tìm hội viên" autocomplete="off"></label>';
      if (q) {
        var found = mem.filter(function (m) { return m.id !== A().C.uid && nz(m.name + ' ' + (m.company || '') + ' ' + (m.field || '')).indexOf(q) !== -1; }).slice(0, 30);
        html += '<div class="card">' + (found.length ? found.map(function (m) { return row(m, '<span class="m">' + e(m.company || '') + '</span>'); }).join('') : '<p class="empty">Không thấy hội viên nào.</p>') + '</div>';
      } else {
        html += '<p class="m privn">🔒 Tin nhắn chỉ người gửi và người nhận xem được. Ban quản trị cũng không xem được.</p>';
        html += convs.length ? '<div class="card clist">' + convs.map(function (c) {
          var last = (c.last.mine ? 'Bạn: ' : '') + c.last.text;
          return row(c.user, '<span class="m cl-last' + (c.unread ? ' b' : '') + '">' + e(last) + '</span>', '<span class="cl-r"><span class="m">' + e(c.last.ago) + '</span>' + (c.unread ? '<span class="dotn">' + c.unread + '</span>' : '') + '</span>');
        }).join('') + '</div>' : '<div class="card"><p class="empty">Chưa có cuộc trò chuyện nào. Tìm tên hội viên ở ô bên trên để bắt đầu nhắn tin hoặc gọi.</p></div>';
        var sug = mem.filter(function (m) { return m.id !== A().C.uid && !convs.some(function (c) { return c.user.id === m.id; }); }).slice(0, 12);
        if (sug.length) html += '<div class="h3">Hội viên Chi hội</div><div class="card">' + sug.map(function (m) { return row(m, '<span class="m">' + e(m.company || '') + '</span>'); }).join('') + '</div>';
      }
      A().paint(html + '</div>', 'chat');
      if (T.focusQ) { var i = document.getElementById('cq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); T.focusQ = false; }
    }).catch(A().fail);
  }
  function row(u, sub, right) {
    return '<a class="crow" href="#chat-' + u.id + '"><span class="cav">' + A().av(u, 46) + (u.online ? '<i class="on" aria-label="Đang trực tuyến"></i>' : '') + '</span><span class="cmid"><span class="t">' + e(u.name) + '</span>' + sub + '</span>' + (right || '') + '</a>';
  }

  /* ---------- conversation ---------- */
  function convo(uid) {
    stopPoll();
    T.peer = Number(uid); T.last = 0;
    A().loading('chat');
    A().api('chat/' + uid).then(function (r) {
      T.user = r.user;
      var u = r.user;
      var html = '<div class="top chat-top"><div class="row" style="gap:10px">' + A().back('#chat') + '<a class="row" href="#member-' + u.id + '" style="gap:10px;flex:1;text-decoration:none;color:inherit;min-width:0"><span class="cav">' + A().av(u, 40) + (u.online ? '<i class="on"></i>' : '') + '</span><span style="min-width:0"><span class="t ellip" style="display:block">' + e(u.name) + '</span><span class="m ellip" style="display:block">' + (u.online ? 'Đang trực tuyến' : e(u.company || '')) + '</span></span></a>' +
        '<button class="btn icon" data-a="callStart" data-v="audio" aria-label="Gọi thoại">' + ico('phone') + '</button><button class="btn icon" data-a="callStart" data-v="video" aria-label="Gọi video">' + ico('video') + '</button><button class="btn icon" data-a="chatMenu" aria-label="Tuỳ chọn cuộc trò chuyện">⋯</button></div></div>' +
        '<div class="msgs" id="msgs" aria-live="polite"></div>' +
        '<form class="composer" data-form="chatSend"><textarea id="ctext" name="text" rows="1" maxlength="2000" placeholder="Nhập tin nhắn…" aria-label="Tin nhắn" enterkeyhint="send"></textarea><button class="btn y acc sendb" aria-label="Gửi">' + ico('send') + '</button></form>';
      A().paint(html, 'chat');
      document.getElementById('app').classList.add('in-chat');
      T.first = r.items.length ? r.items[0].id : 0; T.more = r.more; T.since = r.now; T.msgs = {}; r.items.forEach(function (m) { T.msgs[m.id] = m; });
      add(r.items, r.seenUpTo, true);
      moreBtn();
      document.getElementById('msgs').addEventListener('scroll', function () { if (this.scrollTop < 60) older(); }, { passive: true });
      var t = document.getElementById('ctext'); if (t && window.matchMedia('(min-width: 960px)').matches) t.focus();
      T.poll = setInterval(pull, 2500);
    }).catch(A().fail);
  }
  function moreBtn() {
    var box = document.getElementById('msgs'); if (!box) return;
    var b = document.getElementById('morebtn'); if (b) b.remove();
    if (T.more) box.insertAdjacentHTML('afterbegin', '<button class="btn ghost mmore" id="morebtn" data-a="chatOlder">Xem tin nhắn cũ hơn</button>');
  }
  function older() {
    if (!T.more || T.loadingOld || !T.peer) return;
    T.loadingOld = true;
    var box = document.getElementById('msgs'), h0 = box.scrollHeight;
    A().api('chat/' + T.peer + '?before=' + T.first).then(function (r) {
      T.more = r.more; T.loadingOld = false;
      if (!r.items.length) { moreBtn(); return; }
      T.first = r.items[0].id;
      var html = '', day = '';
      r.items.forEach(function (m) {
        T.msgs[m.id] = m;
        var d = m.time.slice(0, 10); if (d !== day) { html += '<div class="mday">' + e(d) + '</div>'; day = d; }
        html += bubble(m);
      });
      var b = document.getElementById('morebtn'); if (b) b.remove();
      var firstDay = box.querySelector('.mday');
      if (firstDay && firstDay.textContent === day) firstDay.remove();
      box.insertAdjacentHTML('afterbegin', html);
      moreBtn();
      box.scrollTop = box.scrollHeight - h0 + box.scrollTop;
    }).catch(function () { T.loadingOld = false; });
  }
  function markRecalled(id) {
    var m = T.msgs[id]; if (!m) return; m.recalled = true; m.text = ''; m.canRecall = false;
    var el = document.getElementById('m' + id); if (el) el.outerHTML = bubble(m);
  }
  function sheet(html) {
    closeSheet();
    document.body.insertAdjacentHTML('beforeend', '<div class="msheet" id="msheet" data-a="msheetBg"><div role="dialog" aria-modal="true">' + html + '<button class="ms-i" data-a="msheetClose">Huỷ</button></div></div>');
    var f = document.querySelector('#msheet .ms-i'); if (f) f.focus();
  }
  function closeSheet() { var s = document.getElementById('msheet'); if (s) s.remove(); }
  function msgMenu(id) {
    var m = T.msgs[id]; if (!m || m.recalled) return;
    var left = m.canRecall ? Math.max(0, 86400 - (Math.floor(Date.now() / 1000) - m.at)) : 0;
    sheet('<div class="ms-prev">' + e(m.text.length > 120 ? m.text.slice(0, 117) + '…' : m.text) + '</div>' +
      '<button class="ms-i" data-a="msgCopy" data-id="' + id + '">Sao chép</button>' +
      (m.canRecall ? '<button class="ms-i warn" data-a="msgRecall" data-id="' + id + '">Thu hồi với mọi người<small>Còn ' + Math.floor(left / 3600) + ' giờ ' + Math.floor(left % 3600 / 60) + ' phút để thu hồi</small></button>' : (m.mine ? '<div class="ms-note">Quá 24 giờ nên không thu hồi được nữa.</div>' : '')) +
      '<button class="ms-i bad" data-a="msgDel" data-id="' + id + '">Xoá ở phía tôi<small>Người kia vẫn thấy tin nhắn này</small></button>');
  }
  function confirmIn(el, text) { if (el.dataset.sure) return true; el.dataset.sure = '1'; el.firstChild.textContent = text; return false; }
  function pull() {
    if (!T.peer || document.hidden) return;
    A().api('chat/' + T.peer + '?after=' + T.last + '&since=' + (T.since || 0)).then(function (r) { T.since = r.now; r.items.forEach(function (m) { T.msgs[m.id] = m; }); add(r.items, r.seenUpTo); (r.changed || []).forEach(function (x) { if (x.recalled) markRecalled(x.id); }); }).catch(function () {});
  }
  function add(items, seen, first) {
    var box = document.getElementById('msgs'); if (!box) return;
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    if (first && !items.length) box.innerHTML = '<p class="empty" id="hello">Hãy gửi lời chào tới ' + e(T.user.name) + '. Tin nhắn chỉ gồm chữ; muốn nói chuyện thì bấm gọi thoại hoặc gọi video ở trên.</p>';
    var prevDay = box.dataset.day || '';
    items.forEach(function (m) {
      if (m.id <= T.last || document.getElementById('m' + m.id)) return;
      var h = document.getElementById('hello'); if (h) h.remove();
      var day = m.time.slice(0, 10);
      if (day !== prevDay) { box.insertAdjacentHTML('beforeend', '<div class="mday">' + e(day) + '</div>'); prevDay = day; }
      box.insertAdjacentHTML('beforeend', bubble(m));
      T.last = Math.max(T.last, m.id);
    });
    box.dataset.day = prevDay;
    var lastMine = box.querySelectorAll('.mb.me'); box.querySelectorAll('.seen').forEach(function (x) { x.remove(); });
    if (lastMine.length && seen && Number(lastMine[lastMine.length - 1].dataset.id) <= seen) lastMine[lastMine.length - 1].insertAdjacentHTML('beforeend', '<span class="seen">Đã xem</span>');
    if (first || nearBottom || items.some(function (m) { return m.mine; })) box.scrollTop = box.scrollHeight;
  }
  function bubble(m) {
    if (m.kind === 'call') return '<div class="msys" id="m' + m.id + '">' + ico('phone') + e(m.text) + ' · ' + e(m.time.slice(11)) + '</div>';
    return '<div class="mb ' + (m.mine ? 'me' : 'them') + (m.recalled ? ' rc' : '') + '" id="m' + m.id + '" data-id="' + m.id + '"' + (m.canRecall ? ' data-recall="1"' : '') + '>' +
      '<div class="bwrap"><button class="bub" data-a="msgMenu" data-id="' + m.id + '" aria-haspopup="true" aria-label="Tin nhắn, bấm để xem thao tác">' + (m.recalled ? (m.mine ? 'Bạn đã thu hồi một tin nhắn' : 'Tin nhắn đã được thu hồi') : linkify(m.text)) + '</button>' +
      (m.recalled ? '' : '<button class="mdots" data-a="msgMenu" data-id="' + m.id + '" aria-label="Thao tác với tin nhắn">⋯</button>') + '</div><span class="mt">' + e(m.time.slice(11)) + '</span></div>';
  }
  function linkify(t) { return e(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); }
  function send(f, done) {
    var t = f.elements.text, v = t.value.trim();
    if (!v) { done(); return; }
    t.value = ''; grow(t);
    A().api('chat/' + T.peer, { method: 'POST', body: { text: v } }).then(function (m) { T.msgs[m.id] = m; add([m]); done(); t.focus(); }).catch(function (x) { t.value = v; A().toast(x.message); done(); });
  }
  function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }
  function stopPoll() { if (T.poll) { clearInterval(T.poll); T.poll = null; } T.peer = 0; var a = document.getElementById('app'); if (a) a.classList.remove('in-chat'); }

  /* ---------- calls (WebRTC) ---------- */
  var ICONS = {
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    send: '<path d="M4 12l16-8-6 16-2-7z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    micoff: '<path d="M4 4l16 16M9 9v2a3 3 0 0 0 5 2M15 10V6a3 3 0 0 0-6 0M5 11a7 7 0 0 0 11 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3"/>',
    cam: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    camoff: '<path d="M3 3l18 18M16 16H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2M10 6h4a2 2 0 0 1 2 2v4l6-3v10"/>',
    hang: '<path d="M3 15c5-5 13-5 18 0l-2.5 2.5-3-1.5v-3a10 10 0 0 0-7 0v3l-3 1.5z"/>',
    flip: '<path d="M4 7h11l-3-3M20 17H9l3 3"/>'
  };
  function ico(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
  function iceCfg() { return { iceServers: (A().C.ice && A().C.ice.length) ? A().C.ice : [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }; }
  function media(kind) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('Trình duyệt này không hỗ trợ gọi. Hãy dùng Chrome, Safari hoặc Edge bản mới.'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: kind === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false }).catch(function (x) {
      throw new Error(x && x.name === 'NotAllowedError' ? 'Anh/chị cần cho phép dùng micro' + (kind === 'video' ? ' và camera' : '') + ' để gọi. Bấm biểu tượng ổ khoá trên thanh địa chỉ để bật lại.' : 'Không mở được micro/camera trên máy này.');
    });
  }
  function gathered(pc) {
    return new Promise(function (ok) {
      if (pc.iceGatheringState === 'complete') { ok(); return; }
      var t = setTimeout(ok, 2500);
      pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
    });
  }
  function newPC(c) {
    var pc = new RTCPeerConnection(iceCfg());
    c.stream.getTracks().forEach(function (t) { pc.addTrack(t, c.stream); });
    pc.ontrack = function (ev) { var v = document.getElementById('rv'); if (v && v.srcObject !== ev.streams[0]) { v.srcObject = ev.streams[0]; v.play().catch(function () {}); } };
    pc.onconnectionstatechange = function () {
      if (pc.connectionState === 'connected') { if (!c.start) { c.start = Date.now(); tick(); } status(''); }
      if (pc.connectionState === 'disconnected') status('Mạng chập chờn, đang kết nối lại…');
      if (pc.connectionState === 'failed') { status('Không kết nối được (mạng chặn cuộc gọi trực tiếp).'); setTimeout(function () { hangup(true); }, 2500); }
    };
    return pc;
  }
  function startCall(kind) {
    if (T.call) return;
    var u = T.user; if (!u) return;
    var c = T.call = { kind: kind, role: 'caller', other: u };
    ui();
    status('Đang mở ' + (kind === 'video' ? 'camera…' : 'micro…'));
    media(kind).then(function (s) {
      c.stream = s; local();
      c.pc = newPC(c);
      return c.pc.createOffer().then(function (o) { return c.pc.setLocalDescription(o); }).then(function () { return gathered(c.pc); });
    }).then(function () {
      if (!T.call) return;
      status('Đang gọi…');
      return A().api('calls', { method: 'POST', body: { to: u.id, kind: kind, offer: c.pc.localDescription.sdp } }).then(function (r) {
        c.id = r.id; if (!r.online) status('Đang gọi… (' + A().last(u.name) + ' có thể không mở app lúc này)');
        tone(true); watch();
      });
    }).catch(function (x) { A().toast(x.message); cleanup(); });
  }
  function watch() {
    var c = T.call; if (!c) return;
    c.watch = setInterval(function () {
      A().api('calls/' + c.id).then(function (k) {
        if (!T.call || T.call !== c) return;
        if (c.role === 'caller' && k.status === 'accepted' && !c.answered && k.answer) {
          c.answered = true; tone(false); status('Đang kết nối…');
          c.pc.setRemoteDescription({ type: 'answer', sdp: k.answer }).catch(function () { status('Không kết nối được.'); });
        }
        if (['declined', 'missed', 'ended', 'cancelled'].indexOf(k.status) !== -1) {
          status(k.status === 'declined' ? A().last(c.other.name) + ' đang bận, chưa nghe máy.' : k.status === 'missed' ? 'Không có người nghe máy.' : 'Cuộc gọi đã kết thúc.');
          setTimeout(function () { cleanup(); }, 1600);
        }
      }).catch(function () {});
    }, 1500);
  }
  function incoming(k) {
    T.ringing = k.id;
    var c = T.call = { id: k.id, kind: k.kind, role: 'callee', other: k.from };
    ui(true);
    tone(true, true);
    c.ringTimer = setTimeout(function () { if (T.call === c && !c.pc) cleanup(); }, 45000);
    watch();
    if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
  }
  function accept() {
    var c = T.call; if (!c || c.pc) return;
    tone(false); clearTimeout(c.ringTimer);
    document.getElementById('callbar').innerHTML = controls();
    status('Đang kết nối…');
    A().api('calls/' + c.id).then(function (k) {
      if (k.status !== 'ringing') throw new Error('Cuộc gọi đã kết thúc.');
      return media(c.kind).then(function (s) {
        c.stream = s; local();
        c.pc = newPC(c);
        return c.pc.setRemoteDescription({ type: 'offer', sdp: k.offer });
      });
    }).then(function () { return c.pc.createAnswer(); }).then(function (a) { return c.pc.setLocalDescription(a); }).then(function () { return gathered(c.pc); })
      .then(function () { return A().api('calls/' + c.id + '/answer', { method: 'POST', body: { answer: c.pc.localDescription.sdp } }); })
      .catch(function (x) { A().toast(x.message); hangup(); });
  }
  function hangup(silent) {
    var c = T.call; if (!c) return;
    if (c.id) A().api('calls/' + c.id + '/end', { method: 'POST', body: { secs: c.start ? Math.round((Date.now() - c.start) / 1000) : 0 } }).catch(function () {}).then(function () { if (T.peer) pull(); });
    if (!silent) status('Đã kết thúc');
    cleanup();
  }
  function cleanup() {
    var c = T.call; if (!c) return;
    tone(false); clearInterval(c.watch); clearInterval(c.clock); clearTimeout(c.ringTimer);
    if (c.pc) try { c.pc.close(); } catch (x) { /* ignore */ }
    if (c.stream) c.stream.getTracks().forEach(function (t) { t.stop(); });
    T.call = null;
    var o = document.getElementById('callui'); if (o) o.remove();
    document.body.classList.remove('calling');
  }
  function ui(ring) {
    var c = T.call, o = c.other || {};
    var old = document.getElementById('callui'); if (old) old.remove();
    document.body.insertAdjacentHTML('beforeend', '<div class="callui ' + c.kind + '" id="callui" role="dialog" aria-modal="true" aria-label="Cuộc gọi với ' + e(o.name) + '">' +
      '<video id="rv" autoplay playsinline></video><video id="lv" autoplay playsinline muted></video>' +
      '<div class="cinfo"><span class="cbig">' + A().av(o, 96) + '</span><div class="cname">' + e(o.name) + '</div><div class="cstat" id="cstat">' + (ring ? (c.kind === 'video' ? 'Đang gọi video cho bạn…' : 'Đang gọi cho bạn…') : '') + '</div><div class="ctime" id="ctime"></div></div>' +
      '<div class="cbar" id="callbar">' + (ring ? '<button class="cb dec" data-a="callDecline" aria-label="Từ chối">' + ico('hang') + '<span>Từ chối</span></button><button class="cb acc" data-a="callAccept" aria-label="Nghe máy">' + ico(c.kind === 'video' ? 'video' : 'phone') + '<span>Nghe máy</span></button>' : controls()) + '</div></div>');
    document.body.classList.add('calling');
  }
  function controls() {
    var c = T.call;
    return '<button class="cb" data-a="callMute" aria-pressed="false" aria-label="Tắt micro">' + ico('mic') + '<span>Micro</span></button>' +
      (c.kind === 'video' ? '<button class="cb" data-a="callCam" aria-pressed="false" aria-label="Tắt camera">' + ico('cam') + '<span>Camera</span></button><button class="cb" data-a="callFlip" aria-label="Đổi camera">' + ico('flip') + '<span>Đổi cam</span></button>' : '') +
      '<button class="cb dec" data-a="callEnd" aria-label="Kết thúc">' + ico('hang') + '<span>Kết thúc</span></button>';
  }
  function local() { var v = document.getElementById('lv'); if (v && T.call) { v.srcObject = T.call.stream; v.play().catch(function () {}); var o = document.getElementById('callui'); if (o) o.classList.add('has-local'); } }
  function status(t) { var s = document.getElementById('cstat'); if (s) s.textContent = t; var o = document.getElementById('callui'); if (o) o.classList.toggle('live', !t && !!(T.call && T.call.start)); }
  function tick() { var c = T.call; c.clock = setInterval(function () { var s = Math.round((Date.now() - c.start) / 1000), el = document.getElementById('ctime'); if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000); }
  function flip() {
    var c = T.call; if (!c || c.kind !== 'video') return;
    c.facing = c.facing === 'environment' ? 'user' : 'environment';
    navigator.mediaDevices.getUserMedia({ video: { facingMode: c.facing } }).then(function (s) {
      var nt = s.getVideoTracks()[0], sender = c.pc && c.pc.getSenders().find(function (x) { return x.track && x.track.kind === 'video'; });
      if (sender) sender.replaceTrack(nt);
      c.stream.getVideoTracks().forEach(function (t) { c.stream.removeTrack(t); t.stop(); });
      c.stream.addTrack(nt); local();
    }).catch(function () { A().toast('Máy này chỉ có một camera.'); });
  }
  /* ringtone without audio files */
  var AC = null, ringT = null;
  function tone(on, incomingRing) {
    clearInterval(ringT); ringT = null;
    if (!on) return;
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (x) { return; }
    var beep = function () {
      if (!AC) return;
      var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = incomingRing ? 660 : 440;
      g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.18, AC.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (incomingRing ? 0.9 : 1.2));
      o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + 1.3);
    };
    beep(); ringT = setInterval(beep, incomingRing ? 1600 : 3000);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a;
    if (a === 'callStart') { ev.preventDefault(); ev.stopImmediatePropagation(); startCall(el.dataset.v); }
    else if (a === 'callStartTo') { ev.preventDefault(); ev.stopImmediatePropagation(); A().api('chat/' + el.dataset.id).then(function (r) { T.user = r.user; startCall(el.dataset.v); }).catch(function (x) { A().toast(x.message); }); }
    else if (a === 'callAccept') { ev.stopImmediatePropagation(); accept(); }
    else if (a === 'callDecline' || a === 'callEnd') { ev.stopImmediatePropagation(); hangup(); }
    else if (a === 'callMute' || a === 'callCam') {
      ev.stopImmediatePropagation();
      var c = T.call; if (!c || !c.stream) return;
      var tracks = a === 'callMute' ? c.stream.getAudioTracks() : c.stream.getVideoTracks();
      var off = el.getAttribute('aria-pressed') !== 'true';
      tracks.forEach(function (t) { t.enabled = !off; });
      el.setAttribute('aria-pressed', off); el.innerHTML = ico(a === 'callMute' ? (off ? 'micoff' : 'mic') : (off ? 'camoff' : 'cam')) + '<span>' + (a === 'callMute' ? 'Micro' : 'Camera') + '</span>';
    }
    else if (a === 'callFlip') { ev.stopImmediatePropagation(); flip(); }
    else if (a === 'msgMenu') { ev.preventDefault(); ev.stopImmediatePropagation(); var sel = window.getSelection && String(window.getSelection()); if (!sel) msgMenu(Number(el.dataset.id)); }
    else if (a === 'msheetBg') { if (ev.target === el) { ev.stopImmediatePropagation(); closeSheet(); } }
    else if (a === 'msheetClose') { ev.stopImmediatePropagation(); closeSheet(); }
    else if (a === 'msgCopy') { ev.stopImmediatePropagation(); var mm = T.msgs[el.dataset.id]; if (mm && navigator.clipboard) navigator.clipboard.writeText(mm.text).then(function () { A().toast('Đã sao chép.'); }); closeSheet(); }
    else if (a === 'msgRecall') { ev.stopImmediatePropagation(); if (!confirmIn(el, 'Bấm lần nữa để thu hồi')) return; A().api('chat/msg/' + el.dataset.id + '/recall', { method: 'POST' }).then(function () { markRecalled(Number(el.dataset.id)); closeSheet(); A().toast('Đã thu hồi tin nhắn.'); }).catch(function (x) { closeSheet(); A().toast(x.message); }); }
    else if (a === 'msgDel') { ev.stopImmediatePropagation(); if (!confirmIn(el, 'Bấm lần nữa để xoá')) return; A().api('chat/msg/' + el.dataset.id + '/delete', { method: 'POST' }).then(function () { var x = document.getElementById('m' + el.dataset.id); if (x) x.remove(); delete T.msgs[el.dataset.id]; closeSheet(); A().toast('Đã xoá ở phía bạn.'); }).catch(function (x) { closeSheet(); A().toast(x.message); }); }
    else if (a === 'chatMenu') { ev.preventDefault(); ev.stopImmediatePropagation(); sheet('<div class="ms-prev">Cuộc trò chuyện với ' + e(T.user.name) + '</div><button class="ms-i" data-a="chatGoProfile">Xem trang cá nhân</button><button class="ms-i bad" data-a="chatClear">Xoá cuộc trò chuyện ở phía tôi<small>Chỉ xoá trên tài khoản của bạn, người kia vẫn còn</small></button><div class="ms-note">Tin nhắn chỉ bạn và ' + e(A().last(T.user.name)) + ' xem được. Ban quản trị không xem được tin nhắn của hội viên.</div>'); }
    else if (a === 'chatGoProfile') { ev.stopImmediatePropagation(); closeSheet(); location.hash = 'member-' + T.user.id; }
    else if (a === 'chatClear') { ev.stopImmediatePropagation(); if (!confirmIn(el, 'Bấm lần nữa để xoá toàn bộ')) return; A().api('chat/' + T.user.id + '/clear', { method: 'POST' }).then(function () { closeSheet(); A().toast('Đã xoá cuộc trò chuyện ở phía bạn.'); location.hash = 'chat'; }).catch(function (x) { closeSheet(); A().toast(x.message); }); }
    else if (a === 'chatOlder') { ev.preventDefault(); ev.stopImmediatePropagation(); older(); }
  }, true);
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'ctext') grow(t);
    if (t.dataset && t.dataset.chatq) { clearTimeout(T.qt); T.q = t.value; T.qt = setTimeout(function () { T.focusQ = true; list(); }, 250); }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && document.getElementById('msheet')) { closeSheet(); return; }
    if (ev.target.id === 'ctext' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && window.matchMedia('(min-width: 700px)').matches) { ev.preventDefault(); ev.target.form.requestSubmit(); }
    if (ev.key === 'Escape' && T.call && !T.call.pc && T.call.role === 'callee') hangup();
  });
  window.addEventListener('hashchange', function () { if (!/^#chat-\d+$/.test(location.hash)) stopPoll(); });
  window.addEventListener('beforeunload', function () { if (T.call && T.call.id) fetch('/api/calls/' + T.call.id + '/end', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'X-YBA': '1', 'Content-Type': 'application/json' }, body: '{}' }); });

  window.YBAChat = {
    route: function (name, id) { return name === 'chat' && id ? convo(id) : list(); },
    submit: function (k, f, d, done) { if (k === 'chatSend') { send(f, done); return true; } return false; },
    ico: ico, start: startPing, badge: badge
  };
  (function wait() { if (window.YBAApp) startPing(); else setTimeout(wait, 200); })();
})();
