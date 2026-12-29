/* Rally co-driver — Deonice: zajedničke staze, profili vozača i tabele vremena.
 * Server: /api/* (Netlify funkcija + baza), nalozi: Netlify Identity. */
(function () {
  'use strict';
  var L_ = window.L;

  var A = window.Suvozac, ID = window.NetlifyIdentity;
  var $ = function (id) { return document.getElementById(id); };
  var UI = window.UI, T = A.T, esc = A.esc, fmtTime = A.fmtTime;

  var me = { user: null, profile: null, admin: false, loaded: false };
  var stages = [], pending = [], detailId = null, authMode = 'login', idSettings = null;

  /* ---------------- server ---------------- */
  function api(method, path, body) {
    return fetch('/api/' + path, {
      method: method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || ('http' + r.status)); e.status = r.status; e.code = j.error; throw e; }
        return j;
      });
    });
  }
  function errText(e) {
    var map = { nickname_taken: 'nickTaken', nickname: 'nickBad', profile: 'needProfile', login: 'loginToRank', too_fast: 'tooFast',
      implausible: 'implausible', event_runs: 'lineRuns', not_ready: 'lineNotReady', locked: 'lateRun', overlap: 'evOverlap', dates: 'evDates', name: 'evName', http404: 'serverOff', http502: 'serverOff', http503: 'serverOff' };
    return T(map[e.code] || (e.status ? 'netErr' : 'netErr'));
  }

  function refreshMe() {
    return api('GET', 'me').then(function (j) {
      me.user = j.user; me.profile = j.profile; me.admin = j.admin; me.loaded = true;
      renderAuthBar(); flushPending();
      return me;
    }).catch(function () { me.loaded = true; renderAuthBar(); return me; });
  }

  /* ---------------- prijava ---------------- */
  function renderAuthBar() {
    renderAccount();
    var b = $('authBar');
    if (!me.user) {
      b.innerHTML = '<div class="ab-txt">' + esc(T('loginToRank')) + '</div><button type="button" class="primary" id="abLogin">' + esc(T('login')) + '</button>';
    } else if (!me.profile) {
      b.innerHTML = '<div class="ab-txt">' + esc(T('needProfile')) + '</div><button type="button" class="primary" id="abProfile">' + esc(T('driverName')) + '</button>';
    } else {
      b.innerHTML = '<div class="ab-me">' + UI.icon('account') + '<span><b>' + esc(me.profile.nickname) + '</b>' +
        '<small>' + esc(me.profile.car || me.user.email || '') + (me.admin ? ', ' + esc(T('admin').toLowerCase()) : '') + '</small></span></div>' +
        '<button type="button" class="ghost" id="abProfile">' + esc(T('account')) + '</button>';
    }
    var l = $('abLogin'); if (l) l.onclick = openAuth;
    var p = $('abProfile'); if (p) p.onclick = me.profile ? function () { UI.open('pgAccount'); } : openProfile;
  }

  /* ---------------- Account: ime vozača, privatnost, odjava, brisanje ---------------- */
  function renderAccount() {
    function row(ic, key, id, val, red) {
      return '<button type="button" class="mrow' + (red ? ' red' : '') + '" ' + id + '>' + UI.icon(ic) + '<span>' + esc(T(key)) + '</span>' +
        (val != null ? '<b class="mval">' + esc(val) + '</b>' + '<i class="ic chev">' + UI.icon('chevron') + '</i>' : '') + '</button>';
    }
    var priv = row('privacy', 'privacy', 'data-open="pgPrivacy"', '');
    $('accountBox').innerHTML = !me.user
      ? '<p class="tip">' + esc(T('loginToRank')) + '</p><button type="button" class="primary wide" id="acLogin">' + esc(T('login')) + '</button><div class="mgroup">' + priv + '</div>'
      : '<div class="mgroup">' + row('account', 'driverName', 'id="acName"', me.profile ? me.profile.nickname : '') + priv + row('signout', 'signOut', 'id="acOut"') + '</div>' +
        '<div class="mgroup">' + row('trash', 'delAcc', 'id="acDel"', null, true) + '</div><p class="tip center">' + esc(me.user.email || '') + '</p>';
    if ($('acLogin')) $('acLogin').onclick = openAuth;
    if ($('acName')) $('acName').onclick = openProfile;
    if ($('acOut')) $('acOut').onclick = signOut;
    if ($('acDel')) $('acDel').onclick = function () { $('delMsg').textContent = ''; $('btnDelYes').disabled = false; $('dlgDelete').showModal(); };
  }
  function forgetMe() { me.user = null; me.profile = null; me.admin = false; renderAuthBar(); loadAll(); }
  function signOut() { ID.logout().catch(function () {}).then(function () { forgetMe(); A.toast(T('signedOut')); }); }
  $('btnDelYes').onclick = function () {
    var b = this; b.disabled = true; $('delMsg').textContent = T('loading');
    api('DELETE', 'account').then(function () {
      setPendingRuns([]);                                 // neposlata vremena pripadala su obrisanom nalogu
      return ID.logout().catch(function () {});           // nalog više ne postoji; ovo samo čisti prijavu na telefonu
    }).then(function () { $('dlgDelete').close(); forgetMe(); A.toast(T('delAccDone'), 5000); })
      .catch(function (e) { b.disabled = false; $('delMsg').textContent = T('delAccErr'); console.error(e); });
  };
  function renderPrivacy() { $('privacyBox').innerHTML = window.privacyHtml(A.settings.lang, esc); }
  UI.onOpen.pgPrivacy = renderPrivacy;
  UI.onOpen.pgAccount = function () { renderAccount(); if (!me.loaded) refreshMe(); };

  function openAuth() {
    $('authMsg').textContent = '';
    $('authWhy').hidden = !linkId(); $('authWhy').textContent = linkId() ? T('loginForProp') : '';
    setAuthMode('login');
    ID.getSettings().then(function (st) {
      idSettings = st;
      $('btnGoogle').hidden = !(st.providers && st.providers.google);
      $('authForm').querySelector('.or').hidden = $('btnGoogle').hidden;
      document.querySelector('.tab3[data-am="signup"]').hidden = !!st.disableSignup;
    }).catch(function () { $('authMsg').textContent = T('authOff'); $('btnGoogle').hidden = true; $('authForm').querySelector('.or').hidden = true; });
    $('dlgAuth').showModal();
  }
  function setAuthMode(m) {
    authMode = m;
    document.querySelectorAll('.tab3').forEach(function (t) { t.classList.toggle('on', t.dataset.am === m); });
    $('authTitle').textContent = m === 'login' ? T('login') : T('signup');
    $('btnAuthGo').textContent = m === 'login' ? T('login') : T('signup');
    $('auPass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('btnForgot').hidden = m !== 'login';
  }
  document.querySelectorAll('.tab3').forEach(function (t) { t.onclick = function () { setAuthMode(t.dataset.am); }; });
  $('btnGoogle').onclick = function () { try { ID.oauthLogin('google'); } catch (e) { $('authMsg').textContent = T('authOff'); } };
  $('authForm').addEventListener('submit', function (e) {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    var email = $('auEmail').value.trim(), pass = $('auPass').value;
    if (!email || pass.length < 6) { $('authMsg').textContent = T('authErr'); return; }
    $('authMsg').textContent = T('loading');
    var p = authMode === 'login' ? ID.login(email, pass) : ID.signup(email, pass);
    p.then(function (u) {
      $('auPass').value = '';
      if (authMode === 'signup' && !(idSettings && idSettings.autoconfirm) && !(u && u.confirmedAt)) {
        $('authMsg').textContent = T('confirmSent'); setAuthMode('login'); return;
      }
      $('dlgAuth').close();
      return refreshMe().then(function () { if (linkId()) { openLinked(); return; } if (!me.profile) openProfile(); loadAll(); });
    }).catch(function () { $('authMsg').textContent = T('authErr'); });
  });
  $('btnForgot').onclick = function () {
    var email = $('auEmail').value.trim(); if (!email) { $('auEmail').focus(); return; }
    ID.requestPasswordRecovery(email).then(function () { $('authMsg').textContent = T('resetSent'); })
      .catch(function () { $('authMsg').textContent = T('authErr'); });
  };

  function openProfile() {
    if (!me.user) { openAuth(); return; }
    $('pfEmail').textContent = me.user.email || '';
    $('pfNick').value = me.profile ? me.profile.nickname : (me.user.name || '').slice(0, 20);
    $('pfCar').value = me.profile ? (me.profile.car || '') : '';
    $('pfMsg').textContent = '';
    $('dlgProfile').showModal();
  }
  $('profileForm').addEventListener('submit', function (e) {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    $('pfMsg').textContent = T('loading');
    api('POST', 'profile', { nickname: $('pfNick').value, car: $('pfCar').value }).then(function (j) {
      me.profile = j.profile; renderAuthBar(); $('dlgProfile').close(); flushPending(); loadAll();
    }).catch(function (err) { $('pfMsg').textContent = errText(err); });
  });

  /* ---------------- spisak deonica ---------------- */
  function kindBadge(s) {
    var tag = s.status === 'draft' ? '<span class="kb apx">' + esc(T('draftTag')) + '</span>' : (s.accuracy === 'approximate' ? '<span class="kb apx">' + esc(T('approxTag')) + '</span>' : '');
    return tag + (s.kind === 'regularity'
      ? '<span class="kb reg">' + esc(T('kindReg').split(' — ')[0]) + ', ' + s.target_kmh + ' km/h</span>'
      : '<span class="kb closed">' + esc(T('kindClosed')) + '</span>');
  }
  function bestText(s) {
    if (!s.runs) return '';
    return s.kind === 'regularity' ? '±' + A.fmtNum(s.best_diff / 1000) + ' s' : fmtTime(s.best_ms);
  }
  function listHtml(html) { $('stList').innerHTML = html; $('offeredList').innerHTML = html; }
  function inLang(o) { return o ? o[A.settings.lang] || o.en : ''; }
  function climbTxt(m) { return (m > 0 ? '+' : (m < 0 ? '−' : '')) + Math.abs(m) + ' m'; }
  /* mesto, broj puta, visinska razlika, pa opis starta i cilja */
  function infoLine(s) { return [s.place, s.road ? T('roadN').replace('{n}', s.road) : '', s.climb_m != null ? T('climb').toLowerCase() + ' ' + climbTxt(s.climb_m) : ''].filter(Boolean).join(', '); }
  function endsHtml(s) { return s.start_label ? '<span class="ends"><span>' + esc(T('startW')) + ': <b>' + esc(inLang(s.start_label)) + '</b></span><span>' + esc(T('finishW')) + ': <b>' + esc(inLang(s.finish_label)) + '</b></span></span>' : ''; }
  function renderList() {
    // više krugova iste staze (npr. NAVAK) su jedna kartica
    var cards = [], groups = {};
    stages.forEach(function (s) { if (!s.group) { cards.push(s); return; } if (groups[s.group]) groups[s.group].list.push(s); else cards.push(groups[s.group] = { group: s.group, id: s.id, list: [s] }); });
    var html = !stages.length ? '<div class="empty">' + UI.icon('stages') + '<h2>' + esc(T('noStages')) + '</h2><p>' + esc(T('noStagesD')) + '</p><button type="button" class="primary" data-propose>' + esc(T('propose')) + '</button></div>' : cards.map(function (s) {
      if (s.list) {
        var runs = s.list.reduce(function (n, x) { return n + (x.runs || 0); }, 0);
        return '<button type="button" class="scard" data-id="' + s.id + '"><span class="sc-top"><b>' + esc(s.group) + '</b>' + kindBadge(s.list[0]) + '</span>' +
          '<span class="sc-bot"><span>' + esc(A.plural('circuitsN', s.list.length)) + ', ' + esc(s.list[0].place || '') + '</span><span>' + esc(A.plural('runsP', runs)) + '</span></span></button>';
      }
      if (s.loop || s.timing === 'events') return '<button type="button" class="scard" data-id="' + s.id + '"><span class="sc-top"><b>' + esc(s.name) + '</b><span class="tags">' + kindBadge(s) + '</span></span>' +
        (!s.loop ? '<span class="sc-info">' + esc(infoLine(s)) + endsHtml(s) + '</span>' : '') +
        '<span class="sc-bot"><span>' + A.fmtNum((s.official_m || s.length_m) / 1000, 2) + ' km' + (s.loop ? ', ' + esc(s.place || '') : '') + '</span>' +
        (s.timing === 'events' ? '<span class="' + (s.event ? 'open' : '') + '">' + esc(s.event ? T('timingOpen') : T('timingShut')) + '</span>' : (s.runs ? '<span class="best">' + esc(T('bestTime')) + ' ' + bestText(s) + '</span>' : '')) + '</span></button>';
      return '<button type="button" class="scard" data-id="' + s.id + '"><span class="sc-top"><b>' + esc(s.name) + '</b>' + kindBadge(s) + '</span>' +
        '<span class="sc-bot"><span>' + A.fmtNum(s.length_m / 1000) + ' km, ' + esc(A.plural('runsP', s.runs || 0)) + '</span>' +
        (s.runs ? '<span class="best">' + esc(T('bestTime')) + ' ' + bestText(s) + '</span>' : '') + '</span></button>';
    }).join('');
    listHtml(html);
  }
  function onList(e) {
    var b = e.target.closest('.scard'); if (b) { openDetail(+b.dataset.id); return; }
    if (e.target.closest('[data-propose]')) { UI.tab('stagesPage'); setStTab('prop'); }
  }
  $('stList').addEventListener('click', onList); $('offeredList').addEventListener('click', onList);

  function loadAll() {
    listHtml('<p class="tip">' + esc(T('loading')) + '</p>');
    api('GET', 'stages').then(function (j) { stages = j.stages || []; renderList(); })
      .catch(function (err) { listHtml('<p class="tip">' + esc(err.status === 404 ? T('serverOff') : T('netErr')) + '</p>'); });
    loadPending();
    if (detailId && !$('stagePage').hidden) openDetail(detailId); // npr. posle prijave: pokaži i moje rezultate
  }
  function loadPending() {
    if (!me.user) { pending = []; renderProposals(); return; }
    api('GET', 'stages?status=pending').then(function (j) { pending = j.stages || []; renderProposals(); }).catch(function () { pending = []; renderProposals(); });
  }

  /* ---------------- detalji: moji rezultati, pa tabela svih vozača ---------------- */
  function fmtDate(d) { return new Date(d).toLocaleDateString(A.settings.lang); }
  function fact(l, x) { return '<div><small>' + esc(l) + '</small><b>' + x + '</b></div>'; }
  function diffTxt(ms) { return '±' + A.fmtNum(ms / 1000); }

  function mineHtml(st, lb, mine) {
    var reg = st.kind === 'regularity', head = '<div class="minebox"><h3 class="lbh">' + esc(T('yourResults')) + '</h3>';
    if (!me.user) return head + '<p class="tip">' + esc(T('loginToRank')) + '</p><button type="button" class="secondary" id="dtLogin">' + esc(T('login')) + '</button></div>';
    if (!mine.length) return head + '<p class="tip">' + esc(T('noMine')) + '</p></div>';
    var best = mine.reduce(function (a, b) { return (reg ? b.diff_ms < a.diff_ms : b.time_ms < a.time_ms) ? b : a; });
    var avg = mine.reduce(function (s, r) { return s + r.time_ms; }, 0) / mine.length;
    return head + '<div class="stfacts">' + (lb.me ? fact(T('yourRank'), lb.me.rank) : '') + fact(T('bestTime'), fmtTime(best.time_ms)) +
      fact(T('lastRun'), fmtTime(mine[0].time_ms)) + fact(T('avgTime'), fmtTime(avg)) + '</div>' +
      '<details><summary>' + esc(T('allMine')) + ' (' + mine.length + ')</summary><table class="lb runs"><tbody>' + mine.map(function (r) {
        return '<tr' + (r === best ? ' class="best"' : '') + '><td>' + esc(fmtDate(r.date)) + '<small>' + esc(T('avg')) + ' ' + A.fmtNum(Number(r.avg_kmh || 0)) + ' km/h' +
          (r.max_kmh ? ', ' + esc(T('maxSp')) + ' ' + Math.round(r.max_kmh) + ' km/h' : '') + (r.jump ? ', ' + esc(T('jumpTag')) : '') + '</small></td>' +
          '<td class="tm">' + fmtTime(r.time_ms) + '</td>' + (reg ? '<td class="tm df">' + diffTxt(r.diff_ms) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></details></div>';
  }
  /* rows: sve vožnje (all) ili najbolja po vozaču */
  function rowsHtml(rows, reg, all) {
    return rows.map(function (x) {
      var info = [x.car, all ? fmtDate(x.date) : (x.runs > 1 ? A.plural('runsP', x.runs) : ''), x.jump ? T('jumpTag') : ''].filter(Boolean).join(', ');
      return '<tr' + (x.me ? ' class="me"' : '') + '><td class="rk r' + x.rank + '">' + x.rank + '</td><td><b>' + esc(x.nickname) + '</b><small>' + esc(info) + '</small></td>' +
        '<td class="tm">' + fmtTime(x.time_ms) + '</td>' + (reg ? '<td class="tm df">' + diffTxt(x.diff_ms) + '</td>' : '') + '</tr>';
    }).join('');
  }
  function tableHtml(rows, reg, all) {
    return rows.length ? '<table class="lb' + (all ? ' all' : '') + '"><thead><tr><th>#</th><th>' + esc(T('driver')) + '</th><th class="tm">' + esc(T('time')) + '</th>' +
      (reg ? '<th class="tm">' + esc(T('diff')) + '</th>' : '') + '</tr></thead><tbody>' + rowsHtml(rows, reg, all) + '</tbody></table>' : '<p class="tip">' + esc(T('noRuns2')) + '</p>';
  }

  /* ---------------- kružne staze ---------------- */
  function title(s) { return s.group ? A.varName(s) : s.name; }
  function descOf(s) { var d = s.descriptions; return d ? d[A.settings.lang] || d.en : s.description; }
  function fmtWhen(d) { return new Date(d).toLocaleString(A.settings.lang === 'sr' ? 'sr-Latn' : A.settings.lang, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  /* mala slika kruga: oblik i mesto starta */
  function outline(st) {
    var c = Pacenotes.moveStart(st.coords, st.start_m || 0), k = Math.cos(c[0][0] * Math.PI / 180), P = c.map(function (q) { return [q[1] * k, -q[0]]; });
    var xs = P.map(function (q) { return q[0]; }), ys = P.map(function (q) { return q[1]; }), x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    var w = Math.max.apply(null, xs) - x0, h = Math.max.apply(null, ys) - y0, s = Math.min(320 / w, 130 / h), f = function (q) { return ((q[0] - x0) * s + 12).toFixed(1) + ' ' + ((q[1] - y0) * s + 12).toFixed(1); };
    var a = f(P[0]).split(' ');
    return '<svg class="outline-map" viewBox="0 0 ' + (w * s + 24).toFixed(0) + ' ' + (h * s + 24).toFixed(0) + '" role="img" aria-label="' + esc(title(st)) + '"><path d="M' + P.map(f).join('L') + '"/><circle cx="' + a[0] + '" cy="' + a[1] + '" r="6"/></svg>';
  }
  function eventsHtml(st, shown) {
    if (st.timing !== 'events') return '';
    var now = Date.now(), list = st.events || [], next = list.filter(function (e) { return Date.parse(e.starts_at) > now; }).pop();
    var head = st.event ? '<p class="evnow open">' + esc(T('evOpen').replace('{n}', st.event.name).replace('{t}', fmtWhen(st.event.ends_at))) + '</p>'
      : '<p class="evnow">' + esc(T('timingLocked')) + (next ? '. ' + esc(T('evNext').replace('{n}', next.name).replace('{t}', fmtWhen(next.starts_at))) : '') + '</p>';
    var admin = !me.admin ? '' : '<div class="minebox"><h3 class="lbh">' + esc(T('evTitle')) + '</h3>' +
      (list.length ? list.map(function (e) {
        return '<div class="evrow"><span><b>' + esc(e.name) + '</b><small>' + esc(fmtWhen(e.starts_at)) + ' – ' + esc(fmtWhen(e.ends_at)) + '</small></span>' +
          '<button type="button" class="ghost" data-ev-edit="' + e.id + '">' + esc(T('edit')) + '</button><button type="button" class="ghost red" data-ev-del="' + e.id + '">' + esc(T('del')) + '</button></div>';
      }).join('') : '<p class="tip">' + esc(T('evNone')) + '</p>') + '<button type="button" class="secondary wide evadd" id="evAdd">' + esc(T('evAdd')) + '</button></div>';
    return head + admin;
  }
  /* izbor termina čija se tabela gleda */
  function eventChips(st, shown) {
    var now = Date.now(), list = (st.events || []).filter(function (e) { return Date.parse(e.starts_at) <= now; });
    if (st.timing !== 'events' || !list.length) return '';
    return '<div class="chips">' + list.map(function (e) { return '<button type="button" class="chip' + (shown && shown.id === e.id ? ' sel' : '') + '" data-ev="' + e.id + '"><b>' + esc(e.name) + '</b>' + esc(fmtDate(e.starts_at)) + '</button>'; }).join('') + '</div>';
  }
  function toLocal(iso) { var d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  function openEvent(st, ev) {
    $('evTitle2').textContent = T(ev ? 'evEdit' : 'evAdd'); $('evMsg').textContent = '';
    $('evName').value = ev ? ev.name : ''; $('evFrom').value = ev ? toLocal(ev.starts_at) : ''; $('evTo').value = ev ? toLocal(ev.ends_at) : '';
    $('eventForm').onsubmit = function (e) {
      if (e.submitter && e.submitter.value === 'cancel') return;
      e.preventDefault();
      var a = new Date($('evFrom').value), b = new Date($('evTo').value);
      if (isNaN(a) || isNaN(b) || b <= a) { $('evMsg').textContent = T('evDates'); return; }
      api('POST', 'stages/' + st.id + '/events' + (ev ? '/' + ev.id : ''), { name: $('evName').value, starts_at: a.toISOString(), ends_at: b.toISOString() })
        .then(function () { $('dlgEvent').close(); A.toast(T('evSaved')); openDetail(st.id); loadAll(); })
        .catch(function (err) { $('evMsg').textContent = errText(err); });
    };
    $('dlgEvent').showModal();
  }

  /* administrator pomera start i cilj: dodirom na stazu ili po 5 m */
  var moving = null;
  var faint = null;                                        // cela linija puta ispod izabrane deonice
  function endMove() { moving = null; if (faint) { faint.remove(); faint = null; } $('startBox').hidden = true; document.body.classList.remove('review'); if (A.state.mode === 'start') A.setMode('start'); }
  function moveStartUi(st) {
    UI.home();
    var m = st.start_m || 0, first = true;
    $('smEnds').hidden = $('smRoute').hidden = true; $('smHelp').textContent = T('moveStartD'); $('smSave').disabled = false;
    function show() { var s = Object.assign({}, st, { start_m: m }); A.loadStage(s, !first); first = false; moving = s; $('startBox').hidden = false; document.body.classList.add('review'); if (A.state.mode !== 'start') A.setMode('start'); $('smVal').textContent = Math.round(m) + ' m'; }
    function by(d) { m = ((m + d) % st.length_m + st.length_m) % st.length_m; show(); }
    A.hooks.onStartPick = function (lat, lng) { var q = Pacenotes.along(Pacenotes.moveStart(st.coords, m), lat, lng); if (q.dist > 60) A.toast(T('notOnRoute')); else by(q.s); };
    $('smMinus').onclick = function () { by(-5); }; $('smPlus').onclick = function () { by(5); };
    $('smSave').onclick = function () {
      api('POST', 'stages/' + st.id + '/start', { start_m: m }).then(function () { A.toast(T('startSaved'), 4000); $('btnClear').click(); openDetail(st.id); }).catch(function (e) { A.toast(errText(e)); });
    };
    $('smCancel').onclick = function () { $('btnClear').click(); openDetail(st.id); };
    show(); A.showRoute(true);
  }

  /* start i cilj deonice A→B: na postojećoj liniji se samo iseca, a dodir dalje na putu produžava liniju po putu (OSRM).
     Gruba linija (nacrt) prvo mora da se pretvori u pravu putanju između izabranih tačaka. */
  function moveLineUi(st) {
    UI.home();
    var track = st.track || st.coords, L = Pacenotes.lineLength(track), from = st.cut_from || 0, to = st.cut_to != null ? Math.min(L, st.cut_to) : L;
    var exact = st.track_exact !== false, end = 'from', first = true, busy = false, want = st.official_m || 0;
    function show() {
      var c = Pacenotes.cutLine(track, from, to), s = Object.assign({}, st, { coords: c, length_m: Math.round(to - from) });
      A.loadStage(s, !first); moving = s;
      if (faint) faint.remove();
      faint = L_.polyline(track, { color: '#000', weight: 4, opacity: 0.45, dashArray: '4 8', interactive: false }).addTo(A.map);
      $('startBox').hidden = false; document.body.classList.add('review'); if (A.state.mode !== 'start') A.setMode('start');
      $('smEnds').hidden = false; document.querySelectorAll('.tab6').forEach(function (b) { b.classList.toggle('on', b.dataset.end === end); });
      $('smHelp').textContent = T(exact ? 'moveLineD' : 'draftLineD').replace('{n}', want);
      $('smVal').textContent = Math.round(to - from) + ' m';
      var fits = !want || Math.abs((to - from) / want - 1) <= 0.05;
      $('smRoute').hidden = exact; $('smRoute').disabled = !fits; $('smSave').disabled = !exact;
      if (first) { first = false; A.showRoute(true); }
    }
    function put(s) {
      if (end === 'from') {
        from = Math.max(0, Math.min(s, L - 200)); if (to < from + 200) to = Math.min(L, from + 200);
        if (!exact) to = Math.min(L, from + want);         // nacrt: cilj odmah ide na zvaničnu dužinu od starta
      } else { to = Math.min(L, Math.max(s, 200)); if (from > to - 200) from = Math.max(0, to - 200); }
      show();
    }
    function by(d) { put((end === 'from' ? from : to) + d); }
    /* dodir van linije: put od izabranog mesta do kraja linije, samo ako je zaista njen nastavak */
    function extend(lat, lng) {
      if (busy) return; busy = true; A.toast(T('loading'));
      var a = end === 'from', tip = a ? track[0] : track[track.length - 1];
      A.roadBetween(a ? [[lat, lng], tip] : [tip, [lat, lng]]).then(function (road) {
        busy = false; if (!moving) return;
        var len = Pacenotes.lineLength(road), joint = a ? road[road.length - 1] : road[0], back = road.some(function (p) { var q = Pacenotes.along(track, p[0], p[1]); return q.dist < 12 && (a ? q.s : L - q.s) > 40; });
        if (len > 3000 || back || Pacenotes.along([tip, tip], joint[0], joint[1]).dist > 40) { A.toast(T('lineNotNext'), 5000); return; }
        track = a ? road.slice(0, -1).concat(track) : track.concat(road.slice(1));
        var L2 = Pacenotes.lineLength(track); if (a) { to += L2 - L; from = 0; } else to = L2; L = L2;
        show();
      }).catch(function () { busy = false; A.toast(T('routeErr'), 4000); });
    }
    A.hooks.onStartPick = function (lat, lng) {
      var q = Pacenotes.along(track, lat, lng);
      if (q.dist <= (exact ? 40 : 150)) put(q.s); else if (exact) extend(lat, lng); else A.toast(T('notOnRoute'));
    };
    document.querySelectorAll('.tab6').forEach(function (b) { b.onclick = function () { end = b.dataset.end; show(); }; });
    $('smMinus').onclick = function () { by(-5); }; $('smPlus').onclick = function () { by(5); };
    /* nacrt: prava putanja po putu; prihvata se samo ako prati zadati potez */
    $('smRoute').onclick = function () {
      var c = Pacenotes.cutLine(track, from, to), A1 = c[0], B1 = c[c.length - 1], mid = Pacenotes.cutLine(track, from, (from + to) / 2).pop(), rough = to - from;
      function good(road) { var n = Pacenotes.lineLength(road); return Math.abs(n / rough - 1) < 0.2 && road.every(function (p) { return Pacenotes.along(track, p[0], p[1]).dist < 150; }); }
      $('smRoute').disabled = true;
      A.roadBetween([A1, B1]).then(function (r) { return good(r) ? r : A.roadBetween([A1, mid, B1]); }).then(function (r) {
        if (!moving) return;
        if (!good(r)) { A.toast(T('lineNoRoad'), 6000); show(); return; }
        track = r; L = Pacenotes.lineLength(r); from = 0; to = L; exact = true; end = 'to'; show();
      }).catch(function () { A.toast(T('routeErr'), 4000); if (moving) show(); });
    };
    $('smSave').onclick = function () {
      api('POST', 'stages/' + st.id + '/line', { track: track, from_m: from, to_m: to }).then(function () { A.toast(T('lineSaved'), 4000); $('btnClear').click(); openDetail(st.id); loadAll(); }).catch(function (e) { A.toast(errText(e), 7000); });
    };
    $('smCancel').onclick = function () { $('btnClear').click(); openDetail(st.id); };
    show();
  }

  var detailEvent = null;
  function openDetail(id, eventId) {
    if (detailId !== id) detailEvent = null;
    if (eventId) detailEvent = eventId;
    var again = detailId === id && !$('stagePage').hidden;
    detailId = id; UI.open('stagePage');
    if (!again) $('stDetail').innerHTML = '<p class="tip">' + esc(T('loading')) + '</p>';
    var q = detailEvent ? 'event=' + detailEvent : '';
    Promise.all([api('GET', 'stages/' + id), api('GET', 'stages/' + id + '/leaderboard' + (q ? '?' + q : '')), api('GET', 'stages/' + id + '/runs' + (q ? '?' + q : ''))]).then(function (r) {
      if (detailId !== id) return;
      var st = r[0].stage, lb = r[1], all = r[2].rows || [], total = r[2].total || 0;
      var reg = st.kind === 'regularity', ev = st.timing === 'events', locked = A.isLocked(st), desc = descOf(st);
      st.title = title(st);
      var ready = st.status === 'draft' && st.track_exact && Math.abs(st.length_m / st.official_m - 1) <= 0.05;
      $('stDetail').innerHTML =
        (ev ? '<p class="warnbox">' + UI.icon('warn') + '<span>' + esc(T('closedWarn').replace('{n}', st.title)) + '</span></p>' : '') +
        '<div class="sthead"><h2>' + esc(st.group || st.name) + '</h2>' + kindBadge(st) + '</div>' +
        (st.variants ? '<div class="chips" id="dtVars">' + st.variants.map(function (v) {
          return '<button type="button" class="chip' + (v.id === id ? ' sel' : '') + '" data-var="' + v.id + '"><b>' + esc(v.variant ? v.variant[A.settings.lang] || v.variant.en : v.name) + '</b>' + A.fmtNum((v.official_m || v.length_m) / 1000, 2) + ' km</button>';
        }).join('') + '</div>' : '') +
        (st.loop || ev ? outline(st) : '') +
        (ev && !st.loop ? '<div class="sc-info">' + esc(infoLine(st)) + endsHtml(st) + '</div>' : '') +
        (desc ? '<p class="tip">' + esc(desc) + '</p>' : '') +
        (st.loop || ev ? '' : '<p class="tip">' + esc(reg ? T('kindRegD') : T('kindClosedD')) + '</p>') +
        '<div class="stfacts">' + (ev && !st.loop ? fact(T('lenOfficial'), A.fmtNum(st.official_m / 1000, 2) + ' km') + fact(T('lenMap'), A.fmtNum(st.length_m / 1000, 2) + ' km') + (st.climb_m != null ? fact(T('climb'), climbTxt(st.climb_m)) : '') : fact('km', A.fmtNum((st.official_m || st.length_m) / 1000, 2))) + (reg ? fact(T('targetTime'), fmtTime(st.target_ms)) : '') + (st.loop || ev ? fact(T('curvesW'), Pacenotes[st.loop ? 'analyzeLoop' : 'analyze'](st.coords, { step: A.settings.precision, maxRadius: A.settings.maxRadius }).notes.length) : '') + '</div>' +
        eventsHtml(st) +
        '<button type="button" class="primary wide" id="dtLoad">' + esc(T('loadDrive')) + '</button>' +
        (ev && !lb.event ? '' : mineHtml(st, lb, r[2].mine || [])) +
        '<h3 class="lbh">' + esc(T('leaderboard')) + '</h3>' + eventChips(st, lb.event) +
        (ev && !lb.event ? '<p class="tip">' + esc(T('evNoTable')) + '</p>' :
        '<div class="tabs"><button type="button" class="tab5 on" data-v="all">' + esc(T('allTimes')) + ' (' + total + ')</button><button type="button" class="tab5" data-v="best">' + esc(T('byDriver')) + '</button></div>' +
        '<div id="dtTable"></div><button type="button" class="ghost wide" id="dtMore" hidden>' + esc(T('showMore')) + '</button>') +
        (me.admin && (st.loop || ev) ? (st.note ? '<p class="tip">' + esc(T('adminNote')) + ': ' + esc(st.note) + '</p>' : '') + '<button type="button" class="secondary wide" id="dtStart">' + esc(T('moveStart')) + '</button>' : '') +
        (me.admin && st.status === 'draft' ? '<button type="button" class="primary wide" id="dtPublish"' + (ready ? '' : ' disabled') + '>' + esc(T('publishStage')) + '</button>' + (ready ? '' : '<p class="tip">' + esc(T('lineNotReady')) + '</p>') : '') +
        (me.admin && st.status === 'approved' && st.accuracy ? '<button type="button" class="secondary wide" id="dtAcc">' + esc(T(st.accuracy === 'approximate' ? 'markOk' : 'markApx')) + '</button>' : '') +
        (me.admin ? '<button type="button" class="slant danger-o" id="dtDel">' + esc(T('deleteStage')) + '</button>' : '');
      var view = 'all';
      function draw() {
        if (!$('dtTable')) return;
        $('dtTable').innerHTML = view === 'all' ? tableHtml(all, reg, true) : tableHtml(lb.rows || [], reg, false);
        $('dtMore').hidden = view !== 'all' || all.length >= total;
        document.querySelectorAll('.tab5').forEach(function (t) { t.classList.toggle('on', t.dataset.v === view); });
      }
      draw();
      document.querySelectorAll('.tab5').forEach(function (t) { t.onclick = function () { view = t.dataset.v; draw(); }; });
      if ($('dtMore')) $('dtMore').onclick = function () {
        var b = this; b.disabled = true;
        api('GET', 'stages/' + id + '/runs?offset=' + all.length + (lb.event ? '&event=' + lb.event.id : '')).then(function (j) { all = all.concat(j.rows); total = j.rows.length ? j.total : all.length; b.disabled = false; draw(); })
          .catch(function (e) { b.disabled = false; A.toast(errText(e)); });
      };
      document.querySelectorAll('#stDetail [data-var]').forEach(function (b) { b.onclick = function () { if (+b.dataset.var !== id) openDetail(+b.dataset.var); }; });
      document.querySelectorAll('#stDetail [data-ev]').forEach(function (b) { b.onclick = function () { openDetail(id, +b.dataset.ev); }; });
      if ($('evAdd')) $('evAdd').onclick = function () { openEvent(st, null); };
      document.querySelectorAll('[data-ev-edit]').forEach(function (b) { b.onclick = function () { openEvent(st, st.events.find(function (e) { return e.id === +b.dataset.evEdit; })); }; });
      document.querySelectorAll('[data-ev-del]').forEach(function (b) {
        b.onclick = function () { A.confirmBox(T('evDelAsk')).then(function (yes) { if (yes) api('DELETE', 'stages/' + id + '/events/' + b.dataset.evDel).then(function () { detailEvent = null; openDetail(id); loadAll(); }).catch(function (e) { A.toast(errText(e)); }); }); };
      });
      if ($('dtStart')) $('dtStart').onclick = function () { if (st.loop) moveStartUi(st); else moveLineUi(st); };
      if ($('dtPublish')) $('dtPublish').onclick = function () { api('POST', 'stages/' + id + '/publish', {}).then(function () { A.toast(T('published'), 4000); openDetail(id); loadAll(); }).catch(function (e) { A.toast(errText(e), 5000); }); };
      if ($('dtAcc')) $('dtAcc').onclick = function () { api('POST', 'stages/' + id + '/accuracy', { accuracy: st.accuracy === 'approximate' ? 'confirmed' : 'approximate' }).then(function () { openDetail(id); loadAll(); }).catch(function (e) { A.toast(errText(e)); }); };
      if ($('dtLogin')) $('dtLogin').onclick = openAuth;
      $('dtLoad').onclick = function () { UI.home(); A.loadStage(st); };
      var del = $('dtDel');
      if (del) del.onclick = function () {
        A.confirmBox(T('confirmDelete')).then(function (yes) {
          if (yes) api('DELETE', 'stages/' + st.id).then(function () { detailId = null; UI.back(); loadAll(); }).catch(function (e) { A.toast(errText(e)); });
        });
      };
    }).catch(function (err) { console.error(err); $('stDetail').innerHTML = '<p class="tip">' + esc(errText(err)) + '</p>'; });
  }

  /* ---------------- predlozi ---------------- */
  function renderProposals() {
    var cnt = $('propCount');
    var n = pending.filter(function (s) { return s.status === 'pending'; }).length;
    cnt.textContent = n; cnt.hidden = !n;
    renderProposeBox();
    var box = $('pendingList');
    if (!me.user) { box.innerHTML = ''; return; }
    if (!pending.length) { box.innerHTML = '<p class="tip">' + esc(T('pendingNone')) + '</p>'; return; }
    box.innerHTML = pending.map(function (s) {
      var st = s.status === 'rejected' ? T('statusRejected') : T('statusPending');
      return '<div class="scard pend" data-id="' + s.id + '"><span class="sc-top"><b>' + esc(s.name) + '</b>' + kindBadge(s) + '</span>' +
        '<span class="sc-bot"><span>' + A.fmtNum(s.length_m / 1000) + ' km, ' + esc(st) + (s.author ? ', ' + esc(T('by')) + ' ' + esc(s.author) : '') + '</span></span>' +
        (s.description ? '<small class="tip">' + esc(s.description) + '</small>' : '') +
        '<span class="row"><button type="button" class="ghost" data-act="map">' + esc(T('loadDrive')) + '</button>' +
        (me.admin && s.status === 'pending' ? '<button type="button" class="ghost danger-o" data-act="reject">' + esc(T('reject')) + '</button>' +
          '<button type="button" class="primary" data-act="approve">' + esc(T('approve')) + '</button>' : '') + '</span></div>';
    }).join('');
  }
  $('pendingList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var id = +b.closest('.pend').dataset.id, s = pending.find(function (x) { return x.id === id; });
    if (b.dataset.act === 'map') { UI.home(); if (me.admin && s.status === 'pending') review(s); else A.loadStage(s); return; }
    b.disabled = true;
    api('POST', 'stages/' + id + '/review', { action: b.dataset.act }).then(function () { loadAll(); })
      .catch(function (err) { b.disabled = false; A.toast(errText(err)); });
  });

  /* ---------------- pregled jednog predloga: ruta na mapi, Odobri i Odbij (samo administrator; server proverava) ---------------- */
  var reviewed = null;
  function endReview() { reviewed = null; $('reviewBox').hidden = true; document.body.classList.remove('review'); }
  A.hooks.onNewRoute = function () { endReview(); if (moving) endMove(); };                          // čim se na mapi otvori druga ruta, pregled je gotov
  function review(s) {
    A.loadStage(s);                                        // poziva i endReview za prethodni
    reviewed = s; document.body.classList.add('review');
    var done = s.status !== 'pending';
    $('rvMeta').textContent = (s.kind === 'regularity' ? T('kindReg') + ', ' + s.target_kmh + ' km/h' : T('kindClosed')) + ', ' + T('by') + ' ' + (s.author || '?') + '.' +
      (done ? ' ' + T(s.status === 'approved' ? 'propWasOk' : 'propWasNo') : '');
    $('rvDesc').textContent = s.description || '';
    $('rvYes').hidden = $('rvNo').hidden = done; $('rvYes').disabled = $('rvNo').disabled = false;
    $('reviewBox').hidden = false;
    A.showRoute(true);                                     // panel je sada viši, pa ponovo uklopi celu rutu
  }
  function decide(action) {
    var s = reviewed; if (!s) return;
    $('rvYes').disabled = $('rvNo').disabled = true;
    api('POST', 'stages/' + s.id + '/review', { action: action }).then(function () {
      A.toast(T(action === 'approve' ? 'propOk' : 'propNo'), 4000);
      if (reviewed === s) $('btnClear').click();
      UI.tab('stagesPage');
    }).catch(function (e) { $('rvYes').disabled = $('rvNo').disabled = false; A.toast(e.status === 403 || e.status === 401 ? T('adminOnly') : errText(e), 4000); });
  }
  $('rvYes').onclick = function () { decide('approve'); };
  $('rvNo').onclick = function () { decide('reject'); };

  /* link iz maila: /?predlog=12. Broj se pamti dok traje prijava (i preko Google-a), pa se posle nje otvara predlog. */
  function linkId() { try { return +sessionStorage.getItem('suvozac.predlog') || 0; } catch (e) { return 0; } }
  function clearLink() { try { sessionStorage.removeItem('suvozac.predlog'); } catch (e) {} }
  (function () {
    var q = new URLSearchParams(location.search), id = q.get('predlog'); if (id == null) return;
    q.delete('predlog');
    var rest = q.toString(); history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    if (/^\d{1,9}$/.test(id)) { try { sessionStorage.setItem('suvozac.predlog', id); } catch (e) {} }
  })();
  function openLinked() {
    var id = linkId(); if (!id) return;
    if ($('dlgLang').open) { $('dlgLang').addEventListener('close', openLinked, { once: true }); return; } // prvo otvaranje: prvo jezik
    if (!me.user) { openAuth(); return; }
    api('GET', 'stages/' + id + '/proposal').then(function (j) { clearLink(); UI.home(); review(j.stage); })
      .catch(function (e) {
        if (e.status === 401) { openAuth(); return; }
        if (e.status === 403 || e.status === 404) clearLink();
        A.toast(e.status === 403 ? T('adminOnly') : (e.status === 404 ? T('propGone') : errText(e)), 6000);
      });
  }

  function renderProposeBox() {
    var box = $('proposeBox');
    if (!me.user || !me.profile) { box.innerHTML = '<p class="tip">' + esc(me.user ? T('needProfile') : T('loginToRank')) + '</p>'; return; }
    var r = A.curRoute(), res = A.state.result;
    if (!r || !res || r.stage) { box.innerHTML = '<p class="tip">' + esc(T('noRouteForStage')) + '</p>'; return; }
    var km = A.fmtNum(res.route.length / 1000, 2);
    box.innerHTML = '<form id="propForm" class="pform"><h3>' + esc(T('propose')) + ', ' + km + ' km</h3><p class="tip">' + esc(T('proposeHint')) + '</p>' +
      '<label class="fld"><span>' + esc(T('stageName')) + '</span><input id="ppName" type="text" maxlength="60" value="' + esc(A.state.routeName || '') + '"></label>' +
      '<label class="kopt"><input type="radio" name="ppKind" value="regularity" checked><span><b>' + esc(T('kindReg')) + '</b><small>' + esc(T('kindRegD')) + '</small></span></label>' +
      '<label class="kopt"><input type="radio" name="ppKind" value="closed"><span><b>' + esc(T('kindClosed')) + '</b><small>' + esc(T('kindClosedD')) + '</small></span></label>' +
      '<div class="slrow" id="ppTargetRow"><div class="slhead"><b>' + esc(T('targetSpeed')) + '</b><span class="badge" id="ppTv">50 km/h</span></div>' +
      '<input id="ppTarget" type="range" min="20" max="90" step="5" value="50"></div>' +
      '<label class="fld"><span>' + esc(T('stageDesc')) + '</span><input id="ppDesc" type="text" maxlength="300"></label>' +
      '<p id="ppMsg" class="hint"></p><button type="submit" class="primary wide">' + esc(T('send')) + '</button></form>';
    $('ppTarget').oninput = function () { $('ppTv').textContent = this.value + ' km/h'; };
    box.querySelectorAll('input[name=ppKind]').forEach(function (r) { r.onchange = function () { $('ppTargetRow').hidden = this.value !== 'regularity'; }; });
    $('propForm').onsubmit = function (e) {
      e.preventDefault();
      var kind = box.querySelector('input[name=ppKind]:checked').value;
      // linija rute, proređena na ~10 m da predlog ne bude prevelik
      var R = res.route, coords = [], step = Math.max(1, Math.round(10 / R.step));
      for (var i = 0; i < R.n; i += step) { var p = R.latlng(i); coords.push([p[0], p[1]]); }
      var last = R.latlng(R.n - 1); coords.push([last[0], last[1]]);
      $('ppMsg').textContent = T('loading');
      api('POST', 'stages', { name: $('ppName').value, kind: kind, target_kmh: +$('ppTarget').value, description: $('ppDesc').value, coords: coords })
        .then(function () { $('ppMsg').textContent = T('sent'); A.toast(T('sent'), 3500); loadAll(); })
        .catch(function (err) { $('ppMsg').textContent = errText(err); });
    };
  }

  /* ---------------- tabovi i stranica ---------------- */
  function setStTab(v) {
    document.querySelectorAll('.tab2').forEach(function (x) { x.classList.toggle('on', x.dataset.st === v); });
    $('stList').hidden = v !== 'list'; $('stProp').hidden = v !== 'prop';
    if (v === 'prop') renderProposals();
  }
  document.querySelectorAll('.tab2').forEach(function (t) { t.onclick = function () { setStTab(t.dataset.st); }; });
  UI.onOpen.stagesPage = UI.onOpen.pgOffered = function () { (me.loaded ? Promise.resolve() : refreshMe()).then(loadAll); };

  /* ---------------- upis vremena posle vožnje deonice ---------------- */
  function pendingRuns() { return A.store('pendingRuns') || []; }
  function setPendingRuns(l) { try { A.store('pendingRuns', l); } catch (e) {} }
  function submit(run) {
    return api('POST', 'runs', run).then(function (j) {
      var msg = T('submitted').replace('{r}', j.rank).replace('{n}', j.of);
      A.toast(msg, 6000); A.sayText(msg);
      return true;
    });
  }
  function flushPending() {
    if (!me.user || !me.profile) return;
    var list = pendingRuns(); if (!list.length) return;
    var sent = 0, keep = [], late = 0;
    list.reduce(function (p, run) {
      return p.then(function () {
        return api('POST', 'runs', run).then(function () { sent++; }).catch(function (e) { if (!e.status || e.status >= 500 || e.status === 429) keep.push(run); else if (e.code === 'locked') late++; });
      });
    }, Promise.resolve()).then(function () {
      setPendingRuns(keep);
      if (sent && keep.length) setTimeout(flushPending, 22000); // server prima jednu vožnju na 20 s
      if (sent) A.toast(T('pendingSent').replace('{n}', sent), 4000); else if (late) A.toast(T('lateRun'), 6000);
    });
  }
  A.hooks.onFinish = function (f) {
    if (!f.stage) return;
    if (f.sim) { setTimeout(function () { A.toast(T('simNoRank'), 4000); }, 5500); return; }
    var run = { stage_id: f.stage.id, time_ms: f.ms, max_kmh: f.maxKmh, jump: f.jump, driven_at: new Date().toISOString() };
    var save = function () { var l = pendingRuns(); l.push(run); setPendingRuns(l.slice(-200)); };
    if (!me.user || !me.profile) { save(); setTimeout(function () { A.toast(T('willSubmit'), 5000); }, 5500); return; }
    setTimeout(function () {
      submit(run).catch(function (e) {
        if (!e.status || e.status >= 500) { save(); A.toast(T('willSubmit'), 5000); } else A.toast(errText(e), 5000);
      });
    }, 5000); // posle izgovorenog vremena
  };
  /* najbolji krug vožnje: šalje se odmah; vreme sa staze koja se meri samo tokom trke server prima samo dok termin traje */
  A.hooks.onLap = function (f) {
    var run = { stage_id: f.stage.id, time_ms: f.ms, max_kmh: f.maxKmh, jump: false, driven_at: new Date().toISOString() };
    var save = function () { var l = pendingRuns(); l.push(run); setPendingRuns(l.slice(-200)); };
    if (!me.user || !me.profile) { save(); A.toast(T('willSubmit'), 5000); return; }
    api('POST', 'runs', run).then(function (j) { A.toast(T('submitted').replace('{r}', j.rank).replace('{n}', j.of), 5000); })
      .catch(function (e) { if (!e.status || e.status >= 500 || e.status === 429) { save(); if (e.status === 429) setTimeout(flushPending, 22000); } else A.toast(errText(e), 6000); });
  };
  /* pred vožnju: da li je termin i dalje otvoren (sačuvana ruta i duže otvorena stranica mogu da imaju star podatak) */
  A.hooks.freshStage = function (st) {
    return api('GET', 'stages/' + st.id).then(function (j) { st.event = j.stage.event || null; st.variants = j.stage.variants || null; st.fresh = j.stage; return st; }).catch(function () { return st; });
  };
  A.hooks.onLang = function () { renderAuthBar(); renderList(); renderProposals(); };

  /* ---------------- pokretanje: link iz emaila / povratak sa Google-a ---------------- */
  if (ID && ID.handleAuthCallback) {
    ID.handleAuthCallback().then(function (r) {
      if (linkId()) { if (r && location.hash) history.replaceState(history.state, '', location.pathname + location.search); refreshMe().then(openLinked); return; }
      if (r) {
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        refreshMe().then(function () { UI.tab('stagesPage'); if (!me.profile && me.user) openProfile(); });
      } else refreshMe();
    }).catch(function () { refreshMe().then(openLinked); });
  }
  renderAuthBar();
})();
