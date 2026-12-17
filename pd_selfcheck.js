 /* ============================================================
   Пушистый Друг · pd_selfcheck.js
   Ревизор сборки 2026-12-17a + ПРИЁМОЧНЫЙ ПРОГОН.
   Аудит: инвентарь 42 файла в порядке index, дубли/лишние теги,
   неймспейсы, узлы каркаса, один кадр, слушатели, таймеры,
   частицы, сейв, комната и жители, нужды, забота, мозг, доска
   желаний, скрытость отладочного чипа, свежесть сборки,
   аудит выражений/раскладки/тела/мяча.
   Приёмочный прогон (кнопка в плашке или ?accept=1) прогоняет
   живой цикл реальными событиями: поглаживание кота, насыпка
   банки, бросок мяча перетаскиванием и удар лапой, умывание,
   лоток, сон/пробуждение, улица и обратно, удержание
   четвероногого тела в фазе игры. Каждый шаг — pass/fail честно,
   результат в плашке и в копируемом отчёте для Issues.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;
  var BUILD_STAMP = '2026-12-17a';
  var BETA = { version: '0.9.0-beta.1', issues: 'https://github.com/gohsa04071988-glitch/fluffy-friend/issues' };
  var BUILD = [
    ['pd_core.js', 'core'], ['pd_state.js', 'state'], ['pd_care.js', 'care'], ['pd_save.js', 'save'],
    ['pd_clock.js', 'clock'], ['pd_selfcheck.js', 'selfcheck'], ['pd_mobile.js', 'mobile'], ['pd_audio.js', 'audio'],
    ['pd_pet_svg.js', 'petSvg'], ['pd_pet_fallback.js', null], ['pd_anchors.js', 'anchors'], ['pd_pet_druzhok.js', 'petDruzhok'],
    ['pd_rig.js', 'rig'], ['pd_face.js', 'face'], ['pd_extras.js', 'extras'], ['pd_mood.js', 'mood'],
    ['pd_particles.js', 'particles'], ['pd_dirt.js', 'dirt'], ['pd_say.js', 'say'], ['pd_needs.js', 'needs'],
    ['pd_wishes.js', 'wishes'], ['pd_world.js', 'world'], ['pd_brain.js', 'brain'], ['pd_scratch.js', 'scratch'],
    ['pd_butterfly.js', 'butterfly'], ['pd_room_kitchen.js', 'roomKitchen'], ['pd_room_bath.js', 'roomBath'],
    ['pd_room_play.js', 'roomPlay'], ['pd_mini_bubbles.js', 'miniBubbles'], ['pd_mini_pairs.js', 'miniPairs'],
    ['pd_room_bedroom.js', 'roomBedroom'], ['pd_doors.js', 'doors'], ['pd_garden.js', 'garden'],
    ['pd_events.js', 'events'], ['pd_guest.js', 'guest'], ['pd_diary.js', 'diary'], ['pd_album.js', 'album'],
    ['pd_parent.js', 'parent'], ['pd_break.js', 'break'], ['pd_ui.js', 'ui'], ['pd_boot.js', 'boot'],
    ['pd_contract.js', 'contract']
  ];
  var NODES = [['app', '#app'], ['сцена', '#scene'], ['сюжет', '#scStory'], ['выбор', '#scPick'], ['дом', '#scHome'], ['родители', '#scParent'], ['письмо', '#ovLetter'], ['отдых', '#ovBreak'], ['затемнение', '#dim']];
  var acceptLast = null, acceptRunning = false;

  function tags() {
    var out = [], list = document.querySelectorAll('script[src]');
    for (var i = 0; i < list.length; i++) {
      var s = (list[i].getAttribute('src') || '').split('?')[0].split('/').pop();
      if (s.indexOf('pd_') === 0) { out.push(s); }
    }
    return out;
  }
  function scriptStamp() {
    var el = document.querySelector('script[src*="pd_brain.js"]');
    if (!el) { return null; }
    var m = (el.getAttribute('src') || '').match(/[?&]v=([^&]+)/);
    return m ? m[1] : null;
  }
  function wait(cond, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        var ok = false;
        try { ok = !!cond(); } catch (e) { ok = false; }
        if (ok) { return res(true); }
        if (Date.now() - t0 > ms) { return res(false); }
        setTimeout(poll, 120);
      })();
    });
  }
  function tap(el) {
    if (!el) { return false; }
    var r = el.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    ['pointerdown', 'pointerup', 'click'].forEach(function (t) {
      var ev;
      try { ev = new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, isPrimary: true }); }
      catch (e) { ev = new MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y }); }
      el.dispatchEvent(ev);
    });
    return true;
  }
  function drag(el, dx, dy) {
    if (!el) { return false; }
    var r = el.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    function ev(t, cx, cy) {
      var e;
      try { e = new PointerEvent(t, { bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerId: 9, isPrimary: true, buttons: 1 }); }
      catch (err) { e = new MouseEvent(t, { bubbles: true, cancelable: true, clientX: cx, clientY: cy, buttons: 1 }); }
      el.dispatchEvent(e);
    }
    ev('pointerdown', x, y);
    for (var i = 1; i <= 6; i++) { ev('pointermove', x + dx * i / 6, y + dy * i / 6); }
    ev('pointerup', x + dx, y + dy);
    return true;
  }
  function runAccept() {
    if (acceptRunning) { return Promise.resolve(acceptLast); }
    acceptRunning = true;
    var steps = [];
    function rec(name, kind, ok, detail) { steps.push({ name: name, kind: kind, ok: ok, detail: detail || '' }); }
    var p = Promise.resolve();
    p = p.then(function () {
      if (PD.boot && PD.boot.lift) { PD.boot.lift(); }
      return wait(function () { return PD.roomKitchen && PD.roomKitchen.isBuilt(); }, 6000);
    }).then(function (ok) { rec('Кухня поднялась', 'event', ok); });
    p = p.then(function () {
      var pet = document.getElementById('pdPet');
      tap(pet);
      return wait(function () { return PD.mood && PD.mood.stats().love > 0; }, 3000);
    }).then(function (ok) { rec('Поглаживание → любовь/мурр', 'event', ok); });
    p = p.then(function () {
      tap(document.querySelector('.pd-jarwrap'));
      return wait(function () { return PD.world && PD.world.bowl().food > 0.9; }, 3000);
    }).then(function (ok) { rec('Насыпка банки', 'event', ok); });
    p = p.then(function () {
      var hit = document.querySelector('.pd-hit');
      drag(hit, 120, -40);
      return wait(function () { return PD.world && PD.world.ball().speed > 0.1; }, 3000);
    }).then(function (ok) { rec('Бросок мяча перетаскиванием', 'event', ok); });
    p = p.then(function () {
      return wait(function () { var a = PD.brain && PD.brain.state(); return a === 'pounce' || a === 'bat' || a === 'walk'; }, 8000);
    }).then(function (ok) { rec('Кот отреагировал на мяч', 'event', ok); });
    p = p.then(function () {
      return wait(function () { return PD.brain && PD.brain.state() === 'bat'; }, 9000);
    }).then(function (ok) { rec('Удар лапой по мячу', 'event', ok); });
    p = p.then(function () {
      if (PD.care) { PD.care.clean(0.6); }
      return wait(function () { return PD.care && PD.care.get().dirty < 0.3; }, 2000);
    }).then(function (ok) { rec('Умывание снижает грязь', 'api', ok); });
    p = p.then(function () {
      if (PD.care) { PD.care.useToilet(); }
      return wait(function () { return PD.care && PD.care.get().toilet === 0; }, 2000);
    }).then(function (ok) { rec('Лоток обнуляет нужду', 'api', ok); });
    p = p.then(function () {
      if (core) { core.emit('sleep', {}); }
      return wait(function () { return PD.brain && PD.brain.state() === 'sleep'; }, 3000);
    }).then(function (ok) { rec('Сон по сигналу', 'event', ok); });
    p = p.then(function () {
      if (core) { core.emit('wake', {}); }
      return wait(function () { return PD.brain && PD.brain.state() !== 'sleep'; }, 3000);
    }).then(function (ok) { rec('Пробуждение', 'event', ok); });
    p = p.then(function () {
      if (PD.doors) { PD.doors.go('bedroom'); }
      return wait(function () { return PD.roomBedroom && PD.roomBedroom.isInside(); }, 5000);
    }).then(function (ok) { rec('Переход в спальню', 'event', ok); });
    p = p.then(function () {
      if (PD.doors) { PD.doors.go('kitchen'); }
      return wait(function () { return PD.roomKitchen && PD.roomKitchen.isBuilt(); }, 5000);
    }).then(function (ok) { rec('Возврат на кухню', 'event', ok); });
    p = p.then(function () {
      tap(document.getElementById('pdGoOut'));
      return wait(function () { return PD.garden && PD.garden.isInside(); }, 5000);
    }).then(function (ok) { rec('Выход на улицу', 'event', ok); });
    p = p.then(function () {
      tap(document.getElementById('pdGoHome'));
      return wait(function () { return PD.roomKitchen && PD.roomKitchen.isBuilt(); }, 5000);
    }).then(function (ok) { rec('Возврат домой', 'event', ok); });
    p = p.then(function () {
      var hits = 0, n = 0;
      return new Promise(function (res) {
        var iv = setInterval(function () {
          var bs = PD.brain && PD.brain.stats();
          var ex = PD.extras && PD.extras.stats();
          n++;
          if (bs && bs.phase === 'play' && ex && ex.quad) { hits++; }
          if (n >= 24) { clearInterval(iv); res(hits / n >= 0.8); }
        }, 120);
      });
    }).then(function (ok) { rec('Тело держится четвероногим в игре', 'observe', ok); });
    p = p.then(function () {
      acceptLast = { when: new Date().toISOString(), steps: steps, pass: steps.every(function (s) { return s.ok; }) };
      acceptRunning = false;
      render();
      return acceptLast;
    });
    return p;
  }
  function run() {
    var rows = [], got = tags(), missing = [], extra = [];
    BUILD.forEach(function (b) { if (got.indexOf(b[0]) < 0) { missing.push(b[0]); } });
    got.forEach(function (g) { var k = false; BUILD.forEach(function (b) { if (b[0] === g) { k = true; } }); if (!k) { extra.push(g); } });
    rows.push({ name: 'Подключено файлов', ok: missing.length === 0, detail: missing.length ? 'нет: ' + missing.join(', ') : got.length + ' из ' + BUILD.length });
    rows.push({ name: 'Лишние теги', ok: extra.length === 0, detail: extra.length ? extra.join(', ') : 'нет' });
    var seen = {}, dup = [];
    got.forEach(function (g) { if (seen[g]) { dup.push(g); } seen[g] = 1; });
    rows.push({ name: 'Дубли тегов', ok: dup.length === 0, detail: dup.length ? dup.join(', ') : 'нет' });
    var pos = {}, orderOk = true, bad = '';
    got.forEach(function (g, i) { pos[g] = i; });
    for (var i = 1; i < BUILD.length; i++) {
      var a = BUILD[i - 1][0], b = BUILD[i][0];
      if (pos[a] != null && pos[b] != null && pos[a] > pos[b]) { orderOk = false; bad = a + ' после ' + b; break; }
    }
    rows.push({ name: 'Порядок загрузки', ok: orderOk, detail: orderOk ? 'эталонный' : bad });
    var stamp = window.PD_BUILD || null, sq = scriptStamp();
    var fresh = stamp === BUILD_STAMP && sq === BUILD_STAMP;
    rows.push({ name: 'Свежесть сборки', ok: fresh, detail: fresh ? BUILD_STAMP : 'index=' + stamp + ', скрипты=' + sq + ' — обнови страницу' });
    var dead = [];
    BUILD.forEach(function (b) { if (b[1] && !PD[b[1]]) { dead.push(b[1]); } });
    rows.push({ name: 'Неймспейсы модулей', ok: dead.length === 0, detail: dead.length ? 'молчат: ' + dead.join(', ') : 'живые' });
    var noNode = [];
    NODES.forEach(function (n) { if (!document.querySelector(n[1])) { noNode.push(n[0]); } });
    rows.push({ name: 'Узлы каркаса', ok: noNode.length === 0, detail: noNode.length ? 'нет: ' + noNode.join(', ') : NODES.length + ' на месте' });
    var cs = core ? core.stats() : null;
    rows.push({ name: 'Один кадр', ok: !!cs && cs.loops === 1, detail: cs ? 'циклов: ' + cs.loops : 'ядро молчит' });
    rows.push({ name: 'Слушатели', ok: !!cs && cs.listeners < 400, detail: cs ? String(cs.listeners) : '—' });
    var ks = PD.clock ? PD.clock.stats() : null;
    rows.push({ name: 'Таймеры', ok: !!ks && ks.slots < 120, detail: ks ? 'слотов: ' + ks.slots : '—' });
    var pc = PD.particles ? PD.particles.count() : -1;
    rows.push({ name: 'Частицы', ok: pc >= 0 && pc <= 160, detail: String(pc) });
    var sv = PD.save ? PD.save.verify() : { ok: false, detail: 'нет модуля' };
    rows.push({ name: 'Сейв', ok: !!sv.ok, detail: sv.detail || '—' });
    var kitchen = !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
    var inOther = (PD.roomBath && PD.roomBath.isInside()) || (PD.roomPlay && PD.roomPlay.isInside()) || (PD.roomBedroom && PD.roomBedroom.isInside()) || (PD.garden && PD.garden.isInside());
    rows.push({ name: 'Комната активна', ok: kitchen || inOther, detail: kitchen ? 'кухня' : inOther ? 'другая комната' : 'ни одной' });
    if (kitchen) {
      rows.push({ name: 'Двери', ok: !!(PD.doors && PD.doors.stats().mounted), detail: PD.doors ? PD.doors.current() : '—' });
      rows.push({ name: 'Бабочка', ok: !!(PD.butterfly && PD.butterfly.stats().built), detail: PD.butterfly ? PD.butterfly.stats().mode : '—' });
      rows.push({ name: 'Книга дневника', ok: !!document.querySelector('.pd-book'), detail: document.querySelector('.pd-book') ? 'на полке' : 'нет' });
      rows.push({ name: 'Коробка альбома', ok: !!document.querySelector('.pd-tin'), detail: document.querySelector('.pd-tin') ? 'на полке' : 'нет' });
      rows.push({ name: 'Окно-поляна', ok: !!document.querySelector('.pd-win'), detail: document.querySelector('.pd-win') ? 'есть' : 'нет' });
    }
    var st = PD.state ? PD.state.get() : null;
    rows.push({ name: 'Потребности в пределах', ok: !!st && st.needs.hunger >= 0 && st.needs.hunger <= 100 && st.needs.fun >= 0 && st.needs.fun <= 100 && st.needs.energy >= 0 && st.needs.energy <= 100, detail: st ? Math.round(st.needs.hunger) + '/' + Math.round(st.needs.fun) + '/' + Math.round(st.needs.energy) : '—' });
    rows.push({ name: 'Настроение и забота', ok: !!PD.care, detail: PD.care ? PD.care.mood() + ', грязь ' + PD.care.get().dirty.toFixed(2) : '—' });
    rows.push({ name: 'Мозг живой', ok: !!PD.brain && PD.brain.state() !== 'off', detail: PD.brain ? PD.brain.state() + ' @ ' + PD.brain.stats().x + ', фаза ' + PD.brain.stats().phase : '—' });
    rows.push({ name: 'Доска желаний', ok: !!PD.wishes, detail: PD.wishes ? PD.wishes.stats().done.length + '/4 сегодня' : '—' });
    var cv = PD.contract && PD.contract.stats ? PD.contract.stats() : null;
    rows.push({ name: 'Отладочный чип скрыт', ok: !cv || !cv.visible, detail: cv && cv.visible ? 'виден (?debug=1)' : 'убран с игровой поверхности' });
    if (PD.mood && PD.mood.audit) { rows = rows.concat(PD.mood.audit()); }
    if (PD.extras && PD.extras.audit) { rows = rows.concat(PD.extras.audit()); }
    if (acceptLast) {
      rows.push({ name: 'Приёмочный прогон', ok: acceptLast.pass, detail: acceptLast.steps.filter(function (s) { return s.ok; }).length + '/' + acceptLast.steps.length + ' шагов, ' + acceptLast.when.slice(11, 19) });
      acceptLast.steps.forEach(function (s) {
        rows.push({ name: '· ' + s.name + ' [' + s.kind + ']', ok: s.ok, detail: s.ok ? 'pass' : 'FAIL' });
      });
    } else {
      rows.push({ name: 'Приёмочный прогон', ok: true, detail: 'не запускался — кнопка внизу плашки' });
    }
    var uniq = {}, out = [];
    rows.forEach(function (r) { if (!uniq[r.name]) { uniq[r.name] = 1; out.push(r); } });
    return out;
  }
  function report() {
    var rows = run(), ok = 0;
    rows.forEach(function (r) { if (r.ok) { ok++; } });
    var L = ['Fluffy Friend: Wonder House — beta report', 'version: ' + BETA.version, 'build: ' + (window.PD_BUILD || '?'), 'when: ' + new Date().toISOString(),
      'ua: ' + navigator.userAgent, 'viewport: ' + window.innerWidth + 'x' + window.innerHeight + ' dpr ' + (window.devicePixelRatio || 1),
      'protocol: ' + location.protocol, 'check: ' + ok + '/' + rows.length, ''];
    rows.forEach(function (r) { L.push((r.ok ? '[ok] ' : '[FAIL] ') + r.name + ' — ' + r.detail); });
    if (PD.clock) { L.push('', 'played(s): ' + Math.round(PD.clock.played())); }
    if (PD.state) { var s = PD.state.get(); L.push('pet: ' + s.pet + '  cares: ' + s.cares + '  flowers: ' + s.flowers); }
    return L.join('\n');
  }
  function copyReport(btn) {
    var txt = report();
    function done(okc) { btn.textContent = okc ? 'Скопировано ✓' : 'Не вышло — выдели вручную'; setTimeout(function () { btn.textContent = 'Скопировать отчёт'; }, 2200); }
    function fb() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select();
      var okc = false; try { okc = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done(okc);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { done(true); }, fb); } else { fb(); }
  }
  function css() {
    if (document.getElementById('pd-check-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-check-css';
    s.textContent = [
      '.pd-beta{position:fixed;top:max(8px,env(safe-area-inset-top));right:max(60px,calc(60px + env(safe-area-inset-right)));z-index:955;',
      'min-height:30px;padding:5px 10px;border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,246,233,.92);color:#8A5A2B;font:900 10px/1.4 "Trebuchet MS",sans-serif;cursor:pointer;letter-spacing:.04em}',
      '.pd-beta:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-chk{position:fixed;left:12px;bottom:12px;z-index:960;width:min(400px,calc(100vw - 24px));max-height:72vh;display:flex;flex-direction:column;',
      'background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;border-radius:18px;box-shadow:0 18px 44px rgba(40,28,16,.4);overflow:hidden;',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;color:#5A4632}',
      '.pd-chk header{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(180deg,#FFEFC9,#FFDF9E);border-bottom:3px solid #E7D2B6}',
      '.pd-chk header b{flex:1;font-size:13px}',
      '.pd-chk header button{min-width:36px;min-height:36px;border:2px solid #D97E3B;border-radius:10px;background:#FFF6E9;color:#8A5A2B;font:900 13px inherit;cursor:pointer}',
      '.pd-chk .body{overflow:auto;padding:8px 10px}',
      '.pd-chk .body::-webkit-scrollbar{width:10px}',
      '.pd-chk .body::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '.pd-chk .body::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#F2A65A,#D97E3B)}',
      '.pd-chk .row{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border-radius:10px;margin-bottom:4px;background:rgba(255,255,255,.7);border:1.5px solid #F3E3CE}',
      '.pd-chk .row i{font-style:normal;font-weight:900;font-size:12px;line-height:1.4;flex:none}',
      '.pd-chk .row.ok i{color:#5FA855}',
      '.pd-chk .row.no i{color:#D9534F}',
      '.pd-chk .row b{display:block;font-size:11px}',
      '.pd-chk .row s{text-decoration:none;display:block;font-size:10.5px;color:#8A7256;line-height:1.4}',
      '.pd-chk footer{display:flex;gap:7px;padding:9px 12px;border-top:2px dashed #E7D2B6;flex-wrap:wrap}',
      '.pd-chk footer button{flex:1;min-height:40px;border:none;border-radius:12px;cursor:pointer;color:#5A4632;font:900 11px inherit;background:linear-gradient(180deg,#FFD98E,#FFC61A);box-shadow:0 3px 0 #E0A32E}',
      '.pd-chk footer button.run{background:linear-gradient(180deg,#9BD694,#5FA855);color:#fff;box-shadow:0 3px 0 #3E7A3A}',
      '.pd-chk footer button:disabled{opacity:.6;cursor:wait}',
      '.pd-chk footer a{flex:1;min-height:40px;display:grid;place-items:center;border-radius:12px;text-decoration:none;color:#fff;font:900 11px inherit;background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 3px 0 #3E7A3A}'
    ].join('');
    document.head.appendChild(s);
  }
  var panel = null, chip = null;
  function render() {
    css();
    var rows = run(), ok = 0;
    rows.forEach(function (r) { if (r.ok) { ok++; } });
    if (!panel) { panel = document.createElement('div'); panel.className = 'pd-chk'; document.body.appendChild(panel); }
    panel.innerHTML =
      '<header><b>Проверка домика · ' + ok + '/' + rows.length + ' · ' + BUILD_STAMP + '</b><button type="button" id="pdChkX" aria-label="Закрыть">✕</button></header>' +
      '<div class="body">' + rows.map(function (r) {
        return '<div class="row ' + (r.ok ? 'ok' : 'no') + '"><i>' + (r.ok ? '✓' : '✕') + '</i><div><b>' + r.name + '</b><s>' + r.detail + '</s></div></div>';
      }).join('') + '</div>' +
      '<footer><button type="button" class="run" id="pdChkAccept"' + (acceptRunning ? ' disabled' : '') + '>' + (acceptRunning ? 'Прогон идёт…' : 'Приёмочный прогон') + '</button>' +
      '<button type="button" id="pdChkCopy">Скопировать отчёт</button><a href="' + BETA.issues + '" target="_blank" rel="noopener">Сообщить о баге</a></footer>';
    panel.querySelector('#pdChkX').addEventListener('click', function () { if (panel && panel.parentNode) { panel.parentNode.removeChild(panel); } panel = null; }, { once: true });
    panel.querySelector('#pdChkCopy').addEventListener('click', function () { copyReport(this); });
    panel.querySelector('#pdChkAccept').addEventListener('click', function () { runAccept(); });
    return rows;
  }
  function mountChip() {
    if (chip) { return; }
    css();
    chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'pd-beta';
    chip.textContent = 'β ' + BETA.version.split('-')[0];
    chip.setAttribute('aria-label', 'Бета-версия: проверка и отчёт');
    chip.addEventListener('click', function () { render(); });
    document.body.appendChild(chip);
    if (/[?&]accept=1/.test(location.search)) { window.setTimeout(function () { render(); runAccept(); }, 1500); }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', mountChip, { once: true }); } else { mountChip(); }
  PD.selfcheck = { run: run, render: render, report: report, beta: BETA, build: BUILD_STAMP, accept: runAccept, acceptLast: function () { return acceptLast; } };
})();