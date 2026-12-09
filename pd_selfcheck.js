/* ============================================================
   Пушистый Друг · pd_selfcheck.js
   Аудит сборки и состояния + бета-жетон. Сверяет подключённые
   <script> с эталоном (пропуск, дубль, порядок), проверяет что
   каждый модуль зарегистрировался, смотрит живые узлы и пулы.
   Бета-жетон открывает плашку с кнопкой «скопировать отчёт» —
   диагностика одним текстом для Issues. Плашка без консоли.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core;

  var BETA = { version: '0.9.0-beta.1', issues: 'https://github.com/gohsa04071988-glitch/fluffy-friend/issues' };

  var BUILD = [
    ['pd_core.js', 'core'], ['pd_state.js', 'state'], ['pd_save.js', 'save'],
    ['pd_clock.js', 'clock'], ['pd_selfcheck.js', 'selfcheck'], ['pd_mobile.js', 'mobile'],
    ['pd_pet_svg.js', 'petSvg'], ['pd_pet_druzhok.js', 'petDruzhok'],
    ['pd_rig.js', 'rig'], ['pd_face.js', 'face'], ['pd_particles.js', 'particles'],
    ['pd_world.js', 'world'], ['pd_brain.js', 'brain'], ['pd_butterfly.js', 'butterfly'],
    ['pd_room_kitchen.js', 'roomKitchen'],
    ['pd_room_bath.js', 'roomBath'], ['pd_room_play.js', 'roomPlay'],
    ['pd_mini_bubbles.js', 'miniBubbles'], ['pd_mini_pairs.js', 'miniPairs'],
    ['pd_room_bedroom.js', 'roomBedroom'], ['pd_doors.js', 'doors'],
    ['pd_garden.js', 'garden'], ['pd_events.js', 'events'], ['pd_guest.js', 'guest'],
    ['pd_diary.js', 'diary'], ['pd_album.js', 'album'],
    ['pd_parent.js', 'parent'], ['pd_break.js', 'break'], ['pd_ui.js', 'ui']
  ];
  var NODES = [
    ['app', '#app'], ['сцена', '#scene'], ['сюжет', '#scStory'], ['выбор', '#scPick'],
    ['дом', '#scHome'], ['родители', '#scParent'], ['письмо', '#ovLetter'],
    ['отдых', '#ovBreak'], ['затемнение', '#dim']
  ];

  function tags() {
    var out = [], list = document.querySelectorAll('script[src]');
    for (var i = 0; i < list.length; i++) {
      var s = list[i].getAttribute('src') || '';
      s = s.split('?')[0].split('/').pop();
      if (s.indexOf('pd_') === 0) { out.push(s); }
    }
    return out;
  }

  function run() {
    var rows = [];
    var got = tags();
    var missing = [], extra = [];
    BUILD.forEach(function (b) { if (got.indexOf(b[0]) < 0) { missing.push(b[0]); } });
    got.forEach(function (g) {
      var known = false;
      BUILD.forEach(function (b) { if (b[0] === g) { known = true; } });
      if (!known) { extra.push(g); }
    });
    rows.push({ name: 'Подключено файлов', ok: missing.length === 0,
      detail: missing.length ? 'нет тегов: ' + missing.join(', ') : got.length + ' из ' + BUILD.length });
    rows.push({ name: 'Лишние теги', ok: extra.length === 0, detail: extra.length ? extra.join(', ') : 'нет' });
    var seen = {}, dup = [];
    got.forEach(function (g) { if (seen[g]) { dup.push(g); } seen[g] = 1; });
    rows.push({ name: 'Дубли тегов', ok: dup.length === 0, detail: dup.length ? dup.join(', ') : 'нет' });
    var orderOk = true, badOrder = '', pos = {};
    got.forEach(function (g, i) { pos[g] = i; });
    for (var i = 1; i < BUILD.length; i++) {
      var a = BUILD[i - 1][0], b = BUILD[i][0];
      if (pos[a] != null && pos[b] != null && pos[a] > pos[b]) { orderOk = false; badOrder = a + ' после ' + b; break; }
    }
    rows.push({ name: 'Порядок загрузки', ok: orderOk, detail: orderOk ? 'эталонный' : badOrder });
    var dead = [];
    BUILD.forEach(function (b) { if (!PD[b[1]]) { dead.push(b[1]); } });
    rows.push({ name: 'Неймспейсы модулей', ok: dead.length === 0,
      detail: dead.length ? 'молчат: ' + dead.join(', ') : BUILD.length + ' живых' });
    var noNode = [];
    NODES.forEach(function (n) { if (!document.querySelector(n[1])) { noNode.push(n[0]); } });
    rows.push({ name: 'Узлы каркаса', ok: noNode.length === 0,
      detail: noNode.length ? 'нет: ' + noNode.join(', ') : NODES.length + ' на месте' });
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
    var inOther = (PD.roomBath && PD.roomBath.isInside()) || (PD.roomPlay && PD.roomPlay.isInside()) ||
                  (PD.roomBedroom && PD.roomBedroom.isInside()) || (PD.garden && PD.garden.isInside());
    rows.push({ name: 'Комната активна', ok: kitchen || inOther,
      detail: kitchen ? 'кухня' : inOther ? 'другая комната' : 'ни одной' });
    if (kitchen) {
      rows.push({ name: 'Двери', ok: !!(PD.doors && PD.doors.stats().mounted), detail: PD.doors ? PD.doors.current() : '—' });
      rows.push({ name: 'Бабочка', ok: !!(PD.butterfly && PD.butterfly.stats().built), detail: PD.butterfly ? PD.butterfly.stats().mode : '—' });
      rows.push({ name: 'Книга дневника', ok: !!document.querySelector('.pd-book'), detail: document.querySelector('.pd-book') ? 'на полке' : 'нет' });
      rows.push({ name: 'Коробка альбома', ok: !!document.querySelector('.pd-tin'), detail: document.querySelector('.pd-tin') ? 'на полке' : 'нет' });
      rows.push({ name: 'Окно-поляна', ok: !!document.querySelector('.pd-winhit'), detail: document.querySelector('.pd-winhit') ? 'есть' : 'нет' });
      rows.push({ name: 'Миска', ok: !!PD.world, detail: PD.world ? PD.world.foodState() + ' / порций ' + PD.world.portions() : '—' });
    }
    var st = PD.state ? PD.state.get() : null;
    rows.push({ name: 'Потребности в пределах', ok: !!st && st.needs.hunger >= 0 && st.needs.hunger <= 100 &&
      st.needs.fun >= 0 && st.needs.fun <= 100 && st.needs.energy >= 0 && st.needs.energy <= 100,
      detail: st ? Math.round(st.needs.hunger) + '/' + Math.round(st.needs.fun) + '/' + Math.round(st.needs.energy) : '—' });
    rows.push({ name: 'Погода и сутки', ok: !!PD.events, detail: PD.events ? PD.events.part() + ', ' + PD.events.weather() : '—' });
    rows.push({ name: 'Гость', ok: !!PD.guest, detail: PD.guest ? PD.guest.stats().mode : '—' });
    rows.push({ name: 'Дневник', ok: !!PD.diary, detail: PD.diary ? PD.diary.stats().entries + ' записей' : '—' });
    rows.push({ name: 'Альбом', ok: !!PD.album, detail: PD.album ? PD.album.stats().earned + ' из ' + PD.album.stats().total : '—' });
    rows.push({ name: 'Второй вид', ok: !!(PD.petDruzhok && PD.petDruzhok.stats().installed),
      detail: PD.petDruzhok ? PD.petDruzhok.stats().speciesForm : '—' });
    rows.push({ name: 'Мобильный проход', ok: !!PD.mobile, detail: PD.mobile ? (PD.mobile.isTouch() ? 'тач' : 'десктоп') : '—' });
    return rows;
  }

  function report() {
    var rows = run();
    var ok = 0;
    rows.forEach(function (r) { if (r.ok) { ok++; } });
    var L = [];
    L.push('Fluffy Friend: Wonder House — beta report');
    L.push('version: ' + BETA.version);
    L.push('when: ' + new Date().toISOString());
    L.push('ua: ' + navigator.userAgent);
    L.push('viewport: ' + window.innerWidth + 'x' + window.innerHeight + ' dpr ' + (window.devicePixelRatio || 1));
    L.push('protocol: ' + location.protocol);
    L.push('check: ' + ok + '/' + rows.length);
    L.push('');
    rows.forEach(function (r) { L.push((r.ok ? '[ok] ' : '[FAIL] ') + r.name + ' — ' + r.detail); });
    if (PD.clock) { L.push(''); L.push('played(s): ' + Math.round(PD.clock.played())); }
    if (PD.state) {
      var s = PD.state.get();
      L.push('pet: ' + s.pet + '  cares: ' + s.cares + '  flowers: ' + s.flowers + '  stage: ' + PD.state.stage());
    }
    return L.join('\n');
  }

  function copyReport(btn) {
    var txt = report();
    function done(okCopy) {
      btn.textContent = okCopy ? 'Скопировано ✓' : 'Не вышло — выдели вручную';
      setTimeout(function () { btn.textContent = 'Скопировать отчёт'; }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      var okCopy = false;
      try { okCopy = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      done(okCopy);
    }
  }

  function css() {
    if (document.getElementById('pd-check-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-check-css';
    s.textContent = [
      '.pd-beta{position:fixed;top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));z-index:955;',
      'min-height:30px;padding:5px 10px;border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,246,233,.92);',
      'color:#8A5A2B;font:900 10px/1.4 "Trebuchet MS",sans-serif;cursor:pointer;letter-spacing:.04em}',
      '.pd-beta:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-chk{position:fixed;left:12px;bottom:12px;z-index:960;width:min(400px,calc(100vw - 24px));max-height:72vh;',
      'display:flex;flex-direction:column;background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;',
      'border-radius:18px;box-shadow:0 18px 44px rgba(40,28,16,.4);overflow:hidden;',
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
      '.pd-chk footer{display:flex;gap:7px;padding:9px 12px;border-top:2px dashed #E7D2B6}',
      '.pd-chk footer button{flex:1;min-height:40px;border:none;border-radius:12px;cursor:pointer;color:#5A4632;',
      'font:900 11px inherit;background:linear-gradient(180deg,#FFD98E,#FFC61A);box-shadow:0 3px 0 #E0A32E}',
      '.pd-chk footer a{flex:1;min-height:40px;display:grid;place-items:center;border-radius:12px;text-decoration:none;',
      'color:#fff;font:900 11px inherit;background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 3px 0 #3E7A3A}'
    ].join('');
    document.head.appendChild(s);
  }

  var panel = null, chip = null;
  function render() {
    css();
    var rows = run();
    var ok = 0;
    rows.forEach(function (r) { if (r.ok) { ok++; } });
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'pd-chk';
      document.body.appendChild(panel);
    }
    panel.innerHTML =
      '<header><b>Проверка домика · ' + ok + '/' + rows.length + ' · ' + BETA.version + '</b>' +
      '<button type="button" id="pdChkX" aria-label="Закрыть">✕</button></header>' +
      '<div class="body">' + rows.map(function (r) {
        return '<div class="row ' + (r.ok ? 'ok' : 'no') + '"><i>' + (r.ok ? '✓' : '✕') + '</i><div><b>' + r.name + '</b><s>' + r.detail + '</s></div></div>';
      }).join('') + '</div>' +
      '<footer><button type="button" id="pdChkCopy">Скопировать отчёт</button>' +
      '<a id="pdChkIssues" href="' + BETA.issues + '" target="_blank" rel="noopener">Сообщить о баге</a></footer>';
    panel.querySelector('#pdChkX').addEventListener('click', function () {
      if (panel && panel.parentNode) { panel.parentNode.removeChild(panel); }
      panel = null;
    }, { once: true });
    panel.querySelector('#pdChkCopy').addEventListener('click', function () { copyReport(this); });
    return rows;
  }

  function mountChip() {
    if (chip) { return; }
    css();
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pd-beta';
    chip.textContent = 'β ' + BETA.version.split('-')[0];
    chip.setAttribute('aria-label', 'Бета-версия: проверка и отчёт');
    chip.addEventListener('click', function () { render(); });
    document.body.appendChild(chip);
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', mountChip, { once: true }); }
  else { mountChip(); }

  PD.selfcheck = { run: run, render: render, report: report, beta: BETA };
})();