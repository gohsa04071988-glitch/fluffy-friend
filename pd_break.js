/* ============================================================
   Пушистый Друг · pd_break.js
   Мягкое напоминание об отдыхе. Слушает тайминг из родительской
   панели, считает только активную игру. Не запирает: уйти можно
   сразу. Пока отдых открыт, игра заморожена — Рыжик не голодает.
   Сон кота главнее: если он спит, напоминание ждёт.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state;

  var ov = null, shown = false, wordRaf = 0, watchId = 0, nextAt = 0, snooze = 0;
  var binds = [], breathT = 0, cycles = 0, paused = false, lastW = 0;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} }
    binds.length = 0;
  }
  function minutes() { return PD.parent && PD.parent.breakMinutes ? PD.parent.breakMinutes() : 20; }
  function played() { return clock ? clock.played() : 0; }
  function inGame() {
    if (PD.roomBath && PD.roomBath.isInside()) { return true; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return true; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return true; }
    if (PD.garden && PD.garden.isInside()) { return true; }
    return !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
  }
  function catSleeping() {
    if (PD.brain && (PD.brain.state() === 'sleep' || PD.brain.state() === 'curl')) { return true; }
    if (PD.roomBedroom && PD.roomBedroom.stats && PD.roomBedroom.stats().sleeping) { return true; }
    return false;
  }
  function planNext() {
    var m = minutes();
    nextAt = m > 0 ? played() + m * 60 + snooze : 0;
    snooze = 0;
  }

  function css() {
    if (document.getElementById('pd-break-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-break-css';
    s.textContent = [
      '#ovBreak{position:fixed;inset:0;z-index:850;display:none;align-items:center;justify-content:center;padding:16px;',
      'background:radial-gradient(120% 90% at 50% 30%,rgba(255,246,233,.94),rgba(231,210,182,.96));backdrop-filter:blur(6px)}',
      '#ovBreak.on{display:flex}',
      '.pd-bk{width:100%;max-width:420px;text-align:center;background:linear-gradient(180deg,#FFFBF3,#FFF1DC);',
      'border:3px solid #5A4632;border-radius:26px;padding:20px 18px 18px;box-shadow:0 24px 60px rgba(90,70,50,.3);',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;color:#5A4632;position:relative;overflow:hidden}',
      '.pd-bk:before{content:"";position:absolute;left:-30%;top:-50%;width:90%;height:130%;pointer-events:none;',
      'background:radial-gradient(circle,rgba(255,217,142,.4),rgba(255,217,142,0) 62%)}',
      '.pd-bk h2{font-size:clamp(19px,5vw,24px);margin-bottom:6px;position:relative}',
      '.pd-bk p{font:700 13px/1.55 inherit;color:#8A7256;margin-bottom:14px;position:relative}',
      '.pd-breath{position:relative;width:170px;height:170px;margin:0 auto 12px}',
      '.pd-breath .ring{position:absolute;inset:0;border-radius:50%;border:3px dashed #E7D2B6}',
      '.pd-breath .orb{position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;',
      'background:radial-gradient(circle at 34% 30%,#FFE9C9,#FFD98E 58%,#F2A65A);border:3px solid #5A4632;',
      'box-shadow:0 0 26px rgba(255,217,142,.7);animation:pdbreath 8s ease-in-out infinite}',
      '@keyframes pdbreath{0%,100%{transform:scale(.72)}45%{transform:scale(1.12)}55%{transform:scale(1.12)}}',
      '.pd-breath .cat{position:absolute;left:50%;top:50%;width:104px;margin:-46px 0 0 -52px}',
      '.pd-breath .cat svg{display:block;width:100%;height:auto;overflow:visible}',
      '.pd-word{font:900 15px inherit;color:#D97E3B;min-height:22px;margin-bottom:12px;letter-spacing:.04em}',
      '.pd-bkacts{display:flex;gap:8px;flex-wrap:wrap;position:relative}',
      '.pd-bkgo{flex:1;min-width:150px;min-height:50px;border:none;border-radius:16px;cursor:pointer;color:#fff;',
      'font:900 14px inherit;background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 4px 0 #3E7A3A}',
      '.pd-bkgo:active{transform:translateY(3px);box-shadow:0 1px 0 #3E7A3A}',
      '.pd-bkmore{min-height:50px;padding:0 16px;border:2px solid #E7D2B6;border-radius:16px;background:#fff;',
      'color:#8A7256;font:900 12px inherit;cursor:pointer}',
      '.pd-bkmore:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-bknote{font:700 10.5px/1.5 inherit;color:#A08A6E;margin-top:11px;position:relative}',
      '.pd-bkstars{position:absolute;inset:0;pointer-events:none}',
      '.pd-bkstars i{position:absolute;font-size:13px;opacity:.55;animation:bkfl 9s ease-in-out infinite}',
      '@keyframes bkfl{0%,100%{transform:translateY(0);opacity:.25}50%{transform:translateY(-14px);opacity:.7}}',
      '@media(prefers-reduced-motion:reduce){.pd-breath .orb,.pd-bkstars i{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function catArt() {
    if (!PD.petSvg) { return ''; }
    return '<svg viewBox="' + PD.petSvg.VIEWBOX + '" aria-hidden="true">' +
      '<g transform="translate(130 250) scale(1.14 .74) translate(-130 -250) translate(0 14)">' +
      PD.petSvg.markup(state ? state.get().pet : 'ryzhik') + '</g></svg>';
  }

  function build() {
    ov = document.getElementById('ovBreak');
    if (!ov) { ov = document.createElement('div'); ov.id = 'ovBreak'; document.body.appendChild(ov); }
    css();
    var stars = '';
    for (var i = 0; i < 7; i++) {
      stars += '<i style="left:' + (8 + i * 13) + '%;top:' + (10 + (i % 3) * 22) + '%;animation-delay:' + (i * 1.1).toFixed(1) + 's">✨</i>';
    }
    ov.innerHTML =
      '<div class="pd-bk" role="dialog" aria-modal="true" aria-label="Пора отдохнуть">' +
      '<div class="pd-bkstars">' + stars + '</div>' +
      '<h2>Пора отдохнуть глазками</h2>' +
      '<p>Рыжик тоже отдыхает. Подыши вместе с ним: шарик растёт — вдох, шарик сжимается — выдох.</p>' +
      '<div class="pd-breath"><div class="ring"></div><div class="orb"></div><div class="cat">' + catArt() + '</div></div>' +
      '<div class="pd-word" id="pdBWord">вдох…</div>' +
      '<div class="pd-bkacts">' +
      '<button class="pd-bkgo" id="pdBDone" type="button">Мы отдохнули</button>' +
      '<button class="pd-bkmore" id="pdBMore" type="button">Ещё 3 минуты</button>' +
      '</div>' +
      '<div class="pd-bknote">Напоминание каждые ' + minutes() + ' мин игры. Меняется в панели для родителей.</div>' +
      '</div>';
    offAll();
    on(ov.querySelector('#pdBDone'), 'click', finish);
    on(ov.querySelector('#pdBMore'), 'click', function () { snooze = 180; finish(); });
    on(ov, 'keydown', function (e) { if (e.key === 'Escape') { finish(); } });
  }

  function wordLoop(ts) {
    if (!shown) { wordRaf = 0; return; }
    if (!lastW) { lastW = ts; }
    var dt = Math.min(0.05, (ts - lastW) / 1000);
    lastW = ts;
    breathT += dt;
    var phase = breathT % 8;
    var w = ov && ov.querySelector('#pdBWord');
    if (w) { w.textContent = phase < 3.6 ? 'вдох…' : phase < 4.4 ? 'задержи…' : 'выдох…'; }
    var c = Math.floor(breathT / 8);
    if (c > cycles) { cycles = c; }
    wordRaf = window.requestAnimationFrame(wordLoop);
  }

  function show() {
    if (shown) { return; }
    build();
    ov.hidden = false;
    ov.classList.add('on');
    shown = true; breathT = 0; cycles = 0; lastW = 0;
    if (core) { core.stop(); paused = true; core.emit('break:shown', { minutes: minutes() }); }
    var b = ov.querySelector('#pdBDone');
    if (b) { b.focus({ preventScroll: true }); }
    if (!wordRaf) { wordRaf = window.requestAnimationFrame(wordLoop); }
  }

  function finish() {
    if (!shown) { return; }
    shown = false;
    if (wordRaf) { window.cancelAnimationFrame(wordRaf); wordRaf = 0; }
    offAll();
    if (ov) { ov.classList.remove('on'); ov.hidden = true; ov.innerHTML = ''; }
    if (paused && core) { core.start(); paused = false; }
    planNext();
    if (core) { core.emit('break:done', { cycles: cycles }); }
  }

  function watch() {
    if (shown || !inGame()) { return; }
    var m = minutes();
    if (m <= 0) { nextAt = 0; return; }
    if (!nextAt) { planNext(); return; }
    if (played() < nextAt) { return; }
    if (catSleeping()) { nextAt = played() + 60; return; }
    if (PD.parent && PD.parent.stats().open) { nextAt = played() + 60; return; }
    show();
  }

  if (core) {
    core.ready(planNext);
    core.on('parent:break', function () { planNext(); if (shown) { finish(); } });
    core.on('reset', function () { if (clock) { clock.resetPlayed(); } planNext(); });
    core.on('destroyed', function () { finish(); if (watchId) { core.offFrame(watchId); watchId = 0; } });
    watchId = core.onFrame(watch);
  }

  PD.break = {
    show: show, finish: finish,
    stats: function () {
      return { shown: shown, minutes: minutes(), played: Math.round(played()),
        nextIn: nextAt ? Math.max(0, Math.round(nextAt - played())) : null, cycles: cycles };
    }
  };
})();