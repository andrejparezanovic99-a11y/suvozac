/* Rally co-driver — praćenje kruga na zatvorenoj stazi.
 * Prati napredak duž staze redom, metar po metar, pa se ne zbunjuje kad se delovi staze dodiruju ili vode paralelno.
 * Krug važi samo ako je vozač prošao celu stazu po redu: skok unapred, vožnja u suprotnom smeru ili rupa u GPS-u ga poništavaju.
 *
 * var t = Laps.tracker(base);                 // base iz Pacenotes.analyzeLoop
 * t.feed(lat, lng, ms, preciznost, brzina)    // vraća { S, dist, off, events }
 *   S: pređeni put od linije kruga u kom smo ušli na stazu (raste kroz krugove), null dok nismo na stazi
 *   events: {type:'start'} | {type:'bad', reason} | {type:'lap', ms, ok, reason, from, to}
 *   razlozi: 'skip' preskočen deo, 'detour' drugi put, 'wrong' suprotan smer, 'gps' slab ili izgubljen signal */
(function (root) {
  'use strict';
  var ACC_MAX = 45, TOL = 22;

  function tracker(b) {
    var N = b.N, step = b.step, L = b.length;
    var S = null, last = null, off = null, lap = null, line = 0, back = 0, stand = null, wrongN = 0;

    function mod(i) { i %= N; return i < 0 ? i + N : i; }
    function dot(i, ux, uy) { var a = mod(i - 1), c = mod(i + 1), x = b.xs[c] - b.xs[a], y = b.ys[c] - b.ys[a], h = Math.hypot(x, y) || 1; return (x * ux + y * uy) / h; }
    /* projekcija na delove oko tačke i: precizan pređeni put i udaljenost od staze */
    function refine(i, p) {
      var best = null;
      for (var k = i - 1; k <= i; k++) {
        var a = mod(k), c = mod(k + 1), vx = b.xs[c] - b.xs[a], vy = b.ys[c] - b.ys[a], q = vx * vx + vy * vy || 1;
        var t = Math.max(0, Math.min(1, ((p[0] - b.xs[a]) * vx + (p[1] - b.ys[a]) * vy) / q));
        var d = Math.hypot(b.xs[a] + vx * t - p[0], b.ys[a] + vy * t - p[1]);
        if (!best || d < best.d) best = { s: (k + t) * step, d: d };
      }
      return best;
    }
    /* mesta na stazi blizu tačke p, po jedno za svaki prolaz, u pravom smeru ako se zna smer kretanja */
    function near(p, tol, ux, uy, moving) {
      var out = [], cur = null;
      for (var i = 0; i < N; i++) {
        var d = Math.hypot(b.xs[i] - p[0], b.ys[i] - p[1]);
        if (d < tol && (!moving || dot(i, ux, uy) > 0.45)) { if (!cur || i - cur.last > 3) { cur = { i: i, d: d, first: i, last: i }; out.push(cur); } else if (d < cur.d) { cur.i = i; cur.d = d; } cur.last = i; }
      }
      // linija starta: kraj i početak kruga su isto mesto
      if (out.length > 1 && out[0].first < 3 && out[out.length - 1].last > N - 4) { var z = out.pop(); if (z.d < out[0].d) out[0] = z; }
      return out;
    }
    function spoil(reason, ev) { if (lap && !lap.bad) { lap.bad = reason; ev.push({ type: 'bad', reason: reason }); } }
    function begin(t, ev) { lap = { t: t, bad: null, fresh: true }; ev.push({ type: 'start', t: t }); }
    /* prelazak linije: vreme se računa između dva položaja, pa je preciznije od samog GPS-a */
    function cross(s1, t1, s2, t2, ev) {
      while (s2 >= line + L) {
        line += L;
        var f = s2 > s1 ? Math.max(0, Math.min(1, (line - s1) / (s2 - s1))) : 1, tc = t1 + (t2 - t1) * f;
        if (lap) ev.push({ type: 'lap', ms: tc - lap.t, ok: !lap.bad, reason: lap.bad, from: lap.t, to: tc });
        begin(tc, ev);
      }
    }

    function feed(lat, lng, t, acc, speed) {
      var ev = [], p = b.proj.fwd(lat, lng);
      function out(dist) { return { S: S, dist: dist, off: S == null || !!off, wrong: wrongN >= 3, events: ev, lap: lap }; }
      if (acc > ACC_MAX) return out(off ? 99 : 0);                          // neupotrebljiv položaj: kao da ga nema
      if (!last) { last = { p: p, t: t }; }
      var dx = p[0] - last.p[0], dy = p[1] - last.p[1], d = Math.hypot(dx, dy), dt = Math.max(0, (t - last.t) / 1000);
      var trav = speed != null && dt > 0 && dt < 4 ? (d + speed * dt) / 2 : d, moving = d > 5, ux = d ? dx / d : 0, uy = d ? dy / d : 0;
      var tol = TOL + Math.min(acc || 0, 25) * 0.5;

      /* --- još nismo na stazi --- */
      if (S == null) {
        var c = near(p, tol, ux, uy, moving);
        if (c.length === 1 || (c.length > 1 && moving)) {
          c.sort(function (a, z) { return a.d - z.d; });
          var r0 = refine(c[0].i, p); S = ((r0.s % L) + L) % L; line = 0; off = null; wrongN = 0;
        } else if (moving && near(p, tol, 0, 0, false).length) wrongN++;    // na stazi, ali u suprotnom smeru
        last = { p: p, t: t };
        return out(S == null ? 99 : 0);
      }

      /* --- rupa u signalu --- */
      if (dt > 3.5 && d > 60) spoil('gps', ev);

      /* --- van staze: čekamo povratak i gledamo da li je nešto preskočeno --- */
      if (off) {
        off.trav += trav;
        var cs = near(p, tol * 0.8, ux, uy, moving), pick = null;
        if (moving || (speed != null && speed < 1)) cs.forEach(function (q) {
          var s = refine(q.i, p).s, ds = ((s - off.S) % L + L) % L; if (ds > L - 60) ds -= L;
          var miss = Math.abs(ds - off.trav); if (!pick || miss < pick.miss) pick = { ds: ds, miss: miss, d: q.d };
        });
        if (pick) {
          var tolS = 45 + 0.35 * off.trav;
          if (pick.ds - off.trav > tolS) spoil('skip', ev); else if (off.trav - pick.ds > tolS) spoil('detour', ev);
          var from = off.S, tf = off.t; S = off.S + pick.ds; off = null; back = 0; wrongN = 0;
          cross(from, tf, S, t, ev); last = { p: p, t: t };
          return out(pick.d);
        }
        if (off.trav > 250) spoil('detour', ev);
        last = { p: p, t: t };
        return out(99);
      }

      /* --- na stazi: traži se samo malo ispred poslednjeg mesta, nikad po celoj stazi --- */
      var i0 = Math.floor((S - 25) / step), i1 = Math.ceil((S + trav * 1.4 + 25 + Math.min(acc || 0, 20)) / step), best = null;
      for (var i = i0; i <= i1; i++) {
        var m = mod(i), ex = b.xs[m] - p[0], ey = b.ys[m] - p[1], ds = i * step - (S + trav);
        var cost = ex * ex + ey * ey + 0.03 * ds * ds + (moving ? (1 - dot(m, ux, uy)) * 90 : 0);
        if (!best || cost < best.c) best = { c: cost, i: i };
      }
      var rf = refine(best.i, p), s2 = rf.s, dir = moving ? dot(best.i, ux, uy) : 1;

      /* vožnja unazad po istoj ili susednoj traci */
      if (moving && dir < -0.4) { back += d; wrongN++; } else if (moving) { back = 0; wrongN = 0; }
      if (rf.d > tol || back > 45) {
        if (back > 45) spoil('wrong', ev);
        off = { S: Math.max(S - 5, line), t: last.t, trav: trav + (back > 45 ? back : 0) }; back = 0;
        last = { p: p, t: t };
        return out(rf.d);
      }

      cross(S, last.t, s2, t, ev);
      S = Math.max(s2, line - 24);

      /* start iz mesta, na liniji ili tik iza nje: vreme kreće tek kad auto krene, a ne dok stoji */
      var rel = S - line, still = speed != null ? speed < 1.2 : d < 1.5;
      if (still && rel <= 25) { stand = { S: S, t: t }; if (lap && lap.fresh) lap.t = t; }
      else if (!lap && stand && S - stand.S > 4) { begin(stand.t, ev); stand = null; }
      if (lap && rel > 25) lap.fresh = false;
      last = { p: p, t: t };
      return out(rf.d);
    }
    return { feed: feed, length: L, progress: function () { return { S: S, lap: lap, inLap: S == null ? 0 : (S - line) / L }; } };
  }

  /* izabrani krug i ostale varijante iste staze: ako vozač odveze drugu, zna se koju */
  function group(own, others) {
    var main = tracker(own), rest = others.map(function (o) { return { id: o.id, t: tracker(o.base), done: null }; });
    var goodTo = -1e12, badAt = -1e12;                    // kada je izabrani krug poslednji put završen, odnosno poništen
    return {
      feed: function (lat, lng, t, acc, speed) {
        var r = main.feed(lat, lng, t, acc, speed);
        r.events.forEach(function (e) { if (e.type === 'bad') badAt = t; if (e.type === 'lap') { if (e.ok) goodTo = e.to; else badAt = t; } });
        rest.forEach(function (o) {
          o.t.feed(lat, lng, t, acc, speed).events.forEach(function (e) { if (e.type === 'lap' && e.ok) o.done = e; });
          if (!o.done || t - o.done.to < 6000) return;     // sačekaj: linije varijanti nisu na istom mestu
          var e = o.done; o.done = null;
          if (Math.abs(goodTo - e.to) < 15000) return;     // odvezen je baš izabrani krug
          if (badAt >= e.from || r.off || !r.lap) r.events.push({ type: 'variant', id: o.id });
        });
        return r;
      },
      progress: main.progress, length: main.length
    };
  }

  var api = { tracker: tracker, group: group };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Laps = api;
})(typeof self !== 'undefined' ? self : this);
