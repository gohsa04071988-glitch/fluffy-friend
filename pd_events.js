/* ============================================================
   Пушистый Друг · pd_events.js
   Время суток и погода. Считает только активную игру, поэтому
   свернутая вкладка ничего не прокручивает. Погода рисуется в
   окне активной комнаты: дождь, снег, ветер, радуга после дождя.
   Рыжик поворачивает к окну голову и говорит по случаю.
   Комнаты не переписываются: слой встаёт поверх окна сам.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.events) { return; }
  var core = PD.core, clock = PD.clock, state = PD.state, face = PD.face, rig = PD.rig;

  var DAY = 720;                       /* полный круг суток — 12 минут игры */
  var host = null, box = null, wide = null, frameId = 0, gateId = 0;
  var parts = [], leaves = [], weather = 'clear', wT = 0, wNext = 0, rainbow = 0;
  var dayT = 0, part = 'morning', quiet = false, lastSay = '', binds = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var SKY = {
    morning: ['#FFE0C4', '#FFD3DC', '#BFD9F2'],
    day:     ['#CFE6F7', '#BFD9F2', '#A9CDEB'],
    evening: ['#FFC98A', '#FF9E7A', '#8E7BA8'],
    night:   ['#1B2450', '#2B3566', '#4A4A78']
  };
  var LINES = {
    rain: ['Дождик… кап-кап', 'Ой, вода с неба!', 'Послушаем дождь…'],
    snow: ['Снег! Белый-белый', 'Холодно там… а тут тепло', 'Снежинки летят…'],
    wind: ['Ветер! Уши щекотно', 'У-у-у… ветерок', 'Листья побежали!'],
    cloudy: ['Облака плывут…', 'Серо немножко', 'Солнышко спряталось'],
    clear: ['Солнышко вернулось!', 'Ясно! Хорошо…', 'Светло опять!'],
    rainbow: ['Радуга!! Смотри!', 'Ух, сколько цветов!', 'Радуга после дождя!'],
    night: ['Темнеет… скоро баиньки', 'Ночь приходит…'],
    evening: ['Вечер… солнышко садится'],
    morning: ['Утро! Доброе!']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8); return v; }
  function played() { return clock ? clock.played() : 0; }
  function season() {
    var m = new Date().getMonth() + 1;
    if (m === 12 || m <= 2) { return 'winter'; }
    if (m <= 5) { return 'spring'; }
    if (m <= 8) { return 'summer'; }
    return 'autumn';
  }
  function inGame() {
    if (PD.garden && PD.garden.isInside()) { return true; }
    if (PD.roomBath && PD.roomBath.isInside()) { return true; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return true; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return true; }
    return !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
  }
  function say(t, h) {
    var b = document.getElementById('pdBub') || document.getElementById('pdGBub') ||
            document.getElementById('pdPBub') || document.getElementById('pdBBub') ||
            document.getElementById('pdBedBub');
    if (!b) { return; }
    lastSay = t; b.textContent = t; b.classList.add('on');
    if (clock) { clock.after('say', function () { b.classList.remove('on'); }, (h || 2.8) * 1000); }
  }
  function react(kind) {
    if (!inGame() || reduced && quiet) { return; }
    if (PD.brain && PD.brain.isBusy()) { return; }
    var win = host && host.querySelector('.pd-win, .pd-bwin, .pd-pwin');
    if (win && face && host) {
      var w = win.getBoundingClientRect(), h = host.getBoundingClientRect();
      face.lookAt((w.left - h.left + w.width / 2) / h.width, (w.top - h.top + w.height / 2) / h.height);
      if (kind === 'rainbow' || kind === 'clear') { face.setMood('happy', 2.6); }
      else if (kind === 'night' || kind === 'evening') { face.setMood('sleepy', 2.4); }
      else { face.setMood('curious', 2.4); }
    }
    if (LINES[kind] && Math.random() < 0.85) { say(pick(LINES[kind]), 2.8); }
    if (core) { core.emit('weather:change', { weather: weather, kind: kind }); }
  }

  function css() {
    if (document.getElementById('pd-events-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-events-css';
    s.textContent = [
      '.pd-wx{position:absolute;z-index:4;pointer-events:none;overflow:hidden;border-radius:12px;',
      'transition:background 2.4s ease}',
      '.pd-wx .tint{position:absolute;inset:0;transition:background 2.4s ease}',
      '.pd-wx .rb{position:absolute;left:-14%;right:-14%;bottom:-42%;height:118%;border-radius:50% 50% 0 0;',
      'opacity:0;transition:opacity 1.2s;background:',
      'radial-gradient(ellipse at 50% 100%,rgba(0,0,0,0) 52%,rgba(53,198,232,.85) 53%,rgba(53,198,232,.85) 57%,',
      'rgba(143,201,138,.85) 57%,rgba(143,201,138,.85) 61%,rgba(255,198,26,.9) 61%,rgba(255,198,26,.9) 65%,',
      'rgba(255,79,163,.85) 65%,rgba(255,79,163,.85) 69%,rgba(0,0,0,0) 70%)}',
      '.pd-wx .rb.on{opacity:.9}',
      '.pd-wx .cl{position:absolute;background:rgba(255,255,255,.9);border-radius:20px;transition:opacity 1.4s}',
      '.pd-wx .pc{position:absolute;pointer-events:none;will-change:transform}',
      '.pd-wx .rain{width:2px;border-radius:2px;background:linear-gradient(180deg,rgba(210,235,250,.95),rgba(140,190,225,.45))}',
      '.pd-wx .snow{border-radius:50%;background:rgba(255,255,255,.95);box-shadow:0 0 4px rgba(255,255,255,.7)}',
      '.pd-wind{position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden}',
      '.pd-wind i{position:absolute;font-size:15px;will-change:transform;opacity:.9}',
      '.pd-wx .flash{position:absolute;inset:0;background:rgba(255,255,255,.85);opacity:0}',
      '@media(prefers-reduced-motion:reduce){.pd-wx .pc,.pd-wind i{display:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function findWindow(el) {
    return el.querySelector('.pd-win') || el.querySelector('.pd-bwin') || el.querySelector('.pd-pwin');
  }

  function mount() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    if (host !== el) { teardown(); host = el; }
    var win = findWindow(el);
    if (!win) { if (box && box.parentNode) { box.parentNode.removeChild(box); } box = null; return; }
    css();
    if (!box || box.parentNode !== el) {
      if (box && box.parentNode) { box.parentNode.removeChild(box); }
      box = document.createElement('div');
      box.className = 'pd-wx';
      box.innerHTML = '<div class="tint"></div><div class="rb"></div>' +
        '<div class="cl" style="width:44%;height:13%;top:26%;left:8%"></div>' +
        '<div class="cl" style="width:30%;height:10%;top:48%;left:52%"></div>' +
        '<div class="flash"></div>';
      el.appendChild(box);
      parts = [];
    }
    if (!wide || wide.parentNode !== el) {
      if (wide && wide.parentNode) { wide.parentNode.removeChild(wide); }
      wide = document.createElement('div');
      wide.className = 'pd-wind';
      el.appendChild(wide);
      leaves = [];
    }
    place();
    paintSky();
  }

  function place() {
    if (!host || !box) { return; }
    var win = findWindow(host);
    if (!win) { return; }
    var w = win.getBoundingClientRect(), h = host.getBoundingClientRect();
    if (!w.width) { return; }
    box.style.left = (w.left - h.left + 6) + 'px';
    box.style.top = (w.top - h.top + 6) + 'px';
    box.style.width = (w.width - 12) + 'px';
    box.style.height = (w.height - 12) + 'px';
  }

  function teardown() {
    for (var i = 0; i < parts.length; i++) { if (parts[i].el.parentNode) { parts[i].el.parentNode.removeChild(parts[i].el); } }
    for (var j = 0; j < leaves.length; j++) { if (leaves[j].el.parentNode) { leaves[j].el.parentNode.removeChild(leaves[j].el); } }
    parts = []; leaves = [];
    if (box && box.parentNode) { box.parentNode.removeChild(box); }
    if (wide && wide.parentNode) { wide.parentNode.removeChild(wide); }
    box = null; wide = null;
  }

  function paintSky() {
    if (!box) { return; }
    var c = SKY[part] || SKY.day;
    var over = weather === 'rain' ? .42 : weather === 'snow' ? .3 : weather === 'cloudy' ? .26 : 0;
    box.querySelector('.tint').style.background =
      'linear-gradient(180deg,' + c[0] + ',' + c[1] + ' 52%,' + c[2] + ')';
    box.style.background = 'linear-gradient(180deg,' + c[0] + ',' + c[2] + ')';
    var cls = box.querySelectorAll('.cl');
    for (var i = 0; i < cls.length; i++) {
      cls[i].style.opacity = (weather === 'clear' ? .55 : weather === 'rain' ? .95 : .8) * (part === 'night' ? .35 : 1);
      cls[i].style.background = part === 'night' ? 'rgba(180,190,225,.5)' :
        (weather === 'rain' ? 'rgba(150,165,190,.9)' : 'rgba(255,255,255,.9)');
    }
    box.querySelector('.rb').classList.toggle('on', rainbow > 0);
    box.style.filter = over ? 'saturate(' + (1 - over * 0.5).toFixed(2) + ') brightness(' + (1 - over * 0.22).toFixed(2) + ')' : '';
  }

  function spawn(kind) {
    if (!box || reduced) { return; }
    var max = kind === 'rain' ? (quiet ? 12 : 26) : (quiet ? 10 : 22);
    if (parts.length >= max) { return; }
    var e = document.createElement('div');
    e.className = 'pc ' + kind;
    if (kind === 'rain') { e.style.height = rnd(8, 15).toFixed(0) + 'px'; }
    else { var s = rnd(3, 6); e.style.width = s.toFixed(1) + 'px'; e.style.height = s.toFixed(1) + 'px'; }
    box.appendChild(e);
    parts.push({ el: e, kind: kind, x: rnd(-0.05, 1.05), y: -0.12,
      v: kind === 'rain' ? rnd(1.1, 1.7) : rnd(0.16, 0.34),
      drift: kind === 'rain' ? rnd(-0.06, -0.02) : rnd(-0.16, 0.16), ph: rnd(0, 6.28) });
  }

  function spawnLeaf() {
    if (!wide || reduced) { return; }
    var max = quiet ? 4 : 9;
    if (leaves.length >= max) { return; }
    var e = document.createElement('i');
    var s = season();
    e.textContent = s === 'autumn' ? '🍂' : s === 'winter' ? '❄️' : s === 'spring' ? '🌸' : '🍃';
    wide.appendChild(e);
    leaves.push({ el: e, x: -0.08, y: rnd(0.18, 0.72), v: rnd(0.16, 0.32), ph: rnd(0, 6.28), rot: rnd(-40, 40) });
  }

  function rollWeather() {
    var s = season(), r = Math.random(), prev = weather;
    if (s === 'winter') { weather = r < 0.34 ? 'snow' : r < 0.58 ? 'cloudy' : r < 0.76 ? 'wind' : 'clear'; }
    else if (s === 'summer') { weather = r < 0.5 ? 'clear' : r < 0.68 ? 'cloudy' : r < 0.86 ? 'rain' : 'wind'; }
    else { weather = r < 0.3 ? 'clear' : r < 0.52 ? 'cloudy' : r < 0.78 ? 'rain' : 'wind'; }
    if (prev === 'rain' && weather !== 'rain' && Math.random() < 0.55) { rainbow = 26; }
    wT = 0; wNext = rnd(80, 165);
    paintSky();
    react(rainbow > 0 ? 'rainbow' : weather);
  }

  function step(dt, now) {
    if (!inGame()) { return; }
    if (!box || !box.parentNode) { mount(); return; }
    place();

    dayT = played() % DAY;
    var f = dayT / DAY;
    var p = f < 0.24 ? 'morning' : f < 0.56 ? 'day' : f < 0.76 ? 'evening' : 'night';
    if (p !== part) {
      part = p;
      paintSky();
      if (LINES[part]) { react(part); }
      if (core) { core.emit('day:part', { part: part }); }
    }

    wT += dt;
    if (!wNext) { wNext = rnd(45, 90); }
    if (wT >= wNext) { rollWeather(); }
    if (rainbow > 0) {
      rainbow -= dt;
      if (rainbow <= 0) { rainbow = 0; paintSky(); }
    }

    if (weather === 'rain' && Math.random() < dt * (quiet ? 14 : 30)) { spawn('rain'); }
    if (weather === 'snow' && Math.random() < dt * (quiet ? 6 : 13)) { spawn('snow'); }
    if (weather === 'wind' && Math.random() < dt * (quiet ? 1.2 : 2.6)) { spawnLeaf(); }

    for (var i = parts.length - 1; i >= 0; i--) {
      var q = parts[i];
      q.y += q.v * dt;
      q.ph += dt * 2.2;
      q.x += (q.drift + (q.kind === 'snow' ? Math.sin(q.ph) * 0.12 : 0)) * dt;
      if (q.y > 1.14 || q.x < -0.2 || q.x > 1.2) {
        if (q.el.parentNode) { q.el.parentNode.removeChild(q.el); }
        parts.splice(i, 1); continue;
      }
      q.el.style.transform = 'translate(' + (q.x * box.clientWidth).toFixed(1) + 'px,' +
        (q.y * box.clientHeight).toFixed(1) + 'px)' + (q.kind === 'rain' ? ' rotate(9deg)' : '');
    }
    for (var j = leaves.length - 1; j >= 0; j--) {
      var L = leaves[j];
      L.x += L.v * dt;
      L.ph += dt * 1.7;
      L.y += Math.sin(L.ph) * 0.05 * dt;
      L.rot += dt * 90;
      if (L.x > 1.12) {
        if (L.el.parentNode) { L.el.parentNode.removeChild(L.el); }
        leaves.splice(j, 1); continue;
      }
      L.el.style.transform = 'translate(' + (L.x * wide.clientWidth).toFixed(1) + 'px,' +
        (L.y * wide.clientHeight).toFixed(1) + 'px) rotate(' + L.rot.toFixed(0) + 'deg)';
    }
  }

  function refresh() { if (clock) { clock.after('events:mount', mount, 120); } else { mount(); } }

  if (core) {
    core.ready(refresh);
    core.on('room:ready', refresh);
    core.on('room:enter', refresh);
    core.on('reset', function () { dayT = 0; part = 'morning'; weather = 'clear'; rainbow = 0; wT = 0; wNext = rnd(45, 90); paintSky(); });
    core.on('destroyed', function () {
      teardown(); host = null;
      if (frameId) { core.offFrame(frameId); frameId = 0; }
      if (clock) { clock.cancel('events:mount'); }
    });
    frameId = core.onFrame(step);
  }

  PD.events = {
    set: function (w) {
      if (['clear', 'cloudy', 'rain', 'snow', 'wind'].indexOf(w) < 0) { return false; }
      var prev = weather;
      weather = w; wT = 0; wNext = rnd(80, 165);
      if (prev === 'rain' && w !== 'rain') { rainbow = 26; }
      paintSky(); react(rainbow > 0 ? 'rainbow' : w);
      return true;
    },
    part: function () { return part; },
    weather: function () { return weather; },
    setQuiet: function (v) { quiet = !!v; },
    stats: function () {
      return { part: part, weather: weather, season: season(), rainbow: Math.round(rainbow),
        drops: parts.length, leaves: leaves.length, dayPct: Math.round(dayT / DAY * 100) };
    }
  };
})();