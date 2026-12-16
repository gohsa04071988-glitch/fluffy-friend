/* ============================================================
   Пушистый Друг · pd_pet_fallback.js
   Запасной кот по CAT CONTRACT v2. Встаёт сразу после
   pd_pet_svg.js и определяется ТОЛЬКО если PD.petSvg отсутствует
   (файл повреждён вставкой HTML или не загрузился). Если оригинал
   жив — модуль ничего не делает. Даёт markup/mount/ANCHORS/GROUPS
   с реальными id, pivot и пресетами рта, чтобы риг, лицо, мозг и
   слой выражений работали без изменений.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  if (PD.petSvg) { return; }

  var FUR = '#F2A65A', DARK = '#D97E3B', CREAM = '#FFE4BF', INK = '#5A4632',
      PINK = '#FFD3DC', NOSE = '#E8836B', EYE = '#3A2A1C', TIP = '#FFB88A';

  var ANCHORS = {
    eye_l_center: [108, 102], eye_r_center: [152, 102],
    eye_radius_open: 11, eye_radius_wide: 14,
    pupil_glint_l: [112, 97], pupil_glint_r: [156, 97],
    nose: [130, 130], mouth_center: [130, 140], mouth_width: 32,
    ear_l_base: [95, 80], ear_r_base: [165, 80],
    cheek_l: [84, 122], cheek_r: [176, 122],
    chest: [130, 210], head_center: [130, 110],
    head_top: 54, head_bottom: 166, body_bottom: 248, tail_base: [160, 208]
  };
  var GROUPS = ['root', 'head', 'earL', 'earR', 'eyesOpen', 'eyesWide', 'eyesHappy', 'eyesClosed', 'eyesSleepy',
    'pupils', 'mouthSmile', 'mouthHappy', 'mouthChew', 'mouthSmall', 'mouthLick', 'blush', 'whiskers',
    'bodyG', 'belly', 'pawL', 'pawR', 'hindL', 'hindR', 'tail', 'tailTip'];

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
        '<ellipse cx="130" cy="205" rx="58" ry="45" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M84,190 Q92,196 84,204 M176,190 Q168,196 176,204" fill="none" stroke="' + DARK + '" stroke-width="6" stroke-linecap="round"/>' +
        '<g id="belly"><ellipse cx="130" cy="208" rx="30" ry="26" fill="' + CREAM + '"/></g>' +
        '<g id="hindL"><ellipse cx="92" cy="228" rx="14" ry="10" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="hindR"><ellipse cx="168" cy="228" rx="14" ry="10" fill="' + FUR + '" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g id="pawL"><ellipse cx="104" cy="232" rx="16" ry="10" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3"/>' +
          '<path d="M98,226 L98,236 M104,225 L104,237 M110,226 L110,236" stroke="' + INK + '" stroke-width="2"/></g>' +
        '<g id="pawR"><ellipse cx="156" cy="232" rx="16" ry="10" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3"/>' +
          '<path d="M150,226 L150,236 M156,225 L156,237 M162,226 L162,236" stroke="' + INK + '" stroke-width="2"/></g>' +
      '</g>' +
      '<g id="head">' +
        '<g id="earL"><path d="M95,80 L74,32 L120,58 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M95,72 L84,46 L108,60 Z" fill="' + PINK + '"/></g>' +
        '<g id="earR"><path d="M165,80 L186,32 L140,58 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M165,72 L176,46 L152,60 Z" fill="' + PINK + '"/></g>' +
        '<ellipse cx="130" cy="110" rx="76" ry="56" fill="' + FUR + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M112,60 L116,74 M130,56 L130,72 M148,60 L144,74" stroke="' + DARK + '" stroke-width="6" stroke-linecap="round"/>' +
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
          '<path d="M62,116 L28,108 M62,126 L26,126 M62,136 L28,144 M198,116 L232,108 M198,126 L234,126 M198,136 L232,144" ' +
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
    return refs;
  }

  PD.petSvg = { VIEWBOX: '0 0 260 270', ANCHORS: ANCHORS, GROUPS: GROUPS, markup: markup, mount: mount };
})();