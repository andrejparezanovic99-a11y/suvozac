/* Suvozač — Deonice: zajedničke staze, profili vozača i tabele vremena.
 * Server: /api/* (Netlify funkcija + baza), nalozi: Netlify Identity. */
(function () {
  'use strict';

  var A = window.Suvozac, ID = window.NetlifyIdentity;
  var $ = function (id) { return document.getElementById(id); };
  var T = A.T, esc = A.esc, fmtTime = A.fmtTime;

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
      implausible: 'implausible', http404: 'serverOff', http502: 'serverOff', http503: 'serverOff' };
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
    var b = $('authBar');
    if (!me.user) {
      b.innerHTML = '<div class="ab-txt">' + esc(T('loginToRank')) + '</div><button type="button" class="primary" id="abLogin">' + esc(T('login')) + '</button>';
    } else if (!me.profile) {
      b.innerHTML = '<div class="ab-txt">' + esc(T('needProfile')) + '</div><button type="button" class="primary" id="abProfile">' + esc(T('profile')) + '</button>';
    } else {
      b.innerHTML = '<div class="ab-me"><span class="avatar">' + esc(me.profile.nickname.slice(0, 1).toUpperCase()) + '</span><span><b>' + esc(me.profile.nickname) + '</b>' +
        '<small>' + esc(me.profile.car || me.user.email || '') + (me.admin ? ' · ' + esc(T('admin')) : '') + '</small></span></div>' +
        '<button type="button" class="ghost" id="abProfile">' + esc(T('profile')) + '</button>';
    }
    var l = $('abLogin'); if (l) l.onclick = openAuth;
    var p = $('abProfile'); if (p) p.onclick = openProfile;
  }

  function openAuth() {
    $('authMsg').textContent = '';
    setAuthMode('login');
    ID.getSettings().then(function (st) {
      idSettings = st;
      $('btnGoogle').hidden = !(st.providers && st.providers.google);
      $('authForm').querySelector('.or').hidden = $('btnGoogle').hidden;
      document.querySelector('.tab3[data-am="signup"]').hidden = !!st.disableSignup;
    }).catch(function () { $('authMsg').textContent = T('authOff'); $('btnGoogle').hidden = true; });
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
      return refreshMe().then(function () { if (!me.profile) openProfile(); loadAll(); });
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
  $('btnLogout').onclick = function () {
    ID.logout().catch(function () {}).then(function () {
      me.user = null; me.profile = null; me.admin = false; $('dlgProfile').close(); renderAuthBar(); loadAll();
    });
  };

  /* ---------------- spisak deonica ---------------- */
  function kindBadge(s) {
    return s.kind === 'regularity'
      ? '<span class="kb reg">' + esc(T('kindReg').split(' — ')[0]) + ' · ' + s.target_kmh + ' km/h</span>'
      : '<span class="kb closed">' + esc(T('kindClosed')) + '</span>';
  }
  function bestText(s) {
    if (!s.runs) return '';
    return s.kind === 'regularity' ? '±' + (s.best_diff / 1000).toFixed(1) + ' s' : fmtTime(s.best_ms);
  }
  function listHtml(html) { $('stList').innerHTML = html; $('offeredList').innerHTML = html; }
  function renderList() {
    var html = !stages.length ? '<p class="tip">' + esc(T('noStages')) + '</p>' : stages.map(function (s) {
      return '<button type="button" class="scard" data-id="' + s.id + '"><span class="sc-top"><b>' + esc(s.name) + '</b>' + kindBadge(s) + '</span>' +
        '<span class="sc-bot"><span>' + (s.length_m / 1000).toFixed(1) + ' km · ' + (s.runs || 0) + ' ' + esc(T('runsCount')) + '</span>' +
        (s.runs ? '<span class="best">' + esc(T('bestTime')) + ' ' + bestText(s) + '</span>' : '') + '</span></button>';
    }).join('');
    listHtml(html);
  }
  $('stList').addEventListener('click', function (e) { var b = e.target.closest('.scard'); if (b) openDetail(+b.dataset.id); });

  function loadAll() {
    listHtml('<p class="tip">' + esc(T('loading')) + '</p>');
    api('GET', 'stages').then(function (j) { stages = j.stages || []; renderList(); })
      .catch(function (err) { listHtml('<p class="tip">' + esc(err.status === 404 ? T('serverOff') : T('netErr')) + '</p>'); });
    loadPending();
    if (detailId) openDetail(detailId); // npr. posle prijave: pokaži i moje rezultate
  }
  function loadPending() {
    if (!me.user) { pending = []; renderProposals(); return; }
    api('GET', 'stages?status=pending').then(function (j) { pending = j.stages || []; renderProposals(); }).catch(function () { pending = []; renderProposals(); });
  }

  /* ---------------- ponuđene rute u Podešavanjima (iste odobrene deonice) ---------------- */
  var fromSettings = false;
  $('offeredAcc').addEventListener('toggle', function () { if (this.open) loadAll(); });
  $('offeredList').addEventListener('click', function (e) {
    var b = e.target.closest('.scard'); if (!b) return;
    fromSettings = true; A.openPage('stagesPage'); openDetail(+b.dataset.id);
    if (!me.loaded) refreshMe();
  });

  /* ---------------- detalji: moji rezultati, pa tabela svih vozača ---------------- */
  function fmtDate(d) { return new Date(d).toLocaleDateString(A.settings.lang); }
  function fact(l, x) { return '<div><small>' + esc(l) + '</small><b>' + x + '</b></div>'; }
  function diffTxt(ms) { return '±' + (ms / 1000).toFixed(1); }

  function mineHtml(st, lb, mine) {
    var reg = st.kind === 'regularity', head = '<div class="minebox"><h3 class="lbh">' + esc(T('yourResults')) + '</h3>';
    if (!me.user) return head + '<p class="tip">' + esc(T('loginToRank')) + '</p><button type="button" class="secondary" id="dtLogin">' + esc(T('login')) + '</button></div>';
    if (!mine.length) return head + '<p class="tip">' + esc(T('noMine')) + '</p></div>';
    var best = mine.reduce(function (a, b) { return (reg ? b.diff_ms < a.diff_ms : b.time_ms < a.time_ms) ? b : a; });
    var avg = mine.reduce(function (s, r) { return s + r.time_ms; }, 0) / mine.length;
    return head + '<div class="stfacts">' + (lb.me ? fact(T('yourRank'), lb.me.rank) : '') + fact(T('bestTime'), fmtTime(best.time_ms)) +
      fact(T('lastRun'), fmtTime(mine[0].time_ms)) + fact(T('avgTime'), fmtTime(avg)) + '</div>' +
      '<details><summary>' + esc(T('allMine')) + ' (' + mine.length + ')</summary><table class="lb runs"><tbody>' + mine.map(function (r) {
        return '<tr' + (r === best ? ' class="best"' : '') + '><td>' + esc(fmtDate(r.date)) + '<small>' + esc(T('avg')) + ' ' + Number(r.avg_kmh || 0).toFixed(1) + ' km/h' +
          (r.max_kmh ? ' · ' + esc(T('maxSp')) + ' ' + Math.round(r.max_kmh) + ' km/h' : '') + (r.jump ? ' · ' + esc(T('jumpTag')) : '') + '</small></td>' +
          '<td class="tm">' + fmtTime(r.time_ms) + '</td>' + (reg ? '<td class="tm df">' + diffTxt(r.diff_ms) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></details></div>';
  }
  /* rows: sve vožnje (all) ili najbolja po vozaču */
  function rowsHtml(rows, reg, all) {
    return rows.map(function (x) {
      var info = [x.car, all ? fmtDate(x.date) : (x.runs > 1 ? x.runs + ' ' + T('runsCount') : ''), x.jump ? T('jumpTag') : ''].filter(Boolean).join(' · ');
      return '<tr' + (x.me ? ' class="me"' : '') + '><td class="rk r' + x.rank + '">' + x.rank + '</td><td><b>' + esc(x.nickname) + '</b><small>' + esc(info) + '</small></td>' +
        '<td class="tm">' + fmtTime(x.time_ms) + '</td>' + (reg ? '<td class="tm df">' + diffTxt(x.diff_ms) + '</td>' : '') + '</tr>';
    }).join('');
  }
  function tableHtml(rows, reg, all) {
    return rows.length ? '<table class="lb' + (all ? ' all' : '') + '"><thead><tr><th>#</th><th>' + esc(T('driver')) + '</th><th class="tm">' + esc(T('time')) + '</th>' +
      (reg ? '<th class="tm">' + esc(T('diff')) + '</th>' : '') + '</tr></thead><tbody>' + rowsHtml(rows, reg, all) + '</tbody></table>' : '<p class="tip">' + esc(T('noRuns2')) + '</p>';
  }

  function openDetail(id) {
    detailId = id;
    $('stListView').hidden = true; $('stDetail').hidden = false;
    $('stDetail').innerHTML = '<p class="tip">' + esc(T('loading')) + '</p>';
    $('stagesPage').scrollTop = 0;
    var back = '<button type="button" class="linkback" id="dtBack">‹ ' + esc(fromSettings ? T('offered') : T('backList')) + '</button>';
    Promise.all([api('GET', 'stages/' + id), api('GET', 'stages/' + id + '/leaderboard'), api('GET', 'stages/' + id + '/runs')]).then(function (r) {
      if (detailId !== id) return;
      var st = r[0].stage, lb = r[1], all = r[2].rows || [], total = r[2].total || 0;
      var reg = st.kind === 'regularity';
      $('stDetail').innerHTML = back +
        '<div class="sthead"><h2>' + esc(st.name) + '</h2>' + kindBadge(st) + '</div>' +
        (st.description ? '<p class="tip">' + esc(st.description) + '</p>' : '') +
        '<p class="tip">' + esc(reg ? T('kindRegD') : T('kindClosedD')) + '</p>' +
        '<div class="stfacts">' + fact('km', (st.length_m / 1000).toFixed(2)) + (reg ? fact(T('targetTime'), fmtTime(st.target_ms)) : '') + '</div>' +
        '<button type="button" class="primary wide" id="dtLoad">' + esc(T('loadDrive')) + '</button>' +
        mineHtml(st, lb, r[2].mine || []) +
        '<h3 class="lbh">' + esc(T('leaderboard')) + '</h3>' +
        '<div class="tabs"><button type="button" class="tab5 on" data-v="all">' + esc(T('allTimes')) + ' (' + total + ')</button><button type="button" class="tab5" data-v="best">' + esc(T('byDriver')) + '</button></div>' +
        '<div id="dtTable"></div><button type="button" class="ghost wide" id="dtMore" hidden>' + esc(T('showMore')) + '</button>' +
        (me.admin ? '<button type="button" class="slant danger-o" id="dtDel">' + esc(T('deleteStage')) + '</button>' : '');
      var view = 'all';
      function draw() {
        $('dtTable').innerHTML = view === 'all' ? tableHtml(all, reg, true) : tableHtml(lb.rows || [], reg, false);
        $('dtMore').hidden = view !== 'all' || all.length >= total;
        document.querySelectorAll('.tab5').forEach(function (t) { t.classList.toggle('on', t.dataset.v === view); });
      }
      draw();
      document.querySelectorAll('.tab5').forEach(function (t) { t.onclick = function () { view = t.dataset.v; draw(); }; });
      $('dtMore').onclick = function () {
        var b = this; b.disabled = true;
        api('GET', 'stages/' + id + '/runs?offset=' + all.length).then(function (j) { all = all.concat(j.rows); total = j.rows.length ? j.total : all.length; b.disabled = false; draw(); })
          .catch(function (e) { b.disabled = false; A.toast(errText(e)); });
      };
      if ($('dtLogin')) $('dtLogin').onclick = openAuth;
      $('dtBack').onclick = goBack;
      $('dtLoad').onclick = function () { A.loadStage(st); $('stagesPage').hidden = true; $('settingsPage').hidden = true; };
      var del = $('dtDel');
      if (del) del.onclick = function () {
        A.confirmBox(T('confirmDelete')).then(function (yes) {
          if (yes) api('DELETE', 'stages/' + st.id).then(function () { goBack(); loadAll(); }).catch(function (e) { A.toast(errText(e)); });
        });
      };
    }).catch(function (err) { $('stDetail').innerHTML = '<p class="tip">' + esc(errText(err)) + '</p>' + back; $('dtBack').onclick = goBack; });
  }
  /* iz deonice nazad: u Podešavanja ako se odatle došlo, inače na spisak */
  function goBack() {
    closeDetail();
    if (fromSettings) { fromSettings = false; $('stagesPage').hidden = true; }
  }
  function closeDetail() { detailId = null; $('stDetail').hidden = true; $('stListView').hidden = false; }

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
        '<span class="sc-bot"><span>' + (s.length_m / 1000).toFixed(1) + ' km · ' + esc(st) + (s.author ? ' · ' + esc(T('by')) + ' ' + esc(s.author) : '') + '</span></span>' +
        (s.description ? '<small class="tip">' + esc(s.description) + '</small>' : '') +
        '<span class="row"><button type="button" class="ghost" data-act="map">' + esc(T('loadDrive')) + '</button>' +
        (me.admin && s.status === 'pending' ? '<button type="button" class="ghost danger-o" data-act="reject">' + esc(T('reject')) + '</button>' +
          '<button type="button" class="primary" data-act="approve">' + esc(T('approve')) + '</button>' : '') + '</span></div>';
    }).join('');
  }
  $('pendingList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var id = +b.closest('.pend').dataset.id, s = pending.find(function (x) { return x.id === id; });
    if (b.dataset.act === 'map') { A.loadStage(s); $('stagesPage').hidden = true; return; }
    b.disabled = true;
    api('POST', 'stages/' + id + '/review', { action: b.dataset.act }).then(function () { loadAll(); })
      .catch(function (err) { b.disabled = false; A.toast(errText(err)); });
  });

  function renderProposeBox() {
    var box = $('proposeBox');
    if (!me.user || !me.profile) { box.innerHTML = '<p class="tip">' + esc(me.user ? T('needProfile') : T('loginToRank')) + '</p>'; return; }
    var r = A.curRoute(), res = A.state.result;
    if (!r || !res || r.stage) { box.innerHTML = '<p class="tip">' + esc(T('noRouteForStage')) + '</p>'; return; }
    var km = (res.route.length / 1000).toFixed(2);
    box.innerHTML = '<form id="propForm" class="pform"><h3>' + esc(T('propose')) + ' · ' + km + ' km</h3><p class="tip">' + esc(T('proposeHint')) + '</p>' +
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
  document.querySelectorAll('.tab2').forEach(function (t) {
    t.onclick = function () {
      document.querySelectorAll('.tab2').forEach(function (x) { x.classList.toggle('on', x === t); });
      $('stList').hidden = t.dataset.st !== 'list'; $('stProp').hidden = t.dataset.st !== 'prop';
      if (t.dataset.st === 'prop') renderProposals();
    };
  });
  $('btnStages').onclick = function () {
    fromSettings = false; closeDetail(); A.openPage('stagesPage');
    (me.loaded ? Promise.resolve() : refreshMe()).then(loadAll);
  };
  $('stBack').onclick = function () { if (detailId) goBack(); else $('stagesPage').hidden = true; };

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
    var sent = 0, keep = [];
    list.reduce(function (p, run) {
      return p.then(function () {
        return api('POST', 'runs', run).then(function () { sent++; }).catch(function (e) { if (!e.status || e.status >= 500 || e.status === 429) keep.push(run); });
      });
    }, Promise.resolve()).then(function () {
      setPendingRuns(keep);
      if (sent && keep.length) setTimeout(flushPending, 22000); // server prima jednu vožnju na 20 s
      if (sent) A.toast(T('pendingSent').replace('{n}', sent), 4000);
    });
  }
  A.hooks.onFinish = function (f) {
    if (!f.stage) return;
    if (f.sim) { setTimeout(function () { A.toast(T('simNoRank'), 4000); }, 5500); return; }
    var run = { stage_id: f.stage.id, time_ms: f.ms, max_kmh: f.maxKmh, jump: f.jump };
    var save = function () { var l = pendingRuns(); l.push(run); setPendingRuns(l.slice(-200)); };
    if (!me.user || !me.profile) { save(); setTimeout(function () { A.toast(T('willSubmit'), 5000); }, 5500); return; }
    setTimeout(function () {
      submit(run).catch(function (e) {
        if (!e.status || e.status >= 500) { save(); A.toast(T('willSubmit'), 5000); } else A.toast(errText(e), 5000);
      });
    }, 5000); // posle izgovorenog vremena
  };
  A.hooks.onLang = function () { renderAuthBar(); renderList(); renderProposals(); if (detailId) openDetail(detailId); };

  /* ---------------- pokretanje: link iz emaila / povratak sa Google-a ---------------- */
  if (ID && ID.handleAuthCallback) {
    ID.handleAuthCallback().then(function (r) {
      if (r) {
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        refreshMe().then(function () { $('btnStages').click(); if (!me.profile && me.user) openProfile(); });
      } else refreshMe();
    }).catch(function () { refreshMe(); });
  }
  renderAuthBar();
})();
