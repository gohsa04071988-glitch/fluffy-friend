/* ============================================================
   Пушистый Друг · pd_album.js
   Альбом наклеек. Наклейка выдаётся только за то, что правда
   случилось: забота, кормление, цветы, погода, письма Ули,
   прыжки за бабочкой, сон, отдых, все комнаты. Несобранные
   показаны силуэтом с подсказкой, чтобы было к чему идти.
   Коробка стоит на полке кухни. Лист альбома выгружается в SVG.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state;

  var KEY = 'pdhw:album';
  var box = null, host = null, ov = null, binds = [], open_ = false;
  var got = {}, counts = { care: 0, meal: 0, bfly: 0, letter: 0, sleep: 0 }, rooms = {};
  var fresh = 0, filter = 'all', sel = null, quiet = false;

  var S = [
    { id: 'first',   t: 'Первый день',      h: 'Позови Рыжика в домик',            c: '#F2A65A', g: 'paw' },
    { id: 'care10',  t: 'Заботливые руки',  h: 'Позаботься 10 раз',                c: '#FFD3DC', g: 'heart' },
    { id: 'care40',  t: 'Лучший друг',      h: 'Позаботься 40 раз',                c: '#E8768C', g: 'crown' },
    { id: 'meal5',   t: 'Повар домика',     h: 'Покорми 5 раз',                    c: '#CDE8D5', g: 'bowl' },
    { id: 'flower1', t: 'Первый цветок',    h: 'Полей бутон на поляне',            c: '#FF4FA3', g: 'flower' },
    { id: 'veranda', t: 'Веранда',          h: 'Вырасти 4 цветка',                 c: '#8FC98A', g: 'house' },
    { id: 'fluger',  t: 'Флюгер',           h: 'Вырасти 9 цветов',                 c: '#FFC61A', g: 'tower' },
    { id: 'rain',    t: 'Дождик',           h: 'Дождись дождя за окном',           c: '#35C6E8', g: 'drop' },
    { id: 'snow',    t: 'Снежинка',         h: 'Дождись снега',                    c: '#BFD9F2', g: 'snow' },
    { id: 'rainbow', t: 'Радуга',           h: 'Увидь радугу после дождя',         c: '#FF7A6B', g: 'rainbow' },
    { id: 'wind',    t: 'Ветерок',          h: 'Дождись ветра и листьев',          c: '#8FC98A', g: 'leaf' },
    { id: 'bfly5',   t: 'Охотник',          h: 'Прыгни за бабочкой 5 раз',         c: '#FF4FA3', g: 'bfly' },
    { id: 'ball',    t: 'Клубок принесён',  h: 'Дождись, когда Рыжик принесёт клубок', c: '#FFB88A', g: 'yarn' },
    { id: 'snail',   t: 'Блестяшка Ули',    h: 'Получи блестяшку от улитки',       c: '#FFC61A', g: 'star' },
    { id: 'letter3', t: 'Почтальон',        h: 'Прими 3 письма',                   c: '#CDE8D5', g: 'letter' },
    { id: 'rest',    t: 'Отдых вместе',     h: 'Подыши с Рыжиком на отдыхе',       c: '#BFD9F2', g: 'breath' },
    { id: 'sleep3',  t: 'Соня',             h: 'Уложи Рыжика спать 3 раза',        c: '#8E7BA8', g: 'moon' },
    { id: 'rooms',   t: 'Весь домик',       h: 'Побывай во всех пяти местах',      c: '#D97E3B', g: 'door' }
  ];

  function shape(g, c) {
    var st = 'stroke="#5A4632" stroke-width="2.6" stroke-linejoin="round"';
    var M = {
      paw: '<ellipse cx="20" cy="25" rx="9" ry="7.5" fill="' + c + '" ' + st + '/><circle cx="12" cy="15" r="3.4" fill="' + c + '" ' + st + '/><circle cx="18" cy="12" r="3.4" fill="' + c + '" ' + st + '/><circle cx="25" cy="13" r="3.4" fill="' + c + '" ' + st + '/><circle cx="29" cy="18" r="3.2" fill="' + c + '" ' + st + '/>',
      heart: '<path d="M20,31 C8,23 6,15 12,12 C16,10 19,13 20,15 C21,13 24,10 28,12 C34,15 32,23 20,31 Z" fill="' + c + '" ' + st + '/>',
      crown: '<path d="M8,28 L10,13 L15,19 L20,11 L25,19 L30,13 L32,28 Z" fill="' + c + '" ' + st + '/><circle cx="20" cy="24" r="2.4" fill="#FFF6E9"/>',
      bowl: '<path d="M8,18 L32,18 L29,30 L11,30 Z" fill="' + c + '" ' + st + '/><ellipse cx="20" cy="18" rx="12" ry="4" fill="#C98A5B" ' + st + '/>',
      flower: '<g ' + st + ' fill="' + c + '"><circle cx="20" cy="12" r="5"/><circle cx="28" cy="18" r="5"/><circle cx="25" cy="27" r="5"/><circle cx="15" cy="27" r="5"/><circle cx="12" cy="18" r="5"/></g><circle cx="20" cy="20" r="4.6" fill="#FFD98E" ' + st + '/>',
      house: '<path d="M9,20 L20,10 L31,20 L31,31 L9,31 Z" fill="' + c + '" ' + st + '/><rect x="17" y="23" width="7" height="8" fill="#FFF6E9" ' + st + '/>',
      tower: '<path d="M12,31 L12,17 L20,9 L28,17 L28,31 Z" fill="' + c + '" ' + st + '/><path d="M20,9 L20,4 M20,4 L26,6 L20,8" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>',
      drop: '<path d="M20,8 C26,17 29,21 29,25 C29,30 25,33 20,33 C15,33 11,30 11,25 C11,21 14,17 20,8 Z" fill="' + c + '" ' + st + '/><circle cx="16" cy="24" r="2.2" fill="#FFF6E9" opacity=".8"/>',
      snow: '<g stroke="' + c + '" stroke-width="3" stroke-linecap="round"><path d="M20,8 L20,32 M10,14 L30,26 M30,14 L10,26"/></g><circle cx="20" cy="20" r="3.4" fill="#FFF6E9" ' + st + '/>',
      rainbow: '<path d="M7,30 A13,13 0 0 1 33,30" fill="none" stroke="#FF4FA3" stroke-width="4"/><path d="M11,30 A9,9 0 0 1 29,30" fill="none" stroke="#FFC61A" stroke-width="4"/><path d="M15,30 A5,5 0 0 1 25,30" fill="none" stroke="#35C6E8" stroke-width="4"/>',
      leaf: '<path d="M11,29 C11,15 22,9 31,9 C31,20 24,29 11,29 Z" fill="' + c + '" ' + st + '/><path d="M13,27 C19,22 25,16 29,12" fill="none" stroke="#5A4632" stroke-width="2.2"/>',
      bfly: '<path d="M20,20 C13,8 4,10 6,18 C7,25 15,25 20,21 Z" fill="' + c + '" ' + st + '/><path d="M20,20 C27,8 36,10 34,18 C33,25 25,25 20,21 Z" fill="#FFC61A" ' + st + '/><ellipse cx="20" cy="21" rx="2" ry="6" fill="#5A4632"/>',
      yarn: '<circle cx="20" cy="21" r="11" fill="' + c + '" ' + st + '/><path d="M11,17 C18,22 24,25 30,19 M11,25 C18,30 25,31 31,25" fill="none" stroke="#5A4632" stroke-width="2.2"/>',
      star: '<path d="M20,7 L24,17 L34,18 L27,25 L29,34 L20,29 L11,34 L13,25 L6,18 L16,17 Z" fill="' + c + '" ' + st + '/>',
      letter: '<rect x="7" y="12" width="26" height="18" rx="3" fill="#FFF6E9" ' + st + '/><path d="M7,15 L20,24 L33,15" fill="none" stroke="#5A4632" stroke-width="2.6"/><circle cx="20" cy="27" r="3.4" fill="' + c + '" ' + st + '/>',
      breath: '<circle cx="20" cy="20" r="11" fill="' + c + '" ' + st + '/><circle cx="20" cy="20" r="5" fill="#FFF6E9" ' + st + '/><path d="M20,4 L20,8 M20,32 L20,36 M4,20 L8,20 M32,20 L36,20" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>',
      moon: '<path d="M25,7 C16,9 11,15 11,22 C11,29 17,33 24,33 C28,33 31,31 33,28 C24,28 18,22 18,15 C18,11 21,8 25,7 Z" fill="' + c + '" ' + st + '/>',
      door: '<path d="M11,32 L11,14 Q11,8 20,8 Q29,8 29,14 L29,32 Z" fill="' + c + '" ' + st + '/><circle cx="25" cy="22" r="2.2" fill="#5A4632"/>'
    };
    return M[g] || M.star;
  }

  function stickerSvg(s, size) {
    var z = size || 40;
    return '<svg viewBox="0 0 40 40" width="' + z + '" height="' + z + '">' + shape(s.g, s.c) + '</svg>';
  }

  function played() { return clock ? clock.played() : 0; }
  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function earnedCount() { var n = 0; for (var i = 0; i < S.length; i++) { if (got[S[i].id]) { n++; } } return n; }

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (d.got) { got = d.got; }
      if (d.counts) { counts = Object.assign(counts, d.counts); }
      if (d.rooms) { rooms = d.rooms; }
      if (typeof d.fresh === 'number') { fresh = d.fresh; }
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, got: got, counts: counts, rooms: rooms, fresh: fresh })); } catch (e) {}
  }

  function award(id) {
    if (got[id]) { return false; }
    var s = null;
    for (var i = 0; i < S.length; i++) { if (S[i].id === id) { s = S[i]; } }
    if (!s) { return false; }
    got[id] = Math.round(played());
    fresh++;
    save(); paintBox();
    if (open_) { render(); }
    var b = document.getElementById('pdBub') || document.getElementById('pdGBub') ||
            document.getElementById('pdPBub') || document.getElementById('pdBBub') || document.getElementById('pdBedBub');
    if (b) {
      b.textContent = 'Наклейка: ' + s.t + '!';
      b.classList.add('on');
      if (clock) { clock.after('say', function () { b.classList.remove('on'); }, 2800); }
    }
    if (PD.particles && box) { PD.particles.burstAt(box, 'star', 5); }
    if (core) { core.emit('album:sticker', { id: id, title: s.t }); }
    return true;
  }

  function css() {
    if (document.getElementById('pd-album-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-album-css';
    s.textContent = [
      '.pd-tin{position:absolute;left:19.5%;top:calc(27% - 34px);width:52px;height:34px;transform:translateX(-50%);',
      'display:flex;align-items:flex-end;justify-content:center;z-index:307;cursor:pointer;border:none;background:transparent;padding:0}',
      '.pd-tin:before{content:"";position:absolute;left:50%;top:50%;width:74px;height:56px;transform:translate(-50%,-50%);',
      'border-radius:50%;background:radial-gradient(circle,rgba(255,198,26,.5),rgba(255,198,26,0) 68%);pointer-events:none;',
      'animation:pdtg 2.9s ease-in-out infinite}',
      '@keyframes pdtg{0%,100%{opacity:.4;transform:translate(-50%,-50%) scale(.9)}50%{opacity:.95;transform:translate(-50%,-50%) scale(1.06)}}',
      '.pd-tin svg{display:block;overflow:visible;pointer-events:none;transition:transform .18s;filter:drop-shadow(0 3px 4px rgba(90,70,50,.32))}',
      '.pd-tin:hover svg{transform:translateY(-4px) rotate(3deg)}',
      '.pd-tin:focus-visible{outline:3px dashed #D97E3B;outline-offset:2px;border-radius:12px}',
      '.pd-tin em{position:absolute;top:-4px;right:-2px;min-width:19px;height:19px;border-radius:99px;',
      'background:linear-gradient(180deg,#FFC61A,#E0A32E);color:#5A4632;font:900 10px/19px "Trebuchet MS",sans-serif;',
      'font-style:normal;text-align:center;border:2px solid #FFF6E9;box-shadow:0 2px 5px rgba(90,70,50,.3)}',
      '.pd-tin s{position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;',
      'text-decoration:none;font:900 9px/1 "Trebuchet MS",sans-serif;color:#8A5A2B;background:rgba(255,246,233,.94);',
      'padding:4px 8px;border-radius:99px;border:2px solid #E7D2B6;opacity:0;transition:opacity .25s;pointer-events:none}',
      '.pd-tin:hover s,.pd-tin:focus-visible s,.pd-tin.fresh s{opacity:1}',
      '.pd-tin.fresh:before{animation-duration:1.1s}',
      '#ovAlbum{position:fixed;inset:0;z-index:846;display:none;align-items:flex-start;justify-content:center;padding:16px;',
      'background:rgba(60,44,30,.5);backdrop-filter:blur(5px);overflow:auto}',
      '#ovAlbum.on{display:flex}',
      '#ovAlbum::-webkit-scrollbar{width:12px}',
      '#ovAlbum::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '#ovAlbum::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#FFC61A,#E0A32E)}',
      '.pd-ac{width:100%;max-width:540px;background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;',
      'border-radius:22px;box-shadow:0 24px 60px rgba(40,28,16,.4);color:#5A4632;overflow:hidden;',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;max-height:92vh;display:flex;flex-direction:column}',
      '.pd-ahead{display:flex;align-items:center;gap:10px;padding:14px;border-bottom:3px solid #E7D2B6;',
      'background:linear-gradient(180deg,#FFEFC9,#FFDF9E)}',
      '.pd-ahead h2{font-size:17px;margin:0}',
      '.pd-ahead s{text-decoration:none;display:block;font:800 10.5px/1.3 inherit;color:#8A5A2B;margin-top:2px}',
      '.pd-aprog{height:9px;border-radius:99px;background:#F3E3CE;border:1.5px solid #E7D2B6;overflow:hidden;margin-top:6px}',
      '.pd-aprog i{display:block;height:100%;background:linear-gradient(90deg,#FFC61A,#F2A65A);transition:width .4s}',
      '.pd-ax{min-width:42px;min-height:42px;border:2px solid #D97E3B;border-radius:13px;background:#FFF6E9;color:#8A5A2B;font:900 15px inherit;cursor:pointer}',
      '.pd-ax:hover{border-color:#D9534F;color:#D9534F}',
      '.pd-achips{display:flex;gap:6px;padding:11px 14px 0;flex-wrap:wrap}',
      '.pd-achip{min-height:36px;padding:7px 12px;border:2px solid #E7D2B6;border-radius:99px;background:#fff;color:#8A7256;font:900 11px inherit;cursor:pointer}',
      '.pd-achip.on{background:linear-gradient(180deg,#FFC61A,#E0A32E);color:#5A4632;border-color:#D97E3B}',
      '.pd-adetail{margin:10px 14px 0;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.8);border:2px dashed #E7D2B6;',
      'display:flex;gap:10px;align-items:center;min-height:60px}',
      '.pd-adetail b{display:block;font:900 13px inherit}',
      '.pd-adetail p{margin:3px 0 0;font:700 11.5px/1.45 inherit;color:#8A7256}',
      '.pd-agrid{flex:1;overflow:auto;padding:11px 14px 4px;display:grid;grid-template-columns:repeat(4,1fr);gap:9px;align-content:start}',
      '.pd-agrid::-webkit-scrollbar{width:12px}',
      '.pd-agrid::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '.pd-agrid::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#FFC61A,#E0A32E)}',
      '.pd-agrid::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#FF4FA3,#E0A32E)}',
      '.pd-st{border:2.5px solid #5A4632;border-radius:16px;background:linear-gradient(180deg,#FFFBF3,#FFF1DC);',
      'padding:8px 4px 6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;min-height:96px;',
      'box-shadow:0 3px 0 rgba(90,70,50,.14);transition:transform .16s}',
      '.pd-st:hover{transform:translateY(-3px)}',
      '.pd-st.sel{box-shadow:0 0 0 3px rgba(255,198,26,.55),0 3px 0 rgba(90,70,50,.14)}',
      '.pd-st b{font:900 9.5px/1.25 inherit;text-align:center;color:#5A4632}',
      '.pd-st.lock{border-style:dashed;border-color:#C9B79C;background:rgba(243,227,206,.5);box-shadow:none;cursor:default}',
      '.pd-st.lock svg{filter:grayscale(1) opacity(.32)}',
      '.pd-st.lock b{color:#A08A6E}',
      '.pd-afoot{display:flex;gap:7px;padding:10px 14px 14px;border-top:2px dashed #E7D2B6;margin-top:6px;flex-wrap:wrap}',
      '.pd-ab{flex:1;min-width:120px;min-height:44px;border:none;border-radius:13px;cursor:pointer;color:#5A4632;',
      'font:900 11.5px inherit;background:linear-gradient(180deg,#FFD98E,#FFC61A);box-shadow:0 3px 0 #E0A32E}',
      '.pd-ab:active{transform:translateY(2px);box-shadow:0 1px 0 #E0A32E}',
      '@media(prefers-reduced-motion:reduce){.pd-tin:before{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function tinSvg() {
    return '<svg viewBox="0 0 46 34" width="44" height="33">' +
      '<path d="M5,12 L41,12 L38,31 L8,31 Z" fill="#FFC61A" stroke="#5A4632" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<path d="M3,8 L43,8 L43,13 L3,13 Z" fill="#FFD98E" stroke="#5A4632" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<path d="M14,4 L20,8 L26,3 L31,8" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="16" cy="21" r="4" fill="#FF4FA3" stroke="#5A4632" stroke-width="2.2"/>' +
      '<path d="M28,17 L30,21 L34,21.5 L31,24 L32,28 L28,26 L24,28 L25,24 L22,21.5 L26,21 Z" fill="#35C6E8" stroke="#5A4632" stroke-width="2"/>' +
      '</svg>';
  }

  function paintBox() {
    if (!box) { return; }
    var em = box.querySelector('em');
    if (fresh > 0) {
      if (!em) { em = document.createElement('em'); box.appendChild(em); }
      em.textContent = fresh > 99 ? '99' : String(fresh);
      box.classList.add('fresh');
    } else {
      if (em && em.parentNode) { em.parentNode.removeChild(em); }
      box.classList.remove('fresh');
    }
  }

  function mountBox() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    if (!(PD.roomKitchen && PD.roomKitchen.isBuilt())) {
      if (box && box.parentNode) { box.parentNode.removeChild(box); }
      box = null; host = null; return;
    }
    if (host !== el) { if (box && box.parentNode) { box.parentNode.removeChild(box); } box = null; host = el; }
    if (box && box.parentNode === el) { paintBox(); return; }
    css();
    box = document.createElement('button');
    box.type = 'button';
    box.className = 'pd-tin';
    box.setAttribute('aria-label', 'Открыть альбом наклеек');
    box.innerHTML = tinSvg() + '<s>Альбом</s>';
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); open(); }, false);
    el.appendChild(box);
    paintBox();
  }

  function render() {
    if (!ov) { return; }
    var n = earnedCount();
    var list = S.filter(function (s) {
      if (filter === 'got') { return !!got[s.id]; }
      if (filter === 'left') { return !got[s.id]; }
      return true;
    });
    var d = sel ? S.filter(function (s) { return s.id === sel; })[0] : null;
    ov.innerHTML =
      '<div class="pd-ac" role="dialog" aria-modal="true" aria-label="Альбом наклеек">' +
      '<div class="pd-ahead"><div style="flex:1"><h2>Альбом наклеек</h2>' +
      '<s>Собрано ' + n + ' из ' + S.length + '</s>' +
      '<div class="pd-aprog"><i style="width:' + (n / S.length * 100).toFixed(1) + '%"></i></div></div>' +
      '<button class="pd-ax" id="pdAx" type="button" aria-label="Закрыть">✕</button></div>' +
      '<div class="pd-achips">' +
      [['all', 'Все'], ['got', 'Собранные'], ['left', 'Осталось']].map(function (c) {
        return '<button class="pd-achip' + (filter === c[0] ? ' on' : '') + '" data-f="' + c[0] + '" type="button">' + c[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="pd-adetail">' + (d ?
        stickerSvg(d, 44) + '<div><b>' + d.t + '</b><p>' + (got[d.id] ? 'Получена на ' + Math.floor(got[d.id] / 60) + ' мин игры.' : d.h + '.') + '</p></div>' :
        '<div><b>Наклейки за настоящие дела</b><p>Нажми на наклейку — расскажу, как её получить. Серые силуэты ещё ждут.</p></div>') + '</div>' +
      '<div class="pd-agrid">' + list.map(function (s) {
        var has = !!got[s.id];
        return '<button class="pd-st' + (has ? '' : ' lock') + (sel === s.id ? ' sel' : '') + '" data-id="' + s.id + '" type="button"' +
          (has ? '' : ' aria-disabled="true"') + '>' + stickerSvg(s, 40) + '<b>' + (has ? s.t : '???') + '</b></button>';
      }).join('') + '</div>' +
      '<div class="pd-afoot"><button class="pd-ab" id="pdAExp" type="button">Скачать лист альбома (SVG)</button></div>' +
      '</div>';
    offAll();
    on(ov.querySelector('#pdAx'), 'click', close);
    on(ov.querySelector('.pd-achips'), 'click', function (e) {
      var b = e.target.closest('button'); if (!b) { return; }
      filter = b.getAttribute('data-f'); render();
    });
    on(ov.querySelector('.pd-agrid'), 'click', function (e) {
      var b = e.target.closest('.pd-st'); if (!b) { return; }
      sel = b.getAttribute('data-id'); render();
    });
    on(ov.querySelector('#pdAExp'), 'click', exportSvg);
    on(ov, 'keydown', function (e) { if (e.key === 'Escape') { close(); } });
  }

  function exportSvg() {
    var has = S.filter(function (s) { return got[s.id]; });
    var cols = 4, cell = 110, pad = 26;
    var rows = Math.max(1, Math.ceil(has.length / cols));
    var w = pad * 2 + cols * cell, h = pad * 2 + 70 + rows * cell;
    var out = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<rect width="' + w + '" height="' + h + '" fill="#FFF6E9"/>' +
      '<rect x="8" y="8" width="' + (w - 16) + '" height="' + (h - 16) + '" rx="18" fill="none" stroke="#5A4632" stroke-width="3"/>' +
      '<text x="' + pad + '" y="' + (pad + 22) + '" font-family="Trebuchet MS,sans-serif" font-size="21" font-weight="900" fill="#5A4632">Альбом наклеек · Домик чудес</text>' +
      '<text x="' + pad + '" y="' + (pad + 44) + '" font-family="Trebuchet MS,sans-serif" font-size="13" font-weight="700" fill="#8A7256">Собрано ' + has.length + ' из ' + S.length + '</text>';
    has.forEach(function (s, i) {
      var cx = pad + (i % cols) * cell + cell / 2, cy = pad + 70 + Math.floor(i / cols) * cell + 34;
      out += '<g transform="translate(' + (cx - 30) + ',' + (cy - 30) + ') scale(1.5)">' + shape(s.g, s.c) + '</g>' +
        '<text x="' + cx + '" y="' + (cy + 44) + '" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="11" font-weight="900" fill="#5A4632">' + s.t + '</text>';
    });
    if (!has.length) {
      out += '<text x="' + pad + '" y="' + (pad + 90) + '" font-family="Trebuchet MS,sans-serif" font-size="13" fill="#A08A6E">Пока пусто — позаботься о Рыжике.</text>';
    }
    out += '</svg>';
    try {
      var blob = new Blob([out], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'albom-nakleek.svg';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    } catch (e) {}
  }

  function open() {
    css();
    if (!ov) { ov = document.createElement('div'); ov.id = 'ovAlbum'; document.body.appendChild(ov); }
    ov.classList.add('on');
    open_ = true; fresh = 0; save(); paintBox();
    render();
    var b = ov.querySelector('#pdAx');
    if (b) { b.focus({ preventScroll: true }); }
    if (core) { core.emit('album:open', {}); }
  }
  function close() { open_ = false; offAll(); if (ov) { ov.classList.remove('on'); ov.innerHTML = ''; } }

  function check() {
    if (counts.care >= 10) { award('care10'); }
    if (counts.care >= 40) { award('care40'); }
    if (counts.meal >= 5) { award('meal5'); }
    if (counts.bfly >= 5) { award('bfly5'); }
    if (counts.letter >= 3) { award('letter3'); }
    if (counts.sleep >= 3) { award('sleep3'); }
    var f = state ? state.get().flowers : 0;
    if (f >= 1) { award('flower1'); }
    if (f >= 4) { award('veranda'); }
    if (f >= 9) { award('fluger'); }
    var rc = 0;
    for (var k in rooms) { if (rooms[k]) { rc++; } }
    if (rc >= 5) { award('rooms'); }
  }

  load();
  if (core) {
    core.ready(function () { if (clock) { clock.after('album:box', mountBox, 180); } check(); });
    core.on('room:ready', function () { if (clock) { clock.after('album:box', mountBox, 180); } });
    core.on('room:enter', function (d) {
      if (clock) { clock.after('album:box', mountBox, 180); }
      if (d && d.room) { rooms[d.room] = 1; save(); check(); }
    });
    core.on('ui:done', function () { award('first'); });
    core.on('care', function () { counts.care++; save(); check(); });
    core.on('bowl:meal', function () { counts.meal++; save(); check(); });
    core.on('bowl:filled', function () { counts.meal++; save(); check(); });
    core.on('bfly:pounce', function () { counts.bfly++; save(); check(); });
    core.on('sleep', function () { counts.sleep++; save(); check(); });
    core.on('guest:gift', function (d) {
      counts.letter++;
      if (d && d.gift === 'sticker') { award('snail'); }
      save(); check();
    });
    core.on('ball:offered', function () { award('ball'); });
    core.on('break:done', function () { award('rest'); });
    core.on('flowers', check);
    core.on('stage', check);
    core.on('weather:change', function (d) {
      if (!d) { return; }
      if (d.kind === 'rainbow') { award('rainbow'); return; }
      if (d.weather === 'rain') { award('rain'); }
      if (d.weather === 'snow') { award('snow'); }
      if (d.weather === 'wind') { award('wind'); }
    });
    core.on('reset', function () {
      got = {}; counts = { care: 0, meal: 0, bfly: 0, letter: 0, sleep: 0 }; rooms = {}; fresh = 0;
      save(); paintBox(); if (open_) { render(); }
    });
    core.on('destroyed', function () {
      close(); save();
      if (box && box.parentNode) { box.parentNode.removeChild(box); }
      box = null; host = null;
      if (clock) { clock.cancel('album:box'); }
    });
  }

  PD.album = {
    open: open, close: close,
    award: award,
    setQuiet: function (v) { quiet = !!v; },
    stats: function () { return { earned: earnedCount(), total: S.length, fresh: fresh, open: open_ }; }
  };
})();