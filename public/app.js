/* Rally co-driver — glavna logika aplikacije: mapa, rute, beleške, GPS, štoperica, govor. */
(function () {
  'use strict';

  var APP_VERSION = 22;   // isti broj kao VERSION u sw.js; vidi se na dnu Podešavanja
  var OSRM = 'https://router.project-osrm.org/route/v1/driving/';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  var C = UI.COLOR;
  var SEV_COLOR = { 1: C.max, 2: C.max, 3: C.tight, 4: C.medium, 5: C.easy, 6: C.easy, R: '#4AA3FF', H: '#B26BFF' };
  var LEAD_BANDS = [0, 30, 50, 90, 120, 150];                       // km/h, granice za najavu krivina
  // brzina kroz krivinu (m/s) iz podešavanja "Udobna brzina po jačini"
  function comfortSpeed(n) {
    var sev = n.kind === 'hairpin' ? 1 : (n.kind === 'square' ? 2 : (n.sev || 6));
    return (S.comfort[sev] || 60) / 3.6;
  }
  function leadDist(v) { // v u m/s -> metri
    var kmh = v * 3.6, i = LEAD_BANDS.length - 1;
    while (i > 0 && kmh < LEAD_BANDS[i]) i--;
    return S.leadTable[i];
  }

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ================= podešavanja ================= */
  function store(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem('suvozac.' + k));
      localStorage.setItem('suvozac.' + k, JSON.stringify(v));
    } catch (e) { if (v !== undefined) throw e; return null; }
  }
  function defaultLang() {
    var l = (navigator.language || 'en').slice(0, 2).toLowerCase();
    if (l === 'hr' || l === 'bs' || l === 'sh' || l === 'me') return 'sr';
    return I18N.LANGS[l] ? l : 'en';
  }
  var DEF = {
    lang: defaultLang(), notation: 'words', lead: 6, rate: 1.1, pitch: 1, volume: 1,
    voiceName: 'ai', vAi: 1,   // 'ai' = ugrađeni glas; za jezik bez snimaka radi kao 'auto'
    skipFlat: false, sayDist: true, sayJunctions: true,
    timer: true, countdown: true, autoCountdown: true, beeps: true, autoSplit: true,
    keepAwake: true, sim: 70,
    darkMap: false, vLight: 1, perfMode: false, perspective: true, v3d: 1, trackMode: false,
    precision: 5, maxRadius: 500,
    comfort: { 1: 30, 2: 45, 3: 60, 4: 80, 5: 105, 6: 140 },
    leadTable: [40, 65, 130, 150, 190, 220],
    warnOn: true, warnTol: 10, statsSim: false
  };
  var firstRun = !store('settings');
  var S = Object.assign({}, clone(DEF), store('settings') || {});
  if (!firstRun && !store('settings').v3d) { S.perspective = true; S.v3d = 1; } // od v7 je 3D mapa u vožnji podrazumevana (posle toga važi izbor korisnika)
  if (!firstRun && !store('settings').vAi) { if (S.voiceName === 'auto') S.voiceName = 'ai'; S.vAi = 1; } // od v8 je ugrađeni glas podrazumevan; ručno izabran glas ostaje
  if (!firstRun && !store('settings').vLight) { S.darkMap = false; S.vLight = 1; } // od v20 je svetla mapa podrazumevana; posle toga važi izbor korisnika
  if (S.speedWarn === 'off') S.warnOn = false; delete S.speedWarn; delete S.lead;
  function saveSettings() { try { store('settings', S); } catch (e) {} }
  function L() { return I18N.LANGS[S.lang] || I18N.LANGS.en; }
  function T(k) { return L().ui[k] || I18N.LANGS.en.ui[k] || k; }
  function W(k) { return L()[k]; }
  Voice.init(S);
  Voice.loadLang(S.lang);
  Voice.loadPack(S.lang).then(function () { fillVoiceSelect(); showVersion(); });

  /* dno Podešavanja: verzija i koliko je snimaka ugrađenog glasa učitano */
  function showVersion() {
    var n = 0; I18N.recordList(S.lang).forEach(function (g) { n += g.items.length; });
    $('appVer').textContent = T('version') + ' ' + APP_VERSION + (Voice.hasPack(S.lang) ? ', ' + T('voiceAi') + ' ' + (n - Voice.missing(S.lang, 'ai:')) + '/' + n : '');
    var v = store('voiceStat'); // poslednja vožnja: najave kao snimak / rezervni snimak / glas telefona, i stanje zvuka
    if (v) $('appVer').textContent += ' (' + v.clip + '/' + v.file + '/' + v.tts + (v.state ? ' ' + v.state : '') + ')';
  }
  function applyLang() {
    document.documentElement.lang = S.lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = T(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) { el.placeholder = T(el.getAttribute('data-i18n-ph')); });
    document.querySelectorAll('[data-i18n-al]').forEach(function (el) { el.setAttribute('aria-label', T(el.getAttribute('data-i18n-al'))); });
    $('langName').textContent = L().name;
    showVersion();
    updateHint();
    if (state.result) { renderNotesList(); drawRouteLayers(); renderRouteHead(); }
    renderAlts();
  }

  /* ================= mapa ================= */
  var map = L_map();
  function L_map() {
    var m = window.L.map('map', { zoomControl: false }).setView(store('view') || [44.8125, 20.4612], store('zoom') || 12);
    m.attributionControl.setPrefix(false);
    m.on('moveend', function () { if (drive) return; var c = m.getCenter(); try { store('view', [c.lat, c.lng]); store('zoom', m.getZoom()); } catch (e) {} });
    return m;
  }
  var Lf = window.L;
  var tiles = null, TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  /* Tamna mapa: obične OpenStreetMap pločice prebojene na telefonu (bez drugog servisa i bez ključa).
     Boje se računaju jednom po pločici, pa okretanje 3D mape ne košta ništa više nego svetla. */
  function darken(d) {
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i], g = d[i + 1], b = d[i + 2], l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      var c = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, v, t = 0;
      if (Math.max(g, b) - r > 12) { v = 0.075 + (0.94 - l) * 0.28; t = b >= g ? 1 : 2; }      // voda i zelenilo: tamno, sa malo boje
      else if (l > 0.94) v = 0.10 + (l - 0.94) * 5.2 + c * 0.5;                                      // beli putevi svetliji od podloge
      else v = 0.10 + (0.94 - l) * 0.92 + (r > b ? Math.max(0, c - 0.08) * 0.6 : 0);               // glavni putevi, zgrade i natpisi
      v = Math.max(0, Math.min(0.9, v)) * 255;
      d[i] = v * (t ? 0.82 : 1); d[i + 1] = v * (t === 1 ? 0.98 : (t === 2 ? 1.06 : 0.985)); d[i + 2] = v * (t === 1 ? 1.25 : (t === 2 ? 0.8 : 0.93));
    }
  }
  var DarkTiles = Lf.GridLayer.extend({
    createTile: function (co, done) {
      var cv = document.createElement('canvas'), url = Lf.Util.template(TILE_URL, co), img = new Image(); cv.width = cv.height = 256;
      var cx = cv.getContext('2d', { willReadFrequently: true });
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        cx.drawImage(img, 0, 0, 256, 256);
        var px = cx.getImageData(0, 0, 256, 256); darken(px.data); cx.putImageData(px, 0, 0); done(null, cv);
      };
      // pločica se ne može čitati (npr. stara iz keša): prikaži je, a boje obrni stilom
      img.onerror = function () {
        var im2 = new Image();
        im2.onload = function () { cx.drawImage(im2, 0, 0, 256, 256); cv.style.filter = 'invert(1) hue-rotate(180deg) brightness(.8)'; done(null, cv); };
        im2.onerror = function (e) { done(e, cv); };
        im2.src = url;
      };
      img.src = url;
      return cv;
    }
  });
  /* izgled mape: obična/tamna, mreža (performanse), režim staze, perspektiva */
  function applyMapStyle() {
    var dark = !!S.darkMap, want = dark ? 'dark' : 'osm';
    if (!tiles || tiles._kind !== want) {
      if (tiles) map.removeLayer(tiles);
      var opt = { maxZoom: 19, crossOrigin: 'anonymous', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · OSRM' };
      tiles = dark ? new DarkTiles(opt) : Lf.tileLayer(TILE_URL, opt);
      tiles._kind = want; tiles.addTo(map); tiles.bringToBack();
    }
    var driving = !!drive, b = document.body.classList;
    map.getContainer().classList.toggle('grid', !!S.perfMode && (driving || !!state.result));
    b.toggle('lightmap', !dark);
    b.toggle('track', driving && !!S.trackMode);
    b.toggle('persp', driving && !!S.perspective);
    $('attrib').hidden = !(b.contains('persp') || (driving && S.trackMode));
  }

  var state = {
    wps: [], markers: [], routes: [], sel: 0, result: null,
    mode: null,          // null | 'via' | 'hazard' | 'split'
    splits: [],          // ručna međuvremena (pređeni put u m)
    layers: Lf.layerGroup().addTo(map), altLayers: Lf.layerGroup().addTo(map), splitLayer: Lf.layerGroup().addTo(map)
  };
  function curRoute() { return state.routes[state.sel]; }
  function isLoop(r) { return !!(r && r.stage && r.stage.loop); }
  function stageOf() { var r = curRoute(); return r && r.stage ? r.stage : null; }
  var hooks = {};
  /* učitavanje deonice sa servera kao rute (A i B se ne mogu pomerati) */
  function loadStage(st, keepView) {
    var c = st.loop ? Pacenotes.moveStart(st.coords, st.start_m || 0) : st.coords;
    newRoute();
    state.wps = [{ lat: c[0][0], lng: c[0][1] }, { lat: c[c.length - 1][0], lng: c[c.length - 1][1] }];
    state.routes = [{ distance: st.length_m, coords: c, steps: [], stage: { id: st.id, name: st.name, kind: st.kind, target_kmh: st.target_kmh, target_ms: st.target_ms, length_m: st.length_m,
      loop: !!st.loop, official_m: st.official_m, start_m: st.start_m || 0, timing: st.timing || 'open', event: st.event || null, group: st.group || null, variant: st.variant || null, variants: st.variants || null, title: st.title || st.name } }];
    state.sel = 0; state.splits = []; state.mode = null; state.routeName = st.title || st.name;
    showRoute(!keepView);
  }

  function wpIcon(cls, label) {
    return Lf.divIcon({ className: '', html: '<div class="wp ' + cls + '">' + label + '</div>', iconSize: [30, 30], iconAnchor: [15, 15] });
  }
  function drawWaypoints() {
    state.markers.forEach(function (m) { map.removeLayer(m); });
    var n = state.wps.length, r = curRoute(), fixed = !!(r && (r.recorded || r.stage));
    if (isLoop(r)) {
      state.markers = [Lf.marker([state.wps[0].lat, state.wps[0].lng], { icon: Lf.divIcon({ className: '', html: '<div class="wp sf"></div>', iconSize: [30, 30], iconAnchor: [15, 15] }), interactive: false }).addTo(map)];
      var R = state.result && state.result.route;
      if (R && R.loop) [0.06, 0.3, 0.55, 0.8].forEach(function (f) {
        var i = Math.round(f * (R.n - 1)), a = Math.atan2(R.xs[i + 1] - R.xs[i - 1], R.ys[i + 1] - R.ys[i - 1]) * 180 / Math.PI;
        state.markers.push(Lf.marker(R.latlng(i), { icon: Lf.divIcon({ className: '', html: '<div class="dirm" style="transform:rotate(' + a.toFixed(0) + 'deg)"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }).addTo(map));
      });
      return;
    }
    state.markers = state.wps.map(function (p, i) {
      var cls = i === 0 ? 'a' : (i === n - 1 && n > 1 ? 'b' : 'v');
      var label = i === 0 ? 'A' : (cls === 'b' ? 'B' : String(i));
      var m = Lf.marker([p.lat, p.lng], { icon: wpIcon(cls, label), draggable: !fixed, autoPan: true }).addTo(map);
      m.on('dragend', function () { var ll = m.getLatLng(); state.wps[i] = { lat: ll.lat, lng: ll.lng }; drawWaypoints(); route(); });
      m.on('click', function () { if (!fixed && i > 0 && i < n - 1) { state.wps.splice(i, 1); drawWaypoints(); route(); } });
      return m;
    });
  }

  function setMode(m) { state.mode = state.mode === m ? null : m; updateHint(); }

  function updateHint() {
    var h = $('hint');
    if (state.mode === 'via') h.textContent = T('tapVia');
    else if (state.mode === 'hazard') h.textContent = T('tapHazard');
    else if (state.mode === 'split') h.textContent = T('tapSplit');
    else if (state.wps.length === 0) h.textContent = T('tapA');
    else if (state.wps.length === 1) h.textContent = T('tapB');
    else if (state.loading) h.textContent = T('routing');
    else if (!state.routes.length) h.textContent = T('routeErr');
    else if (curRoute() && curRoute().stage) h.textContent = (isLoop(curRoute()) ? '' : T('stageMode') + ': ') + curRoute().stage.title;
    else if (curRoute() && curRoute().recorded) h.textContent = T('recorded');
    else h.textContent = '';
    h.hidden = !h.textContent;
    [['btnVia', 'via', 'toolVia'], ['btnHazard', 'hazard', 'toolNote'], ['btnSplit', 'split', 'toolSplit']].forEach(function (b) {
      var on = state.mode === b[1];
      $(b[0]).classList.toggle('on', on);
      $(b[0]).querySelector('span').textContent = on ? (b[1] === 'split' ? T('recFinish') : T('cancel')) : T(b[2]);
    });
    var rec = curRoute() && (curRoute().recorded || curRoute().stage);
    $('btnVia').disabled = !!rec; $('btnSplit').disabled = isLoop(curRoute());
    $('btnRecord').hidden = state.wps.length >= 2;
    $('planGrab').hidden = $('routeInfo').hidden;
    if ($('routeInfo').hidden) setPlan(false);
    sheetHeight();
  }

  function sheetHeight() {
    requestAnimationFrame(function () {
      var b = document.body.classList;
      var el = b.contains('driving') ? $('driveBar') : (b.contains('recording') ? $('recBar') : $('plan'));
      document.documentElement.style.setProperty('--sheet-h', el.offsetHeight + 'px');
      if (b.contains('driving')) document.documentElement.style.setProperty('--card-h', $('callCard').offsetHeight + 'px');
    });
  }

  /* donji panel se povlači nagore: izbor puta, istorija, brisanje i beleške */
  var planOpen = false;
  function planMax() { return Math.min($('planMore').firstElementChild.offsetHeight, Math.round(window.innerHeight * 0.46)); }
  function setPlan(open) {
    var m = $('planMore');
    planOpen = open; $('plan').classList.toggle('open', open); $('planGrab').setAttribute('aria-expanded', open);
    m.classList.remove('drag'); m.style.height = open ? planMax() + 'px' : '0'; m.inert = !open;
    if (!open) m.scrollTop = 0;
    sheetHeight();
  }
  $('planMore').addEventListener('transitionend', sheetHeight);
  (function () {
    var y0 = null, h0 = 0, moved = false, lastY = 0, dir = 0;
    $('plan').addEventListener('pointerdown', function (e) {
      if ($('planGrab').hidden || e.target.closest('#planMore')) return;
      y0 = lastY = e.clientY; h0 = $('planMore').offsetHeight; moved = false; dir = 0;
    });
    window.addEventListener('pointermove', function (e) {
      if (y0 == null) return;
      var dy = y0 - e.clientY; if (!moved && Math.abs(dy) < 8) return;
      moved = true; if (e.clientY !== lastY) dir = lastY - e.clientY; lastY = e.clientY;
      $('planMore').classList.add('drag'); $('planMore').style.height = Math.max(0, Math.min(planMax(), h0 + dy)) + 'px';
    });
    function end() { if (y0 == null) return; y0 = null; if (moved) setPlan(dir > 0); }
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    // posle povlačenja dodir ne sme da pritisne dugme ispod prsta
    $('plan').addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    $('planGrab').onclick = function () { setPlan(!planOpen); };
  })();

  map.on('click', function (e) { mapTap(e.latlng.lat, e.latlng.lng); });
  map.on('contextmenu', function (e) { if (state.wps.length >= 2 && !(curRoute() && (curRoute().recorded || curRoute().stage))) insertVia(e.latlng.lat, e.latlng.lng); });

  function mapTap(lat, lng) {
    if (document.body.classList.contains('driving') || document.body.classList.contains('recording')) return;
    $('results').hidden = true; $('q').blur();
    if (state.mode === 'start') {
      if (hooks.onStartPick) hooks.onStartPick(lat, lng);
      return;
    }
    if (state.mode === 'hazard' || state.mode === 'split') {
      var loc = Pacenotes.locate(state.result.route, lat, lng);
      if (loc.dist > 60) { toast(T('notOnRoute')); return; }
      if (state.mode === 'hazard') { state.mode = null; updateHint(); openNoteEditor(null, loc.s); }
      else { state.splits.push(Math.round(loc.s)); state.splits.sort(function (a, b) { return a - b; }); drawSplits(); }
      return;
    }
    if (state.wps.length < 2) {
      state.wps.push({ lat: lat, lng: lng });
      drawWaypoints(); updateHint();
      if (state.wps.length === 2) route();
    } else if (state.mode === 'via') {
      insertVia(lat, lng); state.mode = null; updateHint();
    }
  }

  // prolazna tačka se ubacuje na mesto po redosledu duž trenutne rute
  function insertVia(lat, lng) {
    var pos = state.wps.length - 1;
    if (state.result) {
      var s = Pacenotes.locate(state.result.route, lat, lng).s;
      pos = 1;
      for (var i = 1; i < state.wps.length - 1; i++) {
        if (Pacenotes.locate(state.result.route, state.wps[i].lat, state.wps[i].lng).s < s) pos = i + 1;
      }
    }
    state.wps.splice(pos, 0, { lat: lat, lng: lng });
    drawWaypoints(); route();
  }

  function setPoint(which, lat, lng) {
    if (curRoute() && (curRoute().recorded || curRoute().stage)) { state.wps = []; state.routes = []; state.result = null; }
    if (which === 'A') { if (state.wps.length) state.wps[0] = { lat: lat, lng: lng }; else state.wps.push({ lat: lat, lng: lng }); }
    else {
      if (state.wps.length === 0) { toast(T('tapA')); return; }
      if (state.wps.length === 1) state.wps.push({ lat: lat, lng: lng }); else state.wps[state.wps.length - 1] = { lat: lat, lng: lng };
    }
    drawWaypoints(); updateHint();
    if (state.wps.length >= 2) route(); else map.setView([lat, lng], 15, { animate: false });
  }

  /* ================= rutiranje ================= */
  var routeSeq = 0;
  /* ruta više nije ona sačuvana: dobija svoja vremena i svoj naziv */
  function newRoute() { state.savedKey = null; state.routeName = ''; if (hooks.onNewRoute) hooks.onNewRoute(); }
  function route() {
    newRoute();
    if (state.wps.length < 2) return;
    var seq = ++routeSeq;
    var wasEdited = curRoute() && curRoute().edited;
    state.loading = true; updateHint();
    var coords = state.wps.map(function (p) { return p.lng.toFixed(6) + ',' + p.lat.toFixed(6); }).join(';');
    var url = OSRM + coords + '?overview=full&geometries=geojson&steps=true' + (state.wps.length === 2 ? '&alternatives=3' : '');
    fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (seq !== routeSeq) return;
      state.loading = false;
      if (j.code !== 'Ok' || !j.routes || !j.routes.length) throw new Error(j.code);
      state.routes = j.routes.map(slimRoute);
      state.sel = 0; state.splits = [];
      if (wasEdited) toast(T('editsReset'), 4000);
      showRoute(true);
    }).catch(function () {
      if (seq !== routeSeq) return;
      state.loading = false; state.routes = []; state.result = null;
      state.layers.clearLayers(); state.altLayers.clearLayers(); state.splitLayer.clearLayers();
      $('routeInfo').hidden = true; updateHint(); fitRoute();
    });
  }

  /* put između tačaka, za administratorovo postavljanje starta i cilja: vraća [[lat, lng], ...] */
  function roadBetween(points) {
    return fetch(OSRM + points.map(function (p) { return p[1].toFixed(6) + ',' + p[0].toFixed(6); }).join(';') + '?overview=full&geometries=geojson').then(function (r) { return r.json(); }).then(function (j) {
      if (j.code !== 'Ok' || !j.routes || !j.routes.length) throw new Error(j.code);
      return j.routes[0].geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
    });
  }

  function slimRoute(r) {
    var steps = [];
    (r.legs || []).forEach(function (leg) {
      (leg.steps || []).forEach(function (st) {
        steps.push({ distance: st.distance, maneuver: { location: st.maneuver.location, type: st.maneuver.type, modifier: st.maneuver.modifier, exit: st.maneuver.exit } });
      });
    });
    return { distance: r.distance, duration: r.duration, coords: r.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), steps: steps };
  }

  function analyzeRoute(r) {
    if (!r._res) {
      var opt = { step: S.precision, maxRadius: S.maxRadius };
      if (r.recorded) { opt.minAngle = 22; opt.minAngleFlat = 40; opt.halfWin = 4; }
      r._res = isLoop(r) ? Pacenotes.analyzeLoop(r.coords, opt) : Pacenotes.analyze(r.coords, opt);
      if (!isLoop(r)) Pacenotes.addManeuvers(r._res, r.steps || []);
      if (r.notes) { r._res.notes = clone(r.notes); r.edited = true; }
    }
    return r._res;
  }

  function fitRoute() {
    // cela ruta i sve tačke moraju da stanu u slobodan deo mape: ispod pretrage, iznad panela (izmereno, jer visina panela nije stalna)
    var r = curRoute(), pts = (r ? r.coords : []).concat(state.wps.map(function (p) { return [p.lat, p.lng]; }));
    if (!pts.length || drive || recording) return;
    // dok traje zumiranje, Leaflet bi na kraju vratio stari položaj; sačekaj ga, pa uklopi rutu
    if (map._animatingZoom) { map.once('zoomend', function () { setTimeout(fitRoute, 0); }); return; }
    map.stop(); map.invalidateSize(false);
    var W2 = window.innerWidth, H = window.innerHeight, side = W2 > H && H < 520; // položen telefon: panel je levo
    var top = $('top').getBoundingClientRect().bottom, plan = $('plan').getBoundingClientRect(), edge = 30; // 30 px: oznaka A ili B je široka 30
    function fit(more) {
      map.fitBounds(Lf.latLngBounds(pts), {
        paddingTopLeft: [side ? plan.right + edge : edge, top + edge], maxZoom: 17, animate: false,
        paddingBottomRight: [edge, (side ? H - $('tabbar').getBoundingClientRect().top : H - plan.top) + edge + more]
      });
    }
    fit(0);
    // zumiranje koje je tek trebalo da počne kreće tek u sledećem kadru: tada ponovo uklopi rutu
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (map._animatingZoom && !drive) fitRoute(); }); });
    // dugme "moja lokacija" ne sme da prekrije A, B ni prolaznu tačku
    var fab = { x: W2 - 16 - 26, y: (side ? $('tabbar').getBoundingClientRect().top : plan.top) - 16 - 26 };
    if (state.wps.some(function (p) { var q = map.latLngToContainerPoint([p.lat, p.lng]); return Math.abs(q.x - fab.x) < 46 && Math.abs(q.y - fab.y) < 46; })) fit(68);
  }
  function showRoute(fit) {
    var r = curRoute(); if (!r) return;
    state.result = analyzeRoute(r);
    drawWaypoints();
    drawRouteLayers();
    $('routeInfo').hidden = false;
    renderRouteHead(); renderAlts(); renderNotesList(); updateHint(); applyMapStyle();
    if (fit) { if (planOpen) setPlan(false); fitRoute(); } // tek kad je panel dobio svoju visinu
  }

  /* oblik reči uz broj: 'krivina|krivine|krivina' (jedan|nekoliko|mnogo) */
  function plural(key, n) {
    var f = T(key).split('|'), r = 'other'; try { r = new Intl.PluralRules(S.lang).select(n); } catch (e) {}
    return n + ' ' + (r === 'one' ? f[0] : (r === 'few' ? f[1] : f[2]));
  }
  function curvesOf(notes) { return notes.filter(function (n) { return isCurve(n) && n.sev; }); }
  /* dužina, broj krivina, okvirno vreme i traka krivina */
  function renderRouteHead() {
    var r = curRoute(), res = state.result; if (!r || !res) return;
    var list = curvesOf(res.notes), st = r.stage, sec = st && st.target_ms ? st.target_ms / 1000 : (r.duration || r.distance / (50 / 3.6));
    var txt = plural('curvesN', list.length);
    var off = st && st.official_m;                 // prikazuje se zvanična dužina, a računa se sa onom sa mape
    $('riKm').textContent = fmtNum((off || res.route.length) / 1000, off ? 2 : 1) + ' km';
    $('riMeta').textContent = txt + ', ' + (isLoop(r) ? T('circuit') : T('aboutMin').replace('{n}', Math.max(1, Math.round(sec / 60))));
    paintDrive();
    $('strip').innerHTML = UI.strip(list); $('strip').hidden = !list.length; $('strip').setAttribute('aria-label', txt);
  }

  function noteColor(n) {
    if (n.type === 'roundabout') return SEV_COLOR.R;
    if (n.type === 'hazard') return SEV_COLOR.H;
    return SEV_COLOR[n.sev] || '#fff';
  }

  function drawRouteLayers() {
    state.layers.clearLayers(); state.altLayers.clearLayers();
    var r = curRoute(); if (!r) return;
    var d3 = !!drive && S.perspective, w = d3 ? 32 : 7; // u 3D vožnji put je deblji, a ostali putevi se ne crtaju
    state.routes.forEach(function (alt, i) {
      if (i === state.sel || d3) return;
      var pl = Lf.polyline(alt.coords, { color: C.plain, weight: 6, opacity: 0.35 }).addTo(state.altLayers);
      pl.on('click', function (e) { Lf.DomEvent.stop(e); selectAlt(i); });
    });
    Lf.polyline(r.coords, { color: '#000', weight: w + (d3 ? 6 : 5), opacity: 1, interactive: false }).addTo(state.layers);
    Lf.polyline(r.coords, { color: C.plain, weight: w, opacity: 1, interactive: false }).addTo(state.layers);
    var res = state.result;
    res.notes.forEach(function (n, idx) {
      var a = Math.floor(n.s0 / res.route.step), b = Math.ceil(n.s1 / res.route.step);
      if (n.type === 'hazard') { a = Math.floor((n.s0 - 6) / res.route.step); b = Math.ceil((n.s0 + 6) / res.route.step); }
      var pts = [];
      var last = res.route.n - 1, loop = res.route.loop;    // krivina preko linije starta nastavlja se na početku kruga
      for (var i = Math.max(0, a); i <= (loop ? b : Math.min(last, b)); i++) pts.push(res.route.latlng(loop ? i % last : i));
      if (pts.length < 2) { var p = Pacenotes.pointAt(res.route, n.sApex); pts = [p, p]; }
      var pl = Lf.polyline(pts, { color: noteColor(n), weight: w + (n.type === 'hazard' ? 4 : 0), opacity: 1, lineCap: n.type === 'hazard' ? 'round' : 'butt' }).addTo(state.layers);
      // dok se bira mesto na putu (start, beleška, međuvreme), dodir na krivinu važi kao dodir na put, a ne otvara belešku
      pl.on('click', function (e) { if (!state.mode) return; Lf.DomEvent.stop(e); this.closePopup(); mapTap(e.latlng.lat, e.latlng.lng); });
      pl.bindPopup('<b>' + esc(I18N.noteText(n, S.lang, S.notation)) + '</b>' +
        (n.radius && !n.edited ? '<br>R ≈ ' + n.radius + ' m · ' + n.angle + '°' : '') +
        '<br><button class="pedit" data-i="' + idx + '">' + esc(T('editNote')) + '</button>');
    });
    drawSplits();
  }
  map.getContainer().addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pedit');
    if (b) { map.closePopup(); openNoteEditor(+b.dataset.i); }
  });

  function selectAlt(i) { newRoute(); state.sel = i; state.splits = []; showRoute(true); }

  function renderAlts() {
    var box = $('alts');
    if (state.routes.length < 2) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = state.routes.map(function (r, i) {
      var res = analyzeRoute(r);
      return '<button class="chip' + (i === state.sel ? ' sel' : '') + '" data-i="' + i + '"><b>' + esc(T('alt')) + ' ' + (i + 1) + '</b>' +
        fmtNum(r.distance / 1000) + ' km, ' + esc(plural('curvesN', curvesOf(res.notes).length)) + '</button>';
    }).join('');
  }
  $('alts').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (b) selectAlt(+b.dataset.i); });

  function renderNotesList() {
    var res = state.result; if (!res) return;
    $('notesCount').textContent = '(' + res.notes.length + ')';
    $('notesList').innerHTML = res.notes.map(function (n, i) {
      return '<li><button type="button" class="nb" data-i="' + i + '"><span class="na" style="color:' + noteColor(n) + '">' + UI.arrow(n) + '</span><span class="nt">' + esc(I18N.noteText(n, S.lang, S.notation)) +
        (n.edited ? ' <small>' + esc(T('edited')) + '</small>' : '') + '</span><small>' + fmtNum(n.s0 / 1000, 2) + ' km</small></button></li>';
    }).join('');
  }
  $('notesList').addEventListener('click', function (e) { var b = e.target.closest('.nb'); if (b) openNoteEditor(+b.dataset.i); });

  /* ================= međuvremena ================= */
  function splitPoints() {
    if (!state.result || state.result.route.loop) return [];   // na krugu se mere krugovi, ne međuvremena
    var len = state.result.route.length;
    if (state.splits.length) return state.splits.filter(function (s) { return s > 20 && s < len - 20; });
    return S.autoSplit && len > 400 ? [Math.round(len / 2)] : [];
  }
  function splitKey() { return splitPoints().map(function (s) { return Math.round(s / 10); }).join(','); }
  function drawSplits() {
    state.splitLayer.clearLayers();
    if (!state.result) return;
    splitPoints().forEach(function (s, i) {
      var p = Pacenotes.pointAt(state.result.route, s);
      var auto = !state.splits.length;
      var m = Lf.marker(p, { icon: Lf.divIcon({ className: '', html: '<div class="wp m' + (auto ? ' auto' : '') + '">M' + (i + 1) + '</div>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(state.splitLayer);
      m.on('click', function () { if (!auto) { state.splits.splice(state.splits.indexOf(s), 1); drawSplits(); } });
    });
  }

  /* ================= izmena beleški ================= */
  var editIdx = null, editNew = null;
  function typeOptions(n) {
    if (n && (n.type === 'roundabout' || n.type === 'keep')) {
      return '<option value="fixed">' + esc(I18N.noteText(n, S.lang, S.notation)) + '</option>';
    }
    var c = [6, 5, 4, 3, 2].map(function (s) { return '<option value="s' + s + '">' + s + ' · ' + esc(L().sev[s]) + '</option>'; }).join('') +
      '<option value="hairpin">1 · ' + esc(W('hairpin')) + '</option><option value="square">' + esc(W('square')) + '</option>';
    var h = I18N.HAZARDS.map(function (k) { return '<option value="hz_' + k + '">' + esc(L().hz[k]) + '</option>'; }).join('') +
      '<option value="custom">' + esc(T('custom')) + '</option>';
    return '<optgroup label="' + esc(T('curveType')) + '">' + c + '</optgroup><optgroup label="' + esc(T('hazardType')) + '">' + h + '</optgroup>';
  }
  function noteTypeValue(n) {
    if (n.type === 'roundabout' || n.type === 'keep') return 'fixed';
    if (n.type === 'hazard') return n.hazard === 'custom' ? 'custom' : 'hz_' + n.hazard;
    if (n.kind === 'hairpin' || n.kind === 'square') return n.kind;
    return 's' + n.sev;
  }
  function openNoteEditor(idx, sNew) {
    var notes = state.result.notes;
    editIdx = idx; editNew = null;
    var n = idx != null ? notes[idx] : (editNew = { type: 'hazard', hazard: 'pothole', s0: sNew, s1: sNew + 5, sApex: sNew, dir: 'R', angle: 0, radius: 0 });
    $('noteTitle').textContent = idx != null ? T('editNote') : T('newNote');
    $('neType').innerHTML = typeOptions(n);
    $('neType').value = noteTypeValue(n);
    $('neType').disabled = n.type === 'roundabout' || n.type === 'keep';
    $('neDir').value = n.dir || 'R';
    $('neLong').checked = !!n.long; $('neTightens').checked = !!n.tightens; $('neOpens').checked = !!n.opens; $('neCaution').checked = !!n.caution;
    $('neLongL').textContent = W('long'); $('neTightensL').textContent = W('tightens'); $('neOpensL').textContent = W('opens'); $('neCautionL').textContent = W('caution');
    $('neText').value = n.text || '';
    $('neDelete').hidden = idx == null;
    noteFormUI();
    $('dlgNote').showModal();
  }
  function readNoteForm(base) {
    var n = Object.assign({}, base), v = $('neType').value;
    if (v === 'fixed') return n;
    if (/^s\d$/.test(v) || v === 'hairpin' || v === 'square') {
      delete n.type; delete n.hazard; delete n.text;
      n.kind = v === 'hairpin' ? 'hairpin' : (v === 'square' ? 'square' : 'curve');
      n.sev = v === 'hairpin' ? 1 : (v === 'square' ? 2 : +v[1]);
      n.dir = $('neDir').value;
      var curve = n.kind === 'curve';
      n.long = curve && $('neLong').checked; n.tightens = curve && $('neTightens').checked; n.opens = curve && $('neOpens').checked;
      n.caution = $('neCaution').checked; n.lockCaution = true;
      if (n.s1 - n.s0 < 10) n.s1 = n.s0 + 10;
    } else {
      n.type = 'hazard'; n.kind = 'hazard'; delete n.sev; n.junction = false; n.long = n.tightens = n.opens = n.caution = false; n.lockCaution = true;
      n.hazard = v === 'custom' ? 'custom' : v.slice(3);
      n.text = v === 'custom' ? $('neText').value.trim() : undefined;
      n.s1 = n.s0 + 5;
    }
    n.edited = true;
    return n;
  }
  function noteFormUI() {
    var v = $('neType').value, curve = /^s\d$/.test(v) || v === 'hairpin' || v === 'square';
    $('neCurve').hidden = !curve;
    document.querySelectorAll('#neCurve .checks label').forEach(function (l, i) { l.hidden = i < 3 && !/^s\d$/.test(v); });
    $('neTextBox').hidden = v !== 'custom';
    var base = editIdx != null ? state.result.notes[editIdx] : editNew;
    $('nePreview').textContent = '“' + I18N.noteText(readNoteForm(base), S.lang, S.notation) + '”';
  }
  ['neType', 'neDir', 'neLong', 'neTightens', 'neOpens', 'neCaution', 'neText'].forEach(function (id) {
    $(id).addEventListener(id === 'neText' ? 'input' : 'change', noteFormUI);
  });
  $('nePreview').addEventListener('click', function () {
    var base = editIdx != null ? state.result.notes[editIdx] : editNew;
    Voice.audio(); sayTokens(I18N.callTokens(150, [readNoteForm(base)], S.lang, S.notation), true);
  });
  $('neDelete').onclick = function () {
    if (editIdx == null) return;
    state.result.notes.splice(editIdx, 1);
    afterNoteEdit(); $('dlgNote').close('deleted');
  };
  $('dlgNote').addEventListener('close', function () {
    if ($('dlgNote').returnValue !== 'ok') return;
    var notes = state.result.notes;
    if (editIdx != null) notes[editIdx] = readNoteForm(notes[editIdx]);
    else { var n = readNoteForm(editNew); if (n.type !== 'hazard' || n.hazard !== 'custom' || n.text) notes.push(n); }
    afterNoteEdit();
  });
  function afterNoteEdit() {
    Pacenotes.finishNotes(state.result.notes);
    curRoute().edited = true;
    drawRouteLayers(); renderNotesList(); renderAlts(); renderRouteHead();
  }

  /* ================= pretraga ================= */
  $('searchForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('q').value.trim(); if (!q) { $('q').focus(); return; }
    $('q').blur();
    var c = map.getCenter();
    var url = NOMINATIM + '?format=jsonv2&limit=6&accept-language=' + S.lang + '&q=' + encodeURIComponent(q) +
      '&viewbox=' + [c.lng - 2, c.lat + 2, c.lng + 2, c.lat - 2].join(',');
    fetch(url).then(function (r) { return r.json(); }).then(function (list) {
      var ul = $('results');
      if (!list.length) { ul.innerHTML = '<li><span>' + esc(T('noResults')) + '</span></li>'; ul.hidden = false; return; }
      ul.innerHTML = list.map(function (p, i) {
        return '<li><span>' + esc(p.display_name) + '</span><button data-w="A" data-i="' + i + '">' + esc(T('setA')) + '</button><button data-w="B" data-i="' + i + '">' + esc(T('setB')) + '</button></li>';
      }).join('');
      ul.hidden = false;
      ul.onclick = function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        var p = list[+b.dataset.i]; ul.hidden = true;
        setPoint(b.dataset.w, +p.lat, +p.lon);
      };
    }).catch(function () { toast(T('noResults')); });
  });

  /* ================= dugmad za planiranje ================= */
  $('btnVia').onclick = function () { setMode('via'); };
  $('btnHazard').onclick = function () { setMode('hazard'); };
  $('btnSplit').onclick = function () { setMode('split'); }; // prvo ručno međuvreme zamenjuje automatsko
  $('btnClear').onclick = function () {
    newRoute();
    state.wps = []; state.routes = []; state.result = null; state.mode = null; state.splits = [];
    drawWaypoints(); state.layers.clearLayers(); state.altLayers.clearLayers(); state.splitLayer.clearLayers();
    $('routeInfo').hidden = true; updateHint(); applyMapStyle();
  };
  $('btnLocate').onclick = function () {
    if (!navigator.geolocation) { toast(T('gpsErr')); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      var lat = p.coords.latitude, lng = p.coords.longitude;
      showMe(lat, lng, p.coords.accuracy); map.setView([lat, lng], 15);
      if (state.wps.length === 0) setPoint('A', lat, lng);
    }, function () { toast(T('gpsErr')); }, { enableHighAccuracy: true, timeout: 15000 });
  };
  var me = null;
  var accCircle = null;
  function hideAccuracy() { if (accCircle) { map.removeLayer(accCircle); accCircle = null; } }
  /* acc: preciznost u metrima (krug oko položaja); bez nje (simulacija) krug se sklanja */
  function showMe(lat, lng, acc) {
    if (acc > 0) {
      if (!accCircle) accCircle = Lf.circle([lat, lng], { radius: acc, color: '#2d8cff', weight: 1, opacity: 0.6, fillOpacity: 0.12, interactive: false }).addTo(map);
      else { accCircle.setLatLng([lat, lng]); accCircle.setRadius(acc); }
    } else hideAccuracy();
    if (!me) me = Lf.marker([lat, lng], { icon: Lf.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false, zIndexOffset: 1000 }).addTo(map);
    else me.setLatLng([lat, lng]);
  }

  /* ================= čuvanje ruta ================= */
  $('btnSave').onclick = function () { if (state.routes.length) { $('routeName').value = ''; $('dlgName').showModal(); } };
  $('dlgName').addEventListener('close', function () {
    if ($('dlgName').returnValue !== 'ok') return;
    var name = $('routeName').value.trim() || new Date().toLocaleString(S.lang);
    var r = curRoute(), list = store('routes') || [], id = Date.now(), key = geoKey();
    // ista ruta sačuvana ponovo deli vremena; druga ruta između istih tačaka dobija svoju tabelu
    var twin = list.find(function (x) { return savedKey(x) === key; });
    if (twin && JSON.stringify(twin.route.coords) !== JSON.stringify(r.coords)) key += '#' + id;
    list.unshift({ id: id, name: name, key: key, wps: state.wps, splits: state.splits,
      route: { distance: r.distance, duration: r.duration, coords: r.coords, steps: r.steps, recorded: !!r.recorded, stage: r.stage ? Object.assign({}, r.stage, { variants: null }) : null, notes: r.edited ? state.result.notes : null } });
    try { store('routes', list); } catch (e) { toast(T('storeFull'), 5000); return; }
    state.routeName = name; state.savedKey = key; nameRuns(key, name);
    toast(T('savedOk'));
  });
  $('btnSaved').onclick = function () { renderSaved(); $('dlgSaved').showModal(); };
  function renderSaved() {
    var list = store('routes') || [], all = store('times') || {};
    $('savedList').innerHTML = list.length ? list.map(function (r) {
      var rs = all[savedKey(r)] || [], best = fastest(rs);
      return '<li class="svr"><span><b>' + esc(r.name) + '</b><small>' + fmtNum(r.route.distance / 1000) + ' km' + (r.route.recorded ? ', ' + esc(T('recorded').toLowerCase()) : '') +
        ', ' + esc(plural('runsP', rs.length)) + (best ? '. ' + esc(T('best')) + ' ' + fmtTime(best.t) : '') + '</small></span>' +
        '<div class="row"><button type="button" class="ghost" data-del="' + r.id + '">' + esc(T('del')) + '</button>' +
        '<button type="button" class="secondary" data-times="' + r.id + '">' + esc(T('times')) + '</button>' +
        '<button type="button" class="primary" data-load="' + r.id + '">' + esc(T('load')) + '</button></div></li>';
    }).join('') : '<li><span>' + esc(T('noSaved')) + '</span></li>';
  }
  $('savedList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var list = store('routes') || [], id = b.dataset.del || b.dataset.load || b.dataset.times;
    var r = list.find(function (x) { return String(x.id) === id; });
    if (!r) return;
    if (b.dataset.del) {
      confirmBox(T('delRoute').replace('{n}', r.name)).then(function (yes) {
        if (yes) { store('routes', list.filter(function (x) { return x !== r; })); renderSaved(); }
      });
      return;
    }
    $('dlgSaved').close();
    if (b.dataset.times) { openRuns(savedKey(r), r.name, r.route.distance); return; }
    state.wps = r.wps; state.routes = [clone(r.route)]; state.sel = 0; state.mode = null; state.splits = r.splits || []; state.routeName = r.name;
    if (!state.routes[0].notes) delete state.routes[0].notes;
    if (!state.routes[0].stage) delete state.routes[0].stage;
    state.savedKey = savedKey(r);
    showRoute(true);
    if (stageOf() && (stageOf().loop || stageOf().timing === 'events') && hooks.freshStage) hooks.freshStage(curRoute().stage).then(paintDrive); // sačuvana kopija ne zna da li je termin otvoren
  });

  /* ================= moja vremena (samo na ovom telefonu) =================
     'times': { ključ rute: [vožnje] }, 'timeNames': { ključ: naziv }.
     Vožnja: t vreme (ms), d datum, avg i max km/h, splits međuvremena, jump prerani start. */
  var MAX_RUNS = 1000; // po ruti
  function geoKey() {
    var w = state.wps; if (w.length < 2 || !state.result) return null;
    if (isLoop(curRoute())) return ['krug', curRoute().stage.id, 0, 0, Math.round(state.result.route.length / 100)].join('|'); // ne zavisi od mesta starta
    var a = w[0], b = w[w.length - 1];
    return [a.lat.toFixed(3), a.lng.toFixed(3), b.lat.toFixed(3), b.lng.toFixed(3), Math.round(state.result.route.length / 100)].join('|');
  }
  function routeKey() { return state.savedKey || geoKey(); }
  /* ključ sačuvane rute; rute sačuvane pre v12 ga nemaju, pa se traži po tačkama A i B i dužini (±100 m) */
  function savedKey(r) {
    if (r.key) return r.key;
    var a = r.wps[0], b = r.wps[r.wps.length - 1], len = Math.round(r.route.distance / 100);
    var ab = [a.lat.toFixed(3), a.lng.toFixed(3), b.lat.toFixed(3), b.lng.toFixed(3)].join('|') + '|';
    var all = store('times') || {}, hit = null;
    [0, 1, -1].forEach(function (d) { if (!hit && all[ab + (len + d)]) hit = ab + (len + d); });
    r.key = hit || ab + len;
    try { store('routes', (store('routes') || []).map(function (x) { return x.id === r.id ? Object.assign(x, { key: r.key }) : x; })); } catch (e) {}
    return r.key;
  }
  function fastest(list) { return list.reduce(function (a, b) { return !a || b.t < a.t ? b : a; }, null); }
  function runs() { var k = routeKey(), all = store('times') || {}; return k ? (all[k] || []) : []; }
  function bestRun(sameSplits) {
    var key = splitKey();
    return fastest(runs().filter(function (r) { return !sameSplits || (r.splitKey === key && r.splits && r.splits.length); }));
  }
  function nameRuns(k, name) { var names = store('timeNames') || {}; names[k] = name; try { store('timeNames', names); } catch (e) {} }
  function saveRun(run) {
    var k = routeKey(); if (!k) return false;
    var all = store('times') || {}, prev = bestRun(false), names = store('timeNames') || {};
    all[k] = (all[k] || []).concat(run).slice(-MAX_RUNS);
    nameRuns(k, state.routeName || names[k] || ((state.result.route.length / 1000).toFixed(1) + ' km'));
    try { store('times', all); } catch (e) { toast(T('storeFull'), 6000); }
    return !prev || run.t < prev.t;
  }

  var runsView = null; // { key, name, len, sort }
  function openRuns(key, name, len) { runsView = { key: key, name: name, len: len, sort: 'new' }; renderRuns(); UI.open('runsPage'); }
  function renderRuns() {
    var v = runsView; if (!v) return;
    var list = (store('times') || {})[v.key] || [], best = fastest(list);
    var last = list.reduce(function (a, b) { return !a || b.d > a.d ? b : a; }, null);
    $('runsName').textContent = v.name;
    $('btnClearHist').hidden = $('runsSort').hidden = !list.length;
    document.querySelectorAll('.tab4').forEach(function (t) { t.classList.toggle('on', t.dataset.sort === v.sort); });
    if (!list.length) { $('runsFacts').innerHTML = ''; $('runsTable').innerHTML = '<p class="tip">' + esc(T('noRuns')) + '</p>'; return; }
    function fact(l, x) { return '<div><small>' + esc(l) + '</small><b>' + x + '</b></div>'; }
    $('runsFacts').innerHTML = fact(T('best'), fmtTime(best.t)) + fact(T('lastRun'), fmtTime(last.t)) +
      fact(T('avgTime'), fmtTime(list.reduce(function (s, r) { return s + r.t; }, 0) / list.length)) + fact(T('runsN'), list.length);
    var byTime = list.slice().sort(function (a, b) { return a.t - b.t || a.d - b.d; });
    var rows = v.sort === 'best' ? byTime : list.slice().sort(function (a, b) { return b.d - a.d; });
    $('runsTable').innerHTML = '<table class="lb runs"><thead><tr><th>#</th><th>' + esc(T('date')) + '</th><th class="tm">' + esc(T('time')) + '</th><th class="tm">' + esc(T('diff')) + '</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        var d = new Date(r.d), avg = r.avg || (v.len ? v.len / (r.t / 1000) * 3.6 : 0), diff = r.t - best.t, rank = byTime.indexOf(r) + 1;
        var sp = (r.splits || []).map(function (x, i) { return 'M' + (i + 1) + ' ' + fmtTime(x); }).join(', ');
        return '<tr' + (r === best ? ' class="best"' : '') + '><td class="rk r' + rank + '">' + rank + '</td>' +
          '<td>' + esc(d.toLocaleDateString(S.lang)) + ' ' + esc(d.toLocaleTimeString(S.lang, { hour: '2-digit', minute: '2-digit' })) +
          '<small>' + (avg ? esc(T('avg')) + ' ' + fmtNum(avg) + ' km/h' : '') + (r.max ? ', ' + esc(T('maxSp')) + ' ' + r.max + ' km/h' : '') +
          (r.jump ? ', ' + esc(T('jumpTag')) : '') + (sp ? '<br>' + esc(sp) : '') + '</small></td>' +
          '<td class="tm">' + fmtTime(r.t) + '</td><td class="tm df">' + (r === best ? '★' : fmtDiff(diff)) + '</td>' +
          '<td class="x"><button type="button" class="xbtn" data-d="' + r.d + '" aria-label="' + esc(T('del')) + '">×</button></td></tr>';
      }).join('') + '</tbody></table>';
  }
  document.querySelectorAll('.tab4').forEach(function (t) { t.onclick = function () { runsView.sort = t.dataset.sort; renderRuns(); }; });
  $('runsTable').addEventListener('click', function (e) {
    var b = e.target.closest('.xbtn'); if (!b) return;
    confirmBox(T('delRun')).then(function (yes) {
      if (!yes) return;
      var all = store('times') || {}, k = runsView.key;
      all[k] = (all[k] || []).filter(function (r) { return String(r.d) !== b.dataset.d; });
      if (!all[k].length) delete all[k];
      store('times', all); renderRuns(); renderStats();
    });
  });
  $('btnClearHist').onclick = function () {
    confirmBox(T('delRuns')).then(function (yes) {
      if (!yes) return;
      var all = store('times') || {}; delete all[runsView.key]; store('times', all); renderRuns(); renderStats();
    });
  };
  $('btnHistory').onclick = function () {
    var k = routeKey(); if (!k) return;
    var len = state.result.route.length; openRuns(k, state.routeName || (len / 1000).toFixed(1) + ' km', len);
  };
  function confirmBox(text, yes, good) {
    return new Promise(function (res) {
      $('cfYes').className = good ? 'primary' : 'danger';
      $('cfText').textContent = text; $('cfYes').textContent = yes || T('del');
      var d = $('dlgConfirm');
      d.returnValue = '';
      d.onclose = function () { res(d.returnValue === 'yes'); };
      d.showModal();
    });
  }

  /* ================= podešavanja (stranica) ================= */
  function setLang(l) {
    S.lang = l; saveSettings(); voiceWarned = false;
    Voice.loadLang(S.lang).then(refreshVoiceCount);
    Voice.loadPack(S.lang).then(function () { fillVoiceSelect(); showVersion(); });
    applyLang(); paintMute(); fillVoiceSelect(); renderLangLists(); buildSettingRows(); syncSettingsUI();
    if (hooks.onLang) hooks.onLang();
    sayText(W('ready'), true);
  }
  function langButtons() {
    return Object.keys(I18N.LANGS).map(function (k) {
      return '<button type="button" data-l="' + k + '"' + (k === S.lang ? ' class="sel"' : '') + '>' + esc(I18N.LANGS[k].name) + '</button>';
    }).join('');
  }
  function renderLangLists() { $('langList').innerHTML = langButtons(); $('langList2').innerHTML = langButtons(); }
  function openLang() { renderLangLists(); $('dlgLang').showModal(); }
  $('langList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    $('dlgLang').close(); setLang(b.dataset.l);
  });
  $('langList2').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setLang(b.dataset.l); });

  function fillVoiceSelect() {
    var sel = $('setVoice'), list = Voice.listVoices(S.lang);
    sel.innerHTML = (Voice.hasPack(S.lang) ? '<option value="ai">' + esc(T('voiceAi')) + '</option>' : '') +
      '<option value="auto">' + esc(T('voiceAuto')) + '</option>' +
      list.map(function (v) { return '<option value="' + esc(v.name) + '">' + esc(v.name) + (v.localService ? '' : ' ☁') + '</option>'; }).join('') +
      '<option value="mine">' + esc(T('voiceMine')) + '</option>';
    sel.value = S.voiceName;
    if (sel.value !== S.voiceName) sel.value = 'auto';
  }
  function refreshVoiceCount() {
    var total = 0; I18N.recordList(S.lang).forEach(function (g) { total += g.items.length; });
    var have = total - Voice.missing(S.lang);
    $('myVoiceCount').textContent = have + '/' + total;
    $('vcCount').textContent = have + '/' + total + ' ' + T('recordedCount');
  }

  /* redovi "Udobna brzina po jačini" i "Najava krivina" */
  function buildSettingRows() {
    $('comfortRows').innerHTML = [1, 2, 3, 4, 5, 6].map(function (sev) {
      return '<div class="sevrow"><div class="sevbox" style="background:' + SEV_COLOR[sev] + '">' + UI.arrow({ sev: sev, dir: 'R' }) + '</div>' +
        '<div class="slrow flat"><div class="slhead"><b id="cmf' + sev + '"></b></div>' +
        '<small>' + esc(T('comfortD').replace('{n}', sev)) + ' (' + esc(sev === 1 ? W('hairpin') : L().sev[sev]) + ')</small>' +
        '<input type="range" min="15" max="220" step="5" data-comfort="' + sev + '"></div></div>';
    }).join('');
    $('leadRows').innerHTML = LEAD_BANDS.map(function (a, i) {
      var b = LEAD_BANDS[i + 1];
      var lbl = i === 0 ? T('below').replace('{a}', b) : (b ? T('range').replace('{a}', a).replace('{b}', b) : T('above').replace('{a}', a));
      return '<div class="slrow"><div class="slhead"><b>' + esc(lbl) + '</b><span class="badge" id="ldv' + i + '"></span></div>' +
        '<small id="ldd' + i + '"></small><input type="range" min="20" max="400" step="5" data-lead="' + i + '"></div>';
    }).join('');
  }
  $('comfortRows').addEventListener('input', function (e) {
    var sev = e.target.dataset.comfort; if (!sev) return;
    S.comfort[sev] = +e.target.value; saveSettings(); syncSettingsUI();
  });
  $('leadRows').addEventListener('input', function (e) {
    var i = e.target.dataset.lead; if (i == null) return;
    S.leadTable[i] = +e.target.value; saveSettings(); syncSettingsUI();
  });

  var setFields = Array.prototype.slice.call(document.querySelectorAll('[data-set]'));
  function syncSettingsUI() {
    fillVoiceSelect();
    setFields.forEach(function (el) {
      var k = el.dataset.set;
      if (el.type === 'checkbox') el.checked = !!S[k]; else el.value = S[k];
    });
    $('rateVal').textContent = (+S.rate).toFixed(2) + '×';
    $('pitchVal').textContent = (+S.pitch).toFixed(2);
    $('volVal').textContent = Math.round(S.volume * 100) + '%';
    $('precVal').textContent = (+S.precision).toFixed(1) + ' m';
    $('radVal').textContent = S.maxRadius + ' m';
    $('tolVal').textContent = '+' + S.warnTol + ' km/h';
    $('langName').textContent = L().name;
    $('mvVoice').textContent = $('setVoice').selectedOptions.length ? $('setVoice').selectedOptions[0].textContent.replace(/ \(.*/, '') : '';
    $('mvMap').textContent = T(S.darkMap ? 'mapDark' : 'mapLight');
    $('mvWarn').textContent = T(S.warnOn ? 'on' : 'off'); $('mvTimer').textContent = T(S.timer ? 'on' : 'off');
    document.querySelectorAll('[data-comfort]').forEach(function (el) {
      var v = S.comfort[el.dataset.comfort]; el.value = v; $('cmf' + el.dataset.comfort).textContent = v + ' km/h';
    });
    document.querySelectorAll('[data-lead]').forEach(function (el) {
      var i = +el.dataset.lead, v = S.leadTable[i]; el.value = v;
      $('ldv' + i).textContent = v + ' m'; $('ldd' + i).textContent = T('leadD').replace('{n}', v);
    });
    document.querySelectorAll('.srow.sub').forEach(function (l) {
      var inp = l.querySelector('input');
      var off = !S.timer || (inp.dataset.set === 'autoCountdown' && !S.countdown);
      inp.disabled = off; l.classList.toggle('dis', off);
    });
    $('simSpeed').value = String(S.sim);
    refreshVoiceCount();
  }
  function reanalyze() {
    state.routes.forEach(function (r) { if (!r.edited) delete r._res; });
    if (state.result) showRoute(false);
  }
  var reTimer = null;
  setFields.forEach(function (el) {
    el.addEventListener(el.type === 'range' ? 'input' : 'change', function () {
      var k = el.dataset.set;
      S[k] = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? +el.value : el.value);
      saveSettings(); syncSettingsUI();
      if (k === 'notation' && state.result) { drawRouteLayers(); renderNotesList(); }
      if (k === 'autoSplit') drawSplits();
      if (k === 'precision' || k === 'maxRadius') { clearTimeout(reTimer); reTimer = setTimeout(reanalyze, 300); }
      if (k === 'darkMap' || k === 'perfMode') applyMapStyle();
      if (k === 'voiceName' && Voice.clipSource() != null) {
        var m = Voice.missing(S.lang, Voice.clipSource()); if (m) toast(T('missingClips').replace('{n}', m), 5000);
      }
    });
  });
  document.querySelectorAll('[data-reset]').forEach(function (b) {
    b.onclick = function () {
      var w = b.dataset.reset;
      if (w === 'curves') { S.precision = DEF.precision; S.maxRadius = DEF.maxRadius; reanalyze(); }
      if (w === 'comfort') S.comfort = clone(DEF.comfort);
      if (w === 'lead') S.leadTable = clone(DEF.leadTable);
      saveSettings(); syncSettingsUI();
    };
  });
  $('btnReset').onclick = function () {
    confirmBox(T('askReset'), T('resetYes')).then(function (yes) {
      if (!yes) return;
      var lang = S.lang;
      Object.keys(S).forEach(function (k) { delete S[k]; });
      Object.assign(S, clone(DEF), { lang: lang });
      saveSettings(); syncSettingsUI(); applyMapStyle(); reanalyze(); toast(T('resetDone'));
    });
  };
  UI.onOpen.morePage = function () { syncSettingsUI(); showVersion(); };
  UI.onOpen.pgLang = renderLangLists;
  UI.onOpen.pgMap = cacheInfo;
  $('btnTestVoice').onclick = function () {
    Voice.audio();
    var demo = [{ dir: 'R', sev: 3, kind: 'curve' }, { dir: 'L', sev: 5, kind: 'curve', long: true }];
    sayTokens(I18N.callTokens(150, demo, S.lang, S.notation), true);
  };
  // mape bez interneta: koliko je sačuvano, i brisanje
  function cacheInfo() {
    if (!navigator.storage || !navigator.storage.estimate) { $('cacheSize').textContent = ''; return; }
    navigator.storage.estimate().then(function (e) {
      $('cacheSize').textContent = T('cacheSize').replace('{n}', ((e.usage || 0) / 1048576).toFixed(1));
    }).catch(function () {});
  }
  $('btnClearCache').onclick = function () { if (window.caches) caches.delete('suvozac-tiles').then(cacheInfo); };

  /* ================= statistika ================= */
  function stats() { return Object.assign({ dist: 0, top: 0, timeMs: 0, done: 0, corners: 0, longest: 0 }, store('stats') || {}); }
  var ST = stats(), stSaveT = 0;
  function saveStats(force) { var now = Date.now(); if (force || now - stSaveT > 5000) { stSaveT = now; try { store('stats', ST); } catch (e) {} } }
  function countStats() { return !!drive && (!drive.sim || S.statsSim); }
  function renderStats() {
    $('stDist').textContent = fmtNum(ST.dist / 1000);
    $('stTop').textContent = Math.round(ST.top * 3.6);
    $('stAvg').textContent = ST.timeMs > 0 ? Math.round(ST.dist / (ST.timeMs / 1000) * 3.6) : 0;
    var min = Math.round(ST.timeMs / 60000);
    if (min < 60) { $('stTime').textContent = min; $('stTimeU').textContent = T('hMin'); }
    else { $('stTime').textContent = Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0'); $('stTimeU').textContent = T('hH'); }
    $('stDone').textContent = ST.done; $('stCorners').textContent = ST.corners;
    $('stLong').textContent = fmtNum(ST.longest / 1000);
    $('stEmpty').hidden = ST.dist > 0;
    // vremena po rutama
    var all = store('times') || {}, names = store('timeNames') || {};
    var rows = Object.keys(all).map(function (k) {
      var list = all[k]; if (!list || !list.length) return null;
      var best = list.reduce(function (a, b) { return b.t < a.t ? b : a; });
      var last = list.reduce(function (a, b) { return b.d > a.d ? b : a; });
      var km = fmtNum(parseInt(k.split('|')[4], 10) / 10);
      return { key: k, name: names[k] || (km + ' km'), best: best, last: last, n: list.length, km: km };
    }).filter(Boolean).sort(function (a, b) { return b.last.d - a.last.d; });
    $('timesList').innerHTML = rows.length ? rows.map(function (r) {
      var d = new Date(r.last.d);
      return '<li data-k="' + esc(r.key) + '"><div class="rt"><b>' + esc(r.name) + '</b><b>' + fmtTime(r.best.t) + '</b></div><small>' + r.km + ' km, ' + esc(plural('runsP', r.n)) +
        ', ' + esc(d.toLocaleDateString(S.lang)) + '</small></li>';
    }).join('') : '<li><small>' + esc(T('noTimes')) + '</small></li>';
  }
  $('timesList').addEventListener('click', function (e) {
    var li = e.target.closest('li[data-k]'); if (!li) return;
    var k = li.dataset.k; openRuns(k, (store('timeNames') || {})[k] || '', parseInt(k.split('|')[4], 10) * 100);
  });
  UI.onOpen.statsPage = function () { ST = stats(); renderStats(); };
  document.querySelectorAll('#statsPage .tab').forEach(function (t) {
    t.onclick = function () {
      document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x === t); });
      $('tabSt').hidden = t.dataset.tab !== 'st'; $('tabTm').hidden = t.dataset.tab !== 'tm';
    };
  });
  $('btnClearStats').onclick = function () { ST = { dist: 0, top: 0, timeMs: 0, done: 0, corners: 0, longest: 0 }; saveStats(true); toast('✓'); };

  /* ---------- snimanje sopstvenog glasa ---------- */
  $('btnMyVoice').onclick = function () { renderVoiceList(); $('dlgVoice').showModal(); };
  var recKey = null;
  function renderVoiceList() {
    refreshVoiceCount();
    $('vcList').innerHTML = I18N.recordList(S.lang).map(function (g) {
      return '<h3>' + esc(T(g.grp)) + '</h3>' + g.items.map(function (it) {
        var has = Voice.hasClip(S.lang, it.key), on = recKey === it.key;
        return '<div class="vc' + (has ? ' ok' : '') + '"><span class="vcl">' + esc(it.label) + '</span>' +
          '<button type="button" class="' + (on ? 'danger' : 'secondary') + '" data-rec="' + it.key + '">' + esc(on ? T('stop') : T('rec')) + '</button>' +
          '<button type="button" class="ghost" data-play="' + it.key + '"' + (has ? '' : ' disabled') + '>' + esc(T('play')) + '</button></div>';
      }).join('');
    }).join('');
  }
  $('vcList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    Voice.audio();
    if (b.dataset.play) { Voice.playKeys([b.dataset.play]); return; }
    var key = b.dataset.rec;
    if (recKey === key) { Voice.stopRecording(); return; }
    if (Voice.isRecording()) return;
    recKey = key; renderVoiceList();
    Voice.startRecording().then(function (blob) {
      return Voice.saveClip(S.lang, key, blob);
    }).then(function () {
      recKey = null; renderVoiceList(); Voice.playKeys([key]);
    }).catch(function () { recKey = null; renderVoiceList(); toast(T('micErr'), 4000); });
  });
  $('dlgVoice').addEventListener('close', function () { if (Voice.isRecording()) Voice.stopRecording(); recKey = null; });

  /* ================= govor ================= */
  var muted = false, voiceWarned = false;
  function sayTokens(tokens, force) {
    state.last = { tokens: tokens };
    if (muted && !force) return;
    Voice.speakTokens(tokens);
    warnNoVoice();
  }
  function sayText(text, force) {
    state.last = { text: text };
    if (muted && !force) return;
    Voice.speakText(text);
    warnNoVoice();
  }
  function warnNoVoice() {
    if (!voiceWarned && Voice.clipSource() == null && Voice.voicesLoaded() && !Voice.pickVoice(S.lang)) { voiceWarned = true; toast(T('noVoice'), 6000); }
  }

  /* ---------- zvučni signali ---------- */
  function beep(freq, dur) {
    var c = Voice.audio(); if (!S.beeps || muted || !c) return;
    try {
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3 * S.volume, t + 0.01);
      g.gain.setValueAtTime(0.3 * S.volume, t + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function unlockSpeech() {
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
  }

  /* ================= štoperica ================= */
  function fmtTime(ms) {
    var t = Math.max(0, ms) / 1000, h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    var ss = (Math.floor(s * 10) / 10).toFixed(1); if (s < 10) ss = '0' + ss;
    if (S.lang !== 'en') ss = ss.replace('.', ',');
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + ss;
  }
  function fmtNum(x, d) { d = d || 1; try { return x.toLocaleString(S.lang === 'sr' ? 'sr-Latn' : S.lang, { maximumFractionDigits: d, minimumFractionDigits: d }); } catch (e) { return x.toFixed(d); } }
  function spokenTime(ms) {
    var t = ms / 1000, m = Math.floor(t / 60), s = Math.floor((t % 60) * 10) / 10;
    return (m ? m + ' ' + (m === 1 ? T('min1') : T('min')) + ' ' : '') + fmtNum(s) + ' ' + T('sec');
  }
  function fmtDiff(ms) { return (ms < 0 ? '−' : '+') + fmtNum(Math.abs(ms) / 1000); }

  function cdShow(big, cls, msg, showBtn) {
    $('cdBox').hidden = false;
    var b = $('cdBig'); b.textContent = big || ''; b.className = cls || '';
    $('cdMsg').textContent = msg || '';
    $('btnCountdown').hidden = !showBtn;
    $('cdBox').classList.toggle('num', !showBtn && !msg); // samo READY/3/2/1/GO: bez pozadine, da se vidi put
  }
  function cdHide() { $('cdBox').hidden = true; }

  function startCountdown() {
    var tm = drive && drive.tm; if (!tm || tm.st !== 'start') return;
    Voice.audio();
    tm.st = 'cd'; tm.timeouts = [];
    var seq = [
      [0, function () { cdShow('READY', 'ready', '', false); sayTokens([{ k: 'cdReady' }], true); beep(440, 0.12); }],
      [2000, function () { cdShow('3', '', '', false); beep(660, 0.25); sayTokens([{ n: 3 }], true); }],
      [3000, function () { cdShow('2', '', '', false); beep(660, 0.25); sayTokens([{ n: 2 }], true); }],
      [4000, function () { cdShow('1', '', '', false); beep(660, 0.25); sayTokens([{ n: 1 }], true); }],
      [5000, function () { go(false); }]
    ];
    seq.forEach(function (st) { tm.timeouts.push(setTimeout(st[1], st[0])); });
  }
  function startRun(t0, jump) {
    var tm = drive.tm;
    tm.st = 'run'; tm.t0 = t0; tm.jump = jump; tm.splitIdx = 0; tm.splits = [];
    tm.pts = splitPoints(); tm.key = splitKey(); tm.ref = bestRun(true);
  }
  function go(jump) {
    var tm = drive.tm;
    (tm.timeouts || []).forEach(clearTimeout); tm.timeouts = [];
    startRun(performance.now(), jump);
    if (jump) { cdShow(T('jump'), 'jump', '', false); sayText(T('jump'), true); beep(220, 0.5); }
    else { cdShow('GO!', 'go', '', false); beep(1046, 0.7); sayTokens([{ k: 'cdGo' }], true); }
    setTimeout(cdHide, 1500);
  }
  function passSplit(now) {
    var tm = drive.tm, i = tm.splitIdx, t = now - tm.t0;
    tm.splits.push(t); tm.splitIdx++;
    var diff = tm.ref && tm.ref.splits && tm.ref.splits[i] != null ? t - tm.ref.splits[i] : null;
    var row = $('splitRow');
    row.hidden = false;
    row.innerHTML = '<span>' + esc(T('splitLbl')) + ' ' + (i + 1) + '</span><b>' + fmtTime(t) + '</b>' +
      (diff != null ? '<em class="' + (diff < -50 ? 'good' : (diff > 50 ? 'bad' : '')) + '">' + fmtDiff(diff) + '</em>' : '');
    sheetHeight();
    var txt = W('split') + ' ' + (i + 1) + ': ' + spokenTime(t);
    if (diff != null) txt += ', ' + (diff < 0 ? W('minus') : W('plus')) + ' ' + fmtNum(Math.abs(diff) / 1000);
    sayText(txt);
  }
  function finishTimer() {
    var tm = drive.tm; if (tm.st !== 'run') return;
    if (!drive.sim && locked(drive.stage)) { shutTimer(); return; }
    tm.st = 'done'; tm.end = performance.now();
    var ms = tm.end - tm.t0;
    var rec = !drive.sim && saveRun({ t: Math.round(ms), d: Date.now(), jump: !!tm.jump, splits: tm.splits.map(Math.round), splitKey: tm.key,
      avg: Math.round(state.result.route.length / ms * 36000) / 10, max: Math.round(drive.maxSpd * 3.6) });
    renderTimer();
    sayText(W('finish') + '! ' + T('time') + ': ' + spokenTime(ms) + (rec ? '. ' + T('newRecord') : ''), true);
    if (rec) toast(T('newRecord') + ' ' + fmtTime(ms), 5000);
    if (hooks.onFinish) hooks.onFinish({ ms: Math.round(ms), jump: !!tm.jump, maxKmh: Math.round(drive.maxSpd * 3.6), sim: drive.sim, stage: drive.stage });
  }
  function renderTimer() {
    var tm = drive && drive.tm; if (!tm) return;
    if (tm.loop) { renderLap(tm); return; }
    var now = tm.st === 'done' ? tm.end : performance.now();
    $('timerVal').textContent = fmtTime(tm.st === 'run' || tm.st === 'done' ? now - tm.t0 : 0);
    $('timerRow').className = tm.st === 'run' ? 'run' : (tm.st === 'done' ? 'done' : '');
    var best = bestRun(false);
    $('timerBest').textContent = tm.st === 'wait' ? T('goToStart') : (best ? T('best') + ' ' + fmtTime(best.t) : '');
  }

  /* regularnost: koliko kasniš ili žuriš u odnosu na idealan tempo (zadata prosečna brzina) */
  function regularity(tm, s, now, R) {
    var v = drive.stage.target_kmh / 3.6;
    var delta = (now - tm.t0) - s / v * 1000;   // + kasniš, − žuriš (ms)
    var el = $('regDelta'), abs = Math.abs(delta) / 1000;
    $('regLbl').textContent = abs < 0.5 ? T('onPace') : (delta > 0 ? T('late') : T('early'));
    el.textContent = (delta > 0 ? '+' : '−') + fmtNum(abs) + ' s';
    el.className = abs < 2 ? 'good' : (abs < 6 ? 'mid' : 'bad');
    // glasovno na 25 %, 50 % i 75 % deonice
    tm.regQ = tm.regQ || 0;
    var q = Math.floor(s / R.length * 4);
    if (q > tm.regQ && q < 4) {
      tm.regQ = q;
      sayText(abs < 0.5 ? T('onPace') : (delta > 0 ? T('late') : T('early')) + ' ' + fmtNum(abs) + ' ' + T('sec'));
    }
  }

  /* ---------- krugovi ---------- */
  function renderLap(tm) {
    $('timerVal').textContent = fmtTime(tm.on ? performance.now() - tm.t0 : 0);
    $('timerRow').className = !tm.on ? '' : (tm.bad ? 'bad' : 'run');
    $('timerBest').textContent = !tm.on ? T('lapWait') : [T('lapN') + ' ' + (tm.n + 1) + (tm.bad ? ': ' + T('lapVoid') : ''),
      tm.last ? T('lastRun') + ' ' + fmtTime(tm.last) : '', tm.best ? T('best') + ' ' + fmtTime(tm.best) : ''].filter(Boolean).join(', ');
  }
  /* termin je istekao usred vožnje: ništa se više ne meri */
  function shutTimer() { drive.tm = null; $('timerRow').hidden = true; $('timerBest').textContent = ''; $('splitRow').hidden = true; toast(T('timingShut'), 6000); sayText(T('timingShut')); }
  function lapEvent(e) {
    var tm = drive.tm;
    if (e.type === 'lap' && countStats() && e.ok) { ST.done++; ST.longest = Math.max(ST.longest, drive.lapLen); saveStats(true); }
    if (tm && locked(drive.stage)) { shutTimer(); tm = null; }
    if (!tm) return;                                       // zaključano merenje: krug se prati, ali se ne meri
    if (e.type === 'start') { tm.on = true; tm.t0 = e.t; tm.bad = false; drive.maxSpd = drive.speed < 90 ? drive.speed : 0; beep(1046, 0.25); }
    else if (e.type === 'bad') { tm.bad = true; toast(T('lapBad_' + e.reason), 5000); sayText(T('lapVoid')); }
    else if (e.type === 'variant') {
      var v = (drive.stage.variants || []).find(function (x) { return x.id === e.id; });
      if (v) { var msg = T('wrongVariant').replace('{a}', varName(Object.assign({ group: drive.stage.group }, v))).replace('{b}', varName(drive.stage)); toast(msg, 9000); sayText(msg); }
    } else if (e.type === 'lap') {
      tm.n++;
      if (!e.ok) { toast(T('lapN') + ' ' + tm.n + ': ' + T('lapVoid'), 4000); return; }
      tm.last = Math.round(e.ms);
      var better = !tm.best || tm.last < tm.best, max = Math.round(drive.maxSpd * 3.6); if (better) tm.best = tm.last;
      var rec = !drive.sim && saveRun({ t: tm.last, d: Date.now(), jump: false, splits: [], splitKey: '', avg: Math.round(drive.lapLen / tm.last * 36000) / 10, max: max });
      sayText(T('lapN') + ' ' + tm.n + ': ' + spokenTime(tm.last) + (rec ? '. ' + T('newRecord') : ''));
      toast(T('lapN') + ' ' + tm.n + ': ' + fmtTime(tm.last) + (rec ? '. ' + T('newRecord') : ''), 5000);
      // najbolji krug ove vožnje ide odmah na server, da se ne izgubi ako se aplikacija zatvori
      if (better && !drive.sim && hooks.onLap) hooks.onLap({ ms: tm.last, maxKmh: max, stage: drive.stage });
    }
  }
  function varName(s) { return (s.group ? s.group + ' ' : '') + (s.variant ? (s.variant[S.lang] || s.variant.en) : s.title || s.name); }

  function timerStep(s, dist, speed, R) {
    var tm = drive.tm; if (!tm || tm.loop) return;
    var now = performance.now();
    var inStart = s <= 35 && dist <= 40;
    if (tm.st === 'wait' && inStart) { tm.st = 'start'; tm.sMin = s; tm.still = 0; tm.lastT = now; }
    if (tm.st === 'start') {
      tm.sMin = Math.min(tm.sMin, s);
      var dt = (now - tm.lastT) / 1000; tm.lastT = now;
      if (S.countdown) {
        if (speed < 1) tm.still += dt; else tm.still = 0;
        if (S.autoCountdown) {
          if (gpsWeak()) { // slab GPS: automatsko odbrojavanje čeka bolji signal (dugme i dalje radi)
            tm.still = 0;
            cdShow(T('atStart'), 'ready', T('gpsHold').replace('{n}', Math.round(drive.gps.acc)), true);
          } else cdShow(T('atStart'), 'ready', T('holdStill').replace('{n}', Math.max(1, Math.ceil(3 - tm.still))), true);
          if (tm.still >= 3) startCountdown();
        } else cdShow(T('atStart'), 'ready', '', true);
        if (tm.st === 'start' && s > tm.sMin + 25) { startRun(now, false); cdHide(); }
      } else {
        cdShow(T('atStart'), 'ready', T('goWhenMove'), false);
        if (s > tm.sMin + 8) { startRun(now - Math.min(3000, 8 / Math.max(speed, 1) * 1000), false); cdHide(); }
      }
    } else if (tm.st === 'cd') {
      if (s > tm.sMin + 10) go(true);
    } else if (tm.st === 'run') {
      if (drive.stage && drive.stage.kind === 'regularity') regularity(tm, s, now, R);
      while (tm.splitIdx < tm.pts.length && s >= tm.pts[tm.splitIdx]) passSplit(now);
      if (s >= R.length - 10 && dist <= 40) finishTimer();
    }
    renderTimer();
  }

  /* ================= GPS signal ================= */
  var GPS_WEAK = 25;        // m; preko ovoga je signal slab
  var GPS_LOST = 4000;      // ms bez novog položaja tokom kretanja = signal izgubljen
  var MAX_AHEAD = 2;        // s; najviše koliko se položaj procenjuje unapred
  function gpsLevel(acc) { return acc <= 8 ? 4 : (acc <= 15 ? 3 : (acc <= GPS_WEAK ? 2 : 1)); }
  function gpsInd(el, level, acc) {
    el.className = 'gpsind l' + level;
    el.innerHTML = '<span class="bars"><i></i><i></i><i></i><i></i></span><small>' + (level ? '±' + Math.round(acc) + ' m' : 'GPS') + '</small>';
  }
  function gpsWeak() { return !!(drive && drive.gps && drive.gps.acc > GPS_WEAK); }
  /* starost GPS podatka u sekundama; ako se satovi telefona i GPS-a ne slažu, ne nadoknađujemo je */
  function fixAge(ts) { var a = Date.now() - ts; return a > 0 && a < 3000 ? Math.min(1000, a) / 1000 : 0; }
  function onFix(p) {
    var c = p.coords, now = performance.now(), g = drive.gps || (drive.gps = { since: now });
    g.acc = c.accuracy || 0; g.t = now; g.err = null;
    if (g.acc <= GPS_WEAK) g.since = null; else if (g.since == null) g.since = now;
    // krugovi se mere po vremenu samog GPS položaja, a ne po trenutku kad je stigao
    var lag = Date.now() - p.timestamp, at = Math.abs(lag) < 10000 ? now - lag : now;
    tick([c.latitude, c.longitude], (c.speed != null && !isNaN(c.speed)) ? c.speed : null, g.acc, fixAge(p.timestamp), at);
    renderGps();
  }
  function onFixError(e) {
    if (!drive) return;
    drive.gpsErr = e && e.code === 1 ? 'gpsErr' : 'gpsLost';
    if (drive.gps) drive.gps.err = drive.gpsErr;
    renderGps();
  }
  function renderGps() {
    if (!drive || drive.sim) return;
    var g = drive.gps, now = performance.now(), tm = drive.tm, before = !tm || tm.st === 'wait' || tm.st === 'start', msg = '', level = 0;
    if (!g) msg = T(drive.gpsErr || 'gpsWait');
    else if (g.err) msg = T(g.err);
    else if (now - g.t > GPS_LOST && drive.speed > 2) msg = T('gpsLost'); // dok auto stoji, neki telefoni ne šalju nov položaj
    else {
      level = gpsLevel(g.acc);
      if (level === 1) msg = T(tm && before ? 'gpsWeakStart' : 'gpsWeak').replace('{n}', Math.round(g.acc));
      // glasom samo pre starta, kad je signal slab duže od 4 s (prvi položaji su uvek neprecizni)
      if (level === 1 && before && now - g.since > 4000 && (g.said == null || now - g.said > 60000)) { g.said = now; sayText(T('gpsWeakSay')); }
    }
    if (level === 1 && !$('cdBox').hidden) msg = '';   // ista poruka već stoji u okviru za start
    gpsInd($('gpsInd'), level, g && g.acc);
    var el = $('gpsMsg');
    if (el.hidden !== !msg || el.textContent !== msg) { el.textContent = msg; el.hidden = !msg; sheetHeight(); }
  }

  /* ================= vožnja ================= */
  var drive = null;
  /* merenje na stazi koja se otvara samo tokom trke: termin mora da traje baš sada */
  function locked(st) { return !!st && st.timing === 'events' && !(st.event && Date.now() >= Date.parse(st.event.starts_at) && Date.now() <= Date.parse(st.event.ends_at)); }
  function paintDrive() {
    var st = stageOf(), l = locked(st), b = $('btnDrive');
    b.disabled = l; b.textContent = T(l ? 'timingLocked' : 'drive'); b.classList.toggle('locked', l);
  }
  /* prava vožnja kroz proveru: zaključano, pa potvrda da je staza zatvorena */
  function askDrive() {
    var st = stageOf(); if (!st || !(st.loop || st.timing === 'events')) { startDrive(false); return; }
    var ready = hooks.freshStage ? hooks.freshStage(st) : Promise.resolve(st);
    ready.then(function () {
      // sačuvana kopija deonice kojoj je administrator u međuvremenu pomerio start ili cilj: vozi se nova putanja
      var f = st.fresh; delete st.fresh;
      if (f && !st.loop && JSON.stringify(f.coords) !== JSON.stringify(curRoute().coords)) { f.title = st.title; loadStage(f); toast(T('stageChanged'), 6000); return; }
      paintDrive(); if (locked(st)) { toast(T('timingLocked'), 4000); return; }
      confirmBox(st.timing === 'events' ? T('closedWarn').replace('{n}', st.title) + '\n\n' + T('askClosed') : T(st.group === 'NAVAK' ? 'askNavak' : 'askTrack'), T('askYes'), true).then(function (yes) { if (yes) startDrive(false); });
    });
  }
  setInterval(function () { var st = stageOf(); if (!drive && st && st.timing === 'events') paintDrive(); }, 20000); // termin počinje i ističe i dok je ruta na ekranu
  var MAX_LAPS = 150;
  function startDrive(sim) {
    if (!state.result || !state.result.notes) return;
    if (!sim && locked(stageOf())) return;
    state.mode = null; updateHint();
    var res = state.result;
    drive = { sim: sim, s: 0, idx: null, next: 0, done: {}, warned: {}, speed: 0, off: false, finishSaid: false, lastT: 0, lastS: null, userPan: 0,
      tm: (S.timer || stageOf()) ? { st: 'wait' } : null, maxSpd: 0, stage: stageOf(), R: res.route, notes: res.notes, lapLen: res.route.length };
    if (!res.route.loop && locked(drive.stage)) drive.tm = null; // zaključano merenje: simulacija bez štoperice
    if (res.route.loop) {
      // krug se vozi kao dugačka ruta od mnogo istih krugova, pa najave i 3D mapa idu i preko linije starta
      var u = Pacenotes.unroll(res, MAX_LAPS); drive.R = u.route; drive.notes = u.notes; drive.loop = true;
      drive.tm = locked(drive.stage) ? null : { loop: true, st: 'lap', on: false, n: 0, t0: 0 };
      var own = drive.stage.id, opt = { step: S.precision, maxRadius: S.maxRadius };
      drive.trk = Laps.group(res.base, sim ? [] : (drive.stage.variants || []).filter(function (v) { return v.id !== own; }).map(function (v) {
        return { id: v.id, base: Pacenotes.analyzeLoop(Pacenotes.moveStart(v.coords, v.start_m || 0), opt).base };
      }));
    }
    document.body.classList.add('driving');
    $('drive').hidden = false; $('simBox').hidden = !sim; $('gpsMsg').hidden = sim; $('timerBest').textContent = '';
    if (muted) { muted = false; toast(T('soundOn')); } // svaka vožnja počinje sa zvukom
    paintMute(); Voice.session(true);
    $('callDist').textContent = ''; setCard(null, sim ? '' : T('gpsWait')); $('callNext').innerHTML = '';
    UI.guard(function () { confirmBox(T('askStop'), T('stop')).then(function (yes) { if (yes) stopDrive(); }); });
    $('timerRow').hidden = !drive.tm; $('splitRow').hidden = true; cdHide();
    $('regRow').hidden = !(drive.stage && drive.stage.kind === 'regularity');
    if (!$('regRow').hidden) { $('regLbl').textContent = T('targetTime'); $('regDelta').textContent = fmtTime(drive.stage.target_ms); $('regDelta').className = ''; $('regTarget').textContent = drive.stage.target_kmh + ' km/h'; }
    $('gpsInd').hidden = sim; renderGps();
    $('timerVal').textContent = fmtTime(0); $('timerRow').className = '';
    $('simSpeed').value = String(S.sim);
    applyMapStyle();
    if (S.perspective) startCamera(drive.R);
    sheetHeight();
    if (S.keepAwake) requestWake();
    Voice.audio();
    if (drive.loop) { unlockSpeech(); if (drive.tm) renderLap(drive.tm); } else if (S.timer && S.countdown) unlockSpeech(); else sayText(W('ready'), true);
    if (S.timer || drive.loop) drive.disp = setInterval(renderTimer, 100);
    if (sim) {
      // simulacija kruga kreće 60 m pre linije, da se vidi i čuje prelazak starta
      drive.s = drive.loop ? drive.lapLen - 60 : 0; drive.lastT = performance.now();
      drive.timer = setInterval(simTick, 200);
      tick(Pacenotes.pointAt(drive.R, drive.s), 0);
    } else {
      if (!navigator.geolocation) { toast(T('gpsErr')); return; }
      drive.est = setInterval(function () { if (drive.fix) guide(estimatedS()); }, 200);
      drive.gpsTimer = setInterval(renderGps, 1000);
      drive.watch = navigator.geolocation.watchPosition(function (p) { if (drive) onFix(p); }, onFixError,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    }
    if (!drive.cam) map.setZoom(Math.max(map.getZoom(), 16));
  }

  function waitingAtStart() {
    var tm = drive.tm;
    return !!(tm && !tm.loop && S.countdown && (tm.st === 'start' || tm.st === 'cd' || tm.st === 'wait'));
  }
  function isCurve(n) { return n.type !== 'hazard' && n.type !== 'roundabout' && n.type !== 'keep'; }

  function simTick() {
    var now = performance.now(), dt = (now - drive.lastT) / 1000; drive.lastT = now;
    var v = S.sim / 3.6;
    if (waitingAtStart()) v = 0;
    // simulacija koči kao vozač: najviše 3 m/s² i kroz krivinu ide brzinom koju krivina dozvoljava
    var notes = drive.notes;
    for (var k = Math.max(0, drive.next - 2); v && k < notes.length && notes[k].s0 - drive.s < 300; k++) {
      var n = notes[k]; if (!isCurve(n) || n.s1 < drive.s) continue;
      var vt = comfortSpeed(n), d = Math.max(0, n.s0 - drive.s - v * 0.3);
      v = Math.min(v, Math.sqrt(vt * vt + 2 * 2.5 * d));
    }
    drive.s = Math.min(drive.R.length, drive.s + v * dt);
    tick(Pacenotes.pointAt(drive.R, drive.s), v);
  }

  /* gornja kartica: boja po jačini, velika strelica i naziv; crta se samo kad se krivina promeni */
  var cardKey = '', nextKey = '';
  function setCard(n, text) {
    var key = JSON.stringify([n && [n.sev, n.dir, n.type, n.kind, n.off, n.finish], text]); if (key === cardKey) return;
    cardKey = key; nextKey = '';
    $('callMain').style.setProperty('--c', C[UI.level(n)]);
    $('callArrow').innerHTML = UI.arrow(n);
    $('callText').textContent = text; $('callText').classList.toggle('long', text.length > 26);
    sheetHeight();
  }
  function farTxt(m) { return m >= 1000 ? fmtNum(m / 1000) + ' km' : Math.max(0, m) + ' m'; }
  function setNext(n, dist) {
    var t = n ? txt(n) : '', key = t + dist; if (key === nextKey) return;
    nextKey = key;
    $('callNext').innerHTML = n ? '<span class="na" style="color:' + noteColor(n) + '">' + UI.arrow(n) + '</span><span class="nx">' + esc(T('then') + ' ' + t) + '</span><span class="nd">' + farTxt(dist) + '</span>' : '';
    sheetHeight();
  }

  function callable(n) {
    if (S.skipFlat && n.sev === 6 && n.kind === 'curve') return false;
    if (!S.sayJunctions && (n.type === 'roundabout' || n.type === 'keep' || (n.type === 'junction' && !n.radius))) return false;
    if (n.type === 'hazard' && n.hazard === 'custom' && !n.text) return false;
    return true;
  }
  function shown(n) { return !S.sayJunctions && n.junction ? Object.assign({}, n, { junction: false }) : n; }
  function txt(n) { return I18N.noteText(shown(n), S.lang, S.notation); }

  /* upozorenje: da li je brzina prevelika za krivinu ispred */
  function speedCheck(notes, k0, s) {
    if (!S.warnOn) return;
    var v = drive.speed;
    for (var k = Math.max(0, k0 - 2); k < notes.length && notes[k].s0 - s < 250; k++) {
      if (notes[k].s1 < s) continue;
      var n = notes[k];
      if (!isCurve(n) || drive.warned[k] || ((n.sev || 6) >= 6 && n.kind === 'curve')) continue;
      var lim = comfortSpeed(n) + S.warnTol / 3.6;          // udobna brzina + dozvoljeno prekoračenje
      var d = Math.max(1, n.s0 - s);
      var need = (v * v - lim * lim) / (2 * d);              // potrebno usporenje do ulaska u krivinu
      var inside = s >= n.s0 && s <= n.s1;
      if ((v > lim && need > 4) || (inside && v > lim)) {
        drive.warned[k] = true;
        beep(880, 0.12); setTimeout(function () { beep(880, 0.12); }, 180);
        $('callCard').classList.add('warn'); setTimeout(function () { $('callCard').classList.remove('warn'); }, 1500);
        sayTokens([{ k: 'slow' }]);
        return;
      }
    }
  }

  /* ---------- 3D mapa u vožnji ----------
     Mapa je nagnuta i okrenuta u pravcu vožnje, a auto (strelica) uvek stoji na istom mestu pri dnu.
     Leaflet pomera mapu samo povremeno; između toga je u svakom kadru glatko pomera i okreće CSS. */
  var CAM_ZOOM = 17, CAM_TILT = 'perspective(1100px) rotateX(49deg)';
  function startCamera(R) {
    var p0 = Pacenotes.pointAt(R, 0);
    drive.cam = { zoom0: map.getZoom(), ll: p0, h: routeHeading(R, 0) || 0, pos: null, hd: null, y: null, k: 1.45, t: performance.now(), n: 0 };
    map.invalidateSize(false);
    map.setView(p0, CAM_ZOOM, { animate: false });
    drawRouteLayers();
    drive.raf = requestAnimationFrame(camera);
  }
  function stopCamera(cam) {
    map.getContainer().style.transform = '';
    map.invalidateSize(false);
    map.setView(cam.ll, cam.zoom0, { animate: false });
  }
  function turn(from, to) { return ((to - from) % 360 + 540) % 360 - 180; } // najkraći okret, u stepenima
  function camera(now) {
    var c = drive && drive.cam; if (!c) return;
    drive.raf = requestAnimationFrame(camera);
    var dt = Math.min(0.5, Math.max(0, (now - c.t) / 1000)); c.t = now;
    var to = map.project(c.ll, CAM_ZOOM);
    if (!c.pos || c.pos.distanceTo(to) > 400) c.pos = to;                 // prvi položaj ili skok: odmah
    else c.pos = c.pos.add(to.subtract(c.pos).multiplyBy(1 - Math.exp(-dt / 0.25)));
    if (c.hd == null) c.hd = c.h; else c.hd += turn(c.hd, c.h) * (1 - Math.exp(-dt / 0.35));
    // sporije = bliže, brže = vidi se dalje
    var k = 1.45 - 0.35 * Math.max(0, Math.min(1, (drive.speed * 3.6 - 40) / 70));
    c.k += (k - c.k) * (1 - Math.exp(-dt / 1.5));
    // auto stoji nisko u delu ekrana između kartice sa krivinom i donje trake
    if (c.n++ % 20 === 0) {
      var card = $('callCard').getBoundingClientRect(), W2 = window.innerWidth, H = window.innerHeight, side = card.right < W2 * 0.6; // položen telefon: mapa je desno od kartice
      var top = side ? 0 : card.bottom, bot = side ? H : $('driveBar').getBoundingClientRect().top;
      c.toY = top + (bot - top) * 0.8; c.x = side ? (card.right + W2) / 2 : W2 / 2;
    }
    c.y = c.y == null ? c.toY : c.y + (c.toY - c.y) * (1 - Math.exp(-dt / 0.25));

    var off = c.pos.subtract(map.project(map.getCenter(), CAM_ZOOM));
    if (Math.abs(off.x) > 80 || Math.abs(off.y) > 80) {
      map.setView(map.unproject(c.pos, CAM_ZOOM), CAM_ZOOM, { animate: false });
      off = c.pos.subtract(map.project(map.getCenter(), CAM_ZOOM));
    }
    map.getContainer().style.transform = 'translate(' + (c.x - window.innerWidth / 2).toFixed(1) + 'px,' + (c.y - window.innerHeight / 2).toFixed(1) + 'px) ' + CAM_TILT + ' scale(' + c.k.toFixed(3) +
      ') rotate(' + (-c.hd).toFixed(2) + 'deg) translate(' + (-off.x).toFixed(1) + 'px,' + (-off.y).toFixed(1) + 'px)';
    // oznake A, B i M ostaju uspravne
    if (c.lblHd == null || c.n % 20 === 0 || Math.abs(turn(c.lblHd, c.hd)) > 1) {
      c.lblHd = c.hd;
      map.getContainer().querySelectorAll('.wp').forEach(function (el) { el.style.transform = 'rotate(' + c.hd.toFixed(1) + 'deg)'; });
    }
    $('car').style.top = c.y.toFixed(1) + 'px'; $('car').style.left = c.x + 'px';
    var acc = drive.gps && drive.gps.acc, mpp = 40075016 * Math.cos(c.ll[0] * Math.PI / 180) / (256 * Math.pow(2, CAM_ZOOM));
    var d = acc ? Math.min(600, 2 * acc / mpp * c.k) : 0, el = $('carAcc');
    el.style.width = el.style.height = d.toFixed(0) + 'px';
    el.style.transform = 'translate(-50%,-50%) ' + CAM_TILT;
  }
  /* pravac puta oko položaja s, u stepenima od severa */
  function routeHeading(R, s) {
    var i0 = Math.max(0, Math.round((s - 10) / R.step)), i1 = Math.min(R.n - 1, Math.round((s + 30) / R.step));
    if (i1 <= i0) return null;
    return Math.atan2(R.xs[i1] - R.xs[i0], R.ys[i1] - R.ys[i0]) * 180 / Math.PI;
  }
  /* van rute nema linije puta, pa se pravac uzima iz samog kretanja */
  function travelHeading(ll) {
    var c = drive.cam, p = c.from;
    if (!p) { c.from = ll; return; }
    if (map.distance(p, ll) < 8) return;
    c.h = Math.atan2((ll[1] - p[1]) * Math.cos(ll[0] * Math.PI / 180), ll[0] - p[0]) * 180 / Math.PI;
    c.from = ll;
  }

  function moveMe(ll) {
    if (drive.cam) { drive.cam.ll = ll; hideAccuracy(); if (me) me.setLatLng(ll); return; }
    showMe(ll[0], ll[1], drive.gps && drive.gps.acc);
    if (Date.now() - drive.userPan > 8000) map.panTo(ll, { animate: false });
  }

  /* nadoknada kašnjenja: GPS javlja položaj otprilike jednom u sekundi i sa zakašnjenjem,
     pa se između dva položaja pređeni put procenjuje iz brzine (najviše MAX_AHEAD sekundi) */
  function estimatedS() {
    var f = drive.fix;
    return Math.min(drive.R.length, f.s + f.v * Math.min(MAX_AHEAD, (performance.now() - f.t) / 1000));
  }

  /* pravi položaj (GPS ili simulacija); štoperica i statistika koriste samo njega, nikad procenu */
  function tick(ll, speed, acc, age, at) {
    var R = drive.R, now = performance.now(), loc, evs = null;
    if (drive.loop) {
      var q = drive.trk.feed(ll[0], ll[1], at != null ? at : now - (age || 0) * 1000, acc || 0, speed);
      evs = q.events; loc = { s: q.S == null ? 0 : q.S, dist: q.off ? 1e9 : q.dist, i: 0 };
      if (q.S != null) drive.onTrack = true;
    } else {
      // koliko je pređeno od prošlog položaja: da se na serpentini ne preskoči na susedni krak
      var pl = drive.lastLL, gap = pl ? map.distance(pl.ll, ll) : 0, gdt = pl ? (now - pl.t) / 1000 : 0;
      loc = Pacenotes.locate(R, ll[0], ll[1], drive.idx, pl && !drive.off && gdt < 6 ? { trav: speed != null ? (gap + speed * gdt) / 2 : gap, from: pl.ll } : null);
      drive.lastLL = { ll: ll, t: now };
    }
    if (speed == null) {
      if (drive.lastS != null && now > drive.lastT) drive.speed = 0.6 * drive.speed + 0.4 * Math.max(0, (loc.s - drive.lastS) / ((now - drive.lastT) / 1000));
      drive.lastS = loc.s; drive.lastT = now;
    } else drive.speed = speed;
    $('spd').textContent = Math.round(drive.speed * 3.6);
    if (drive.speed < 90) drive.maxSpd = Math.max(drive.maxSpd, drive.speed);

    if (evs) evs.forEach(lapEvent);
    var offLimit = Math.max(50, (acc || 0) * 1.5);
    if (loc.dist > offLimit) {
      drive.fix = null; drive.prevS = null; moveMe(ll);
      if (drive.cam) travelHeading(ll);
      if (!drive.off && (!drive.loop || drive.onTrack)) { drive.off = true; sayTokens([{ k: 'offRoute' }]); }
      setCard({ off: true }, drive.loop && !drive.onTrack ? T('toTrack') : W('offRoute')); $('callDist').textContent = '—'; $('callNext').innerHTML = '';
      if (drive.tm) renderTimer();
      return;
    }
    if (drive.off) { drive.off = false; sayTokens([{ k: 'backOn' }]); }
    drive.idx = loc.i;
    var s = loc.s;
    // posle vraćanja na stazu krivine mogu ponovo da budu ispred nas
    if (drive.loop && drive.prevLoopS != null && s < drive.prevLoopS - 40) { drive.next = 0; Object.keys(drive.done).forEach(function (k) { if (drive.notes[k].s0 >= s - 5) { delete drive.done[k]; delete drive.warned[k]; } }); }
    drive.prevLoopS = s;
    drive.s = drive.sim ? drive.s : s;

    if (drive.tm) timerStep(s, loc.dist, drive.speed, R);

    // statistika (prava vožnja; simulacija samo ako je uključeno)
    if (countStats()) {
      var tnow = performance.now();
      if (drive.stS != null) {
        var ds = s - drive.stS, dt = (tnow - drive.stT) / 1000;
        if (ds > 0 && ds < 200) ST.dist += ds;
        if (drive.speed > 1 && dt < 5) ST.timeMs += dt * 1000;
        if (drive.speed < 90) ST.top = Math.max(ST.top, drive.speed);
      }
      drive.stS = s; drive.stT = tnow;
      if (!drive.loop && !drive.doneCounted && R.length - s < 15 && s > R.length * 0.8) {
        drive.doneCounted = true; ST.done++; ST.longest = Math.max(ST.longest, R.length); saveStats(true);
      }
      saveStats();
    }

    if (drive.sim) { moveMe(ll); guide(s); return; }
    // procena samo kad se zaista krećemo napred po ruti, i nikad pre starta
    var ahead = drive.prevS != null && s > drive.prevS && drive.speed > 1 && !(drive.tm && /^(wait|start|cd)$/.test(drive.tm.st));
    drive.prevS = s;
    drive.fix = { s: s, ll: ll, on: Pacenotes.pointAt(R, s), v: ahead ? drive.speed : 0, t: now - (age || 0) * 1000 };
    guide(estimatedS());
  }

  /* prikaz i najave za položaj s na ruti (stvarni ili procenjeni) */
  function guide(s) {
    var R = drive.R, notes = drive.notes, f = drive.fix, L = drive.lapLen, inLap = drive.loop ? s % L : s;
    if (f) {
      var q = Pacenotes.pointAt(R, s);
      moveMe([f.ll[0] + q[0] - f.on[0], f.ll[1] + q[1] - f.on[1]]);
    }
    $('progBar').style.width = Math.min(100, inLap / L * 100).toFixed(1) + '%';
    if (drive.cam) { var hd = routeHeading(R, s); if (hd != null) drive.cam.h = hd; drive.cam.from = null; }

    while (drive.next < notes.length && notes[drive.next].s0 < s - 5) drive.next++;
    var k = drive.next;
    while (k < notes.length && !callable(notes[k])) k++;

    var lead = leadDist(drive.speed);
    var n = notes[k];
    var quiet = drive.tm && S.countdown && (drive.tm.st === 'start' || drive.tm.st === 'cd');
    if (n && !quiet && !drive.done[k] && n.s0 - s <= lead) {
      var group = [shown(n)];
      drive.done[k] = true;
      var j = k;
      while (notes[j].into && notes[j + 1] && group.length < 3) {
        j++;
        if (!callable(notes[j])) break;
        group.push(shown(notes[j])); drive.done[j] = true;
      }
      sayTokens(I18N.callTokens(S.sayDist ? n.s0 - s : null, group, S.lang, S.notation));
      if (countStats()) ST.corners += group.filter(isCurve).length;
    } else if (!quiet) speedCheck(notes, drive.next, s);

    var toEnd = L - inLap;
    if (!drive.loop && !drive.finishSaid && !quiet && toEnd <= lead && (!n || n.s0 > R.length - 10 || drive.done[k])) {
      drive.finishSaid = true;
      var ft = [{ k: 'finish' }]; if (S.sayDist) ft.unshift({ n: I18N.roundDist(toEnd), d: 1 });
      sayTokens(ft);
    }
    $('toFinish').textContent = T('remain').replace('{n}', fmtNum(Math.max(0, toEnd) / 1000));

    if (n) {
      $('callDist').textContent = farTxt(Math.round((n.s0 - s) / 10) * 10);
      setCard(shown(n), txt(n));
      var k2 = k + 1; while (k2 < notes.length && !callable(notes[k2])) k2++;
      var nn = notes[k2];
      setNext(nn, nn && Math.max(0, Math.round((nn.s0 - n.s0) / 5) * 5));
    } else {
      $('callDist').textContent = farTxt(Math.round(toEnd));
      setCard({ finish: true }, W('finish')); setNext(null);
    }
    if (!drive.loop && toEnd < 3 && drive.sim && !drive.stopping) { drive.stopping = true; clearInterval(drive.timer); drive.timer = null; $('spd').textContent = '0'; }
    if (drive.tm && !drive.loop && drive.tm.st === 'done') {
      $('callDist').textContent = fmtTime(drive.tm.end - drive.tm.t0);
      setCard({ finish: true }, W('finish')); setNext(null);
    }
  }

  map.on('dragstart', function () { if (drive) drive.userPan = Date.now(); });

  function stopDrive() {
    if (!drive) return;
    if (drive.timer) clearInterval(drive.timer);
    if (drive.disp) clearInterval(drive.disp);
    if (drive.est) clearInterval(drive.est);
    if (drive.gpsTimer) clearInterval(drive.gpsTimer);
    if (drive.tm && drive.tm.timeouts) drive.tm.timeouts.forEach(clearTimeout);
    if (drive.watch != null) navigator.geolocation.clearWatch(drive.watch);
    var cam = drive.cam;
    if (drive.raf) cancelAnimationFrame(drive.raf);
    drive = null; hideAccuracy();
    saveStats(true);
    Voice.cancel(); Voice.session(false);
    releaseWake(); cdHide();
    document.body.classList.remove('driving'); UI.unguard();
    applyMapStyle();
    if (cam) { stopCamera(cam); drawWaypoints(); if (state.result) { drawRouteLayers(); fitRoute(); } }
    $('drive').hidden = true; sheetHeight();
    applyUpdate();
  }

  $('btnDrive').onclick = askDrive;
  $('btnSim').onclick = function () { startDrive(true); };
  $('btnStop').onclick = stopDrive;
  $('btnCountdown').onclick = function () { startCountdown(); };
  $('btnRepeat').onclick = function () {
    if (!state.last) return;
    if (state.last.tokens) sayTokens(state.last.tokens, true); else sayText(state.last.text, true);
  };
  // ikonica pokazuje stanje (zvučnik radi / precrtan), a natpis šta dugme radi; isključen zvuk je žut da se odmah vidi
  function paintMute() { $('btnMute').innerHTML = UI.icon(muted ? 'mute' : 'voice') + '<span>' + esc(T(muted ? 'unmute' : 'mute')) + '</span>'; $('btnMute').classList.toggle('on', muted); }
  $('btnMute').onclick = function () { muted = !muted; paintMute(); if (muted) Voice.cancel(); };
  $('simSpeed').onchange = function () { S.sim = +this.value; saveSettings(); };

  /* ================= snimanje rute vožnjom ================= */
  var recording = null;
  $('btnRecord').onclick = function () {
    if (!navigator.geolocation) { toast(T('gpsErr')); return; }
    recording = { pts: [], dist: 0 };
    UI.guard(function () { confirmBox(T('askStopRec'), T('recDrop')).then(function (yes) { if (yes) endRecording(); }); });
    document.body.classList.add('recording');
    $('recBar').hidden = false; $('recGps').textContent = T('gpsWait');
    gpsInd($('recInd'), 0);
    $('recKm').textContent = fmtNum(0, 2); $('recPts').textContent = '0'; $('recSpd').textContent = '0';
    if (S.keepAwake) requestWake();
    sheetHeight();
    var line = Lf.polyline([], { color: '#ff3b30', weight: 5 }).addTo(map);
    recording.line = line;
    recording.watch = navigator.geolocation.watchPosition(function (p) {
      var c = p.coords; $('recGps').textContent = c.accuracy > 30 ? T('gpsWeak').replace('{n}', Math.round(c.accuracy)) : '';
      gpsInd($('recInd'), gpsLevel(c.accuracy), c.accuracy); sheetHeight();
      if (c.accuracy > 30) return;
      var pt = [c.latitude, c.longitude], last = recording.pts[recording.pts.length - 1];
      showMe(pt[0], pt[1], c.accuracy); map.panTo(pt, { animate: false });
      if (last) {
        var d = map.distance(last, pt);
        if (d < 3) return;
        recording.dist += d;
      } else map.setView(pt, 17);
      recording.pts.push(pt); line.addLatLng(pt);
      $('recKm').textContent = fmtNum(recording.dist / 1000, 2);
      $('recPts').textContent = recording.pts.length;
      $('recSpd').textContent = c.speed != null && !isNaN(c.speed) ? Math.round(c.speed * 3.6) : '–';
    }, function (e) { gpsInd($('recInd'), 0); $('recGps').textContent = T(e.code === 1 ? 'gpsErr' : 'gpsLost'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  };
  function endRecording() {
    if (!recording) return null;
    navigator.geolocation.clearWatch(recording.watch);
    map.removeLayer(recording.line);
    var r = recording; recording = null; hideAccuracy();
    releaseWake();
    document.body.classList.remove('recording'); UI.unguard();
    $('recBar').hidden = true; sheetHeight();
    return r;
  }
  $('btnRecCancel').onclick = function () { endRecording(); };
  $('btnRecFinish').onclick = function () {
    var r = endRecording(); if (!r) return;
    if (r.pts.length < 10 || r.dist < 200) { toast(T('recTooShort')); return; }
    var trace = Pacenotes.smoothTrace(r.pts, 12);
    newRoute();
    var a = trace[0], b = trace[trace.length - 1];
    state.wps = [{ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] }];
    state.routes = [{ distance: r.dist, coords: trace, steps: [], recorded: true }];
    state.sel = 0; state.splits = []; state.mode = null;
    showRoute(true);
  };

  /* ================= ostalo ================= */
  var wake = null;
  function requestWake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { wake = w; }).catch(function () {}); } catch (e) {} }
  function releaseWake() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
  document.addEventListener('visibilitychange', function () { if ((drive || recording) && S.keepAwake && document.visibilityState === 'visible') requestWake(); });

  var toastT;
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, ms || 2500);
  }

  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; $('btnInstall').hidden = false; sheetHeight(); });
  $('btnInstall').onclick = function () { if (installEvt) { installEvt.prompt(); installEvt = null; $('btnInstall').hidden = true; sheetHeight(); } };

  /* nova verzija: kad se preuzme, aplikacija se sama osveži (ali nikad usred vožnje, snimanja ili pravljenja rute) */
  var newVersion = false;
  function applyUpdate() {
    if (!newVersion || drive || recording) return;
    if (state.wps.length || document.querySelector('dialog[open], .page:not([hidden])')) { toast(T('updReady'), 6000); return; }
    location.reload();
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    var hadWorker = !!navigator.serviceWorker.controller; // prvo otvaranje ikad nije "nova verzija"
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadWorker) { hadWorker = true; return; }
      newVersion = true; applyUpdate();
    });
    /* Ako mreža pukne baš dok se sw.js prvi put preuzima, pregledač upiše "An unknown error occurred when fetching the script"
       i aplikacija ostane bez rada bez interneta. Zato se prvo proveri da li je fajl dostupan, pa se po potrebi pokuša ponovo. */
    var swReg = null, swBusy = false, swWait = 5000;
    var startWorker = function () {
      if (swReg || swBusy || !navigator.onLine) return;
      swBusy = true;
      navigator.serviceWorker.getRegistration().then(function (old) {
        if (old) return true;
        return fetch('sw.js', { cache: 'no-store' }).then(function (r) { return r.ok && !r.redirected && /javascript/.test(r.headers.get('content-type') || ''); });
      }).then(function (ready) {
        if (!ready) throw new Error('sw.js nije dostupan');
        return navigator.serviceWorker.register('sw.js');
      }).then(function (reg) { swReg = reg; swBusy = false; })
        .catch(function () { swBusy = false; if (swWait <= 320000) { setTimeout(startWorker, swWait); swWait *= 4; } });
    };
    if (document.readyState === 'complete') startWorker(); else window.addEventListener('load', startWorker);
    window.addEventListener('online', startWorker);
    // instalirana aplikacija često samo "oživi" iz pozadine: i tada proveri ima li nove verzije
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (swReg) swReg.update().catch(function () {}); else startWorker();
    });
  }

  window.addEventListener('resize', function () { if (planOpen) setPlan(true); else sheetHeight(); });
  if (window.ResizeObserver) { var ro = new ResizeObserver(sheetHeight); ['plan', 'driveBar', 'callCard', 'recBar'].forEach(function (id) { ro.observe($(id)); }); }
  applyMapStyle();
  buildSettingRows();
  applyLang();
  drawWaypoints();
  if (firstRun) { saveSettings(); openLang(); }
  // za testiranje iz konzole
  window.Suvozac = { state: state, map: map, setPoint: setPoint, startDrive: startDrive, stopDrive: stopDrive, settings: S, openNoteEditor: openNoteEditor,
    T: T, W: W, esc: esc, fmtTime: fmtTime, fmtNum: fmtNum, toast: toast, sayText: sayText, store: store, curRoute: curRoute, isLocked: locked, roadBetween: roadBetween, paintDrive: paintDrive, setMode: setMode, varName: varName, loadStage: loadStage, showRoute: showRoute,
    hooks: hooks, confirmBox: confirmBox, plural: plural, SEV_COLOR: SEV_COLOR };
})();
