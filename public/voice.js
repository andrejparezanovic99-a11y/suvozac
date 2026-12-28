/* Suvozač — glas.
 * 1) Sintetički glas (Web Speech): bira najkvalitetniji dostupni glas za jezik.
 * 2) "AI glas (ugrađeni)": gotovi snimci iz voices/<jezik>/, spisak je u voices/voices.json.
 * 3) "Moj snimljeni glas": snimci pojedinačnih reči (IndexedDB), sečenje tišine, spajanje bez pauza. */
(function (root) {
  'use strict';

  var S = null;            // podešavanja (postavlja app)
  var ctx = null;          // AudioContext
  var voices = [];
  var buffers = {};        // 'sr:L' (moj glas) ili 'ai:sr:L' (ugrađeni) -> AudioBuffer (isečen)
  var packs = {};          // ugrađeni glas: 'sr' -> [ključevi], iz voices/voices.json
  var packsP = null, waitT = null;
  var keysByLang = {};     // 'sr' -> {key:true}
  var playingUntil = 0;
  var sources = [];

  /* ---------- AudioContext ---------- */
  function audio() {
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      // iPhone posle druge aplikacije, poziva ili zaključavanja ume da ostane u stanju 'interrupted', ne samo 'suspended'
      if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) { ctx = null; }
    return ctx;
  }
  /* Dodir na ekran je jedini trenutak kad telefon sigurno dozvoljava zvuk. Na ekranu osetljivom na dodir to važi tek kad se prst
     podigne (touchend, pointerup, click), a ne kad ga spusti. */
  var stuck = false, stuckAt = 0;
  function onTouch() {
    if (driving) unlock();
    if (!ctx || (ctx.state === 'running' && !stuck)) return;
    if (stuck) { stuck = false; try { ctx.close(); } catch (e) {} ctx = null; hum = null; } // stari se ne oporavlja: napravi nov (snimci ostaju učitani)
    audio(); if (driving) keepAlive();
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(function (ev) { root.addEventListener(ev, onTouch, true); });
  document.addEventListener('visibilitychange', function () { if (ctx && document.visibilityState === 'visible') audio(); });

  /* ---------- drugi put za AI glas ----------
     iPhone ume da zaustavi AudioContext (posle glasa telefona, poziva, druge aplikacije ili duže tišine). Tada se ista najava
     spoji u jedan mali zvučni fajl i pusti kroz običan <audio>, koji je otključan dodirom na "Vozi". Tek ako ni to ne uspe, čita glas telefona. */
  var el = null, unlocked = false, elUntil = 0, driving = false, hum = null;
  var stat = { clip: 0, file: 0, tts: 0, state: '' };      // kako su puštene najave u poslednjoj vožnji (piše na dnu menija Više)
  function wav(data, sr) {
    var v = new DataView(new ArrayBuffer(44 + data.length * 2)), w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + data.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, data.length * 2, true);
    for (var i = 0; i < data.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
    return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
  }
  function setSrc(url) { if (el._url) URL.revokeObjectURL(el._url); el._url = url; el.src = url; }
  function unlock() {
    if (unlocked) return;
    if (!el) { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); }
    if (!el.paused) return;
    setSrc(wav(new Float32Array(800), 8000));
    var p = el.play(); if (p) p.then(function () { unlocked = true; }, function () {});
  }
  function playFile(list, rate, fail) {
    if (!el) { fail(); return; }
    var sr = 0, n = 0, gap = function (s) { return Math.round(s * sr); };
    list.forEach(function (b) { if (b !== ',') sr = sr || b.sampleRate; });
    list.forEach(function (b) { n += b === ',' ? gap(0.12) : Math.floor(b.length / rate) + gap(0.025); });
    var out = new Float32Array(n), o = 0;
    list.forEach(function (b) {
      if (b === ',') { o += gap(0.12); return; }
      var d = b.getChannelData(0), len = Math.floor(b.length / rate);
      for (var i = 0; i < len; i++) { var x = i * rate, k = Math.floor(x), f = x - k; out[o + i] = (d[k] + ((d[k + 1] || 0) - d[k]) * f) * S.volume; }
      o += len + gap(0.025);
    });
    var done = false, bad = function () { if (done) return; done = true; elUntil = 0; try { el.pause(); } catch (e) {} fail(); };
    setSrc(wav(out, sr)); elUntil = performance.now() + n / sr * 1000;
    var p = el.play(), url = el._url;
    if (p) p.then(function () { if (!done) { done = true; stat.file++; } }, function () { if (el._url === url) bad(); else done = true; });
    setTimeout(function () { if (el._url !== url) done = true; else if (el.paused || !el.currentTime) bad(); else done = true; }, 900);
  }
  /* nečujan ton drži zvuk budnim, da ga telefon ne uspava između krivina */
  function keepAlive() {
    if (!ctx || hum) return;
    try { hum = ctx.createOscillator(); var g = ctx.createGain(); hum.frequency.value = 30; g.gain.value = 0.0002; hum.connect(g); g.connect(ctx.destination); hum.start(); } catch (e) { hum = null; }
  }
  /* početak i kraj vožnje. Na iPhone-u se glas tada čuje i u nečujnom režimu; van vožnje telefon sam odlučuje (potrebno i za mikrofon) */
  function session(on) {
    driving = on;
    try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {}
    if (on) { stat = { clip: 0, file: 0, tts: 0, state: '' }; audio(); unlock(); keepAlive(); }
    else {
      if (hum) { try { hum.stop(); } catch (e) {} hum = null; }
      if (el) { try { el.pause(); } catch (e) {} }
      if (ctx) stat.state = ctx.state;
      try { localStorage.setItem('suvozac.voiceStat', JSON.stringify(stat)); } catch (e) {}
    }
  }

  /* ---------- sintetički glas ---------- */
  function loadVoices() { voices = root.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (root.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

  function langPrefs(l) { return (I18N.LANGS[l] || I18N.LANGS.en).voice; }
  function matches(v, prefs) {
    var vl = (v.lang || '').toLowerCase().replace('_', '-');
    for (var i = 0; i < prefs.length; i++) if (vl.indexOf(prefs[i]) === 0) return i;
    return -1;
  }
  // ocena kvaliteta: neuronski/"prirodni" glasovi zvuče najmanje robotski
  function score(v, prefs) {
    var n = (v.name || '').toLowerCase(), s = 0;
    var m = matches(v, prefs);
    s -= m * 20;                         // srpski ispred hrvatskog itd.
    if (/natural|neural|premium|enhanced|wavenet|studio|online/.test(n)) s += 10;
    if (/google/.test(n)) s += 5;
    if (/siri/.test(n)) s += 6;
    if (/compact|espeak|robot/.test(n)) s -= 8;
    if (v.localService) s += 1;          // radi i bez interneta
    return s;
  }
  function listVoices(l) {
    var prefs = langPrefs(l);
    return voices.filter(function (v) { return matches(v, prefs) >= 0; })
      .sort(function (a, b) { return score(b, prefs) - score(a, prefs); });
  }
  function pickVoice(l) {
    var list = listVoices(l);
    if (S && S.voiceName && S.voiceName !== 'auto' && S.voiceName !== 'ai' && S.voiceName !== 'mine') {
      for (var i = 0; i < list.length; i++) if (list[i].name === S.voiceName) return list[i];
    }
    return list[0] || null;
  }

  function speakText(text, onFail) {
    if (!root.speechSynthesis) return false;
    // ako se upravo pušta najava iz snimaka, sačekaj da se završi (da se dva glasa ne preklope)
    clearTimeout(waitT);
    var left = Math.max(ctx && ctx.state === 'running' ? playingUntil - ctx.currentTime : 0, (elUntil - performance.now()) / 1000);
    if (left > 0.05) { waitT = setTimeout(function () { speakText(text, onFail); }, left * 1000); return true; }
    var u = new SpeechSynthesisUtterance(text);
    var v = pickVoice(S.lang);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = langPrefs(S.lang)[0];
    u.rate = S.rate; u.volume = S.volume; u.pitch = S.pitch || 1;
    u.onerror = function (e) {
      // mrežni glas bez interneta: probaj ponovo lokalnim
      if (v && !v.localService && e && e.error !== 'interrupted' && e.error !== 'canceled') {
        var u2 = new SpeechSynthesisUtterance(text);
        var loc = listVoices(S.lang).filter(function (x) { return x.localService; })[0];
        if (loc) { u2.voice = loc; u2.lang = loc.lang; }
        u2.rate = S.rate; u2.volume = S.volume; u2.pitch = S.pitch || 1;
        speechSynthesis.speak(u2);
      }
      if (onFail) onFail(e);
    };
    u.onend = function () { if (ctx) audio(); };               // glas telefona ume da zaustavi AI glas: odmah ga vrati
    if (speechSynthesis.pending) speechSynthesis.cancel(); // stari pozivi gube smisao
    speechSynthesis.speak(u);
    return !!v;
  }

  /* ---------- IndexedDB za snimke ---------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      try {
        var r = indexedDB.open('suvozac-voice', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('clips'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction('clips', mode), st = t.objectStore('clips');
        var out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function putClip(id, blob) { return tx('readwrite', function (st) { return st.put(blob, id); }); }
  function getClip(id) { return tx('readonly', function (st) { return st.get(id); }); }
  function delClip(id) { return tx('readwrite', function (st) { return st.delete(id); }); }
  function allKeys() { return tx('readonly', function (st) { return st.getAllKeys(); }); }

  /* učitaj sve snimke jednog jezika u memoriju (dekodirane i isečene) */
  function loadLang(l) {
    keysByLang[l] = keysByLang[l] || {};
    return allKeys().then(function (keys) {
      var mine = (keys || []).filter(function (k) { return k.indexOf(l + ':') === 0; });
      return Promise.all(mine.map(function (id) {
        keysByLang[l][id.slice(l.length + 1)] = true;
        if (buffers[id]) return null;
        return getClip(id).then(decodeTrim).then(function (b) { if (b) buffers[id] = b; }).catch(function () {});
      }));
    }).catch(function () {});
  }

  /* ugrađeni AI glas: učitaj spisak, pa snimke za jezik. Ako nečega nema, te najave idu sintetičkim glasom. */
  function loadPack(l) {
    packsP = packsP || fetch('voices/voices.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { packs = j; }).catch(function () { packsP = null; });
    return packsP.then(function () {
      return Promise.all((packs[l] || []).map(function (key) {
        var id = 'ai:' + l + ':' + key;
        if (buffers[id]) return null;
        return fetch('voices/' + l + '/' + key + '.mp3').then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then(function (b) { return decodeTrim(b, 0.02); }).then(function (b) { if (b) buffers[id] = b; }).catch(function () {});
      }));
    });
  }
  function hasPack(l) { return !!(packs[l] && packs[l].length); }
  /* odakle se puštaju snimci: 'ai:' ugrađeni, '' moj glas, null = sintetički glas */
  function clipSource() {
    if (S.voiceName === 'mine') return '';
    return S.voiceName === 'ai' && hasPack(S.lang) ? 'ai:' : null;
  }

  function decodeTrim(blob, rel) {
    var c = audio(); if (!c || !blob) return Promise.resolve(null);
    return blob.arrayBuffer().then(function (ab) {
      return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
    }).then(function (b) { return trim(b, rel); });
  }

  /* seče tišinu na početku i kraju i izjednačava jačinu.
     rel: prag tišine u odnosu na najglasniji deo (ugrađeni snimci su čisti, pa je niži i ne seče tiho „š“ i „t“) */
  function trim(buf, rel) {
    var c = audio(), sr = buf.sampleRate, d = buf.getChannelData(0);
    var frame = Math.round(sr * 0.01), n = Math.floor(d.length / frame), env = new Float32Array(n), peak = 0;
    for (var i = 0; i < n; i++) {
      var s = 0;
      for (var j = i * frame; j < (i + 1) * frame; j++) s += d[j] * d[j];
      env[i] = Math.sqrt(s / frame);
      if (env[i] > peak) peak = env[i];
    }
    var thr = rel ? peak * rel : Math.max(0.01, peak * 0.1), a = 0, b = n - 1;
    while (a < n && env[a] < thr) a++;
    while (b > a && env[b] < thr) b--;
    var start = Math.max(0, (a - 3) * frame), end = Math.min(d.length, (b + 5) * frame);
    if (end <= start) { start = 0; end = d.length; }
    var len = end - start, out = c.createBuffer(1, len, sr), o = out.getChannelData(0);
    var max = 0;
    for (i = start; i < end; i++) max = Math.max(max, Math.abs(d[i]));
    var g = max > 0 ? 0.9 / max : 1, fade = Math.min(len / 4, Math.round(sr * 0.008));
    for (i = 0; i < len; i++) {
      var f = 1;
      if (i < fade) f = i / fade; else if (i > len - fade) f = (len - i) / fade;
      o[i] = d[start + i] * g * f;
    }
    return out;
  }

  /* ---------- snimanje ---------- */
  var rec = null;
  function startRecording() {
    if (!navigator.mediaDevices || !root.MediaRecorder) return Promise.reject(new Error('nomic'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      var chunks = [], mr = new MediaRecorder(stream);
      rec = { mr: mr, stream: stream, chunks: chunks };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.start();
      rec.auto = setTimeout(function () { if (rec && rec.mr === mr) stopRecording(); }, 4000);
      return new Promise(function (res) { rec.done = res; });
    });
  }
  function stopRecording() {
    if (!rec) return;
    var r = rec; rec = null;
    clearTimeout(r.auto);
    r.mr.onstop = function () {
      r.stream.getTracks().forEach(function (t) { t.stop(); });
      r.done(new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' }));
    };
    r.mr.stop();
  }
  function isRecording() { return !!rec; }

  function saveClip(l, key, blob) {
    var id = l + ':' + key;
    return putClip(id, blob).then(function () { return decodeTrim(blob); }).then(function (b) {
      if (b) buffers[id] = b;
      (keysByLang[l] = keysByLang[l] || {})[key] = true;
    });
  }
  function removeClip(l, key) {
    var id = l + ':' + key;
    delete buffers[id]; if (keysByLang[l]) delete keysByLang[l][key];
    return delClip(id);
  }
  function hasClip(l, key) { return !!buffers[l + ':' + key]; }

  /* ---------- puštanje snimaka redom, bez rupa ---------- */
  function stopClips() {
    sources.forEach(function (s) { try { s.stop(); } catch (e) {} });
    sources = []; playingUntil = 0;
    if (el && elUntil) { elUntil = 0; try { el.pause(); } catch (e) {} }
  }
  /* silent: šta uraditi ako telefon uopšte ne pusti zvuk */
  function playKeys(keys, src, silent) {
    var c = audio(), l = (src || '') + S.lang, list = [];
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] === ',') { list.push(','); continue; }
      var b = buffers[l + ':' + keys[i]];
      if (!b) return false;
      list.push(b);
    }
    stopClips(); // nova najava ima prednost
    if (root.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel();
    var rate = Math.max(0.8, Math.min(1.3, S.rate || 1)), last = function () { if (silent) silent(); };
    if (stuck && c && c.state === 'running' && c.currentTime > stuckAt) stuck = false; // sam se oporavio
    if (unlocked && (!c || stuck || c.state !== 'running')) { playFile(list, rate, last); return true; }
    if (!c) return false;
    var t = c.currentTime + 0.03;
    var gain = c.createGain(); gain.gain.value = S.volume; gain.connect(c.destination);
    list.forEach(function (b) {
      if (b === ',') { t += 0.12; return; }
      var src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = rate;
      src.connect(gain); src.start(t);
      sources.push(src);
      t += b.duration / rate + 0.025;
    });
    playingUntil = t;
    var t0 = c.currentTime, mine = sources[0];
    setTimeout(function () {
      if (sources[0] !== mine) return;
      if (c.state === 'running' && c.currentTime > t0) { stat.clip++; return; }
      stuck = true; stuckAt = c.currentTime; stopClips(); playFile(list, rate, last);
    }, 600);
    return true;
  }

  /* Glavna funkcija: govori niz tokena (snimci ako su svi tu, inače sintetički) */
  function speakTokens(tokens) {
    var src = clipSource();
    if (src != null) {
      var keys = [], ok = true;
      tokens.forEach(function (t) {
        if (t.p) { keys.push(','); return; }
        var k = I18N.clipKey(t);
        if (!k) ok = false; else keys.push(k);
      });
      if (ok && playKeys(keys, src, function () { stat.tts++; speakText(I18N.tokensText(tokens, S.lang)); })) return true;
    }
    stat.tts++; speakText(I18N.tokensText(tokens, S.lang));
    return false;
  }
  function missing(l, src) {
    var count = 0;
    I18N.recordList(l).forEach(function (g) { g.items.forEach(function (it) { if (!hasClip((src || '') + l, it.key)) count++; }); });
    return count;
  }
  function cancel() { clearTimeout(waitT); stopClips(); if (root.speechSynthesis) speechSynthesis.cancel(); }

  root.Voice = {
    init: function (settings) { S = settings; },
    audio: audio, session: session, listVoices: listVoices, pickVoice: pickVoice, voicesLoaded: function () { return voices.length > 0; },
    speakText: speakText, speakTokens: speakTokens, cancel: cancel,
    loadLang: loadLang, loadPack: loadPack, hasPack: hasPack, clipSource: clipSource, startRecording: startRecording, stopRecording: stopRecording, isRecording: isRecording,
    saveClip: saveClip, removeClip: removeClip, hasClip: hasClip, playKeys: playKeys, missing: missing
  };
})(typeof self !== 'undefined' ? self : this);
