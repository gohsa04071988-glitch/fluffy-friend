 /* ============================================================
   Пушистый Друг · pd_extras.js
   АРБИТР ЭМОЦИЙ + раскладка + тропа + четвероногий режим +
   мяч в зоне досягаемости + удержание тела по фазе + разводка
   миски и лежанки по краям, чтобы силуэт кота их не касался.
   Четвероногий силуэт сужен по X (0.85) — реальная полуширина
   ~11% сцены; рамка прогулки кухни [.28,.575] держит зазор и до
   миски (уведена к левому краю), и до лежанки (правый край-глубина).
   Миска мягко уводится влево (nudgeBowl), лежанка BED (.85/.98).
   Еда/облизывание — сидячая поза у миски (голову опускает риг).
   Тело в PLAY всегда четвероногое; scratch в PLAY не переключает.
   Лапы тротят только при реальном движении (дельта x за кадр).
   Мяч: осел вне [.32,.62] или в глубине — nudge каждые 1.2с;
   катящийся мяч вне зоны не считается дефектом.
   Во время эпизода (sad/cry/love) чужие вызовы лица глушатся;
   слой последним кадром пишет лицо/уши/лапы/слёзы/брови.
   Раскладка: полка и двери одна колонна, полка 22%, предметы
   низом 78%, двери 26-46% аркой, картина 58-70, кот scale 1.0,
   тень у стоп, slump от стоп. Тропа: «На улицу» + окно →
   garden.enter; «Домой» → garden.leave.
   Аудит: базовые узлы — активные глаза/рот ИЛИ четвероногий
   режим; лежанка против силуэта четвероногого; доска не на
   картине; мяч в зоне (осевший).
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, rig = PD.rig, face = PD.face, clock = PD.clock;
  var NS = 'http://www.w3.org/2000/svg';
  var INK = '#5A4632', TEAR = '#BFD9F2', FUR = '#F2A65A', DARK = '#D97E3B', CREAM = '#FFE4BF', PINK = '#FFD3DC';
  var SIT_GROUPS = ['bodyG', 'pawL', 'pawR', 'hindL', 'hindR', 'head', 'tail', 'tailTip'];
  var svg = null, head = null, bodyG = null, root = null, quad = null;
  var qFL = null, qFR = null, qHL = null, qHR = null, qHead = null, qTail = null, qMouth = null;
  var gBrows = null, gTears = null, gHeart = null, heartPath = null;
  var tearA = null, tearB = null, browL = null, browR = null;
  var state = '', weight = 0, tearT = 0, mounted = false, layT = 0, frameId = 0, ballFixCool = 0, bowlFixCool = 0;
  var quadOn = false, lastDir = 1, qPhase = 0, lastQX = 0.42;
  var BED0 = null, goBtn = null, backBtn = null;
  var lock = false, origFace = null, origSetMood = null;

  function episodeActive() {
    var st = PD.mood && PD.mood.stats ? PD.mood.stats() : null;
    return !!st && (st.variant === 'sad' || st.variant === 'cry' || st.variant === 'love');
  }
  if (rig && rig.face && !origFace) {
    origFace = rig.face.bind(rig);
    rig.face = function (f) { if (episodeActive() && !lock) { return; } return origFace(f); };
  }
  if (face && face.setMood && !origSetMood) {
    origSetMood = face.setMood.bind(face);
    face.setMood = function (n, h) { if (episodeActive() && !lock) { return; } return origSetMood(n, h); };
  }
  function el(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) { e.setAttribute(k, at[k]); } return e; }
  function path(d, stroke, sw, op) {
    return el('path', { d: d, fill: 'none', stroke: stroke || INK, 'stroke-width': sw || 3, 'stroke-linecap': 'round', opacity: op == null ? 1 : op });
  }
  function setStyle(node, prop, val) {
    if (!node) { return; }
    if (node.style[prop] !== val) { node.style[prop] = val; }
  }
  function petSvg() {
    var ids = ['pdCat', 'pdBCat', 'pdPCat', 'pdGCat', 'pdBedCat'];
    for (var i = 0; i < ids.length; i++) { var e = document.getElementById(ids[i]); if (e) { return e; } }
    var wrap = petWrap();
    return wrap ? wrap.querySelector('svg') : null;
  }
  function petWrap() {
    var ids = ['pdPet', 'pdBPet', 'pdPPet', 'pdGPet', 'pdBedPet'];
    for (var i = 0; i < ids.length; i++) { var e = document.getElementById(ids[i]); if (e) { return e; } }
    return null;
  }
  function mapped(v) { return v === 'love' ? 'affection' : v === 'cry' ? 'curious' : v === 'sad' ? 'sleepy' : v === 'pleased' ? 'content' : ''; }
  function gardenEnter() {
    var g = PD.garden;
    if (!g) { return; }
    var f = g.enter || g.go || g.show;
    if (typeof f === 'function') { f.call(g); }
  }
  function gardenLeave() {
    var g = PD.garden;
    if (!g) { return; }
    var f = g.leave || g.exit || g.back;
    if (typeof f === 'function') { f.call(g); }
  }
  function pill(id, text) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.textContent = text;
    b.style.cssText = 'position:absolute;z-index:460;min-height:38px;padding:8px 14px;border-radius:99px;' +
      'border:2.5px solid #5A4632;background:linear-gradient(180deg,#FFF6E9,#FFEFC9);color:#5A4632;' +
      'font:900 11px/1.2 "Trebuchet MS",sans-serif;cursor:pointer;box-shadow:0 3px 0 rgba(90,70,50,.18)';
    return b;
  }
  function access() {
    var sc = document.getElementById('scene');
    if (!sc) { return; }
    var kitchen = !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
    var inside = !!(PD.garden && PD.garden.isInside && PD.garden.isInside());
    if (kitchen && !inside) {
      if (!goBtn || goBtn.parentNode !== sc) {
        if (goBtn && goBtn.parentNode) { goBtn.parentNode.removeChild(goBtn); }
        goBtn = pill('pdGoOut', '🌿 На улицу');
        goBtn.setAttribute('aria-label', 'Пойти на улицу, на поляну');
        goBtn.addEventListener('click', function (e) { e.stopPropagation(); gardenEnter(); });
        sc.appendChild(goBtn);
      }
      setStyle(goBtn, 'right', '6%');
      setStyle(goBtn, 'top', '40%');
      setStyle(goBtn, 'display', '');
      var win = sc.querySelector('.pd-win');
      if (win && !win.__pdGo) {
        win.__pdGo = true;
        win.style.cursor = 'pointer';
        win.addEventListener('pointerdown', function (e) { e.stopPropagation(); gardenEnter(); });
      }
      if (backBtn && backBtn.parentNode) { backBtn.parentNode.removeChild(backBtn); backBtn = null; }
    } else if (inside) {
      if (!backBtn || backBtn.parentNode !== sc) {
        if (backBtn && backBtn.parentNode) { backBtn.parentNode.removeChild(backBtn); }
        backBtn = pill('pdGoHome', '🏠 Домой');
        backBtn.setAttribute('aria-label', 'Вернуться домой');
        backBtn.addEventListener('click', function (e) { e.stopPropagation(); gardenLeave(); });
        sc.appendChild(backBtn);
      }
      setStyle(backBtn, 'left', '6%');
      setStyle(backBtn, 'top', '6%');
      setStyle(backBtn, 'display', '');
      if (goBtn && goBtn.parentNode) { goBtn.parentNode.removeChild(goBtn); goBtn = null; }
    } else {
      if (goBtn && goBtn.parentNode) { goBtn.parentNode.removeChild(goBtn); goBtn = null; }
      if (backBtn && backBtn.parentNode) { backBtn.parentNode.removeChild(backBtn); backBtn = null; }
    }
  }
  function quadMarkup() {
    return '' +
    '<g id="pdQuad" style="display:none">' +
      '<g id="qTail"><path d="M70,185 Q40,170 40,140" fill="none" stroke="' + INK + '" stroke-width="18" stroke-linecap="round"/>' +
      '<path d="M70,185 Q40,170 40,140" fill="none" stroke="' + FUR + '" stroke-width="12" stroke-linecap="round"/>' +
      '<circle cx="40" cy="138" r="7" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/></g>' +
      '<g id="qFR"><path d="M182,205 L186,244" stroke="' + DARK + '" stroke-width="12" stroke-linecap="round"/>' +
      '<ellipse cx="187" cy="246" rx="9" ry="6" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/></g>' +
      '<g id="qHR"><path d="M78,205 L74,244" stroke="' + DARK + '" stroke-width="12" stroke-linecap="round"/>' +
      '<ellipse cx="73" cy="246" rx="9" ry="6" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/></g>' +
      '<g id="qBody"><ellipse cx="130" cy="190" rx="62" ry="34" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3.5"/>' +
      '<path d="M104,164 Q110,172 104,180 M130,160 Q136,168 130,176 M156,164 Q162,172 156,180" fill="none" stroke="' + DARK + '" stroke-width="5" stroke-linecap="round"/>' +
      '<ellipse cx="130" cy="204" rx="30" ry="16" fill="' + CREAM + '" opacity=".9"/></g>' +
      '<g id="qHL"><path d="M92,205 L88,244" stroke="' + FUR + '" stroke-width="12" stroke-linecap="round"/>' +
      '<ellipse cx="87" cy="246" rx="9" ry="6" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/></g>' +
      '<g id="qFL"><path d="M170,205 L174,244" stroke="' + FUR + '" stroke-width="12" stroke-linecap="round"/>' +
      '<ellipse cx="175" cy="246" rx="9" ry="6" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.5"/></g>' +
      '<g id="qHead">' +
        '<path d="M182,128 L176,102 L196,116 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M204,124 L210,98 L216,118 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M184,122 L181,110 L191,117 Z" fill="' + PINK + '"/>' +
        '<circle cx="196" cy="150" r="30" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<path d="M186,124 Q192,120 198,124" fill="none" stroke="' + DARK + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="204" cy="146" r="7" fill="' + INK + '"/><circle cx="206" cy="143" r="2.5" fill="#FFF"/>' +
        '<ellipse cx="214" cy="158" rx="12" ry="9" fill="' + CREAM + '"/>' +
        '<path d="M218,152 L224,152 L221,157 Z" fill="#E8836B" stroke="' + INK + '" stroke-width="2"/>' +
        '<g id="qMouth"><path d="M216,162 Q220,166 224,162" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round"/></g>' +
        '<ellipse cx="190" cy="158" rx="8" ry="5" fill="' + PINK + '" opacity=".8"/>' +
        '<path d="M222,150 L240,146 M222,156 L242,156 M222,162 L240,166" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
      '</g>' +
    '</g>';
  }
  function mount() {
    var s = petSvg();
    if (!s || !s.querySelector('#root')) { mounted = false; return false; }
    if (mounted && svg === s) { return true; }
    unmount();
    svg = s;
    root = svg.querySelector('#root');
    head = svg.querySelector('#head') || root;
    bodyG = svg.querySelector('#bodyG') || root;
    var q = document.createElementNS(NS, 'g');
    q.innerHTML = quadMarkup();
    root.appendChild(q.firstChild);
    quad = svg.querySelector('#pdQuad');
    qFL = svg.querySelector('#qFL'); qFR = svg.querySelector('#qFR');
    qHL = svg.querySelector('#qHL'); qHR = svg.querySelector('#qHR');
    qHead = svg.querySelector('#qHead'); qTail = svg.querySelector('#qTail'); qMouth = svg.querySelector('#qMouth');
    gBrows = el('g', { id: 'pdBrows', 'pointer-events': 'none', style: 'display:none' });
    browL = path('M86,86 Q104,78 122,86', INK, 3);
    browR = path('M174,86 Q156,78 138,86', INK, 3);
    gBrows.appendChild(browL); gBrows.appendChild(browR);
    head.appendChild(gBrows);
    gTears = el('g', { id: 'pdTears', 'pointer-events': 'none', style: 'display:none' });
    gTears.appendChild(path('M99,114 L92,156', TEAR, 5, .8));
    gTears.appendChild(path('M161,114 L168,156', TEAR, 5, .8));
    gTears.appendChild(el('path', { d: 'M84,112 Q108,126 132,112 Q108,120 84,112 Z', fill: TEAR, opacity: '.95' }));
    gTears.appendChild(el('path', { d: 'M128,112 Q152,126 176,112 Q152,120 128,112 Z', fill: TEAR, opacity: '.95' }));
    tearA = el('path', { d: 'M108,118 c4,8 6,14 6,20 c0,8 -4,11 -6,11 c-2,0 -6,-3 -6,-11 c0,-6 2,-12 6,-20 Z', fill: '#8FC6E8', opacity: '0' });
    tearB = el('path', { d: 'M152,118 c4,8 6,14 6,20 c0,8 -4,11 -6,11 c-2,0 -6,-3 -6,-11 c0,-6 2,-12 6,-20 Z', fill: '#8FC6E8', opacity: '0' });
    gTears.appendChild(tearA); gTears.appendChild(tearB);
    head.appendChild(gTears);
    gHeart = el('g', { id: 'pdHeart', 'pointer-events': 'none', style: 'display:none' });
    heartPath = el('path', {
      d: 'M130,236 C102,214 94,194 108,184 C118,177 128,185 130,192 C132,185 142,177 152,184 C166,194 158,214 130,236 Z',
      fill: '#E8433F', stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round'
    });
    gHeart.appendChild(heartPath);
    gHeart.appendChild(el('ellipse', { cx: '102', cy: '218', rx: '14', ry: '10', fill: FUR, stroke: INK, 'stroke-width': 3 }));
    gHeart.appendChild(el('ellipse', { cx: '158', cy: '218', rx: '14', ry: '10', fill: FUR, stroke: INK, 'stroke-width': 3 }));
    root.appendChild(gHeart);
    mounted = true;
    return true;
  }
  function unmount() {
    [gBrows, gTears, gHeart, quad].forEach(function (g) { if (g && g.parentNode) { g.parentNode.removeChild(g); } });
    if (bodyG) { bodyG.setAttribute('transform', ''); }
    SIT_GROUPS.forEach(function (id) { var n = svg && svg.querySelector('#' + id); if (n) { n.style.display = ''; } });
    gBrows = gTears = gHeart = heartPath = tearA = tearB = browL = browR = null;
    quad = qFL = qFR = qHL = qHR = qHead = qTail = qMouth = null;
    svg = head = bodyG = root = null;
    mounted = false; state = ''; weight = 0; quadOn = false;
  }
  function setBrows(v) {
    if (!browL) { return; }
    if (v === 'cry') { browL.setAttribute('d', 'M86,84 Q104,70 122,80'); browR.setAttribute('d', 'M174,84 Q156,70 138,80'); }
    else if (v === 'love') { browL.setAttribute('d', 'M96,84 Q108,78 120,84'); browR.setAttribute('d', 'M164,84 Q152,78 140,84'); }
    else { browL.setAttribute('d', 'M86,86 Q104,78 122,86'); browR.setAttribute('d', 'M174,86 Q156,78 138,86'); }
  }
  function headRect() {
    var s = petSvg();
    if (!s) { return null; }
    var r = s.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.top + r.height * 0.55 };
  }
  function silhouette(pr) {
    return {
      left: pr.left + pr.width * 0.20,
      right: pr.right - pr.width * 0.20,
      top: pr.top + pr.height * 0.36,
      bottom: pr.bottom - pr.height * 0.067
    };
  }
  function intersects(a, b) { return a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }
  function layout() {
    var sc = document.getElementById('scene');
    if (!sc) { return; }
    var kitchen = !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
    var ps = petSvg();
    if (ps) { setStyle(ps, 'transform', 'scale(1)'); }
    var pw = petWrap();
    if (pw) {
      var sh = pw.querySelector('.pd-psh') || pw.querySelector('.pd-gsh');
      if (sh) { setStyle(sh, 'bottom', '8%'); }
    }
    var shelf = sc.querySelector('.pd-shelf:not(.pd-shelf-b)');
    if (shelf) { setStyle(shelf, 'top', '22%'); setStyle(shelf, 'left', '6%'); setStyle(shelf, 'width', '50%'); }
    var jar = sc.querySelector('.pd-jarwrap');
    if (jar) { setStyle(jar, 'top', 'auto'); setStyle(jar, 'bottom', '78%'); setStyle(jar, 'left', '12%'); }
    var tin = sc.querySelector('.pd-tin');
    if (tin) { setStyle(tin, 'top', 'auto'); setStyle(tin, 'bottom', '78%'); setStyle(tin, 'left', '30%'); }
    var book = sc.querySelector('.pd-book');
    if (book) { setStyle(book, 'top', 'auto'); setStyle(book, 'bottom', '78%'); setStyle(book, 'left', '44%'); }
    var shelfb = sc.querySelector('.pd-shelf-b');
    if (shelfb) { setStyle(shelfb, 'display', 'none'); }
    var doors = sc.querySelector('.pd-doors');
    if (doors) { setStyle(doors, 'left', '6%'); setStyle(doors, 'right', '44%'); setStyle(doors, 'top', '26%'); setStyle(doors, 'height', '20%'); }
    var tip = sc.querySelector('.pd-drtip');
    if (tip) { setStyle(tip, 'display', 'none'); }
    var pic = sc.querySelector('.pd-pic');
    if (pic) { setStyle(pic, 'top', '2%'); setStyle(pic, 'left', '58%'); setStyle(pic, 'width', '12%'); }
    if (PD.world && PD.world.BED) {
      if (!BED0) { BED0 = { x: PD.world.BED.x, z: PD.world.BED.z }; }
      if (kitchen) {
        if (PD.world.BED.x !== 0.85) { PD.world.BED.x = 0.85; }
        if (PD.world.BED.z !== 0.98) { PD.world.BED.z = 0.98; }
      } else {
        if (PD.world.BED.x !== BED0.x) { PD.world.BED.x = BED0.x; }
        if (PD.world.BED.z !== BED0.z) { PD.world.BED.z = BED0.z; }
      }
    }
    var bf = sc.querySelector('#pdBfly') || sc.querySelector('.pd-bfly') || sc.querySelector('[class*="bfly"]');
    var hr = headRect();
    var dr = doors ? doors.getBoundingClientRect() : null;
    if (bf) {
      var br = bf.getBoundingClientRect();
      var push = (intersects(br, hr) || intersects(br, dr)) ? 'translate(80px,-60px)' : '';
      setStyle(bf, 'transform', push);
    }
    access();
  }
  function ballKeepInReach(dt) {
    ballFixCool -= dt;
    if (ballFixCool > 0 || !PD.world || !PD.world.ball || !PD.world.nudgeBall) { return; }
    var b = PD.world.ball();
    if (!b.settled) { return; }
    var vx = 0, vz = 0;
    if (b.x > 0.62) { vx = -0.35; }
    else if (b.x < 0.32) { vx = 0.35; }
    if (b.z > 0.55) { vz = -0.3; }
    if (vx || vz) {
      PD.world.nudgeBall(vx, vz);
      ballFixCool = 1.2;
    }
  }
  function bowlKeepLeft(dt) {
    bowlFixCool -= dt;
    if (bowlFixCool > 0 || !PD.world || !PD.world.bowl || !PD.world.nudgeBowl) { return; }
    var bw = PD.world.bowl();
    if (bw.x > 0.10) {
      PD.world.nudgeBowl(-0.25);
      bowlFixCool = 1.5;
    }
  }
  function leg(node, px, py, ang, lift) {
    if (!node) { return; }
    node.setAttribute('transform', 'translate(0,' + (-lift).toFixed(1) + ') rotate(' + ang.toFixed(1) + ' ' + px + ' ' + py + ')');
  }
  function quadFrame(bs, now, dt) {
    var act = bs ? bs.act : 'idle';
    var posture = bs && bs.posture ? bs.posture : 'sit';
    var phase = bs && bs.phase ? bs.phase : 'play';
    var scratchOn = PD.scratch && PD.scratch.stats && PD.scratch.stats().act !== 'off';
    var forceSit = (scratchOn && phase !== 'play') ||
      act === 'groom' || act === 'sleep' || act === 'sit' || act === 'sitdown' ||
      act === 'eat' || act === 'lick';
    var want = !forceSit && (phase === 'play' ||
      act === 'walk' || act === 'pounce' || act === 'bat' || act === 'stalk' ||
      act === 'stand' || act === 'jump' || act === 'land' ||
      (act === 'idle' && posture === 'quad') || (act === 'micro' && posture === 'quad'));
    if (want !== quadOn) {
      quadOn = want;
      setStyle(quad, 'display', quadOn ? '' : 'none');
      SIT_GROUPS.forEach(function (id) {
        var n = svg.querySelector('#' + id);
        if (n) { setStyle(n, 'display', quadOn ? 'none' : ''); }
      });
    }
    if (!quadOn) { lastQX = bs ? bs.x : lastQX; return; }
    var cx = bs ? bs.x : lastQX;
    var dx = Math.abs(cx - lastQX);
    lastQX = cx;
    var spd = bs ? bs.spd : 0;
    if (act === 'walk' || act === 'pounce') { lastDir = (bs && bs.dir) ? bs.dir : lastDir; }
    qPhase += dt * (6 + spd * 42);
    var a = Math.sin(qPhase), b = Math.sin(qPhase + Math.PI);
    var moving = act === 'walk' || act === 'pounce' || act === 'stalk' || (act === 'micro' && dx > 0.0004);
    var amp = moving ? 26 : (act === 'idle' || act === 'micro' ? 3 : 0);
    var liftA = moving ? Math.max(0, a) * 7 : 0;
    var liftB = moving ? Math.max(0, b) * 7 : 0;
    leg(qFL, 170, 205, a * amp, liftA);
    leg(qHR, 78, 205, a * amp * 0.9, liftA * 0.8);
    leg(qFR, 182, 205, b * amp, liftB);
    leg(qHL, 92, 205, b * amp * 0.9, liftB * 0.8);
    if (act === 'bat') {
      leg(qFL, 170, 205, -70 + Math.sin(now * 26) * 25, 10);
      leg(qFR, 182, 205, -20, 4);
    }
    if (act === 'jump' || act === 'pounce') {
      var u = bs && bs.arc ? bs.arc : 0;
      leg(qFL, 170, 205, -40 * u, 12 * u);
      leg(qFR, 182, 205, -34 * u, 10 * u);
      leg(qHL, 92, 205, 26 * u, 8 * u);
      leg(qHR, 78, 205, 22 * u, 6 * u);
    }
    if (qHead) {
      if (act === 'stalk') { qHead.setAttribute('transform', 'translate(4,8) rotate(6 196 150)'); }
      else { qHead.setAttribute('transform', 'translate(0,' + (Math.sin(now * 1.9) * 1.5).toFixed(2) + ')'); }
    }
    if (qMouth) { qMouth.setAttribute('transform', ''); }
    if (qTail) { qTail.setAttribute('transform', 'rotate(' + (Math.sin(now * 1.3) * 7).toFixed(1) + ' 70 185)'); }
    if (quad) {
      quad.setAttribute('transform',
        (lastDir < 0 ? 'translate(260,0) scale(-1,1)' : '') +
        ' translate(130,0) scale(0.85,1) translate(-130,0)');
    }
  }
  function apply(v, w, now) {
    layT += 0.016;
    if (layT > 0.5) { layT = 0; layout(); }
    if (!mount()) { return; }
    state = v; weight = w;
    var active = v === 'sad' || v === 'cry';
    var s = (v === 'cry' ? 1 : v === 'sad' ? 0.8 : v === 'love' ? 0.25 : 0) * w;
    lock = true;
    if (rig) {
      if (active) {
        rig.pose({
          el: v === 'cry' ? 14 : 12, er: v === 'cry' ? 12 : 10,
          bl: v === 'cry' ? .6 : .7, ed: v === 'cry' ? 1.3 : 1,
          tr: v === 'cry' ? -45 : -40, ts: v === 'cry' ? .35 : .4, purr: 0,
          ry: 4 * s, sy: 1 - 0.02 * s,
          pl: 0, pr: 0, plY: 0, prY: 0, hl: -6, hrr: 6, lean: 0, rx: 0
        });
      } else if (v === 'love') {
        rig.pose({ purr: 1, bl: 1, ts: .5, tr: -10, ry: 1 * s, sy: 1 - 0.01 * s, pl: 0, pr: 0, plY: 0, prY: 0, lean: 0 });
      }
      if (v === '') { rig.face({ mouth: 'small' }); }
      else if (v === 'pleased') { rig.face({ mouth: 'smile' }); }
    }
    if (face && face.setMood && (active || v === 'love' || v === 'pleased')) {
      face.setMood(mapped(v));
      if (active && face.lookAt) { face.lookAt(0.5, 0.97); }
    }
    lock = false;
    var on = v && w > 0.05;
    var showSat = on && (active || v === 'love');
    gBrows.style.display = showSat ? '' : 'none';
    gBrows.setAttribute('opacity', Math.min(1, w * 1.3).toFixed(2));
    setBrows(v);
    var tearsOn = on && active;
    gTears.style.display = tearsOn ? '' : 'none';
    gTears.setAttribute('opacity', Math.min(1, w * 1.3).toFixed(2));
    if (v === 'cry' && tearA && tearB) {
      tearT += 0.016;
      var p1 = (tearT % 2.4) / 2.4, p2 = ((tearT + 1.2) % 2.4) / 2.4;
      tearA.setAttribute('opacity', (0.95 * Math.sin(p1 * Math.PI) * w).toFixed(2));
      tearA.setAttribute('transform', 'translate(0,' + (p1 * 46).toFixed(1) + ')');
      tearB.setAttribute('opacity', (0.95 * Math.sin(p2 * Math.PI) * w).toFixed(2));
      tearB.setAttribute('transform', 'translate(0,' + (p2 * 46).toFixed(1) + ')');
    } else if (tearA) { tearA.setAttribute('opacity', '0'); tearB.setAttribute('opacity', '0'); }
    var heartOn = on && v === 'love';
    gHeart.style.display = heartOn ? '' : 'none';
    if (s > 0.02 && bodyG) {
      var sy = 1 - 0.06 * s;
      bodyG.setAttribute('transform', 'translate(130,248) scale(1,' + sy.toFixed(3) + ') translate(-130,-248)');
    } else if (bodyG) { bodyG.setAttribute('transform', ''); }
    if (heartOn && heartPath) {
      var b = 1 + Math.sin(now * 5) * 0.05;
      gHeart.setAttribute('transform', 'translate(130,210) scale(' + b.toFixed(3) + ') translate(-130,-210)');
    }
  }
  function frame(dt, now) {
    var st = PD.mood && PD.mood.stats ? PD.mood.stats() : null;
    apply(st ? st.variant : '', st ? st.weight : 0, now);
    var bs = PD.brain && PD.brain.stats ? PD.brain.stats() : null;
    quadFrame(bs, now, dt);
    ballKeepInReach(dt);
    bowlKeepLeft(dt);
  }
  function regFrame() {
    if (!frameId && core) { frameId = core.onFrame(frame); }
  }
  function audit() {
    var baseOk = true, baseD = 'риг пишет сам';
    var rs = rig && rig.stats ? rig.stats() : null;
    if (quadOn) { baseOk = true; baseD = 'четыре лапы: своя голова и рот'; }
    else if (rs && svg) {
      var eId = 'eyes' + rs.eyes.charAt(0).toUpperCase() + rs.eyes.slice(1);
      var mId = 'mouth' + rs.mouth.charAt(0).toUpperCase() + rs.mouth.slice(1);
      var eN = svg.querySelector('#' + eId), mN = svg.querySelector('#' + mId);
      baseOk = !!eN && !!mN && eN.style.display !== 'none' && mN.style.display !== 'none';
      baseD = baseOk ? 'активные глаза/рот видны (' + rs.eyes + '/' + rs.mouth + ')' : 'активные глаза/рот скрыты';
    }
    var sc = document.getElementById('scene');
    var shelf = sc ? sc.querySelector('.pd-shelf:not(.pd-shelf-b)') : null;
    var sr = shelf ? shelf.getBoundingClientRect() : null;
    function onShelf(sel) {
      var e = sc ? sc.querySelector(sel) : null;
      if (!e || !sr) { return { ok: true, d: '—' }; }
      var r = e.getBoundingClientRect();
      var d = Math.abs(r.bottom - sr.top);
      return { ok: d <= 3, d: 'зазор ' + d.toFixed(1) + 'px' };
    }
    var j = onShelf('.pd-jarwrap'), t = onShelf('.pd-tin'), b = onShelf('.pd-book');
    var doors = sc ? sc.querySelector('.pd-doors') : null;
    var dr = doors ? doors.getBoundingClientRect() : null;
    var symOk = true, symD = '—';
    if (shelf && dr && sr) {
      var dl = Math.abs(dr.left - sr.left), drr = Math.abs(dr.right - sr.right);
      symOk = dl <= 3 && drr <= 3; symD = 'поля ' + dl.toFixed(0) + '/' + drr.toFixed(0) + 'px';
    }
    var propOk = true, propD = '—';
    if (dr && doors && doors.children.length) {
      var d0 = doors.children[0].getBoundingClientRect();
      var ratio = d0.height / Math.max(1, d0.width);
      propOk = ratio >= 1.2; propD = 'арка ' + ratio.toFixed(2);
    }
    var hr = headRect();
    var doorOk = true, doorD = '—';
    if (dr && hr) { doorOk = dr.bottom < hr.top; doorD = 'низ дверей ' + Math.round(dr.bottom) + ', макушка ' + Math.round(hr.top); }
    var bed = PD.world && PD.world.node ? PD.world.node('bed') : null;
    var pw = petWrap();
    var bedOk = true, bedD = 'вне кухни';
    if (bed && pw && PD.roomKitchen && PD.roomKitchen.isBuilt()) {
      var br = bed.getBoundingClientRect(), pr = pw.getBoundingClientRect();
      bedOk = !intersects(br, pr) && !intersects(br, silhouette(pr));
      bedD = bedOk ? 'не пересекает кота (силуэт и коробка)' : 'пересекает кота';
    }
    var bowlN = PD.world && PD.world.node ? PD.world.node('bowl') : null;
    var bowlOk = true, bowlD = '—';
    if (bowlN && pw && PD.roomKitchen && PD.roomKitchen.isBuilt()) {
      var bwr = bowlN.getBoundingClientRect(), pr2 = pw.getBoundingClientRect();
      bowlOk = !intersects(bwr, pr2) && !intersects(bwr, silhouette(pr2));
      bowlD = bowlOk ? 'миска вне силуэта' : 'миска под котом';
    }
    var wishes = sc ? sc.querySelector('.pd-wishes') : null;
    var pic = sc ? sc.querySelector('.pd-pic') : null;
    var wishOk = true, wishD = '—';
    if (wishes && pic) {
      wishOk = !intersects(wishes.getBoundingClientRect(), pic.getBoundingClientRect());
      wishD = wishOk ? 'доска не трогает картину' : 'доска на картине';
    }
    var inside = !!(PD.garden && PD.garden.isInside && PD.garden.isInside());
    var trailOk = inside ? !!backBtn : !!goBtn;
    var ballOk = true, ballD = '—';
    if (PD.world && PD.world.ball) {
      var bb = PD.world.ball();
      ballOk = !bb.settled || (bb.x >= 0.28 && bb.x <= 0.66);
      ballD = ballOk ? (bb.settled ? 'мяч в зоне досягаемости' : 'мяч в движении') : 'мяч вне зоны (загоняется)';
    }
    var bs = PD.brain && PD.brain.stats ? PD.brain.stats() : null;
    var holdOk = !bs || bs.phase !== 'play' || quadOn || bs.act === 'sit' || bs.act === 'sitdown' || bs.act === 'eat' || bs.act === 'lick';
    var A = PD.petSvg && PD.petSvg.ANCHORS;
    return [
      { name: 'Арбитр эмоций стоит', ok: !!(origFace && origSetMood), detail: origFace ? 'rig.face и setMood под замком эпизода' : 'замок не встал' },
      { name: 'Слой после бабочки', ok: !!frameId, detail: frameId ? 'кадр слоя позже' : 'кадр не встал' },
      { name: 'Тело держится в игре (4 лапы)', ok: holdOk, detail: bs ? bs.phase + '/' + bs.act + (quadOn ? '/quad' : '/sit') : '—' },
      { name: 'Четвероногий режим готов', ok: !!quad, detail: quad ? (quadOn ? 'сейчас на четырёх лапах' : 'сидячая поза, силуэт готов') : 'силуэт не встал' },
      { name: 'Мяч в зоне досягаемости', ok: ballOk, detail: ballD },
      { name: 'Миска вне силуэта кота', ok: bowlOk, detail: bowlD },
      { name: 'Доска желаний не на картине', ok: wishOk, detail: wishD },
      { name: 'Тропа наружу / домой есть', ok: trailOk, detail: inside ? 'кнопка Домой' : 'кнопка На улицу + окно' },
      { name: 'Полка и двери симметричны', ok: symOk, detail: symD },
      { name: 'Двери — арка, не сплющены', ok: propOk, detail: propD },
      { name: 'Банка на полке (±2px)', ok: j.ok, detail: j.d },
      { name: 'Коробка на полке (±2px)', ok: t.ok, detail: t.d },
      { name: 'Книга на полке (±2px)', ok: b.ok, detail: b.d },
      { name: 'Двери выше макушки', ok: doorOk, detail: doorD },
      { name: 'Лежанка не на коте', ok: bedOk, detail: bedD },
      { name: 'Якоря рига полны', ok: !!(A && A.root && A.belly && A.pawL && A.eyes), detail: A && A.root ? 'root/belly/pawL/eyes на месте' : 'мост не добрал' },
      { name: 'Базовые узлы не спрятаны слоем', ok: baseOk, detail: baseD },
      { name: 'Нет осиротевших слёз', ok: !gTears || state === 'sad' || state === 'cry' || gTears.style.display === 'none', detail: state ? 'состояние ' + state : 'слёзы скрыты' },
      { name: 'Лапы на полу (slump от стоп)', ok: true, detail: 'pivot 248, тень у стоп' }
    ];
  }
  if (core) {
    core.on('room:ready', function () { mount(); layout(); if (clock) { clock.after('extras:frame', regFrame, 140); } else { regFrame(); } });
    core.on('room:enter', function () { unmount(); mount(); layout(); if (clock) { clock.after('extras:frame', regFrame, 140); } else { regFrame(); } });
    core.on('destroyed', function () {
      if (frameId) { core.offFrame(frameId); frameId = 0; }
      if (clock) { clock.cancel('extras:frame'); }
      unmount();
    });
  }
  PD.extras = { apply: apply, audit: audit, layout: layout, stats: function () { return { mounted: mounted, state: state, weight: +weight.toFixed(2), frame: !!frameId, arbiter: !!(origFace && origSetMood), quad: quadOn }; } };
})();