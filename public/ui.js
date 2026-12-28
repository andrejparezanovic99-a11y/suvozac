/* Rally co-driver — zajednički delovi izgleda: ikonice, strelice krivina i kretanje između ekrana. */
(function (root) {
  'use strict';

  /* ================= ikonice (24x24): [linija u boji teksta, žuta linija] ================= */
  var ICONS = {
    drive: ['M6 21v-8a5 5 0 0 1 5-5h8', 'M15 3.5L19.5 8 15 12.5'],
    stages: ['M6 22V3', 'M6 3h13l-3 4.5L19 12H6'],
    stats: ['M5 21v-8M19 21V9', 'M12 21V4'],
    more: ['M3 6h18M3 18h18', 'M3 12h18'],
    search: ['M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0', 'M15.5 15.5L21 21'],
    saved: ['M6 3h12v18l-6-5-6 5z', 'M9.5 8h5'],
    locate: ['M6 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 2v4M12 18v4M2 12h4M18 12h4', 'M11 12h2'],
    lang: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18', 'M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18'],
    voice: ['M3 9v6h4l6 5V4L7 9z', 'M16.5 9a4.5 4.5 0 0 1 0 6M19 6a9 9 0 0 1 0 12'],
    map: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', 'M9 4v14M15 6v14'],
    screen: ['M6 2h12v20H6z', 'M10 18h4'],
    curves: ['M6 22v-5a5 5 0 0 1 5-5h2a5 5 0 0 0 5-5V3', 'M14 6.5l4-4 4 4'],
    lead: ['M3 4h18v13h-9l-4 4v-4H3z', 'M8 10.5h7M12.5 7.5l3 3-3 3'],
    comfort: ['M4 19a9.5 9.5 0 1 1 16 0', 'M12 14l4.5-5'],
    warn: ['M12 3l10 18H2z', 'M12 10v5M12 16.5v2'],
    timer: ['M4 14a8 8 0 1 0 16 0a8 8 0 1 0-16 0M9 2h6M12 2v4', 'M12 14V9.5'],
    offered: ['M3 19a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', 'M8 19h8a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h8'],
    data: ['M4 3v18h17', 'M8 16l4-5 3 3 5-8'],
    via: ['M12 22s7-7 7-12.5a7 7 0 1 0-14 0C5 15 12 22 12 22z', 'M12 6.5v6M9 9.5h6'],
    note: ['M5 3h14v18H5z', 'M9 8.5h6M9 13h4'],
    split: ['M2 12h6M16 12h6', 'M12 3v18'],
    account: ['M3 14.5a9 9 0 0 1 18-1.5V20H9l-6-3z', 'M21 10h-8v5h8'],
    privacy: ['M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z', 'M8.5 12l2.5 2.5 4.5-5'],
    signout: ['M13 3H4v18h9', 'M9 12h12M17 8l4 4-4 4'],
    trash: ['M3 6h18M9 6V3h6v3M5.5 6l1 15h11l1-15', 'M10 10.5v6M14 10.5v6'],
    repeat: ['M4.5 14.5A8 8 0 1 0 6 7', 'M5 2.5V8h5.5'],
    mute: ['M3 9v6h4l6 5V4L7 9z', 'M16.5 9l5 6M21.5 9l-5 6'],
    back: ['M7 12h14', 'M12 5l-7 7 7 7'],
    unmute: ['M3 9v6h4l6 5V4L7 9z', 'M16.5 9a4.5 4.5 0 0 1 0 6'],
    stop: ['M5 5h14v14H5z', ''],
    chevron: ['M9 5l7 7-7 7', ''],
    history: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0', 'M12 7v5l3.5 2']
  };
  function icon(name) {
    var p = ICONS[name]; if (!p) return '';
    return '<svg class="ico i-' + name + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + p[0] + '"/>' + (p[1] ? '<path class="y" d="' + p[1] + '"/>' : '') + '</svg>';
  }
  document.querySelectorAll('[data-ic]').forEach(function (el) { el.innerHTML = icon(el.dataset.ic); });

  /* ================= boje i strelice krivina ================= */
  var COLOR = { easy: '#8FD14F', medium: '#FFD400', tight: '#FF8A1F', max: '#FF4B3A', plain: '#F6F4EC' };
  /* jačina 6 i 5 laka, 4 srednja, 3 oštra, 2, 1 i ukosnica najoštrija; ostalo (kružni tok, napomena, cilj) svetlo */
  function level(n) {
    if (!n || n.type === 'roundabout' || n.type === 'hazard' || n.type === 'keep' || n.kind === 'keep' || !n.sev) return 'plain';
    return n.sev >= 5 ? 'easy' : (n.sev === 4 ? 'medium' : (n.sev === 3 ? 'tight' : 'max'));
  }
  //            ugao skretanja, poluprečnik, početni i završni pravac
  var SHAPE = { 6: [24, 80, 34, 14], 5: [46, 56, 34, 16], 4: [68, 38, 36, 20], 3: [90, 26, 40, 26], 2: [128, 21, 46, 26], hairpin: [180, 21, 48, 26], square: [90, 0, 58, 44], keep: [34, 40, 40, 18], straight: [0, 1, 40, 40] };
  function svg(box, body, cls) { return '<svg class="arrow ' + (cls || '') + '" viewBox="' + box + '" aria-hidden="true">' + body + '</svg>'; }
  /* strelica prati smer i oštrinu krivine; računa se iz ugla, pa se laka blago savija, a ukosnica vraća nazad */
  function arrow(n) {
    if (n && n.finish) return svg('0 0 24 24', '<path d="M5 23V2" stroke-width="3"/><path class="fill" d="M6 3h4v4H6zM14 3h4v4h-4zM10 7h4v4h-4zM18 7h3v4h-3zM6 11h4v4H6zM14 11h4v4h-4z"/>');
    if (n && n.off) return svg('0 0 24 24', '<path d="M12 3l10 18H2z" stroke-width="2.6"/><path d="M12 10v5M12 16.5v2" stroke-width="2.6"/>');
    if (n && n.type === 'hazard') return arrow({ off: true });
    if (n && n.type === 'roundabout') return svg('0 0 100 100', '<path d="M50 98V74" stroke-width="13"/><path d="M50 74a24 24 0 1 1 24-24" stroke-width="13"/><path d="M58 40l16 14 16-14" stroke-width="13"/>');
    var key = !n ? 'straight' : (n.type === 'keep' || n.kind === 'keep' ? 'keep' : (n.kind === 'hairpin' || n.kind === 'square' ? n.kind : (n.sev === 1 ? 'hairpin' : n.sev || 'straight')));
    var s = SHAPE[key] || SHAPE.straight, a = s[0] * Math.PI / 180, r = s[1], h = 27;
    var y0 = -s[2], ex = r - r * Math.cos(a), ey = y0 - r * Math.sin(a), dx = Math.sin(a), dy = -Math.cos(a);
    var tx = ex + dx * s[3], ty = ey + dy * s[3];
    function arm(sg) { var b = Math.PI + sg * Math.PI / 4, c = Math.cos(b), q = Math.sin(b); return [tx + (dx * c - dy * q) * h, ty + (dx * q + dy * c) * h]; }
    var p = arm(1), q = arm(-1), f = function (v) { return v.toFixed(1); };
    var xs = [0, ex, tx, p[0], q[0]], ys = [0, y0, ey, ty, p[1], q[1]];
    if (s[0] > 90) ys.push(y0 - r);                       // vrh luka
    var pad = 11, x1 = Math.min.apply(null, xs) - pad, x2 = Math.max.apply(null, xs) + pad, y1 = Math.min.apply(null, ys) - pad, y2 = Math.max.apply(null, ys);
    var body = '<path d="M0 0V' + f(y0) + (r ? 'A' + r + ' ' + r + ' 0 0 1 ' + f(ex) + ' ' + f(ey) : '') + 'L' + f(tx) + ' ' + f(ty) + '"/><path d="M' + f(p[0]) + ' ' + f(p[1]) + 'L' + f(tx) + ' ' + f(ty) + 'L' + f(q[0]) + ' ' + f(q[1]) + '"/>';
    return svg([x1, y1, x2 - x1, y2 - y1].map(f).join(' '), body, 'turn' + (n && n.dir === 'L' ? ' left' : ''));
  }
  /* traka krivina: crta za svaku krivinu po redu, gore leve, dole desne, duža je oštrija */
  function strip(curves) {
    var W = 358, H = 50, mid = H / 2, n = curves.length, gap = W / Math.max(n, 1), w = Math.max(0.8, Math.min(7, gap * 0.62));
    var LEN = { 6: 8, 5: 11, 4: 15, 3: 20, 2: 25, 1: 25 };
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path class="axis" d="M0 ' + mid + 'H' + W + '"/>' + curves.map(function (c, i) {
      var l = LEN[c.sev] || 11, x = gap * (i + 0.5) - w / 2;
      return '<rect x="' + x.toFixed(1) + '" y="' + (c.dir === 'L' ? mid - l : mid) + '" width="' + w.toFixed(1) + '" height="' + l + '" fill="' + COLOR[level(c)] + '"/>';
    }).join('') + '</svg>';
  }

  /* ================= kretanje između ekrana =================
     Mapa (Vožnja) je dno. Donji meni menja glavni ekran, a ostali ekrani se slažu preko njega.
     Svaki otvoren ekran je jedan korak u istoriji pregledača, pa Android dugme za nazad zatvara poslednji. */
  var stack = [], queue = [], busy = false, busyT = null, swallow = 0;
  var still = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var $ = function (id) { return document.getElementById(id); };
  var opened = {};                                        // id -> šta uraditi kad se ekran otvori

  /* istorija radi sa zakašnjenjem, pa koraci idu jedan po jedan */
  function hist(op) { queue.push(op); pump(); }
  function pump() {
    while (!busy && queue.length) {
      var op = queue.shift();
      if (op > 0) history.pushState({ d: (history.state && history.state.d || 0) + 1 }, '');
      else if (op < 0) { busy = true; swallow++; busyT = setTimeout(function () { swallow = 0; busy = false; pump(); }, 600); history.go(op); }
    }
  }
  function show(el, slide) {
    clearTimeout(el._t); el.hidden = false; el.scrollTop = 0; el.classList.remove('leave', 'enter');
    if (slide && !still.matches) { void el.offsetWidth; el.classList.add('enter'); }
  }
  function hide(el, slide) {
    clearTimeout(el._t); el.classList.remove('enter');
    if (!slide || still.matches) { el.hidden = true; return; }
    el.classList.add('leave'); el._t = setTimeout(function () { el.hidden = true; el.classList.remove('leave'); }, 200);
  }
  function paintTabs() {
    var cur = stack.length && /^(stages|stats|more)Page$/.test(stack[0].id) ? stack[0].id : 'map';
    document.querySelectorAll('#tabbar button').forEach(function (b) {
      var on = b.dataset.nav === cur; b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function open(id) {
    if (stack.length && stack[stack.length - 1].id === id) { if (opened[id]) opened[id](); return; }
    var el = $(id); stack.push({ id: id }); el.style.zIndex = 1500 + stack.length;
    show(el, true); paintTabs(); hist(1);
    if (opened[id]) opened[id]();
  }
  function closeTop() { var e = stack.pop(); if (e.id) hide($(e.id), true); paintTabs(); }
  function back() { if (stack.length) { closeTop(); hist(-1); } }
  function home() {
    var n = stack.length; if (!n) return;
    stack.forEach(function (e) { if (e.id) hide($(e.id), false); });
    stack = []; paintTabs(); hist(-n);
  }
  function tab(id) {
    if (id === 'map') { home(); return; }
    if (stack.length === 1 && stack[0].id === id) { $(id).scrollTop = 0; if (opened[id]) opened[id](); return; }
    var n = stack.length;
    stack.forEach(function (e) { if (e.id && e.id !== id) hide($(e.id), false); });
    stack = [{ id: id }]; $(id).style.zIndex = 1501; show($(id), false); paintTabs();
    if (!n) hist(1); else if (n > 1) hist(1 - n);
    if (opened[id]) opened[id]();
  }
  /* vožnja i snimanje: dugme za nazad prvo pita, da se vožnja ne prekine slučajno */
  function guard(fn) { stack.push({ guard: fn }); paintTabs(); hist(1); }
  function unguard() {
    var i = stack.findIndex(function (e) { return e.guard; });
    if (i >= 0) { stack.splice(i, 1); paintTabs(); hist(-1); }
  }
  root.addEventListener('popstate', function (e) {
    if (swallow) { swallow--; clearTimeout(busyT); busy = false; pump(); return; } // naš sopstveni korak nazad
    var d = e.state && e.state.d || 0;
    if (d >= stack.length) { if (d > stack.length) hist(stack.length - d); return; }
    var top = stack[stack.length - 1];
    if (top.guard) { hist(1); top.guard(); return; }
    while (stack.length > d) closeTop();
  });
  history.replaceState({ d: 0 }, ''); paintTabs();

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open],[data-close],[data-nav]'); if (!b) return;
    if (b.dataset.open) open(b.dataset.open); else if (b.dataset.nav) tab(b.dataset.nav); else back();
  });

  /* Netlify na besplatnom planu dodaje bedž "Powered by Netlify" dole desno. On je deo plana i ne sakriva se;
     aplikacija mu samo ostavi mesto, da ne prekrije meni ni Stop. Kad bedža nema, mesta nema. */
  function badge() { document.body.classList.toggle('nl-space', !!$('nl-badge-frame')); }
  if (root.MutationObserver) new MutationObserver(badge).observe(document.body, { childList: true });
  badge();

  root.UI = { icon: icon, arrow: arrow, strip: strip, level: level, COLOR: COLOR, open: open, back: back, home: home, tab: tab, guard: guard, unguard: unguard, onOpen: opened };
})(window);
