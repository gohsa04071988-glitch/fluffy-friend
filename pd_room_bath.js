/* ============================================================
   Пушистый Друг · pd_room_bath.js
   Ванная с лотком. Пена появляется ТОЛЬКО в точке касания губки
   и только на этапе мыла; нигде больше не мылится. Душ льёт только
   когда включён тапом на этапе смывания и стоит над котом. Лоток:
   кот гребёт и сыплет наполнитель на пол; появляется веник с
   совком — убирает игрок тапом или кот сам через паузу. Губка
   смывает и общую грязь кота. Кота ведёт сама ванная.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face,
      fx = PD.particles, state = PD.state;

  var host = null, n = {}, inBath = false, frameId = 0;
  var clean = 1, stage = 'soap', foam = 0, dry = 0, water = 0;
  var dirt = [], drops = [], scatter = [], sponge = { held: false }, scrubT = 0, shakeT = 0;
  var quiet = false, lastSay = '', showerX = 0, binds = [];
  var tray = { act: 'idle', t: 0 }, sweep = { act: 'off', t: 0, auto: 0 }, autoTray = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var KEY = 'pdhw:clean';

  var SAY = {
    soap: ['Води губкой по мне…', 'Щекотно! Ещё…', 'М-м, пузыри!'],
    rinse: ['Нажми на душ — смоем пену', 'Душ! Давай водичку'],
    dry: ['Вытри меня полотенцем', 'Полотенце! Я мокрый'],
    done: ['Чистый! Муррр…', 'Ух, хорошо! Пойдём играть?'],
    tray: ['Мне приспичило…', 'Я в лоток, секунду…'],
    dig: ['Гребу-гребу…', 'Ой, рассыпал!'],
    trayDone: ['Готово! Закопал.', 'Уф, легко стало!'],
    sweep: ['Подмету сам!', 'Веник! Я помогу'],
    sweepDone: ['Чисто! Муррр.', 'Убрал всё до крошки'],
    trayNo: ['Сейчас не хочу в лоток', 'Потом, ладно?']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8); return v; }
  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function say(t, h) {
    if (!n.bub) { return; }
    lastSay = t; n.bub.textContent = t; n.bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (n.bub) { n.bub.classList.remove('on'); } }, (h || 2.8) * 1000); }
  }
  function load() { try { var v = parseFloat(localStorage.getItem(KEY)); if (isFinite(v)) { clean = clamp(v, 0, 1); } } catch (e) {} }
  function store() { try { localStorage.setItem(KEY, clean.toFixed(3)); } catch (e) {} }

  function css() {
    if (document.getElementById('pd-bath-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-bath-css';
    s.textContent = [
      '.pd-bath{position:relative;width:100%;height:clamp(400px,66vh,500px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#F4FBF7,#E8F5EE 58%,#DCEEE6);',
      'box-shadow:0 16px 38px rgba(70,90,80,.18),inset 0 2px 0 #fff;touch-action:none;user-select:none}',
      '.pd-tiles{position:absolute;left:0;right:0;top:0;height:70%;',
      'background:repeating-linear-gradient(0deg,rgba(143,183,158,.22) 0 1px,transparent 1px 34px),',
      'repeating-linear-gradient(90deg,rgba(143,183,158,.22) 0 1px,transparent 1px 34px)}',
      '.pd-bfloor{position:absolute;left:0;right:0;top:70%;bottom:0;background:linear-gradient(180deg,#DCEEE6,#C9E2D6);border-top:3px solid #5A4632}',
      '.pd-mirror{position:absolute;top:8%;left:6%;width:18%;aspect-ratio:.85/1;background:linear-gradient(150deg,#EAF7FF,#CFE6F7);',
      'border:5px solid #FFB88A;border-radius:14px;overflow:hidden;z-index:2}',
      '.pd-mirror:after{content:"";position:absolute;left:-20%;top:-10%;width:60%;height:130%;background:rgba(255,255,255,.5);transform:rotate(18deg)}',
      '.pd-bwin{position:absolute;top:7%;right:6%;width:24%;max-width:108px;aspect-ratio:1.1/1;background:linear-gradient(180deg,#CFE6F7,#BFD9F2);',
      'border:6px solid #fff;border-radius:14px;box-shadow:0 0 0 3px #5A4632;overflow:hidden;z-index:2}',
      '.pd-bwin i{position:absolute;left:0;right:0;bottom:0;height:30%;background:#8FC98A;display:block}',
      '.pd-bwin u{position:absolute;top:14%;left:16%;width:26%;aspect-ratio:1;border-radius:50%;background:#FFD98E;display:block}',
      '.pd-tub{position:absolute;left:56%;bottom:8%;transform:translateX(-50%);width:min(280px,66%);z-index:4}',
      '.pd-bpet{position:absolute;left:56%;bottom:17%;width:clamp(120px,38%,168px);transform:translateX(-50%);z-index:5;cursor:pointer}',
      '.pd-bpet svg{display:block;width:100%;overflow:visible}',
      '.pd-spot{position:absolute;border-radius:50%;background:rgba(150,110,70,.72);border:1.5px solid rgba(90,70,50,.5);pointer-events:none;z-index:6}',
      '.pd-foam{position:absolute;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff,#EAF6FF 70%,#D6ECF7);',
      'border:1.5px solid rgba(120,160,180,.5);pointer-events:none;z-index:7}',
      '.pd-drop{position:absolute;width:3px;border-radius:2px;pointer-events:none;z-index:8;',
      'background:linear-gradient(180deg,rgba(190,225,245,.95),rgba(150,200,230,.45))}',
      '.pd-litter{position:absolute;width:7px;height:5px;border-radius:2px;background:#C9B79C;border:1px solid #8A7256;pointer-events:none;z-index:6}',
      '.pd-item{position:absolute;display:grid;place-items:center;width:84px;height:84px;cursor:pointer;touch-action:none;z-index:9}',
      '.pd-sponge{width:56px;height:38px;background:linear-gradient(180deg,#FFE9A8,#FFD98E);border:3px solid #5A4632;border-radius:12px}',
      '.pd-shower{width:54px;height:58px;position:relative;transition:transform .5s cubic-bezier(.3,1.2,.4,1)}',
      '.pd-shower i{position:absolute;top:0;left:17px;width:20px;height:26px;background:#CDE8D5;border:3px solid #5A4632;border-radius:6px 6px 0 0;display:block}',
      '.pd-shower u{position:absolute;top:24px;left:4px;width:46px;height:14px;background:#BFD9F2;border:3px solid #5A4632;border-radius:0 0 14px 14px;display:block}',
      '.pd-towel{width:46px;height:60px;background:linear-gradient(180deg,#FFD3DC,#F2B6C4);border:3px solid #5A4632;border-radius:6px 6px 12px 12px;position:relative}',
      '.pd-towel:after{content:"";position:absolute;left:5px;right:5px;top:14px;height:5px;background:#FFF6E9;border-radius:3px;opacity:.85}',
      '.pd-broom{width:40px;height:74px;position:relative}',
      '.pd-broom i{position:absolute;left:17px;top:0;width:6px;height:46px;background:#D2A972;border:2px solid #5A4632;border-radius:3px;display:block}',
      '.pd-broom u{position:absolute;left:4px;top:44px;width:32px;height:26px;background:#FFD98E;border:2.5px solid #5A4632;border-radius:4px 4px 10px 10px;display:block}',
      '.pd-scoop{width:40px;height:34px;position:relative}',
      '.pd-scoop i{position:absolute;left:2px;top:8px;width:26px;height:20px;background:#CDE8D5;border:2.5px solid #5A4632;border-radius:4px 4px 8px 8px;display:block}',
      '.pd-scoop u{position:absolute;left:26px;top:12px;width:14px;height:5px;background:#D2A972;border:2px solid #5A4632;border-radius:3px;display:block}',
      '.pd-tray{position:absolute;left:4%;bottom:9%;width:104px;height:64px;cursor:pointer;z-index:6}',
      '.pd-tray svg{display:block;width:100%;height:auto;overflow:visible}',
      '.pd-tray.ask{animation:pdtray 1.5s ease-in-out infinite;border-radius:14px}',
      '@keyframes pdtray{0%,100%{box-shadow:0 0 0 0 rgba(53,198,232,.7)}55%{box-shadow:0 0 0 12px rgba(53,198,232,0)}}',
      '.pd-hint{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);z-index:410;padding:6px 13px;border-radius:99px;',
      'background:rgba(255,255,255,.94);border:2px solid #CDE8D5;font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#5A4632;white-space:nowrap}',
      '.pd-ask{animation:pdbask 1.5s ease-in-out infinite;border-radius:20px}',
      '@keyframes pdbask{0%,100%{box-shadow:0 0 0 0 rgba(143,201,138,.8)}55%{box-shadow:0 0 0 15px rgba(143,201,138,0)}}'
    ].join('');
    document.head.appendChild(s);
  }

  function tubSvg() {
    return '<svg viewBox="0 0 300 130" width="100%" style="display:block;overflow:visible">' +
      '<ellipse cx="150" cy="120" rx="132" ry="10" fill="rgba(70,90,80,.18)"/>' +
      '<path d="M14,44 C14,104 60,118 150,118 C240,118 286,104 286,44 L286,34 L14,34 Z" fill="#EAF6FF" stroke="#5A4632" stroke-width="3.5"/>' +
      '<ellipse cx="150" cy="36" rx="136" ry="26" fill="#FFF" stroke="#5A4632" stroke-width="3.5"/>' +
      '<ellipse cx="150" cy="39" rx="116" ry="19" fill="#CFE6F7" stroke="#5A4632" stroke-width="2.5"/>' +
      '<ellipse cx="150" cy="41" rx="104" ry="14" fill="#BFD9F2" opacity=".8"/>' +
      '<path d="M30,32 C70,18 230,18 270,32" fill="none" stroke="#FFF" stroke-width="3" opacity=".7" stroke-linecap="round"/></svg>';
  }
  function traySvg() {
    return '<svg viewBox="0 0 104 64">' +
      '<ellipse cx="52" cy="58" rx="46" ry="6" fill="rgba(70,90,80,.18)"/>' +
      '<path d="M6,26 L98,26 L92,54 L12,54 Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<ellipse cx="52" cy="26" rx="46" ry="10" fill="#DCEEE6" stroke="#5A4632" stroke-width="3.2"/>' +
      '<ellipse cx="52" cy="27" rx="38" ry="7" fill="#E7D2B6"/>' +
      '<g fill="#C9B79C"><circle cx="34" cy="26" r="2.4"/><circle cx="46" cy="29" r="2.2"/><circle cx="60" cy="26" r="2.4"/><circle cx="72" cy="29" r="2.2"/><circle cx="52" cy="24" r="2"/></g>' +
      '<path d="M84,20 L96,10 L100,14 L90,24 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  }

  function markup() {
    return [
      '<div class="pd-tiles"></div><div class="pd-bfloor"></div>',
      '<div class="pd-mirror"></div><div class="pd-bwin"><u></u><i></i></div>',
      '<div class="pd-tub">' + tubSvg() + '</div>',
      '<div class="pd-tray" id="pdTray" role="button" tabindex="0" aria-label="Лоток">' + traySvg() + '</div>',
      '<div class="pd-bpet" id="pdBPet" role="button" tabindex="0" aria-label="Рыжик в ванне"><svg id="pdBCat" aria-hidden="true"></svg></div>',
      '<div class="pd-item" id="pdSponge" role="button" tabindex="0" aria-label="Губка" style="left:12%;top:60%"><div class="pd-sponge"></div></div>',
      '<div class="pd-item" id="pdShower" role="button" tabindex="0" aria-label="Душ" style="right:5%;top:26%"><div class="pd-shower"><i></i><u></u></div></div>',
      '<div class="pd-item" id="pdTowel" role="button" tabindex="0" aria-label="Полотенце" style="left:3%;top:36%"><div class="pd-towel"></div></div>',
      '<div class="pd-item" id="pdBroom" role="button" tabindex="0" aria-label="Веник" style="left:20%;bottom:8%;display:none"><div class="pd-broom"><i></i><u></u></div></div>',
      '<div class="pd-item" id="pdScoop" aria-hidden="true" style="left:27%;bottom:8%;display:none;cursor:default"><div class="pd-scoop"><i></i><u></u></div></div>',
      '<div class="pd-bub" id="pdBBub" role="status" aria-live="polite"></div>',
      '<div class="pd-hint" id="pdHint">Води губкой по Рыжику</div>'
    ].join('');
  }

  function spots() {
    dirt = [];
    for (var i = 0; i < 6; i++) {
      var e = document.createElement('div');
      e.className = 'pd-spot';
      var sz = rnd(9, 15);
      e.style.width = sz + 'px'; e.style.height = sz * 0.8 + 'px';
      e.style.left = rnd(18, 72) + '%'; e.style.top = rnd(30, 76) + '%';
      n.pet.appendChild(e);
      dirt.push({ el: e, v: rnd(0.7, 1) });
    }
  }
  function paintDirt() {
    for (var i = 0; i < dirt.length; i++) {
      dirt[i].el.style.opacity = dirt[i].v.toFixed(2);
      dirt[i].el.style.transform = 'scale(' + (0.5 + dirt[i].v * 0.5).toFixed(2) + ')';
    }
  }
  /* пена ТОЛЬКО в точке касания губки и только на этапе мыла */
  function addFoam(lx, ly) {
    if (!n.pet || reduced || stage !== 'soap') { return; }
    var e = document.createElement('div');
    e.className = 'pd-foam';
    var sz = rnd(9, 17);
    e.style.width = sz + 'px'; e.style.height = sz + 'px';
    e.style.left = clamp(lx * 100 + rnd(-3, 3), 4, 88) + '%';
    e.style.top = clamp(ly * 100 + rnd(-3, 3), 8, 84) + '%';
    n.pet.appendChild(e);
    n.foam.push(e);
    while (n.foam.length > 18) { var o = n.foam.shift(); if (o.parentNode) { o.parentNode.removeChild(o); } }
  }
  function clearFoam(r) {
    var kill = Math.ceil(n.foam.length * r);
    for (var i = 0; i < kill; i++) { var e = n.foam.shift(); if (e && e.parentNode) { e.parentNode.removeChild(e); } }
    foam = clamp(foam - r, 0, 1);
  }
  function hint(t) { if (n.hint) { n.hint.textContent = t; } }

  function setStage(s) {
    stage = s;
    n.sponge.classList.toggle('pd-ask', s === 'soap');
    n.shower.classList.toggle('pd-ask', s === 'rinse');
    n.towel.classList.toggle('pd-ask', s === 'dry');
    if (s === 'soap') { hint('Води губкой по Рыжику'); say(pick(SAY.soap), 2.8); }
    if (s === 'rinse') { hint('Нажми на душ — смоем пену'); say(pick(SAY.rinse), 2.8); }
    if (s === 'dry') { hint('Нажми на полотенце'); say(pick(SAY.dry), 2.8); }
    if (s === 'done') {
      hint('Чистый! Возвращаемся…'); say(pick(SAY.done), 2.6);
      if (face) { face.setMood('happy', 3); }
      if (fx) { fx.burstAt(n.pet, 'heart', 5); }
      clean = 1; store();
      if (PD.care) { PD.care.clean(0.6); }
      if (state) { state.care(); state.add('fun', 10); }
      if (clock) { clock.after('bath:back', leave, 3400); }
    }
  }

  function scrub(px, py) {
    if (stage !== 'soap' || !n.pet) { return; }
    var r = n.pet.getBoundingClientRect();
    if (px < r.left - 24 || px > r.right + 24 || py < r.top - 24 || py > r.bottom + 24) { return; }
    var lx = (px - r.left) / r.width, ly = (py - r.top) / r.height, hit = false;
    for (var i = 0; i < dirt.length; i++) {
      var d = dirt[i];
      var dx = parseFloat(d.el.style.left) / 100 - lx, dy = parseFloat(d.el.style.top) / 100 - ly;
      if (Math.sqrt(dx * dx + dy * dy) < 0.24 && d.v > 0) { d.v = Math.max(0, d.v - 0.055); hit = true; }
    }
    paintDirt();
    scrubT++;
    if (scrubT % 3 === 0) { addFoam(lx, ly); foam = clamp(foam + 0.05, 0, 1); }
    if (hit) {
      if (face) { face.setMood('content', 1.2); }
      if (PD.care) { PD.care.clean(0.012); }
    }
    if (rig) { rig.pose({ ry: Math.sin(scrubT * 0.6) * 2, lean: Math.sin(scrubT * 0.4) * 2 }); }
    if (dirt.reduce(function (a, d) { return a + d.v; }, 0) < 0.12) { setStage('rinse'); }
  }

  function aimShower() {
    if (!n.shower || !n.pet || !host) { return; }
    var h = host.getBoundingClientRect(), p = n.pet.getBoundingClientRect();
    showerX = (p.left - h.left + p.width / 2) / h.width;
    n.shower.style.left = (showerX * 100) + '%';
    n.shower.style.right = 'auto';
    n.shower.style.marginLeft = '-42px';
    n.shower.style.top = '14%';
  }
  function parkShower() {
    if (!n.shower) { return; }
    n.shower.style.left = 'auto'; n.shower.style.right = '5%';
    n.shower.style.marginLeft = '0'; n.shower.style.top = '26%';
    showerX = 0;
  }
  function catUnderShower() {
    if (!n.pet || !host || !showerX) { return false; }
    var h = host.getBoundingClientRect(), p = n.pet.getBoundingClientRect();
    var cx = (p.left - h.left + p.width / 2) / h.width;
    return Math.abs(cx - showerX) < 0.1;
  }
  function spawnDrop() {
    if (!host || reduced) { return; }
    var h = host.getBoundingClientRect(), p = n.pet.getBoundingClientRect();
    var cx = (p.left - h.left + p.width / 2) / h.width;
    var e = document.createElement('div');
    e.className = 'pd-drop';
    e.style.height = rnd(11, 20) + 'px';
    e.style.left = ((cx + rnd(-0.055, 0.055)) * 100) + '%';
    e.style.top = '20%';
    host.appendChild(e);
    drops.push({ el: e, y: 0.20, v: rnd(0.9, 1.35), end: (p.top - h.top + p.height * 0.30) / h.height });
  }
  function stepDrops(dt) {
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i];
      d.y += d.v * dt;
      if (d.y >= d.end) {
        if (d.el.parentNode) { d.el.parentNode.removeChild(d.el); }
        drops.splice(i, 1);
        if (fx && Math.random() < 0.25) { fx.burstAt(n.pet, 'dust', 1); }
        continue;
      }
      d.el.style.top = (d.y * 100).toFixed(2) + '%';
    }
  }
  function dryUp() {
    dry = clamp(dry + 0.34, 0, 1);
    shakeT = 0.7;
    if (fx) { fx.burstAt(n.pet, 'dust', 6); }
    if (face) { face.setMood('happy', 1.4); }
    if (dry >= 1) { setStage('done'); } else { hint('Ещё разок полотенцем'); }
  }

  /* ---------- лоток: гребёт, сыплет, потом уборка ---------- */
  function goTray() {
    tray.act = 'walk'; tray.t = 0;
    say(pick(SAY.tray), 2.4);
    if (face) { face.setMood('curious', 2); }
  }
  function spill() {
    if (!host) { return; }
    for (var i = 0; i < 9; i++) {
      var e = document.createElement('div');
      e.className = 'pd-litter';
      e.style.left = rnd(6, 30) + '%';
      e.style.bottom = rnd(6, 13) + '%';
      e.style.transform = 'rotate(' + rnd(-40, 40) + 'deg)';
      host.appendChild(e);
      scatter.push(e);
    }
    n.broom.style.display = 'grid';
    n.scoop.style.display = 'grid';
    sweep.auto = 7;
    say(pick(SAY.dig), 2.2);
  }
  function doSweep(byCat) {
    if (sweep.act !== 'off' || !scatter.length) { return; }
    sweep.act = 'sweep'; sweep.t = 0;
    say(byCat ? pick(SAY.sweep) : 'Веник! Убираем…', 2.2);
  }
  function stepSweep(dt, now) {
    if (sweep.act === 'off') {
      if (scatter.length && sweep.auto > 0) {
        sweep.auto -= dt;
        if (sweep.auto <= 0) { doSweep(true); }
      }
      return;
    }
    sweep.t += dt;
    var p = clamp(sweep.t / 1.6, 0, 1);
    if (n.broom) {
      n.broom.style.left = (20 + p * 14) + '%';
      n.broom.style.transform = 'rotate(' + Math.sin(now * 16) * 14 + 'deg)';
    }
    for (var i = scatter.length - 1; i >= 0; i--) {
      var e = scatter[i];
      var lx = parseFloat(e.style.left);
      if (lx < 20 + p * 16) {
        e.style.opacity = Math.max(0, 1 - p * 1.4).toFixed(2);
        if (p > 0.85) { if (e.parentNode) { e.parentNode.removeChild(e); } scatter.splice(i, 1); }
      }
    }
    if (rig && tray.act === 'idle') { rig.pose({ ry: 6, pl: -30 + Math.sin(now * 16) * 12, plY: -4, pr: 8, hy: 4 }); }
    if (p >= 1) {
      sweep.act = 'off';
      for (var j = 0; j < scatter.length; j++) { if (scatter[j].parentNode) { scatter[j].parentNode.removeChild(scatter[j]); } }
      scatter = [];
      n.broom.style.display = 'none';
      n.scoop.style.display = 'none';
      n.broom.style.left = '20%';
      n.broom.style.transform = 'none';
      say(pick(SAY.sweepDone), 2.2);
      if (face) { face.setMood('happy', 2); }
      if (fx) { fx.burstAt(n.tray, 'star', 3); }
      if (state) { state.care(); }
    }
  }
  function stepTray(dt, now) {
    var t = tray;
    t.t += dt;
    var px = parseFloat(n.pet.style.left) || 56;
    if (t.act === 'walk') {
      var target = 14;
      var d = target - px;
      if (Math.abs(d) < 1.5) { t.act = 'dig'; t.t = 0; }
      else {
        px += Math.sign(d) * Math.min(26 * dt, Math.abs(d));
        n.pet.style.left = px + '%';
        if (rig) {
          var ph = now * 14;
          rig.pose({ ry: -Math.abs(Math.sin(ph)) * 4, lean: Math.sign(d) * 3, pl: Math.sin(ph) * 22, pr: Math.sin(ph + Math.PI) * 22, hl: Math.sin(ph + Math.PI) * 24, hrr: Math.sin(ph) * 24 });
        }
      }
    } else if (t.act === 'dig') {
      if (rig) { rig.pose({ ry: 8, pl: -34 + Math.sin(now * 18) * 16, plY: -8, pr: 8, hy: 6 }); }
      if (fx && Math.random() < dt * 8) { fx.burstAt(n.tray, 'dust', 1); }
      if (t.t > 1.2) { t.act = 'sit'; t.t = 0; spill(); }
    } else if (t.act === 'sit') {
      if (rig) { rig.pose({ ry: 10, sy: 0.9, sx: 1.06, pl: -14, pr: 14, plY: 6, prY: 6, hy: 2, tr: -20 }); }
      if (face) { face.setMood('content', 0.5); }
      if (t.t > 2.2) { t.act = 'cover'; t.t = 0; }
    } else if (t.act === 'cover') {
      if (rig) { rig.pose({ ry: 6, pl: -34 + Math.sin(now * 15) * 12, plY: -4, pr: 10, hy: 5 }); }
      if (fx && Math.random() < dt * 6) { fx.burstAt(n.tray, 'dust', 1); }
      if (t.t > 1.0) {
        t.act = 'idle';
        if (PD.care) { PD.care.useToilet(); }
        if (state) { state.care(); }
        say(pick(SAY.trayDone), 2.4);
        if (face) { face.setMood('happy', 2); }
        n.tray.classList.remove('ask');
      }
    }
  }

  function step(dt, now) {
    if (!inBath) { return; }
    if (tray.act !== 'idle') { stepTray(dt, now); }
    stepSweep(dt, now);
    /* душ льёт только включённый и только над котом */
    if (stage === 'rinse' && water > 0 && catUnderShower()) {
      if (Math.random() < dt * 30) { spawnDrop(); }
      if (foam > 0) { clearFoam(0.05); }
      if (face) { face.setMood('happy', 0.6); }
      if (foam <= 0.02 && n.foam.length === 0) {
        water = 0; parkShower(); setStage('dry');
      }
    }
    stepDrops(dt);
    if (shakeT > 0) {
      shakeT -= dt;
      if (rig) { rig.pose({ rx: Math.sin(now * 34) * 7, sx: 1 + Math.sin(now * 30) * 0.03 }); }
      if (shakeT <= 0 && rig) { rig.pose({ rx: 0, sx: 1 }); }
    } else if (rig && tray.act === 'idle' && sweep.act === 'off') { rig.pose({ ry: Math.sin(now * 1.5) * 1.6 }); }
    if (face && !sponge.held && tray.act === 'idle') { face.lookAt(showerX || 0.5, 0.2); }
    var urgent = PD.care && PD.care.get().toilet > 0.6;
    n.tray.classList.toggle('ask', urgent && tray.act === 'idle');
    if (urgent && tray.act === 'idle' && !autoTray) { autoTray = true; goTray(); }
    if (!urgent) { autoTray = false; }
  }

  function bindSponge() {
    var el = n.sponge;
    function move(e) {
      if (!sponge.held) { return; }
      var h = host.getBoundingClientRect();
      var x = clamp((e.clientX - h.left) / h.width, 0.04, 0.94);
      var y = clamp((e.clientY - h.top) / h.height, 0.10, 0.92);
      el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%';
      el.style.transform = 'translate(-50%,-50%)';
      if (face) { face.lookAt(x, y); }
      scrub(e.clientX, e.clientY);
    }
    on(el, 'pointerdown', function (e) { e.stopPropagation(); sponge.held = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} move(e); });
    on(el, 'pointermove', move);
    on(el, 'pointerup', function () { sponge.held = false; });
    on(el, 'pointercancel', function () { sponge.held = false; });
    on(el, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        var r = n.pet.getBoundingClientRect();
        scrub(r.left + r.width * rnd(0.25, 0.75), r.top + r.height * rnd(0.3, 0.75));
      }
    });
  }

  function enter() {
    var el = document.getElementById('scene');
    if (!el || inBath) { return; }
    if (PD.roomKitchen) { PD.roomKitchen.destroy(); }
    host = el; css();
    host.classList.remove('pd-room', 'night', 'pd-play', 'pd-bed');
    host.classList.add('pd-bath');
    host.innerHTML = markup();
    n = { pet: host.querySelector('#pdBPet'), cat: host.querySelector('#pdBCat'),
          sponge: host.querySelector('#pdSponge'), shower: host.querySelector('#pdShower'),
          towel: host.querySelector('#pdTowel'), tray: host.querySelector('#pdTray'),
          broom: host.querySelector('#pdBroom'), scoop: host.querySelector('#pdScoop'),
          bub: host.querySelector('#pdBBub'), hint: host.querySelector('#pdHint'), foam: [] };
    inBath = true; foam = 0; dry = 0; water = 0; scrubT = 0; drops = []; scatter = []; showerX = 0;
    tray.act = 'idle'; tray.t = 0; autoTray = false; sweep.act = 'off'; sweep.auto = 0;
    if (fx) { fx.attach(host); }
    if (rig) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); rig.setMotion(reduced ? 0 : (quiet ? 0.35 : 1)); rig.pose({ sy: 0.94, ry: 6 }); }
    spots(); paintDirt(); bindSponge();
    on(n.shower, 'pointerdown', function (e) {
      e.stopPropagation();
      if (stage === 'rinse') { aimShower(); water = 0.01; say('Водичка! Муррр', 1.8); }
      else if (stage === 'soap') { say('Сначала губкой, потом водичка', 2.4); }
    });
    on(n.towel, 'pointerdown', function (e) {
      e.stopPropagation();
      if (stage === 'dry') { dryUp(); } else if (stage === 'done') { leave(); }
      else { say('Я ещё мокрый… сначала душ', 2.4); }
    });
    on(n.broom, 'pointerdown', function (e) { e.stopPropagation(); doSweep(false); });
    on(n.tray, 'pointerdown', function (e) {
      e.stopPropagation();
      if (tray.act !== 'idle') { return; }
      if (PD.care && PD.care.get().toilet > 0.2) { goTray(); }
      else { say(pick(SAY.trayNo), 2.2); }
    });
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (stage === 'done') { leave(); return; }
      if (scatter.length && sweep.act === 'off') { doSweep(true); return; }
      if (face) { face.setMood('content', 1.6); }
      say(pick(['Муррр… щекотно', 'Хи-хи, пузыри!', 'Мне нравится!']), 2);
    });
    if (!frameId) { frameId = core.onFrame(step); }
    setStage('soap');
    core.emit('room:enter', { room: 'bath' });
  }

  function leave() {
    if (!inBath) { return; }
    if (clock) { ['say', 'bath:back'].forEach(clock.cancel); }
    for (var i = 0; i < drops.length; i++) { if (drops[i].el.parentNode) { drops[i].el.parentNode.removeChild(drops[i].el); } }
    for (var j = 0; j < scatter.length; j++) { if (scatter[j].parentNode) { scatter[j].parentNode.removeChild(scatter[j]); } }
    drops = []; scatter = [];
    if (frameId) { core.offFrame(frameId); frameId = 0; }
    offAll();
    if (rig) { rig.detach(); }
    if (fx) { fx.destroy(); }
    inBath = false;
    var el = host;
    host.classList.remove('pd-bath');
    host.innerHTML = '';
    n = {}; host = null;
    if (PD.roomKitchen) { PD.roomKitchen.attach(el); }
    core.emit('room:enter', { room: 'kitchen' });
  }

  function watch(dt) {
    if (inBath) { return; }
    clean = clamp(clean - dt * 0.0015, 0, 1);
  }
  load();
  if (core) {
    core.onFrame(watch);
    core.on('care', function () { clean = clamp(clean - 0.03, 0, 1); store(); });
    core.on('destroyed', function () { if (inBath) { leave(); } store(); });
  }

  PD.roomBath = {
    enter: enter, leave: leave, setQuiet: function (v) { quiet = !!v; },
    isInside: function () { return inBath; },
    stats: function () { return { clean: +clean.toFixed(2), stage: stage, foam: +foam.toFixed(2), dry: +dry.toFixed(2), tray: tray.act, scatter: scatter.length, sweep: sweep.act }; }
  };
})();