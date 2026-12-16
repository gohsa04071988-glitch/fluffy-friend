/* ============================================================
   Пушистый Друг · pd_dirt.js
   Пятна грязи на коте в любой комнате. Слой вкладывается ВНУТРЬ
   той группы svg, которую трансформирует риг (тело/корень),
   поэтому пятна едут вместе с телом при ходьбе, прыжках и
   оседании, а не остаются сбоку. Прозрачность и число пятен
   растут от PD.care.dirty; смывается только губкой в ванной.
   При сильной грязи рядом кружит муха. Комнаты не переписываются.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;
  var g = null, fly = null, hostSvg = null, anchor = null, spots = [];

  function petSvg() {
    var ids = ['pdPet', 'pdBPet', 'pdPPet', 'pdGPet', 'pdBedPet'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) { var s = el.querySelector('svg'); if (s) { return s; } }
    }
    return null;
  }
  /* группа, которую двигает риг: тело, иначе корень, иначе первый g */
  function posedGroup(svg) {
    return svg.querySelector('#pdBody') || svg.querySelector('#pdRoot') || svg.querySelector('g') || svg;
  }
  function ensure() {
    var s = petSvg();
    if (!s) { g = null; hostSvg = null; anchor = null; return; }
    var a = posedGroup(s);
    if (s === hostSvg && a === anchor && g && g.parentNode === a) { return; }
    if (g && g.parentNode) { g.parentNode.removeChild(g); }
    hostSvg = s; anchor = a;
    g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('id', 'pdDirtG');
    g.style.pointerEvents = 'none';
    spots = [];
    var pos = [[104, 150], [150, 176], [122, 205], [163, 132], [96, 182], [140, 120]];
    for (var i = 0; i < pos.length; i++) {
      var e = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      e.setAttribute('cx', pos[i][0]); e.setAttribute('cy', pos[i][1]);
      e.setAttribute('rx', 9 + (i % 3) * 3); e.setAttribute('ry', 6 + (i % 2) * 3);
      e.setAttribute('fill', 'rgba(122,88,52,.55)');
      e.setAttribute('stroke', 'rgba(90,64,38,.5)');
      e.setAttribute('stroke-width', '2');
      e.setAttribute('transform', 'rotate(' + (i * 37 % 60 - 30) + ' ' + pos[i][0] + ' ' + pos[i][1] + ')');
      g.appendChild(e);
      spots.push(e);
    }
    fly = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    fly.setAttribute('r', '3'); fly.setAttribute('fill', '#5A4632');
    g.appendChild(fly);
    a.appendChild(g);
  }
  function step(dt, now) {
    ensure();
    if (!g || !PD.care) { return; }
    var d = PD.care.get().dirty;
    g.style.opacity = d < 0.06 ? 0 : Math.min(1, d * 1.3).toFixed(2);
    for (var i = 0; i < spots.length; i++) {
      spots[i].style.opacity = d > (i + 1) / (spots.length + 1) ? 1 : 0;
    }
    if (fly) {
      if (d > 0.7) {
        fly.style.opacity = 1;
        fly.setAttribute('cx', 130 + Math.sin(now * 3.1) * 46);
        fly.setAttribute('cy', 96 + Math.cos(now * 2.3) * 22);
      } else { fly.style.opacity = 0; }
    }
  }
  if (core) {
    core.onFrame(step);
    core.on('room:enter', function () { hostSvg = null; anchor = null; g = null; });
    core.on('room:ready', function () { hostSvg = null; anchor = null; g = null; });
  }
  PD.dirt = { stats: function () { return { attached: !!g, anchor: anchor ? (anchor.id || anchor.tagName) : null, spots: spots.length }; } };
})();