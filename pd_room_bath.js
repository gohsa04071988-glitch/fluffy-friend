/* ============================================================
   Пушистый Друг · pd_room_bath.js
   Ванная. Душ подъезжает над котом, вода льётся из лейки прямо
   на него, пена стекает. Губка водится пальцем, полотенце сушит.
   Раньше струи падали мимо — теперь лейка встаёт над головой.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face,
      fx = PD.particles, state = PD.state;

  var host = null, n = {}, inBath = false, watchId = 0, frameId = 0;
  var clean = 1, pending = false, stage = 'soap', foam = 0, dry = 0, water = 0;
  var dirt = [], drops = [], sponge = { held: false }, scrubT = 0, shakeT = 0;
  var quiet = false, lastSay = '', showerX = 0, binds = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var KEY = 'pdhw:clean';

  var SAY = {
    ask: ['Кажется, я испачкался… пойдём мыться?', 'Лапы в пыли… в ванную?', 'Помоем меня?'],
    soap: ['Води губкой по мне…', 'Щекотно! Ещё…', 'М-м, пузыри!'],
    rinse: ['Нажми на душ — смоем пену', 'Душ! Давай водичку'],
    dry: ['Вытри меня полотенцем', 'Полотенце! Я мокрый'],
    done: ['Чистый! Муррр…', 'Ух, хорошо! Пойдём играть?']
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
      '.pd-tub{position:absolute;left:50%;bottom:8%;transform:translateX(-50%);width:min(300px,74%);z-index:4}',
      '.pd-bpet{position:absolute;left:50%;bottom:17%;width:clamp(120px,38%,168px);transform:translateX(-50%);z-index:5;cursor:pointer}',
      '.pd-bpet svg{display:block;width:100%;overflow:visible}',
      '.pd-spot{position:absolute;border-radius:50%;background:rgba(150,110,70,.72);border:1.5px solid rgba(90,70,50,.5);pointer-events:none;z-index:6}',
      '.pd-foam{position:absolute;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff,#EAF6FF 70%,#D6ECF7);',
      'border:1.5px solid rgba(120,160,180,.5);pointer-events:none;z-index:7}',
      '.pd-drop{position:absolute;width:3px;border-radius:2px;pointer-events:none;z-index:8;',
      'background:linear-gradient(180deg,rgba(190,225,245,.95),rgba(150,200,230,.45))}',
      '.pd-item{position:absolute;display:grid;place-items:center;width:84px;height:84px;cursor:pointer;touch-action:none;z-index:9}',
      '.pd-sponge{width:56px;height:38px;background:linear-gradient(180deg,#FFE9A8,#FFD98E);border:3px solid #5A4632;border-radius:12px;position:relative}',
      '.pd-shower{width:54px;height:58px;position:relative;transition:transform .5s cubic-bezier(.3,1.2,.4,1)}',
      '.pd-shower i{position:absolute;top:0;left:17px;width:20px;height:26px;background:#CDE8D5;border:3px solid #5A4632;border-radius:6px 6px 0 0;display:block}',
      '.pd-shower u{position:absolute;top:24px;left:4px;width:46px;height:14px;background:#BFD9F2;border:3px solid #5A4632;border-radius:0 0 14px 14px;display:block}',
      '.pd-towel{width:46px;height:60px;background:linear-gradient(180deg,#FFD3DC,#F2B6C4);border:3px solid #5A4632;border-radius:6px 6px 12px 12px;position:relative}',
      '.pd-towel:after{content:"";position:absolute;left:5px;right:5px;top:14px;height:5px;background:#FFF6E9;border-radius:3px;opacity:.85}',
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
      '<path d="M30,32 C70,18 230,18 270,32" fill="none" stroke="#FFF" stroke-width="3" opacity=".7" stroke-linecap="round"/>' +
      '</svg>';
  }

  function markup() {
    return [
      '<div class="pd-tiles"></div><div class="pd-bfloor"></div>',
      '<div class="pd-mirror"></div><div class="pd-bwin"><u></u><i></i></div>',
      '<div class="pd-tub">' + tubSvg() + '</div>',
      '<div class="pd-bpet" id="pdBPet" role="button" tabindex="0" aria-label="Рыжик в ванне"><svg id="pdBCat" aria-hidden="true"></svg></div>',
      '<div class="pd-item" id="pdSponge" role="button" tabindex="0" aria-label="Губка" style="left:12%;top:60%"><div class="pd-sponge"></div></div>',
      '<div class="pd-item" id="pdShower" role="button" tabindex="0" aria-label="Душ" style="right:5%;top:26%"><div class="pd-shower"><i></i><u></u></div></div>',
      '<div class="pd-item" id="pdTowel" role="button" tabindex="0" aria-label="Полотенце" style="left:3%;top:36%"><div class="pd-towel"></div></div>',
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
  function addFoam() {
    if (!n.pet || reduced) { return; }
    var e = document.createElement('div');
    e.className = 'pd-foam';
    var sz = rnd(10, 22);
    e.style.width = sz + 'px'; e.style.height = sz + 'px';
    e.style.left = rnd(12, 78) + '%'; e.style.top = rnd(24, 78) + '%';
    n.pet.appendChild(e);
    n.foam.push(e);
    while (n.foam.length > 26) { var o = n.foam.shift(); if (o.parentNode) { o.parentNode.removeChild(o); } }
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
    if (scrubT % 3 === 0) { addFoam(); foam = clamp(foam + 0.05, 0, 1); }
    if (hit && face) { face.setMood('content', 1.2); }
    if (rig) { rig.pose({ ry: Math.sin(scrubT * 0.6) * 2, lean: Math.sin(scrubT * 0.4) * 2 }); }
    if (dirt.reduce(function (a, d) { return a + d.v; }, 0) < 0.12) { setStage('rinse'); }
  }

  /* лейка подъезжает над котом, струи идут из неё на него */
  function aimShower() {
    if (!n.shower || !n.pet || !host) { return; }
    var h = host.getBoundingClientRect(), p = n.pet.getBoundingClientRect();
    var want = (p.left - h.left + p.width / 2) / h.width;
    showerX = want;
    n.shower.style.left = (want * 100) + '%';
    n.shower.style.right = 'auto';
    n.shower.style.marginLeft = '-42px';
    n.shower.style.top = '14%';
  }
  function spawnDrop() {
    if (!host || reduced) { return; }
    var h = host.getBoundingClientRect(), p = n.pet.getBoundingClientRect();
    var cx = (p.left - h.left + p.width / 2) / h.width;
    var e = document.createElement('div');
    e.className = 'pd-drop';
    e.style.height = rnd(11, 20) + 'px';
    var x = cx + rnd(-0.055, 0.055);
    e.style.left = (x * 100) + '%';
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

  function step(dt, now) {
    if (!inBath) { return; }
    if (stage === 'rinse' && water > 0) {
      if (Math.random() < dt * 30) { spawnDrop(); }
      if (foam > 0) { clearFoam(0.05); }
      if (face) { face.setMood('happy', 0.6); }
      if (foam <= 0.02 && n.foam.length === 0) {
        water = 0;
        n.shower.style.left = 'auto'; n.shower.style.right = '5%'; n.shower.style.marginLeft = '0'; n.shower.style.top = '26%';
        setStage('dry');
      }
    }
    stepDrops(dt);
    if (shakeT > 0) {
      shakeT -= dt;
      if (rig) { rig.pose({ rx: Math.sin(now * 34) * 7, sx: 1 + Math.sin(now * 30) * 0.03 }); }
      if (shakeT <= 0 && rig) { rig.pose({ rx: 0, sx: 1 }); }
    } else if (rig) { rig.pose({ ry: Math.sin(now * 1.5) * 1.6 }); }
    if (face && !sponge.held) { face.lookAt(showerX || 0.5, 0.2); }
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
    pending = false;
    if (PD.roomKitchen) { PD.roomKitchen.destroy(); }
    host = el; css();
    host.classList.remove('pd-room', 'night', 'pd-play', 'pd-bed');
    host.classList.add('pd-bath');
    host.innerHTML = markup();
    n = { pet: host.querySelector('#pdBPet'), cat: host.querySelector('#pdBCat'),
          sponge: host.querySelector('#pdSponge'), shower: host.querySelector('#pdShower'),
          towel: host.querySelector('#pdTowel'), bub: host.querySelector('#pdBBub'),
          hint: host.querySelector('#pdHint'), foam: [] };
    inBath = true; foam = 0; dry = 0; water = 0; scrubT = 0; drops = []; showerX = 0;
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
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (stage === 'done') { leave(); return; }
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
    drops = [];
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
    clean = clamp(clean - dt * 0.0035, 0, 1);
    if (!pending && clean < 0.45 && PD.roomKitchen && PD.roomKitchen.isBuilt()) {
      pending = true;
      var b = document.getElementById('pdBub');
      if (b) { b.textContent = pick(SAY.ask); b.classList.add('on'); if (clock) { clock.after('say', function () { b.classList.remove('on'); }, 4200); } }
      var pet = document.getElementById('pdPet');
      if (pet) { pet.classList.add('pd-ask'); }
      if (clock) { clock.after('bath:remind', function () { pending = false; }, 22000); }
    }
  }
  function onTap(e) {
    if (!pending || inBath) { return; }
    var t = e.target;
    while (t && t !== document.body) {
      if (t.id === 'pdPet') {
        var pet = document.getElementById('pdPet');
        if (pet) { pet.classList.remove('pd-ask'); }
        if (clock) { clock.cancel('bath:remind'); }
        enter(); return;
      }
      t = t.parentNode;
    }
  }

  load();
  if (core) {
    watchId = core.onFrame(watch);
    core.listen(document, 'pointerdown', onTap);
    core.on('care', function () { clean = clamp(clean - 0.03, 0, 1); store(); });
    core.on('destroyed', function () { if (inBath) { leave(); } if (watchId) { core.offFrame(watchId); watchId = 0; } store(); });
  }

  PD.roomBath = {
    enter: enter, leave: leave, setQuiet: function (v) { quiet = !!v; },
    isInside: function () { return inBath; },
    stats: function () { return { clean: +clean.toFixed(2), stage: stage, foam: +foam.toFixed(2), dry: +dry.toFixed(2), drops: drops.length }; }
  };
})();