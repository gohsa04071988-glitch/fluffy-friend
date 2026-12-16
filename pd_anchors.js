/* ============================================================
   Пушистый Друг · pd_anchors.js
   Мост якорей. Риг читает ANCHORS.root/head/earL/earR/tail/
   tailTip/belly/pawL/pawR/hindL/hindR/eyes/nose. Если какой-то
   ключ отсутствует (запасной кот или старый файл), мост добирает
   его контрактным значением ДО загрузки рига. С оригинальным
   котом ничего не меняет. Стоит сразу после pet_svg/fallback.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  function fill() {
    var m = PD.petSvg;
    if (!m) { return false; }
    var A = m.ANCHORS || (m.ANCHORS = {});
    var NEED = {
      root: [130, 250], head: [130, 110], tail: [160, 208], tailTip: [229, 148],
      belly: [130, 208], pawL: [104, 232], pawR: [156, 232],
      hindL: [92, 228], hindR: [168, 228], earL: [95, 80], earR: [165, 80],
      nose: [130, 130], eyes: [130, 102]
    };
    for (var k in NEED) {
      if (!A[k]) { A[k] = NEED[k]; }
      if (A[k] && A[k].x == null) { A[k].x = A[k][0]; A[k].y = A[k][1]; }
    }
    m.anchors = A;
    return true;
  }
  if (!fill()) {
    var t = window.setInterval(function () { if (fill()) { window.clearInterval(t); } }, 30);
    window.setTimeout(function () { window.clearInterval(t); }, 4000);
  }
  PD.anchors = { fill: fill };
})();