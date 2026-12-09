/* ============================================================
   Пушистый Друг · pd_ui.js
   Оболочка: сюжет и выбор питомца. При первом запуске история,
   потом выбор друга, и только потом домик. При возврате — сразу
   домик. Комнату не переписывает: берёт и отдаёт её публичными
   вызовами. Стоит последним скриптом.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, state = PD.state, save = PD.save, clock = PD.clock;

  var SEEN = 'pdhw:intro';
  var storyEl = null, pickEl = null, homeEl = null;
  var panel = 0, built = false, binds = [];

  var STORY = [
    {
      title: 'Дождь и коробка',
      text: 'У двери стояла мокрая коробка. В ней кто-то тихо пищал.',
      art: '<rect x="0" y="0" width="220" height="150" rx="14" fill="#CFE0EE"/>' +
        '<g stroke="#8FB6D6" stroke-width="2.4" stroke-linecap="round" opacity=".8">' +
        '<path d="M28,10 L20,34"/><path d="M62,4 L54,30"/><path d="M104,14 L96,38"/>' +
        '<path d="M148,6 L140,32"/><path d="M188,16 L180,40"/><path d="M44,44 L36,66"/>' +
        '<path d="M126,48 L118,70"/><path d="M172,52 L164,74"/></g>' +
        '<rect x="0" y="112" width="220" height="38" fill="#B9A88C"/>' +
        '<path d="M62,112 L62,74 L158,74 L158,112 Z" fill="#D9B98C" stroke="#5A4632" stroke-width="3.5"/>' +
        '<path d="M62,74 L84,60 L180,60 L158,74 Z" fill="#E7C79A" stroke="#5A4632" stroke-width="3.5"/>' +
        '<path d="M158,74 L180,60 L180,98 L158,112 Z" fill="#C9A578" stroke="#5A4632" stroke-width="3.5"/>' +
        '<ellipse cx="110" cy="92" rx="24" ry="16" fill="#F2A65A" stroke="#5A4632" stroke-width="3"/>' +
        '<circle cx="102" cy="88" r="3" fill="#5A4632"/><circle cx="118" cy="88" r="3" fill="#5A4632"/>' +
        '<path d="M104,96 Q110,101 116,96" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>'
    },
    {
      title: 'Дверь открылась',
      text: 'Ты открыл дверь — и в дом вошёл тёплый рыжий комочек.',
      art: '<rect x="0" y="0" width="220" height="150" rx="14" fill="#FFF6E9"/>' +
        '<path d="M30,150 L30,26 Q30,16 40,16 L120,16 Q130,16 130,26 L130,150 Z" fill="#E7C79A" stroke="#5A4632" stroke-width="3.5"/>' +
        '<path d="M130,16 L186,34 L186,132 L130,150 Z" fill="#FFD98E" stroke="#5A4632" stroke-width="3.5"/>' +
        '<circle cx="176" cy="86" r="5" fill="#D97E3B" stroke="#5A4632" stroke-width="2.5"/>' +
        '<path d="M130,150 L186,132 L214,150 Z" fill="#FFE9C9" opacity=".9"/>' +
        '<ellipse cx="104" cy="128" rx="26" ry="20" fill="#F2A65A" stroke="#5A4632" stroke-width="3"/>' +
        '<path d="M86,112 L80,94 L98,104 Z" fill="#F2A65A" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M122,112 L128,94 L110,104 Z" fill="#F2A65A" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
        '<circle cx="96" cy="124" r="3.2" fill="#5A4632"/><circle cx="112" cy="124" r="3.2" fill="#5A4632"/>' +
        '<path d="M100,132 Q104,136 108,132" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>'
    },
    {
      title: 'Первая миска',
      text: 'Он поел, умылся и посмотрел на тебя. Так он выбрал тебя.',
      art: '<rect x="0" y="0" width="220" height="150" rx="14" fill="#FFF1DC"/>' +
        '<rect x="0" y="106" width="220" height="44" fill="#EFDFC6"/>' +
        '<path d="M0,106 L220,106" stroke="#5A4632" stroke-width="3"/>' +
        '<ellipse cx="110" cy="96" rx="34" ry="26" fill="#F2A65A" stroke="#5A4632" stroke-width="3.5"/>' +
        '<ellipse cx="110" cy="104" rx="18" ry="13" fill="#FFE4BF"/>' +
        '<path d="M84,78 L78,58 L98,70 Z" fill="#F2A65A" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M136,78 L142,58 L122,70 Z" fill="#F2A65A" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M96,90 Q102,84 108,90" fill="none" stroke="#5A4632" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M112,90 Q118,84 124,90" fill="none" stroke="#5A4632" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M104,100 Q110,106 116,100" fill="none" stroke="#5A4632" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M158,120 L196,120 L192,138 L162,138 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="3"/>' +
        '<ellipse cx="177" cy="120" rx="19" ry="6" fill="#C98A5B" stroke="#5A4632" stroke-width="2.5"/>' +
        '<path d="M40,60 q6,-8 12,0 q6,8 12,0" fill="none" stroke="#FFB88A" stroke-width="3" stroke-linecap="round"/>'
    },
    {
      title: 'Домик чудес',
      text: 'Тут четыре комнаты, поляна за окном, клубок и бабочка. Он остаётся.',
      art: '<rect x="0" y="0" width="220" height="150" rx="14" fill="#FFFBF2"/>' +
        '<rect x="128" y="18" width="74" height="62" rx="10" fill="#BFD9F2" stroke="#5A4632" stroke-width="3.5"/>' +
        '<circle cx="150" cy="36" r="9" fill="#FFD98E"/>' +
        '<path d="M128,66 L202,66 L202,80 L128,80 Z" fill="#8FC98A"/>' +
        '<g fill="#FF4FA3"><circle cx="142" cy="72" r="3"/><circle cx="164" cy="74" r="3"/><circle cx="188" cy="71" r="3"/></g>' +
        '<rect x="0" y="106" width="220" height="44" fill="#EFDFC6"/>' +
        '<path d="M0,106 L220,106" stroke="#5A4632" stroke-width="3"/>' +
        '<g stroke="#5A4632" stroke-width="3" fill="#F7E2C4">' +
        '<path d="M16,104 L16,66 Q16,56 30,56 Q44,56 44,66 L44,104 Z"/>' +
        '<path d="M54,104 L54,66 Q54,56 68,56 Q82,56 82,66 L82,104 Z"/></g>' +
        '<ellipse cx="112" cy="112" rx="22" ry="17" fill="#F2A65A" stroke="#5A4632" stroke-width="3"/>' +
        '<circle cx="105" cy="108" r="2.8" fill="#5A4632"/><circle cx="119" cy="108" r="2.8" fill="#5A4632"/>' +
        '<circle cx="176" cy="118" r="13" fill="#FFB88A" stroke="#5A4632" stroke-width="3"/>' +
        '<path d="M46,34 c-6,-10 -18,-8 -16,0 c2,7 12,8 16,3 c4,5 14,4 16,-3 c2,-8 -10,-10 -16,0 Z" fill="#FF4FA3" stroke="#5A4632" stroke-width="2.4"/>'
    }
  ];

  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} }
    binds.length = 0;
  }
  function seen() { try { return localStorage.getItem(SEEN) === '1'; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(SEEN, '1'); } catch (e) {} }

  function css() {
    if (document.getElementById('pd-ui-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-ui-css';
    s.textContent = [
      '.pd-ui{background:linear-gradient(180deg,#FFFBF3,#FFF1DC);border:3px solid #5A4632;border-radius:26px;',
      'padding:18px 16px 16px;box-shadow:0 16px 38px rgba(90,70,50,.18),inset 0 2px 0 #fff;position:relative;overflow:hidden}',
      '.pd-ui:before{content:"";position:absolute;left:-20%;top:-40%;width:80%;height:120%;pointer-events:none;',
      'background:radial-gradient(circle,rgba(255,217,142,.35),rgba(255,217,142,0) 62%)}',
      '.pd-art{width:100%;max-width:300px;margin:0 auto 12px;display:block;border-radius:16px;',
      'border:3px solid #5A4632;box-shadow:0 8px 0 rgba(90,70,50,.12);background:#FFF6E9;position:relative}',
      '.pd-art svg{display:block;width:100%;height:auto}',
      '.pd-st{font:900 clamp(19px,5vw,25px)/1.2 "Trebuchet MS",Segoe UI,sans-serif;color:#5A4632;text-align:center;margin-bottom:7px;position:relative}',
      '.pd-sx{font:700 clamp(13px,3.6vw,16px)/1.5 "Trebuchet MS",Segoe UI,sans-serif;color:#8A7256;text-align:center;',
      'max-width:380px;margin:0 auto 14px;position:relative}',
      '.pd-dots{display:flex;gap:7px;justify-content:center;margin-bottom:13px;position:relative}',
      '.pd-dots i{width:9px;height:9px;border-radius:50%;background:#E7D2B6;display:block;transition:.28s}',
      '.pd-dots i.on{background:linear-gradient(180deg,#F7A855,#D97E3B);transform:scale(1.25)}',
      '.pd-row{display:flex;gap:9px;align-items:center;justify-content:center;flex-wrap:wrap;position:relative}',
      '.pd-go{min-height:48px;padding:12px 26px;border:none;border-radius:16px;cursor:pointer;color:#fff;',
      'font:900 15px "Trebuchet MS",Segoe UI,sans-serif;background:linear-gradient(180deg,#F7A855,#F2A65A);',
      'box-shadow:0 4px 0 #D97E3B;transition:transform .12s}',
      '.pd-go:active{transform:translateY(3px);box-shadow:0 1px 0 #D97E3B}',
      '.pd-skip{min-height:44px;padding:10px 16px;border:2px solid #E7D2B6;border-radius:14px;background:rgba(255,255,255,.9);',
      'color:#8A7256;font:900 12px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-skip:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-cards{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-bottom:14px;position:relative}',
      '.pd-card{width:min(200px,44vw);border:3px solid #5A4632;border-radius:20px;background:linear-gradient(180deg,#FFFBF3,#FFF1DC);',
      'padding:12px 10px 10px;cursor:pointer;box-shadow:0 6px 0 rgba(90,70,50,.14);transition:transform .16s,box-shadow .2s;position:relative}',
      '.pd-card:hover{transform:translateY(-4px)}',
      '.pd-card.sel{box-shadow:0 0 0 4px rgba(242,166,90,.45),0 6px 0 rgba(90,70,50,.14)}',
      '.pd-card svg{display:block;width:100%;height:auto;overflow:visible}',
      '.pd-card b{display:block;text-align:center;font:900 15px "Trebuchet MS",sans-serif;color:#5A4632;margin-top:6px}',
      '.pd-card s{display:block;text-align:center;text-decoration:none;font:700 11px/1.4 "Trebuchet MS",sans-serif;color:#8A7256;margin-top:3px}',
      '.pd-card.lock{cursor:default;filter:grayscale(.75) opacity(.72)}',
      '.pd-card.lock:hover{transform:none}',
      '.pd-card.lock em{position:absolute;top:8px;right:8px;font:900 9px/1 "Trebuchet MS",sans-serif;font-style:normal;',
      'background:#E7D2B6;color:#6B5540;padding:4px 7px;border-radius:99px}',
      '.pd-breathe{animation:pdbre 3.6s ease-in-out infinite;transform-origin:50% 92%}',
      '@keyframes pdbre{0%,100%{transform:scale(1,1)}50%{transform:scale(1.008,1.014)}}',
      '.pd-fade{animation:pduif .42s ease both}',
      '@keyframes pduif{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
      '@media(prefers-reduced-motion:reduce){.pd-breathe,.pd-fade{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function screens() {
    storyEl = document.getElementById('scStory');
    pickEl = document.getElementById('scPick');
    homeEl = document.getElementById('scHome');
    return !!(storyEl && pickEl && homeEl);
  }
  function show(which) {
    [['story', storyEl], ['pick', pickEl], ['home', homeEl]].forEach(function (p) {
      if (p[1]) { p[1].classList.toggle('on', p[0] === which); }
    });
    var b = document.getElementById('boot');
    if (b && b.parentNode) { b.parentNode.removeChild(b); }
  }

  function renderStory() {
    var p = STORY[panel];
    var dots = '';
    for (var i = 0; i < STORY.length; i++) { dots += '<i class="' + (i === panel ? 'on' : '') + '"></i>'; }
    storyEl.innerHTML =
      '<div class="pd-ui pd-fade">' +
      '<div class="pd-art"><svg viewBox="0 0 220 150" aria-hidden="true">' + p.art + '</svg></div>' +
      '<div class="pd-dots">' + dots + '</div>' +
      '<h2 class="pd-st">' + p.title + '</h2>' +
      '<p class="pd-sx">' + p.text + '</p>' +
      '<div class="pd-row">' +
      '<button class="pd-go" id="pdNext" type="button">' + (panel < STORY.length - 1 ? 'Дальше' : 'Выбрать друга') + '</button>' +
      '<button class="pd-skip" id="pdSkip" type="button">Пропустить</button>' +
      '</div></div>';
    offAll();
    on(storyEl.querySelector('#pdNext'), 'click', function () {
      if (panel < STORY.length - 1) { panel++; renderStory(); } else { renderPick(); }
    });
    on(storyEl.querySelector('#pdSkip'), 'click', renderPick);
    show('story');
    var nb = storyEl.querySelector('#pdNext');
    if (nb) { nb.focus({ preventScroll: true }); }
  }

  function catSvg(id, cls) {
    if (!PD.petSvg) { return ''; }
    return '<svg class="' + (cls || '') + '" viewBox="' + PD.petSvg.VIEWBOX + '" aria-hidden="true">' +
      PD.petSvg.markup(id) + '</svg>';
  }

  function renderPick() {
    offAll();
    pickEl.innerHTML =
      '<div class="pd-ui pd-fade">' +
      '<h2 class="pd-st">Кто будет жить в домике?</h2>' +
      '<p class="pd-sx">Рыжик уже здесь и ждёт тебя. Дружок придёт позже — его домик ещё строят.</p>' +
      '<div class="pd-cards">' +
      '<div class="pd-card sel" id="pdRyzhik" role="button" tabindex="0" aria-label="Выбрать Рыжика">' +
      catSvg('ryzhik', 'pd-breathe') + '<b>Рыжик</b><s>рыжий, тёплый, любит клубок</s></div>' +
      '<div class="pd-card lock" aria-disabled="true"><em>скоро</em>' +
      '<svg viewBox="0 0 260 270" aria-hidden="true"><g fill="#C9B79C" stroke="#8A7256" stroke-width="3.5">' +
      '<path d="M130,118 C168,118 194,152 194,192 C194,230 166,248 130,248 C94,248 66,230 66,192 C66,152 92,118 130,118 Z"/>' +
      '<ellipse cx="130" cy="110" rx="58" ry="56"/>' +
      '<path d="M78,86 Q60,32 110,56 Q95,64 88,88 Z"/><path d="M182,86 Q200,32 150,56 Q165,64 172,88 Z"/></g></svg>' +
      '<b>Дружок</b><s>серый, спокойный, скоро приедет</s></div>' +
      '</div>' +
      '<div class="pd-row"><button class="pd-go" id="pdStart" type="button">Позвать Рыжика</button>' +
      '<button class="pd-skip" id="pdBack" type="button">Назад к истории</button></div></div>';
    on(pickEl.querySelector('#pdRyzhik'), 'click', function () { choose('ryzhik'); });
    on(pickEl.querySelector('#pdRyzhik'), 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose('ryzhik'); }
    });
    on(pickEl.querySelector('#pdStart'), 'click', function () { choose('ryzhik'); });
    on(pickEl.querySelector('#pdBack'), 'click', function () { panel = 0; renderStory(); });
    show('pick');
    var sb = pickEl.querySelector('#pdStart');
    if (sb) { sb.focus({ preventScroll: true }); }
  }

  function choose(id) {
    if (state) { state.setPet(id); }
    mark();
    if (save) { save.write(); }
    offAll();
    show('home');
    var el = document.getElementById('scene');
    if (PD.roomKitchen && el) {
      if (PD.roomKitchen.isBuilt()) { PD.roomKitchen.destroy(); }
      PD.roomKitchen.attach(el);
    }
    if (core) { core.emit('ui:done', { pet: id }); }
  }

  function goHome() {
    offAll();
    show('home');
    var el = document.getElementById('scene');
    if (PD.roomKitchen && el && !PD.roomKitchen.isBuilt()) { PD.roomKitchen.attach(el); }
  }

  function decide() {
    if (!screens() || built) { return; }
    built = true;
    css();
    var returning = seen();
    if (save) {
      var d = save.read();
      if (d && (d.cares > 0 || d.flowers > 0)) { returning = true; }
    }
    if (returning) { goHome(); return; }
    if (PD.roomKitchen && PD.roomKitchen.isBuilt()) { PD.roomKitchen.destroy(); }
    panel = 0;
    renderStory();
  }

  if (core) {
    core.ready(function () { if (clock) { clock.after('ui:decide', decide, 20); } else { decide(); } });
    core.on('destroyed', function () { offAll(); if (clock) { clock.cancel('ui:decide'); } });
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', decide, { once: true });
  } else { decide(); }

  PD.ui = {
    showStory: function () { built = true; css(); screens(); panel = 0; renderStory(); },
    showPick: function () { built = true; css(); screens(); renderPick(); },
    showHome: goHome,
    replay: function () { try { localStorage.removeItem(SEEN); } catch (e) {} PD.ui.showStory(); },
    stats: function () { return { seen: seen(), panel: panel, built: built }; }
  };
})();