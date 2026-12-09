/* ============================================================
   Пушистый Друг · pd_rig.js
   Скелет питомца. Принимает целевые позы, плавно доводит до них
   текущие и пишет трансформации в группы SVG. Знает только о
   геометрии: ни желаний, ни комнат, ни еды. Дыхание, моргание,
   дрожь хвоста и взгляд живут здесь. Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.rig) { return; }
  var core = PD.core, svgMod = PD.petSvg;

  /* целевая поза покоя — утверждённый вид Б */
  var REST = {
    rx: 0, ry: 0, sx: 1, sy: 1, lean: 0,
    hr: 0, hx: 0, hy: 0, el: 0, er: 0,
    tr: 0, ts: 1, tt: 0,
    pl: 0, plY: 0, pr: 0, prY: 0, hl: 0, hrr: 0,
    bs: 1, ex: 0, ey: 0, ed: 1, bl: 0.55, purr: 0
  };
  /* лапы и корпус при ходьбе не должны отставать — им отдельная скорость */
  var FAST = { pl: 1, plY: 1, pr: 1, prY: 1, hl: 1, hrr: 1, ry: 1, rx: 1 };

  var CUR = {}, TGT = {}, refs = null, mounted = false, frameId = 0;
  var motion = 1, eyes = 'open', mouth = 'smile', blinkAt = 0;

  function clone(o) { var r = {}; for (var k in o) { r[k] = o[k]; } return r; }
  CUR = clone(REST); TGT = clone(REST);

  function base() { TGT = clone(REST); eyes = 'open'; mouth = 'smile'; }
  function pose(o) { for (var k in o) { if (k in TGT) { TGT[k] = o[k]; } } }
  function set(k, v) { if (k in TGT) { TGT[k] = v; } }
  function get(k) { return CUR[k]; }
  function snap() { CUR = clone(TGT); }
  function face(f) { if (f.eyes) { eyes = f.eyes; } if (f.mouth) { mouth = f.mouth; } }
  function track(dx, dy, dilate) { TGT.ex = dx; TGT.ey = dy; TGT.ed = dilate || 1; }
  function tremble(amp) { TGT.tt = amp; }
  function setMotion(v) { motion = Math.max(0, Math.min(1, v)); }

  function put(el, s) { if (el) { el.setAttribute('transform', s); } }
  function show(el, on) { if (el) { el.style.display = on ? 'block' : 'none'; } }
  function rot(a, cx, cy) { return 'rotate(' + a.toFixed(2) + ' ' + cx + ' ' + cy + ')'; }

  /* ---- один проход: сгладить, затем записать ---- */
  function apply(dt, now) {
    if (!mounted || !refs) { return; }
    var A = svgMod.ANCHORS;
    var slow = 1 - Math.pow(0.0009, dt);
    var fast = 1 - Math.pow(1e-9, dt);
    for (var k in TGT) { CUR[k] += (TGT[k] - CUR[k]) * (FAST[k] ? fast : slow); }

    var t = now || 0;
    var breath = motion ? Math.sin(t * 1.745) * 0.006 : 0;
    var vib = (motion && CUR.purr > 0.01) ? Math.sin(t * 46) * 0.006 * CUR.purr : 0;
    var sy = CUR.sy + breath + vib, sx = CUR.sx - breath * 0.5 + vib;

    put(refs.root,
      'translate(' + A.root[0] + ' ' + A.root[1] + ') ' +
      rot(CUR.rx + CUR.lean, A.root[0], A.root[1]) +
      ' scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ') ' +
      'translate(' + (-A.root[0]) + ' ' + (-A.root[1]) + ') ' +
      'translate(0 ' + CUR.ry.toFixed(2) + ')');

    put(refs.head,
      'translate(' + A.head[0] + ' ' + A.head[1] + ') ' + rot(CUR.hr, A.head[0], A.head[1]) +
      ' translate(' + (-A.head[0]) + ' ' + (-A.head[1]) + ') ' +
      'translate(' + CUR.hx.toFixed(2) + ' ' + CUR.hy.toFixed(2) + ')');

    /* уши: поза plus редкое дёрганье раз в 6.5 с */
    var ph = t % 6.5;
    var tw = (motion && ph < 0.22) ? -5 * Math.sin(ph / 0.22 * Math.PI) : 0;
    put(refs.earL, rot(CUR.el + tw, A.earL[0], A.earL[1]));
    put(refs.earR, rot(CUR.er - tw * 0.6, A.earR[0], A.earR[1]));

    /* хвост: базовые ±3°, скорость от настроения */
    var wag = motion ? Math.sin(t * 1.37 * CUR.ts) * 3 * Math.min(2.4, CUR.ts) : 0;
    put(refs.tail, rot(CUR.tr + wag, A.tail[0], A.tail[1]));
    /* кончик дрожит отдельно — азарт перед броском */
    var tip = (motion && CUR.tt > 0.01) ? Math.sin(t * 26) * CUR.tt : 0;
    put(refs.tailTip, rot(tip, A.tailTip[0], A.tailTip[1]));

    put(refs.pawL, rot(CUR.pl, A.pawL[0], A.pawL[1]) + ' translate(0 ' + CUR.plY.toFixed(2) + ')');
    put(refs.pawR, rot(CUR.pr, A.pawR[0], A.pawR[1]) + ' translate(0 ' + CUR.prY.toFixed(2) + ')');
    put(refs.hindL, rot(CUR.hl, A.hindL[0], A.hindL[1]));
    put(refs.hindR, rot(CUR.hrr, A.hindR[0], A.hindR[1]));
    put(refs.belly,
      'translate(' + A.belly[0] + ' ' + A.belly[1] + ') scale(' + CUR.bs.toFixed(3) + ') ' +
      'translate(' + (-A.belly[0]) + ' ' + (-A.belly[1]) + ')');

    /* зрачки: расширение и взгляд строго за целью */
    put(refs.pupils,
      'translate(' + A.eyes[0] + ' ' + A.eyes[1] + ') scale(' + CUR.ed.toFixed(3) + ') ' +
      'translate(' + (-A.eyes[0]) + ' ' + (-A.eyes[1]) + ') ' +
      'translate(' + CUR.ex.toFixed(2) + ' ' + CUR.ey.toFixed(2) + ')');

    /* моргание раз в 5.2 с, поверх текущего состояния глаз */
    var e = eyes;
    if (e === 'open' && motion && (t % 5.2) > 5.06) { e = 'closed'; blinkAt = t; }
    show(refs.eyesOpen, e === 'open');
    show(refs.eyesWide, e === 'wide');
    show(refs.eyesHappy, e === 'happy');
    show(refs.eyesClosed, e === 'closed');
    show(refs.eyesSleepy, e === 'sleepy');
    show(refs.mouthSmile, mouth === 'smile');
    show(refs.mouthHappy, mouth === 'happy');
    show(refs.mouthChew, mouth === 'chew');
    show(refs.mouthSmall, mouth === 'small');
    show(refs.mouthLick, mouth === 'lick');
    if (refs.blush) { refs.blush.setAttribute('opacity', CUR.bl.toFixed(2)); }
    put(refs.whiskers, rot(motion ? Math.sin(t * 2.2) * 1.6 : 0, 130, 124));
  }

  function attach(svgEl, speciesId) {
    if (!svgMod || !svgEl) { return false; }
    refs = svgMod.mount(svgEl, speciesId || 'ryzhik');
    if (!refs || !refs.root) { return false; }
    mounted = true;
    base(); snap();
    if (core && !frameId) { frameId = core.onFrame(apply); }
    apply(0.016, core ? core.now() : 0);
    return true;
  }

  function detach() {
    mounted = false; refs = null;
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
  }

  if (core) { core.on('destroyed', detach); }

  PD.rig = {
    attach: attach, detach: detach, apply: apply,
    base: base, pose: pose, set: set, get: get, snap: snap,
    face: face, track: track, tremble: tremble, setMotion: setMotion,
    isMounted: function () { return mounted; },
    stats: function () { return { mounted: mounted, eyes: eyes, mouth: mouth, motion: motion, blinkAt: blinkAt }; }
  };
})();