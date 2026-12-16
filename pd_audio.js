 /* ============================================================
   Пушистый Друг · pd_audio.js
   Музыка файлами из audio/. Под file:// граф WebAudio нем из-за
   CORS-тейнта — играем напрямую громкостью элементов с кроссфейдом;
   на http/s — граф. Список присутствующих файлов по умолчанию,
   поэтому пропавшие mp3 НЕ запрашиваются и ERR_FILE в консоли нет;
   manifest.js (если есть) уточняет список. Нет файла — тихая
   мелодичная синтез-петля. Контекст только по первому тапу.
   Значок динамика сверху: один тап — тишина/звук.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;
  var KEY = 'pdhw:audio';
  var FILE_MODE = location.protocol === 'file:';
  var DEFAULT_PRESENT = { 'audio/kitchen.mp3': 1, 'audio/lull-2.mp3': 1, 'audio/lull-3.mp3': 1, 'audio/splash.mp3': 1, 'audio/meow.mp3': 1 };
  var ctx = null, master = null, noiseBuf = null, sched = 0, ramp = 0;
  var cur = null, curName = '', pending = '', chip = null, lull = 0;
  var cfg = { mute: false, vol: 0.7, lull: -1 };
  var missing = {};
  var HAVE = null;

  var ROOM_FILES = {
    kitchen: ['audio/kitchen.mp3'],
    play: ['audio/play.mp3'],
    bath: ['audio/bath.mp3'],
    garden: ['audio/garden.mp3', 'audio/birds.mp3'],
    bedroom: ['audio/lull-1.mp3', 'audio/lull-2.mp3', 'audio/lull-3.mp3']
  };
  var SFX_FILES = { purr: 'audio/purr.mp3', meow: 'audio/meow.mp3', pop: 'audio/pop.mp3', splash: 'audio/splash.mp3', bell: 'audio/bell.mp3' };

  function load() { try { var d = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof d.mute === 'boolean') { cfg.mute = d.mute; } if (typeof d.vol === 'number') { cfg.vol = d.vol; } if (typeof d.lull === 'number') { cfg.lull = d.lull; } } catch (e) {} }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function quiet() { return !!(PD.state && PD.state.get().quiet); }
  function present(src) { return HAVE ? !!HAVE[src] : !missing[src]; }
  function targetVol(base) { return cfg.mute ? 0 : base * cfg.vol * (quiet() ? 0.4 : 1); }

  function loadManifest(cb) {
    if (window.PD_AUDIO_FILES) { HAVE = window.PD_AUDIO_FILES; cb(); return; }
    if (FILE_MODE) { HAVE = DEFAULT_PRESENT; cb(); return; }
    var s = document.createElement('script');
    s.src = 'audio/manifest.js';
    s.onload = function () { HAVE = window.PD_AUDIO_FILES || DEFAULT_PRESENT; cb(); };
    s.onerror = function () { HAVE = DEFAULT_PRESENT; cb(); };
    document.head.appendChild(s);
  }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); } return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { return false; }
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = cfg.mute ? 0 : cfg.vol;
    master.connect(ctx.destination);
    var len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
    if (!sched) { sched = window.setInterval(tick, 120); }
    if (!ramp) { ramp = window.setInterval(volumeRamp, 60); }
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
    paintChip();
    return true;
  }
  function filePlayer(src, base) {
    var el = new Audio();
    el.loop = true; el.preload = 'auto';
    var rec = { el: el, ok: false, base: base, vol: 0, target: targetVol(base), gain: null, node: null };
    if (!FILE_MODE) {
      var g = ctx.createGain();
      g.gain.value = 0.0001;
      try { rec.node = ctx.createMediaElementSource(el); rec.node.connect(g); g.connect(master); rec.gain = g; } catch (e) {}
    } else { el.volume = 0; }
    el.src = src;
    el.addEventListener('canplay', function () {
      rec.ok = true; rec.target = targetVol(base);
      if (rec.gain && ctx) { rec.gain.gain.linearRampToValueAtTime(cfg.mute ? 0.0001 : base * (quiet() ? 0.4 : 1), ctx.currentTime + 1.2); }
    });
    el.addEventListener('error', function () { rec.ok = false; missing[src] = 1; });
    el.play().catch(function () {});
    return rec;
  }
  function volumeRamp() {
    if (!FILE_MODE || !cur || !cur.players) { return; }
    cur.players.forEach(function (p) {
      var d = p.target - p.vol;
      if (Math.abs(d) < 0.005) { p.vol = p.target; } else { p.vol += d * 0.12; }
      try { p.el.volume = Math.max(0, Math.min(1, p.vol)); } catch (e) {}
    });
  }
  function retarget() { if (cur && cur.players) { cur.players.forEach(function (p) { p.target = targetVol(p.base); }); } }
  function stopPlayers(list) {
    if (!list) { return; }
    var t = ctx ? ctx.currentTime : 0;
    list.forEach(function (p) {
      p.target = 0;
      if (p.gain && ctx) {
        p.gain.gain.cancelScheduledValues(t);
        p.gain.gain.setValueAtTime(p.gain.gain.value, t);
        p.gain.gain.linearRampToValueAtTime(0.0001, t + 0.9);
      }
      window.setTimeout(function () {
        try { p.el.pause(); p.el.removeAttribute('src'); p.el.load(); } catch (e) {}
        try { if (p.node) { p.node.disconnect(); } if (p.gain) { p.gain.disconnect(); } } catch (e) {}
      }, 1000);
    });
  }
  var SCORES = {
    kitchen: { step: 0.42, type: 'triangle', gain: 0.04, lead: [72, 0, 74, 76, 0, 72, 79, 0, 76, 74, 0, 72, 74, 0, 76, 72, 0, 0, 69, 0, 72, 74, 0, 0], bass: [48, 0, 0, 52, 0, 0, 55, 0, 0, 52, 0, 0, 48, 0, 0, 55, 0, 0, 45, 0, 0, 52, 0, 0] },
    play: { step: 0.24, type: 'triangle', gain: 0.045, lead: [72, 0, 76, 72, 79, 0, 76, 74, 72, 0, 74, 76, 74, 72, 69, 0, 72, 0, 76, 79, 81, 0, 79, 76, 74, 76, 74, 72, 69, 0, 67, 0], bass: [48, 0, 48, 0, 55, 0, 55, 0, 57, 0, 57, 0, 55, 0, 52, 0, 48, 0, 48, 0, 55, 0, 55, 0, 57, 0, 57, 0, 55, 0, 52, 0] },
    bath: { step: 0.3, type: 'triangle', gain: 0.06, lead: [72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0], bass: [48, 0, 0, 0, 55, 0, 0, 0, 52, 0, 0, 0, 55, 0, 0, 0] },
    garden: { step: 0.6, type: 'sine', gain: 0.03, lead: [69, 0, 0, 72, 0, 0, 76, 0, 0, 74, 0, 0, 72, 0, 0, 0], bass: [] },
    lull0: { step: 0.55, type: 'sine', gain: 0.04, lead: [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0], bass: [] },
    lull1: { step: 0.9, type: 'sine', gain: 0.035, lead: [69, 0, 0, 0, 72, 0, 0, 0, 76, 0, 0, 0, 72, 0, 0, 0], bass: [] },
    lull2: { step: 0.8, type: 'sine', gain: 0.032, lead: [64, 0, 0, 67, 0, 0, 71, 0, 0, 67, 0, 0, 64, 0, 0, 0], bass: [] }
  };
  function env(g, t0, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function tone(type, f0, f1, t0, dur, peak, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) { o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur); }
    env(g, t0, 0.012, peak, dur);
    o.connect(g); g.connect(dest || master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, peak, type, freq, q, dest) {
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    env(g, t0, 0.02, peak, dur);
    s.connect(f); f.connect(g); g.connect(dest || master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function synthRoom(name, variant) {
    var key = name === 'bedroom' ? 'lull' + variant : name;
    var sc = SCORES[key] || SCORES.kitchen;
    var g = ctx.createGain();
    g.gain.value = 0.0001;
    g.connect(master);
    g.gain.linearRampToValueAtTime(quiet() ? 0.3 : 0.8, ctx.currentTime + 1.2);
    return { synth: true, score: sc, gain: g, idx: 0, next: ctx.currentTime + 0.2, variant: variant, birdAt: ctx.currentTime + rnd(1, 3) };
  }
  function tick() {
    if (!ctx || !cur || !cur.synth || cfg.mute) { return; }
    var t = ctx.currentTime, sc = cur.score, g = cur.gain;
    while (cur.next < t + 0.35) {
      var i = cur.idx;
      var L = sc.lead[i % sc.lead.length];
      if (L) { tone(sc.type, mf(L), 0, cur.next, sc.step * 1.8, sc.gain, g); }
      if (sc.bass.length) { var B = sc.bass[i % sc.bass.length]; if (B) { tone('sine', mf(B), 0, cur.next, sc.step * 2.2, sc.gain * 0.8, g); } }
      cur.next += sc.step; cur.idx++;
    }
    if (curName === 'garden' && t >= cur.birdAt) {
      var f = rnd(1900, 2500);
      tone('sine', f, f * 1.25, t, 0.1, 0.025, g);
      tone('sine', f * 1.2, f * 0.8, t + 0.13, 0.09, 0.02, g);
      cur.birdAt = t + rnd(1.4, 3.4);
    }
    if (curName === 'bath' && t >= cur.birdAt) {
      tone('sine', rnd(1200, 1600), 600, t, 0.14, 0.05, g);
      cur.birdAt = t + rnd(0.5, 1.1);
    }
    var target = quiet() ? 0.3 : 0.8;
    if (Math.abs(g.gain.value - target) > 0.05) { g.gain.linearRampToValueAtTime(target, t + 0.6); }
  }
  function roomNow() {
    if (PD.garden && PD.garden.isInside()) { return 'garden'; }
    if (PD.roomBath && PD.roomBath.isInside()) { return 'bath'; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 'play'; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 'bedroom'; }
    return 'kitchen';
  }
  function requestRoom(name) { if (!ctx) { pending = name; return; } switchRoom(name); }
  function pickLull() {
    var avail = [0, 1, 2].filter(function (i) { return present(ROOM_FILES.bedroom[i]); });
    if (cfg.lull >= 0 && present(ROOM_FILES.bedroom[cfg.lull])) { return cfg.lull; }
    if (avail.length) { return avail[Math.floor(Math.random() * avail.length)]; }
    return Math.floor(Math.random() * 3);
  }
  function switchRoom(name) {
    if (!ctx || name === curName) { return; }
    stopPlayers(cur && cur.players);
    if (cur && cur.synth && cur.gain) {
      var t = ctx.currentTime;
      cur.gain.gain.cancelScheduledValues(t);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
      cur.gain.gain.linearRampToValueAtTime(0.0001, t + 0.9);
      var old = cur.gain;
      window.setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 1000);
    }
    curName = name;
    var variant = name === 'bedroom' ? pickLull() : 0;
    lull = variant;
    var srcs = name === 'bedroom' ? [ROOM_FILES.bedroom[variant]] : (ROOM_FILES[name] || []);
    var players = [];
    srcs.forEach(function (s, i) { if (s && present(s)) { players.push(filePlayer(s, i === 0 ? 0.9 : 0.35)); } });
    cur = { players: players, synth: null, variant: variant };
    window.setTimeout(function () {
      if (curName !== name || !cur) { return; }
      var live = cur.players && cur.players.some(function (p) { return p.ok; });
      if (!live && !cur.synth) {
        stopPlayers(cur.players);
        cur.players = [];
        var s = synthRoom(name, variant);
        cur.synth = true; cur.score = s.score; cur.gain = s.gain; cur.idx = 0; cur.next = s.next; cur.birdAt = s.birdAt;
      }
    }, 1600);
  }
  function sfx(kind) {
    if (cfg.mute) { return; }
    var src = SFX_FILES[kind];
    if (src && present(src)) {
      var el = new Audio(src);
      el.volume = Math.min(1, cfg.vol + 0.1);
      el.play().catch(function () { missing[src] = 1; if (ctx) { synthSfx(kind, ctx.currentTime); } });
      el.addEventListener('error', function () { missing[src] = 1; if (ctx) { synthSfx(kind, ctx.currentTime); } });
      return;
    }
    if (ctx) { synthSfx(kind, ctx.currentTime); }
  }
  function synthSfx(kind, t) {
    if (kind === 'purr') { noise(t, 0.7, 0.04, 'lowpass', 260, 1); tone('sine', 62, 58, t, 0.7, 0.04); }
    else if (kind === 'munch') { for (var i = 0; i < 3; i++) { noise(t + i * 0.14, 0.07, 0.04, 'bandpass', 900, 2); } }
    else if (kind === 'splash') { noise(t, 0.4, 0.06, 'lowpass', 1400, 1); tone('sine', 700, 300, t, 0.25, 0.03); }
    else if (kind === 'pop') { tone('sine', rnd(700, 1000), 200, t, 0.09, 0.06); }
    else if (kind === 'boing') { tone('sine', 300, 620, t, 0.18, 0.05); }
    else if (kind === 'whoosh') { noise(t, 0.3, 0.04, 'bandpass', 700, 1); }
    else if (kind === 'bell') { tone('sine', 1319, 0, t, 0.7, 0.04); tone('sine', 1976, 0, t + 0.02, 0.5, 0.025); }
    else if (kind === 'chime') { [784, 988, 1319].forEach(function (f, i) { tone('sine', f, 0, t + i * 0.09, 0.6, 0.04); }); }
    else if (kind === 'sleep') { tone('sine', 330, 165, t, 1.4, 0.035); }
    else if (kind === 'wake') { tone('sine', 220, 440, t, 0.7, 0.035); }
    else if (kind === 'paper') { noise(t, 0.25, 0.035, 'highpass', 2400, 1); }
    else if (kind === 'meow') { tone('sawtooth', 520, 380, t, 0.28, 0.03); tone('sine', 1040, 760, t, 0.28, 0.018); }
    else if (kind === 'scratch') { for (var i = 0; i < 5; i++) { noise(t + i * 0.07, 0.05, 0.035, 'bandpass', 2600, 3); } }
  }
  function css() {
    if (document.getElementById('pd-audio-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-audio-css';
    s.textContent = [
      '.pd-snd{position:fixed;top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));z-index:956;',
      'width:44px;height:44px;border-radius:14px;border:2px solid #E7D2B6;background:rgba(255,246,233,.94);',
      'display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 10px rgba(90,70,50,.18)}',
      '.pd-snd:hover{border-color:#F2A65A}',
      '.pd-snd svg{width:22px;height:22px;display:block}',
      '.pd-snd .on{display:block}.pd-snd .off{display:none}',
      '.pd-snd.muted .on{display:none}.pd-snd.muted .off{display:block}',
      '.pd-snd.muted{background:rgba(243,227,206,.94)}',
      '.pd-beta{right:calc(60px + env(safe-area-inset-right))!important}'
    ].join('');
    document.head.appendChild(s);
  }
  function paintChip() {
    if (!chip) { return; }
    chip.classList.toggle('muted', cfg.mute);
    chip.setAttribute('aria-pressed', cfg.mute ? 'true' : 'false');
    chip.setAttribute('aria-label', cfg.mute ? 'Включить звук' : 'Выключить звук');
    chip.title = cfg.mute ? 'Звук выключен' : 'Звук включён';
  }
  function mountChip() {
    if (chip) { return; }
    css();
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pd-snd';
    chip.innerHTML =
      '<svg class="on" viewBox="0 0 24 24" fill="none" stroke="#8A5A2B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFD98E"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>' +
      '<svg class="off" viewBox="0 0 24 24" fill="none" stroke="#A08A6E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="#E7D2B6"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
    chip.addEventListener('click', function () {
      cfg.mute = !cfg.mute;
      save();
      if (ctx && master) { master.gain.linearRampToValueAtTime(cfg.mute ? 0 : cfg.vol, ctx.currentTime + 0.25); }
      retarget();
      paintChip();
    });
    document.body.appendChild(chip);
    paintChip();
  }
  function injectPanel() {
    var card = document.querySelector('.pd-pc');
    if (!card || card.querySelector('#pdAudSec')) { return; }
    var sec = document.createElement('div');
    sec.className = 'pd-sec';
    sec.id = 'pdAudSec';
    sec.innerHTML = '<h3>Музыка комнат</h3>' +
      '<div class="pd-ctl"><label>Громкость<u id="pdAudV">' + Math.round(cfg.vol * 100) + '%</u></label>' +
      '<input type="range" id="pdAudVol" min="0" max="100" step="5" value="' + Math.round(cfg.vol * 100) + '"></div>' +
      '<div class="pd-ctl"><label>Колыбельная в спальне</label><div class="pd-seg" id="pdAudLull">' +
      ['auto', 'music-box', 'hum', 'crickets'].map(function (n, i) {
        var val = i - 1;
        return '<button type="button" data-l="' + val + '" class="' + (cfg.lull === val ? 'on' : '') + '">' + (i === 0 ? 'случайная' : n) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="pd-note">Выключатель — значок динамика сверху. Файлы лежат в audio/ и играют офлайн.</div>';
    card.appendChild(sec);
    sec.querySelector('#pdAudVol').addEventListener('input', function () {
      cfg.vol = parseInt(this.value, 10) / 100;
      sec.querySelector('#pdAudV').textContent = this.value + '%';
      if (ctx && master && !cfg.mute) { master.gain.linearRampToValueAtTime(cfg.vol, ctx.currentTime + 0.2); }
      retarget();
      save();
    });
    sec.querySelector('#pdAudLull').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) { return; }
      cfg.lull = parseInt(b.getAttribute('data-l'), 10);
      Array.prototype.forEach.call(sec.querySelectorAll('#pdAudLull button'), function (x) {
        x.classList.toggle('on', parseInt(x.getAttribute('data-l'), 10) === cfg.lull);
      });
      save();
      if (curName === 'bedroom') { curName = ''; switchRoom('bedroom'); }
    });
  }
  function bind() {
    mountChip();
    loadManifest(function () {
      var unlock = function () {
        if (ensure()) { switchRoom(pending || roomNow()); pending = ''; }
        document.removeEventListener('pointerdown', unlock, true);
      };
      document.addEventListener('pointerdown', unlock, true);
    });
    if (core) {
      core.on('room:enter', function () { requestRoom(roomNow()); });
      core.on('room:ready', function () { requestRoom(roomNow()); });
      core.on('parent:open', function () { window.setTimeout(injectPanel, 40); });
      core.on('pet', function () { sfx('purr'); });
      core.on('bowl:meal', function () { sfx('munch'); });
      core.on('bowl:filled', function () { sfx('munch'); });
      core.on('ball:throw', function () { sfx('whoosh'); });
      core.on('ball:hop', function () { sfx('pop'); });
      core.on('bfly:pounce', function () { sfx('boing'); });
      core.on('guest:arrive', function () { sfx('bell'); });
      core.on('guest:letter', function () { sfx('paper'); });
      core.on('album:sticker', function () { sfx('chime'); });
      core.on('sleep', function () { sfx('sleep'); });
      core.on('wake', function () { sfx('wake'); });
      core.on('door:travel', function () { sfx('whoosh'); });
      core.on('ui:done', function () { sfx('meow'); });
      core.on('scratch', function () { sfx('scratch'); });
      core.on('destroyed', function () {
        if (sched) { window.clearInterval(sched); sched = 0; }
        if (ramp) { window.clearInterval(ramp); ramp = 0; }
        stopPlayers(cur && cur.players);
        cur = null; curName = '';
        if (ctx) { try { ctx.close(); } catch (e) {} ctx = null; }
      });
    }
  }
  load();
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', bind, { once: true }); }
  else { bind(); }
  PD.audio = {
    setMute: function (v) { cfg.mute = !!v; save(); if (ctx && master) { master.gain.value = cfg.mute ? 0 : cfg.vol; } retarget(); paintChip(); },
    setVolume: function (v) { cfg.vol = Math.max(0, Math.min(1, v)); save(); if (ctx && master && !cfg.mute) { master.gain.value = cfg.vol; } retarget(); },
    setLullaby: function (i) { cfg.lull = i; save(); if (curName === 'bedroom') { curName = ''; switchRoom('bedroom'); } },
    play: sfx,
    stats: function () { return { ready: !!ctx, fileMode: FILE_MODE, room: curName, lull: lull, mute: cfg.mute, vol: cfg.vol, missing: Object.keys(missing), manifest: HAVE ? 'yes' : 'no' }; }
  };
})();