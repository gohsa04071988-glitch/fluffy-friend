 /* ============================================================
   Пушистый Друг · pd_pet_svg.js
   Кот по CAT CONTRACT v2: 25 групп, реальные pivot и пресеты рта,
   ANCHORS из контракта. API с алиасами (ANCHORS/PIVOTS/refs/groups/
   EYES/MOUTHS, массивы с .x/.y), чтобы риг и лицо находили своё
   при любом именовании. markup(id) перекрашивается Дружком.
   mount(svg,id) возвращает refs по id и алиасам.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});

  var FUR = '#F2A65A', DARK = '#D97E3B', CREAM = '#FFE4BF', INK = '#5A4632',
      PINK = '#FFD3DC', NOSE = '#E8836B', EYE = '#3A2A1C', TIP = '#FFB88A';

  function pt(x, y) { var a = [x, y]; a.x = x; a.y = y; return a; }
  var ANCHORS = {
    eye_l_center: pt(108, 102), eye_r_center: pt(152, 102),
    eyeL: pt(108, 102), eyeR: pt(152, 102), eye_l: pt(108, 102), eye_r: pt(152, 102),
    eyes_l: pt(108, 102), eyes_r: pt(152, 102), eyeLeft: pt(108, 102), eyeRight: pt(152, 102),
    pupil_glint_l: pt(112, 97), pupil_glint_r: pt(156, 97), glintL: pt(112, 97), glintR: pt(156, 97),
    nose: pt(130, 130), mouth_center: pt(130, 140), mouth: pt(130, 140), mouthM: pt(130, 140),
    ear_l_base: pt(95, 80), ear_r_base: pt(165, 80), earL: pt(95, 80), earR: pt(165, 80),
    ear_l: pt(95, 80), ear_r: pt(165, 80),
    cheek_l: pt(84, 122), cheek_r: pt(176, 122), blushL: pt(84, 122), blushR: pt(176, 122),
    blush_l: pt(84, 122), blush_r: pt(176, 122),
    chest: pt(130, 210), heart: pt(130, 210), head_center: pt(130, 110), head: pt(130, 110),
    tail_base: pt(160, 208), tail: pt(160, 208),
    eye_radius_open: 11, eye_radius_wide: 14, mouth_width: 32,
    head_top: 54, head_bottom: 166, body_bottom: 248
  };
  var PIVOTS = {
    root: pt(130, 250), head: pt(130, 110), earL: pt(95, 80), earR: pt(165, 80),
    pupils: pt(130, 102), belly: pt(130, 208), pawL: pt(104, 232), pawR: pt(156, 232),
    hindL: pt(92, 228), hindR: pt(168, 228), tail: pt(160, 208), tailTip: pt(229, 148),
    whiskers: pt(130, 124), bodyG: pt(130, 248)
  };
  var GROUPS = ['root', 'head', 'earL', 'earR', 'eyesOpen', 'eyesWide', 'eyesHappy', 'eyesClosed', 'eyesSleepy',
    'pupils', 'mouthSmile', 'mouthHappy', 'mouthChew', 'mouthSmall', 'mouthLick', 'blush', 'whiskers',
    'bodyG', 'belly', 'pawL', 'pawR', 'hindL', 'hindR', 'tail', 'tailTip'];
  var EYES = { open: 'eyesOpen', wide: 'eyesWide', happy: 'eyesHappy', closed: 'eyesClosed', sleepy: 'eyesSleepy' };
  var MOUTHS = { smile: 'mouthSmile', happy: 'mouthHappy', chew: 'mouthChew', small: 'mouthSmall', lick: 'mouthLick' };

  function markup() {
    return '' +
    '<g id="root">' +
      '<g id="tail">' +
        '<path d="M160,208 C210,200 232,172 229,148" fill="none" stroke="' + INK + '" stroke-width="20" stroke-linecap="round"/>' +
        '<path d="M160,208 C210,200 232,172 229,148" fill="none" stroke="' + FUR + '" stroke-width="13" stroke-linecap="round"/>' +
        '<path d="M196,196 L204,186 M214,178 L220,168" stroke="' + DARK + '" stroke-width="6" stroke-linecap="round"/>' +
        '<g id="tailTip"><circle cx="229" cy="148" r="10" fill="' + TIP + '" stroke="' + INK + '" stroke-width="4"/></g>' +
      '</g>' +
      '<g id="bodyG">' +
        '<ellipse cx="130" cy="195" rx="48" ry="48" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M92,180 Q100,186 92,194 M168,180 Q160,186 168,194" fill="none" stroke="' + DARK + '" stroke-width="6" stroke-linecap="round"/>' +
        '<g id="belly"><ellipse cx="130" cy="208" rx="28" ry="26" fill="' + CREAM + '"/></g>' +
        '<g id="hindL"><ellipse cx="92" cy="228" rx="14" ry="10" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="hindR"><ellipse cx="168" cy="228" rx="14" ry="10" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="pawL"><ellipse cx="104" cy="232" rx="16" ry="10" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3"/>' +
          '<path d="M98,226 L98,236 M104,225 L104,237 M110,226 L110,236" stroke="' + INK + '" stroke-width="2"/></g>' +
        '<g id="pawR"><ellipse cx="156" cy="232" rx="16" ry="10" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3"/>' +
          '<path d="M150,226 L150,236 M156,225 L156,237 M162,226 L162,236" stroke="' + INK + '" stroke-width="2"/></g>' +
      '</g>' +
      '<g id="head">' +
        '<g id="earL"><path d="M95,80 L74,28 L120,56 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M95,70 L84,44 L108,58 Z" fill="' + PINK + '"/></g>' +
        '<g id="earR"><path d="M165,80 L186,28 L140,56 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M165,70 L176,44 L152,58 Z" fill="' + PINK + '"/></g>' +
        '<ellipse cx="130" cy="105" rx="62" ry="52" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M112,58 L116,72 M130,54 L130,70 M148,58 L144,72" stroke="' + DARK + '" stroke-width="6" stroke-linecap="round"/>' +
        '<g id="eyesOpen"><g id="pupils">' +
          '<circle cx="108" cy="102" r="11" fill="' + EYE + '"/><circle cx="152" cy="102" r="11" fill="' + EYE + '"/>' +
          '<circle cx="112" cy="97" r="4" fill="#FFF"/><circle cx="156" cy="97" r="4" fill="#FFF"/>' +
          '<circle cx="116" cy="106" r="2" fill="#FFF" opacity=".8"/><circle cx="160" cy="106" r="2" fill="#FFF" opacity=".8"/>' +
        '</g></g>' +
        '<g id="eyesWide" style="display:none">' +
          '<circle cx="108" cy="102" r="14" fill="' + EYE + '"/><circle cx="152" cy="102" r="14" fill="' + EYE + '"/>' +
          '<circle cx="113" cy="96" r="5" fill="#FFF"/><circle cx="157" cy="96" r="5" fill="#FFF"/>' +
          '<circle cx="118" cy="108" r="2.5" fill="#FFF" opacity=".85"/><circle cx="162" cy="108" r="2.5" fill="#FFF" opacity=".85"/>' +
        '</g>' +
        '<g id="eyesHappy" style="display:none">' +
          '<path d="M97,104 Q108,92 119,104" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M141,104 Q152,92 163,104" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '</g>' +
        '<g id="eyesClosed" style="display:none">' +
          '<path d="M97,102 Q108,110 119,102" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M141,102 Q152,110 163,102" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '</g>' +
        '<g id="eyesSleepy" style="display:none">' +
          '<path d="M97,98 Q108,108 119,98" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M141,98 Q152,108 163,98" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M97,92 L119,92 M141,92 L163,92" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".6"/>' +
        '</g>' +
        '<path d="M122,130 L138,130 L130,140 Z" fill="' + NOSE + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<g id="mouthSmile">' +
          '<path d="M130,133 Q123,144 114,139" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
          '<path d="M130,133 Q137,144 146,139" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
        '</g>' +
        '<g id="mouthHappy" style="display:none"><path d="M116,136 Q130,154 144,136 Q130,143 116,136 Z" fill="#8A4A3A" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="mouthChew" style="display:none"><ellipse cx="130" cy="141" rx="10" ry="7" fill="#8A4A3A" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="mouthSmall" style="display:none"><path d="M124,138 Q130,144 136,138" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/></g>' +
        '<g id="mouthLick" style="display:none">' +
          '<path d="M124,138 Q130,144 136,138" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
          '<path d="M132,140 Q140,146 136,152 Q130,150 130,143 Z" fill="#E8836B" stroke="' + INK + '" stroke-width="2.5"/>' +
        '</g>' +
        '<g id="blush" opacity=".55">' +
          '<ellipse cx="84" cy="122" rx="14" ry="9" fill="' + PINK + '"/><ellipse cx="176" cy="122" rx="14" ry="9" fill="' + PINK + '"/>' +
        '</g>' +
        '<g id="whiskers">' +
          '<path d="M70,116 L34,108 M70,126 L32,126 M70,136 L34,144 M190,116 L226,108 M190,126 L228,126 M190,136 L226,144" ' +
          'fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
        '</g>' +
      '</g>' +
    '</g>';
  }

  function mount(svg, id) {
    if (!svg) { return false; }
    svg.setAttribute('viewBox', '0 0 260 270');
    svg.innerHTML = markup(id);
    var refs = {};
    for (var i = 0; i < GROUPS.length; i++) { refs[GROUPS[i]] = svg.querySelector('#' + GROUPS[i]); }
    refs.eyes = refs.eyesOpen; refs.eyeL = refs.eyesOpen; refs.eyeR = refs.eyesOpen;
    refs.mouth = refs.mouthSmile; refs.body = refs.bodyG; refs.pupilsL = refs.pupils; refs.pupilsR = refs.pupils;
    return refs;
  }

  PD.petSvg = {
    VIEWBOX: '0 0 260 270', ANCHORS: ANCHORS, anchors: ANCHORS, PIVOTS: PIVOTS, pivots: PIVOTS,
    GROUPS: GROUPS, groups: GROUPS, EYES: EYES, MOUTHS: MOUTHS, markup: markup, mount: mount
  };
})();