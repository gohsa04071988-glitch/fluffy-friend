/* ============================================================
   Пушистый Друг · pd_particles.js
   Сердечки, крошки, пыль, искры. Узлы переиспользуются из пула,
   живут на кадре PD.core и умирают сами. Свернули вкладку —
   частицы замерли вместе со всем остальным. Потолок жёсткий:
   лишнее не создаётся, старое утилизируется.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.particles) { return; }
  var core = PD.core;

  var MAX = 60, POOL_MAX = 40;
  var host = null, items = [], free = [], frameId = 0;
  var spawned = 0, culled = 0, quiet = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var KIND = {
    heart: { text: '💗', size: 15, g: -8,  vx: [-16, 16], vy: [-42, -74], life: [1.2, 1.8], spin: [-50, 50] },
    star:  { text: '✨', size: 14, g: 70,  vx: [-70, 70], vy: [-70, -120], life: [.6, .95], spin: [-160, 160] },
    crumb: { cls: 'pd-crumb', g: 200, vx: [-55, 55], vy: [-35, -80], life: [.55, .9], spin: [-260, 260] },
    dust:  { cls: 'pd-dust',  g: 45,  vx: [-45, 45], vy: [-22, -55], life: [.5, .85], spin: [0, 0] },
    spark: { cls: 'pd-spark', g: 130, vx: [-80, 80], vy: [-50, -105], life: [.45, .75], spin: [0, 0] }
  };

  function css() {
    if (document.getElementById('pd-particles-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-particles-css';
    s.textContent =
      '.pd-p{position:absolute;left:0;top:0;pointer-events:none;z-index:6;will-change:transform,opacity}' +
      '.pd-crumb{width:6px;height:5px;border-radius:2px;background:#C98A5B;border:1.5px solid #5A4632}' +
      '.pd-dust{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.85)}' +
      '.pd-spark{width:5px;height:5px;border-radius:50%;background:#FFD98E;box-shadow:0 0 7px rgba(255,217,142,.95)}';
    document.head.appendChild(s);
  }

  function attach(el) {
    if (!el) { return false; }
    css();
    host = el;
    if (getComputedStyle(host).position === 'static') { host.style.position = 'relative'; }
    if (core && !frameId) { frameId = core.onFrame(step); }
    return true;
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function take(kind) {
    var cfg = KIND[kind], el = free.pop();
    if (!el) { el = document.createElement('div'); }
    el.className = 'pd-p' + (cfg.cls ? ' ' + cfg.cls : '');
    el.textContent = cfg.text || '';
    el.style.fontSize = cfg.size ? cfg.size + 'px' : '';
    el.style.opacity = '1';
    return el;
  }

  function release(p) {
    if (p.el.parentNode) { p.el.parentNode.removeChild(p.el); }
    p.el.textContent = '';
    p.el.style.transform = '';
    if (free.length < POOL_MAX) { free.push(p.el); }
  }

  function kill(i) { release(items[i]); items.splice(i, 1); }

  function burst(kind, x, y, n) {
    if (!host || !KIND[kind]) { return 0; }
    if (quiet && kind === 'star') { return 0; }
    var cfg = KIND[kind];
    var count = Math.max(1, Math.round((n || 1) * (quiet ? 0.35 : 1)));
    if (reduced) { count = 1; }
    var made = 0;
    for (var i = 0; i < count; i++) {
      if (items.length >= MAX) { kill(0); culled++; }
      var el = take(kind);
      host.appendChild(el);
      var life = reduced ? 0.5 : rnd(cfg.life[0], cfg.life[1]);
      items.push({
        el: el, x: x, y: y,
        vx: reduced ? 0 : rnd(cfg.vx[0], cfg.vx[1]),
        vy: reduced ? -6 : rnd(cfg.vy[0], cfg.vy[1]),
        g: reduced ? 0 : cfg.g,
        rot: rnd(cfg.spin[0], cfg.spin[1]),
        life: life, t: 0
      });
      made++; spawned++;
    }
    return made;
  }

  /* центр любого узла сцены в координатах хозяина — мозгу не считать вручную */
  function burstAt(node, kind, n) {
    if (!host || !node) { return 0; }
    var h = host.getBoundingClientRect(), r = node.getBoundingClientRect();
    return burst(kind, r.left - h.left + r.width / 2, r.top - h.top + r.height / 2, n);
  }

  function step(dt) {
    for (var i = items.length - 1; i >= 0; i--) {
      var p = items[i];
      p.t += dt;
      if (p.t >= p.life) { kill(i); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      var k = 1 - p.t / p.life;
      p.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' +
        (p.rot * p.t).toFixed(0) + 'deg) scale(' + (0.55 + k * 0.6).toFixed(2) + ')';
      p.el.style.opacity = k.toFixed(2);
    }
  }

  function clear() { while (items.length) { kill(0); } }
  function setQuiet(v) { quiet = !!v; if (quiet) { clear(); } }

  function destroy() {
    clear();
    for (var i = 0; i < free.length; i++) { free[i] = null; }
    free.length = 0;
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    host = null;
  }

  if (core) { core.on('destroyed', destroy); }

  PD.particles = {
    attach: attach, burst: burst, burstAt: burstAt, clear: clear,
    setQuiet: setQuiet, destroy: destroy,
    kinds: Object.keys(KIND), MAX: MAX,
    count: function () { return items.length; },
    stats: function () { return { active: items.length, pooled: free.length, spawned: spawned, culled: culled, quiet: quiet }; }
  };
})();