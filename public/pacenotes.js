/* Suvozač — prepoznavanje krivina iz geometrije rute.
 * Radi i u browseru (window.Pacenotes) i u Node-u (module.exports).
 *
 * Ulaz: niz tačaka [[lat, lon], ...] (geometrija rute).
 * Izlaz: ruta preuzorkovana na svakih STEP metara + lista "beleški" (krivina).
 *
 * Skala (kao kod suvozača u reliju, 6 = najbrža, 1 = najsporija):
 *   6 flat (skoro ravno)  R 150–500 m
 *   5 easy (blaga)        R  80–150 m
 *   4 medium (srednja)    R  45–80 m
 *   3 tight (oštra)       R  25–45 m
 *   2 very tight          R  < 25 m
 *   1 hairpin (ukosnica)  ugao ≥ 140° i R < 30 m
 *   square (90°)          ugao 65–115°, R < 30 m, kratka
 */
(function (root) {
  'use strict';

  var EARTH = 6371000;
  var STEP = 5;           // razmak preuzorkovanja (m)
  var HALF_WIN = 3;       // poluširina prozora za zakrivljenost (3 × 5 m = ±15 m)

  var DEFAULTS = {
    maxRadius: 500,       // iznad ovoga je pravac
    minAngle: 15,         // krivine blaže od ovog ugla (°) se ne čitaju
    minAngleFlat: 30,     // "flat" se čita tek od ovog ugla
    mergeGap: 20,         // krivine istog smera sa razmakom ≤ ovog (m) se spajaju
    intoGap: 30,          // krivina koja sledi u ≤ ovoliko metara se čita sa "into"
    cautionStraight: 300  // "pažnja" ako oštroj krivini prethodi pravac duži od ovog (m)
  };

  function rad(d) { return d * Math.PI / 180; }

  function wrap(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  /* --- Projekcija u lokalne metre (ekvirektangularna oko srednje širine) --- */
  function makeProjection(latlngs) {
    var lat0 = 0, lon0 = 0;
    for (var i = 0; i < latlngs.length; i++) { lat0 += latlngs[i][0]; lon0 += latlngs[i][1]; }
    lat0 /= latlngs.length; lon0 /= latlngs.length;
    var kx = Math.cos(rad(lat0)) * rad(1) * EARTH;
    var ky = rad(1) * EARTH;
    return {
      lat0: lat0, lon0: lon0, kx: kx, ky: ky,
      fwd: function (lat, lon) { return [(lon - lon0) * kx, (lat - lat0) * ky]; },
      inv: function (x, y) { return [lat0 + y / ky, lon0 + x / kx]; }
    };
  }

  /* --- Preuzorkovanje polilinije na jednak razmak --- */
  function resample(latlngs, step) {
    var proj = makeProjection(latlngs);
    var pts = [];
    for (var i = 0; i < latlngs.length; i++) {
      var p = proj.fwd(latlngs[i][0], latlngs[i][1]);
      var last = pts[pts.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.3) pts.push(p);
    }
    var xs = [], ys = [];
    if (pts.length < 2) return { proj: proj, xs: [pts[0] ? pts[0][0] : 0], ys: [pts[0] ? pts[0][1] : 0], step: step, length: 0 };
    xs.push(pts[0][0]); ys.push(pts[0][1]);
    var carry = 0; // koliko je metara prošlo od poslednje emitovane tačke
    var total = 0;
    for (var j = 1; j < pts.length; j++) {
      var ax = pts[j - 1][0], ay = pts[j - 1][1], bx = pts[j][0], by = pts[j][1];
      var seg = Math.hypot(bx - ax, by - ay);
      var pos = step - carry;
      while (pos <= seg + 1e-9) {
        var t = pos / seg;
        xs.push(ax + (bx - ax) * t); ys.push(ay + (by - ay) * t);
        pos += step;
      }
      carry = seg - (pos - step);
      total += seg;
    }
    if (carry > 0.5) { xs.push(pts[pts.length - 1][0]); ys.push(pts[pts.length - 1][1]); }
    return { proj: proj, xs: xs, ys: ys, step: step, length: total };
  }

  /* --- Glavna analiza --- */
  function analyze(latlngs, options) {
    var o = {};
    for (var key in DEFAULTS) o[key] = DEFAULTS[key];
    if (options) for (var k2 in options) o[k2] = options[k2];

    var step = o.step || STEP;
    var r = o.grid || resample(latlngs, step);
    step = o.step = r.step;
    var xs = r.xs, ys = r.ys, n = xs.length;
    var route = {
      proj: r.proj, xs: xs, ys: ys, step: step, n: n,
      length: (n - 1) * step,
      latlng: function (i) { return r.proj.inv(xs[i], ys[i]); }
    };
    if (n < 9) return { route: route, notes: [], curv: [] };

    // smer svakog segmenta i promena smera u svakoj tački (+ = levo, − = desno)
    var h = new Array(n - 1);
    for (var i = 0; i < n - 1; i++) h[i] = Math.atan2(ys[i + 1] - ys[i], xs[i + 1] - xs[i]);
    var d = new Array(n);
    d[0] = 0; d[n - 1] = 0;
    for (i = 1; i < n - 1; i++) d[i] = wrap(h[i] - h[i - 1]);

    // zakrivljenost usrednjena preko prozora (1/m)
    // prozor za zakrivljenost ≈ ±15 m bez obzira na preciznost (za snimljene rute ±20 m)
    var hw = Math.max(1, Math.round((o.halfWin ? o.halfWin * 5 : 15) / step)), win = 2 * hw + 1;
    var curv = new Array(n);
    for (i = 0; i < n; i++) {
      var s = 0;
      for (var j = i - hw; j <= i + hw; j++) if (j >= 0 && j < n) s += d[j];
      curv[i] = s / (win * step);
    }

    // nizovi tačaka istog smera sa zakrivljenošću iznad praga
    var thr = 1 / o.maxRadius;
    var runs = [];
    var cur = null;
    for (i = 0; i < n; i++) {
      var sg = curv[i] > thr ? 1 : (curv[i] < -thr ? -1 : 0);
      if (sg !== 0 && cur && cur.sign === sg) { cur.b = i; }
      else {
        if (cur) runs.push(cur);
        cur = sg !== 0 ? { sign: sg, a: i, b: i } : null;
      }
    }
    if (cur) runs.push(cur);

    // spajanje krivina istog smera razdvojenih kratkim pravcem
    var gapPts = Math.round(o.mergeGap / step);
    var merged = [];
    for (i = 0; i < runs.length; i++) {
      var last = merged[merged.length - 1];
      if (last && last.sign === runs[i].sign && runs[i].a - last.b <= gapPts) last.b = runs[i].b;
      else merged.push({ sign: runs[i].sign, a: runs[i].a, b: runs[i].b });
    }

    // opis svake krivine
    var notes = [];
    for (i = 0; i < merged.length; i++) {
      var m = merged[i];
      var angle = 0, maxK = 0, apex = m.a;
      for (j = m.a; j <= m.b; j++) {
        angle += d[j];
        if (Math.abs(curv[j]) > maxK) { maxK = Math.abs(curv[j]); apex = j; }
      }
      var angDeg = Math.abs(angle) * 180 / Math.PI;
      var minR = 1 / maxK;
      var len = (m.b - m.a) * step;
      if (angDeg < o.minAngle) continue;

      var kind = 'curve', sev;
      if (angDeg >= 140 && minR < 30) { kind = 'hairpin'; sev = 1; }
      else if (angDeg >= 65 && angDeg <= 115 && minR < 30 && len <= 45) { kind = 'square'; sev = 2; }
      else if (minR < 25) sev = 2;
      else if (minR < 45) sev = 3;
      else if (minR < 80) sev = 4;
      else if (minR < 150) sev = 5;
      else sev = 6;
      if (sev === 6 && angDeg < o.minAngleFlat) continue;

      // zatvara se / otvara se: poređenje prve i poslednje trećine
      var tightens = false, opens = false;
      if (len >= 50 && kind === 'curve') {
        var third = Math.max(1, Math.floor((m.b - m.a + 1) / 3));
        var k1 = 0, k3 = 0;
        for (j = m.a; j < m.a + third; j++) k1 += Math.abs(curv[j]);
        for (j = m.b - third + 1; j <= m.b; j++) k3 += Math.abs(curv[j]);
        if (k3 > 1.7 * k1) tightens = true;
        else if (k1 > 1.7 * k3) opens = true;
      }

      notes.push({
        dir: m.sign > 0 ? 'L' : 'R',
        sev: sev,
        kind: kind,
        angle: Math.round(angDeg),
        radius: Math.round(minR),
        s0: m.a * step,
        s1: m.b * step,
        sApex: apex * step,
        i0: m.a, i1: m.b,
        long: kind === 'curve' && (len > 120 || angDeg >= 120),
        tightens: tightens,
        opens: opens,
        caution: false,
        into: false
      });
    }

    finishNotes(notes, o);
    return { route: route, notes: notes, curv: curv };
  }

  /* dužina linije, mesto na liniji najbliže tački i isecanje dela linije (za pomeranje starta i cilja) */
  function meters(latlngs) { var pr = makeProjection(latlngs), o = [0]; for (var i = 1; i < latlngs.length; i++) { var a = pr.fwd(latlngs[i - 1][0], latlngs[i - 1][1]), b = pr.fwd(latlngs[i][0], latlngs[i][1]); o.push(o[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return o; }
  function lineLength(latlngs) { return meters(latlngs)[latlngs.length - 1]; }
  function along(latlngs, lat, lng) {
    var pr = makeProjection(latlngs), m = meters(latlngs), p = pr.fwd(lat, lng), best = { s: 0, dist: Infinity };
    for (var i = 1; i < latlngs.length; i++) {
      var a = pr.fwd(latlngs[i - 1][0], latlngs[i - 1][1]), b = pr.fwd(latlngs[i][0], latlngs[i][1]), vx = b[0] - a[0], vy = b[1] - a[1], q = vx * vx + vy * vy || 1;
      var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / q)), d = Math.hypot(a[0] + vx * t - p[0], a[1] + vy * t - p[1]);
      if (d < best.dist) best = { s: m[i - 1] + (m[i] - m[i - 1]) * t, dist: d };
    }
    return best;
  }
  function cutLine(latlngs, from, to) {
    var m = meters(latlngs), L = m[m.length - 1], out = [];
    from = Math.max(0, from); to = Math.min(L, to);
    function at(s) { for (var i = 1; i < m.length; i++) if (m[i] >= s) { var t = m[i] > m[i - 1] ? (s - m[i - 1]) / (m[i] - m[i - 1]) : 0, a = latlngs[i - 1], b = latlngs[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } return latlngs[latlngs.length - 1]; }
    if (from <= 0) out.push(latlngs[0]); else out.push(at(from));
    for (var k = 0; k < m.length; k++) if (m[k] > from + 0.5 && m[k] < to - 0.5) out.push(latlngs[k]);
    out.push(to >= L ? latlngs[latlngs.length - 1] : at(to));
    return out;
  }

  /* --- Kružna staza ---
   * latlngs počinje i završava se na istom mestu. Krug se deli na N jednakih delova, pa se krivine traže na tri kruga zaredom
   * i uzimaju iz srednjeg: tako i krivina preko linije starta i najava pre kraja kruga izlaze ispravno. */
  function analyzeLoop(latlngs, options) {
    var want = (options && options.step) || STEP, rough = resample(latlngs, 1), len = 0, pr = rough.proj;
    for (var i = 1; i < latlngs.length; i++) { var a = pr.fwd(latlngs[i - 1][0], latlngs[i - 1][1]), b = pr.fwd(latlngs[i][0], latlngs[i][1]); len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    var N = Math.max(12, Math.round(len / want)), step = len / N, xs = [], ys = [], seg = 1, done = 0;
    var p = latlngs.map(function (q) { return pr.fwd(q[0], q[1]); });
    for (var k = 0; k < N; k++) {
      var s = k * step;
      for (;;) { var d = Math.hypot(p[seg][0] - p[seg - 1][0], p[seg][1] - p[seg - 1][1]); if (done + d >= s || seg === p.length - 1) break; done += d; seg++; }
      var t = d > 0 ? Math.min(1, (s - done) / d) : 0;
      xs.push(p[seg - 1][0] + (p[seg][0] - p[seg - 1][0]) * t); ys.push(p[seg - 1][1] + (p[seg][1] - p[seg - 1][1]) * t);
    }
    var res = { base: { proj: pr, xs: xs, ys: ys, step: step, N: N, length: N * step } };
    var three = tile(res.base, 3), L = N * step, o = {}, key;
    for (key in options || {}) o[key] = options[key];
    o.grid = three;
    var all = analyze(null, o);
    res.route = tile(res.base, 1); res.route.loop = true; res.curv = all.curv.slice(N, 2 * N + 1);
    res.notes = all.notes.filter(function (n) { return n.s0 >= L && n.s0 < 2 * L; }).map(function (n) { return shift(n, -L); });
    return res;
  }
  function tile(b, laps) {
    var n = b.N * laps + 1, xs = new Array(n), ys = new Array(n);
    for (var i = 0; i < n; i++) { xs[i] = b.xs[i % b.N]; ys[i] = b.ys[i % b.N]; }
    return { proj: b.proj, xs: xs, ys: ys, step: b.step, n: n, length: (n - 1) * b.step, latlng: function (i) { return b.proj.inv(xs[i], ys[i]); } };
  }
  function shift(n, d) { var c = {}; for (var k in n) c[k] = n[k]; c.s0 += d; c.s1 += d; c.sApex += d; return c; }
  /* ruta i beleške za više krugova zaredom, da ostatak vožnje radi kao na običnoj, dugačkoj ruti */
  function unroll(res, laps) {
    var L = res.base.length, notes = [];
    for (var i = 0; i < laps; i++) res.notes.forEach(function (n) { notes.push(shift(n, i * L)); });
    return { route: tile(res.base, laps), notes: notes, lap: L };
  }
  /* isti krug, a start pomeren m metara od prve tačke; ostale tačke ostaju tačno kakve jesu */
  function moveStart(latlngs, m) {
    if (!(m > 0)) return latlngs;
    var pr = makeProjection(latlngs), run = 0;
    for (var i = 1; i < latlngs.length; i++) {
      var a = pr.fwd(latlngs[i - 1][0], latlngs[i - 1][1]), b = pr.fwd(latlngs[i][0], latlngs[i][1]), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (run + d > m) {
        var t = (m - run) / d, s = pr.inv(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        return [s].concat(latlngs.slice(i), latlngs.slice(1, i), [s]);
      }
      run += d;
    }
    return latlngs;
  }

  /* pažnja / into — računa se posle svih izmena liste */
  function finishNotes(notes, o) {
    o = o || DEFAULTS;
    notes.sort(function (a, b) { return a.s0 - b.s0; });
    for (var i = 0; i < notes.length; i++) {
      var prevEnd = i > 0 ? notes[i - 1].s1 : 0;
      var straight = notes[i].s0 - prevEnd;
      if (!notes[i].lockCaution) notes[i].caution = notes[i].sev <= 2 && !notes[i].type && straight >= (o.cautionStraight || 300);
      notes[i].into = i + 1 < notes.length && notes[i + 1].s0 - notes[i].s1 <= (o.intoGap || 30);
    }
  }

  /* --- Pronalaženje pozicije na ruti ---
   * Vraća {i, s, dist}: indeks najbliže tačke, pređeni put (m) i udaljenost od rute (m).
   * hint = poslednji poznati indeks; prvo se traži lokalno, pa po celoj ruti.
   * move = { trav: pređeno metara od tada, from: [lat, lng] prethodni položaj } ako se zna: na serpentinama su kraci na 15-20 m, pa sama udaljenost nije dovoljna
   * i prednost ima mesto do kog se stiglo vožnjom po ruti, u smeru u kom se auto kreće. */
  function locate(route, lat, lon, hint, move) {
    var p = route.proj.fwd(lat, lon);
    function search(a, b, near) {
      var best = -1, bd = Infinity, bestD = Infinity;
      for (var i = Math.max(0, a); i <= Math.min(route.n - 1, b); i++) {
        var dx = route.xs[i] - p[0], dy = route.ys[i] - p[1];
        var dd = dx * dx + dy * dy, off = near ? i * route.step - near.s : 0, cost = dd + 0.04 * off * off;
        if (near && near.u) { var a1 = Math.max(0, i - 1), b1 = Math.min(route.n - 1, i + 1), hx = route.xs[b1] - route.xs[a1], hy = route.ys[b1] - route.ys[a1]; cost += (1 - (hx * near.u[0] + hy * near.u[1]) / (Math.hypot(hx, hy) || 1)) * 90; }
        if (cost < bd) { bd = cost; best = i; bestD = dd; }
      }
      return { i: best, dist: Math.sqrt(bestD) };
    }
    var res;
    if (hint != null && hint >= 0) {
      if (move) {
        var f = route.proj.fwd(move.from[0], move.from[1]), mx = p[0] - f[0], my = p[1] - f[1], md = Math.hypot(mx, my);
        res = search(hint - 20, hint + 300, { s: hint * route.step + move.trav, u: md > 5 ? [mx / md, my / md] : null });
      }
      if (!res || res.dist > 40) res = search(hint - 20, hint + 300); // 100 m nazad, 1.5 km napred
      if (res.dist > 60) {
        var g = search(0, route.n - 1);
        if (g.dist < res.dist) res = g;
      }
    } else {
      res = search(0, route.n - 1);
    }
    // precizniji pređeni put: projekcija na susedni segment
    var i = res.i, s = i * route.step;
    var j = i + 1 < route.n ? i + 1 : i - 1;
    if (j >= 0 && j !== i) {
      var ax = route.xs[Math.min(i, j)], ay = route.ys[Math.min(i, j)];
      var bx = route.xs[Math.max(i, j)], by = route.ys[Math.max(i, j)];
      var vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
      if (L2 > 0) {
        var t = ((p[0] - ax) * vx + (p[1] - ay) * vy) / L2;
        t = Math.max(0, Math.min(1, t));
        s = (Math.min(i, j) + t) * route.step;
      }
    }
    return { i: i, s: s, dist: res.dist };
  }

  /* Tačka na ruti na pređenom putu s (za simulaciju) */
  function pointAt(route, s) {
    var f = Math.max(0, Math.min(route.n - 1, s / route.step));
    var i = Math.floor(f), t = f - i;
    var j = Math.min(route.n - 1, i + 1);
    var x = route.xs[i] + (route.xs[j] - route.xs[i]) * t;
    var y = route.ys[i] + (route.ys[j] - route.ys[i]) * t;
    return route.proj.inv(x, y);
  }

  /* --- Ubacivanje raskrsnica i kružnih tokova iz OSRM koraka ---
   * steps: OSRM legs[].steps[] (svi spojeni redom).
   * Krivine unutar kružnog toka se brišu i zamenjuju jednom beleškom "kružni tok, izlaz N".
   * Skretanje na raskrsnici dobija oznaku junction; ako geometrija nije dala krivinu,
   * pravi se beleška iz OSRM modifikatora (levo / desno / drži levo …). */
  function addManeuvers(result, steps) {
    var route = result.route, notes = result.notes;
    if (!steps || !steps.length) return result;
    var hint = 0;
    var located = [];
    for (var k = 0; k < steps.length; k++) {
      var st = steps[k];
      var loc = st.maneuver && st.maneuver.location; // [lon, lat]
      if (!loc) continue;
      var pos = locate(route, loc[1], loc[0], hint);
      hint = pos.i;
      located.push({ step: st, s: pos.s, type: st.maneuver.type, mod: st.maneuver.modifier || '', exit: st.maneuver.exit });
    }

    var extra = [];
    var remove = {};
    for (k = 0; k < located.length; k++) {
      var L = located[k];
      if (L.type === 'roundabout' || L.type === 'rotary' || L.type === 'roundabout turn') {
        // kraj kružnog toka = sledeći korak (exit roundabout) ili s + distance
        var endS = L.s + (L.step.distance || 40);
        if (k + 1 < located.length && /exit/.test(located[k + 1].type)) endS = located[k + 1].s;
        for (var n = 0; n < notes.length; n++) {
          if (notes[n].s1 >= L.s - 15 && notes[n].s0 <= endS + 15) remove[n] = true;
        }
        extra.push({ type: 'roundabout', exit: L.exit || 1, s0: L.s, s1: endS, sApex: L.s, dir: 'R', sev: 3, kind: 'roundabout', angle: 0, radius: 0 });
      } else if (/^(turn|end of road|fork|on ramp|off ramp|merge)$/.test(L.type) && L.mod && L.mod !== 'straight' && L.mod !== 'uturn') {
        var dir = /left/.test(L.mod) ? 'L' : 'R';
        var hit = -1;
        for (n = 0; n < notes.length; n++) {
          if (remove[n]) continue;
          if (notes[n].dir === dir && notes[n].s0 - 25 <= L.s && notes[n].s1 + 25 >= L.s) { hit = n; break; }
        }
        if (hit >= 0) {
          notes[hit].junction = true;
        } else {
          var keep = /slight/.test(L.mod) || L.type === 'fork';
          extra.push({
            type: keep ? 'keep' : 'junction', junction: !keep,
            dir: dir, sev: /sharp/.test(L.mod) ? 2 : 3,
            kind: keep ? 'keep' : (/sharp/.test(L.mod) ? 'curve' : 'square'),
            s0: Math.max(0, L.s - 5), s1: L.s + 5, sApex: L.s, angle: 0, radius: 0
          });
        }
      }
    }
    var out = [];
    for (n = 0; n < notes.length; n++) if (!remove[n]) out.push(notes[n]);
    for (n = 0; n < extra.length; n++) {
      var e = extra[n];
      e.long = false; e.tightens = false; e.opens = false;
      out.push(e);
    }
    finishNotes(out);
    result.notes = out;
    return result;
  }

  /* Snimljeni GPS trag -> glatka linija (uklanja skakanje GPS-a).
   * Trag se preuzorkuje na 4 m i izglađuje Gausovim filterom (sigma ≈ 8 m). */
  function smoothTrace(pts, sigma) {
    sigma = sigma || 8;
    if (pts.length < 3) return pts.slice();
    var proj = makeProjection(pts), xy = [];
    pts.forEach(function (p) {
      var q = proj.fwd(p[0], p[1]), last = xy[xy.length - 1];
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 1) xy.push(q);
    });
    // ravnomerno na 4 m
    var step = 4, ev = [xy[0]], carry = 0;
    for (var j = 1; j < xy.length; j++) {
      var ax = xy[j - 1][0], ay = xy[j - 1][1], bx = xy[j][0], by = xy[j][1];
      var seg = Math.hypot(bx - ax, by - ay), pos = step - carry;
      while (pos <= seg) { var t = pos / seg; ev.push([ax + (bx - ax) * t, ay + (by - ay) * t]); pos += step; }
      carry = seg - (pos - step);
    }
    ev.push(xy[xy.length - 1]);
    var half = Math.ceil(3 * sigma / step), w = [];
    for (var k = -half; k <= half; k++) w.push(Math.exp(-(k * step) * (k * step) / (2 * sigma * sigma)));
    var out = [];
    for (var i = 0; i < ev.length; i++) {
      var sx = 0, sy = 0, sw = 0;
      for (k = -half; k <= half; k++) {
        var q2 = ev[i + k]; if (!q2) continue;
        sx += q2[0] * w[k + half]; sy += q2[1] * w[k + half]; sw += w[k + half];
      }
      out.push(proj.inv(sx / sw, sy / sw));
    }
    out[0] = proj.inv(ev[0][0], ev[0][1]);
    out[out.length - 1] = proj.inv(ev[ev.length - 1][0], ev[ev.length - 1][1]);
    return out;
  }

  var api = {
    STEP: STEP,
    DEFAULTS: DEFAULTS,
    analyze: analyze,
    addManeuvers: addManeuvers,
    finishNotes: finishNotes,
    smoothTrace: smoothTrace,
    locate: locate,
    pointAt: pointAt,
    analyzeLoop: analyzeLoop, unroll: unroll, moveStart: moveStart,
    lineLength: lineLength, along: along, cutLine: cutLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pacenotes = api;
})(typeof self !== 'undefined' ? self : this);
