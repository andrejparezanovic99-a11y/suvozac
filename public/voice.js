/* Suvozač — glas.
 * 1) Sintetički glas (Web Speech): bira najkvalitetniji dostupni glas za jezik.
 * 2) "Moj snimljeni glas": snimci pojedinačnih reči (IndexedDB), sečenje tišine, spajanje bez pauza. */
(function (root) {
  'use strict';

  var S = null;            // podešavanja (postavlja app)
  var ctx = null;          // AudioContext
  var voices = [];
  var buffers = {};        // 'sr:L' -> AudioBuffer (isečen)
  var keysByLang = {};     // 'sr' -> {key:true}
  var playingUntil = 0;
  var sources = [];

  /* ---------- AudioContext ---------- */
  function audio() {
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
    return ctx;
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
    if (S && S.voiceName && S.voiceName !== 'auto' && S.voiceName !== 'mine') {
      for (var i = 0; i < list.length; i++) if (list[i].name === S.voiceName) return list[i];
    }
    return list[0] || null;
  }

  function speakText(text, onFail) {
    if (!root.speechSynthesis) return false;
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

  function decodeTrim(blob) {
    var c = audio(); if (!c || !blob) return Promise.resolve(null);
    return blob.arrayBuffer().then(function (ab) {
      return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
    }).then(trim);
  }

  /* seče tišinu na početku i kraju i izjednačava jačinu */
  function trim(buf) {
    var c = audio(), sr = buf.sampleRate, d = buf.getChannelData(0);
    var frame = Math.round(sr * 0.01), n = Math.floor(d.length / frame), env = new Float32Array(n), peak = 0;
    for (var i = 0; i < n; i++) {
      var s = 0;
      for (var j = i * frame; j < (i + 1) * frame; j++) s += d[j] * d[j];
      env[i] = Math.sqrt(s / frame);
      if (env[i] > peak) peak = env[i];
    }
    var thr = Math.max(0.01, peak * 0.1), a = 0, b = n - 1;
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
  }
  function playKeys(keys) {
    var c = audio(); if (!c) return false;
    var l = S.lang, list = [];
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] === ',') { list.push(','); continue; }
      var b = buffers[l + ':' + keys[i]];
      if (!b) return false;
      list.push(b);
    }
    stopClips(); // nova najava ima prednost
    var t = c.currentTime + 0.03;
    var gain = c.createGain(); gain.gain.value = S.volume; gain.connect(c.destination);
    var rate = Math.max(0.8, Math.min(1.3, S.rate || 1));
    list.forEach(function (b) {
      if (b === ',') { t += 0.12; return; }
      var src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = rate;
      src.connect(gain); src.start(t);
      sources.push(src);
      t += b.duration / rate + 0.025;
    });
    playingUntil = t;
    return true;
  }

  /* Glavna funkcija: govori niz tokena (moj glas ako su svi snimci tu, inače sintetički) */
  function speakTokens(tokens) {
    if (S.voiceName === 'mine') {
      var keys = [], ok = true;
      tokens.forEach(function (t) {
        if (t.p) { keys.push(','); return; }
        var k = I18N.clipKey(t);
        if (!k) ok = false; else keys.push(k);
      });
      if (ok && playKeys(keys)) return true;
    }
    speakText(I18N.tokensText(tokens, S.lang));
    return false;
  }
  function missing(l) {
    var count = 0;
    I18N.recordList(l).forEach(function (g) { g.items.forEach(function (it) { if (!hasClip(l, it.key)) count++; }); });
    return count;
  }
  function cancel() { stopClips(); if (root.speechSynthesis) speechSynthesis.cancel(); }

  root.Voice = {
    init: function (settings) { S = settings; },
    audio: audio, listVoices: listVoices, pickVoice: pickVoice, voicesLoaded: function () { return voices.length > 0; },
    speakText: speakText, speakTokens: speakTokens, cancel: cancel,
    loadLang: loadLang, startRecording: startRecording, stopRecording: stopRecording, isRecording: isRecording,
    saveClip: saveClip, removeClip: removeClip, hasClip: hasClip, playKeys: playKeys, missing: missing
  };
})(typeof self !== 'undefined' ? self : this);
