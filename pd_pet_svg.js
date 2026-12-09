/* ============================================================
   Пушистый Друг · pd_pet_svg.js
   Внешность питомца как данные. Утверждённый вид Б сохранён путь
   в путь. Добавлены только группы: tailTip — для азартной дрожи,
   pupils — для расширения и слежки, mouthLick — для финала прыжка.
   Новый вид = один объект в реестре, ядро и риг не трогаются.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.petSvg) { return; }

  var VIEWBOX = '0 0 260 270';
  var INK = '#5A4632';

  /* точки, которые нужны ригу и мозгу: центры вращения и нос для слежки */
  var ANCHORS = {
    root: [130, 250], head: [130, 110], tail: [160, 208], tailTip: [229, 148],
    belly: [130, 208], pawL: [104, 232], pawR: [156, 232],
    hindL: [92, 228], hindR: [168, 228], earL: [95, 80], earR: [165, 80],
    nose: [130, 130], eyes: [130, 102]
  };

  var GROUPS = ['root', 'tail', 'tailTip', 'hindL', 'hindR', 'bodyG', 'belly',
    'pawL', 'pawR', 'head', 'earL', 'earR', 'eyesOpen', 'pupils', 'eyesWide',
    'eyesHappy', 'eyesClosed', 'eyesSleepy', 'mouthSmile', 'mouthHappy',
    'mouthChew', 'mouthSmall', 'mouthLick', 'blush', 'whiskers'];

  var SPECIES = {
    ryzhik: {
      id: 'ryzhik', name: 'Рыжик', ready: true,
      c: { fur: '#F2A65A', shade: '#D97E3B', milk: '#FFE4BF', inner: '#FFD3DC', tip: '#FFE4BF' },
      earL: 'M78,86 Q60,32 110,56 Q95,64 88,88 Z',
      earLIn: 'M87,75 Q80,48 102,60 Q92,65 92,76 Z',
      earR: 'M182,86 Q200,32 150,56 Q165,64 172,88 Z',
      earRIn: 'M173,75 Q180,48 158,60 Q168,65 168,76 Z'
    }
  };

  function markup(id) {
    var s = SPECIES[id];
    if (!s) { return ''; }
    var c = s.c, F = c.fur, D = c.shade, M = c.milk;
    return [
      '<g id="root">',
      '<g id="tail">',
      '<path d="M160,208 Q225,192 229,142" fill="none" stroke="' + INK + '" stroke-width="27" stroke-linecap="round"/>',
      '<path d="M160,208 Q225,192 229,142" fill="none" stroke="' + F + '" stroke-width="21" stroke-linecap="round"/>',
      '<path d="M203,188 Q212,182 216,170" fill="none" stroke="' + D + '" stroke-width="21"/>',
      '<g id="tailTip">',
      '<path d="M229,148 Q232,124 224,110" fill="none" stroke="' + INK + '" stroke-width="22" stroke-linecap="round"/>',
      '<path d="M229,148 Q232,124 224,110" fill="none" stroke="' + F + '" stroke-width="16" stroke-linecap="round"/>',
      '<path d="M222,154 Q224,146 222,138" fill="none" stroke="' + D + '" stroke-width="16"/>',
      '<circle cx="223" cy="107" r="8" fill="' + c.tip + '" stroke="' + INK + '" stroke-width="2.5"/>',
      '</g></g>',
      '<g id="hindL"><ellipse cx="92" cy="236" rx="15" ry="12" fill="' + D + '" stroke="' + INK + '" stroke-width="3"/></g>',
      '<g id="hindR"><ellipse cx="168" cy="236" rx="15" ry="12" fill="' + D + '" stroke="' + INK + '" stroke-width="3"/></g>',
      '<g id="bodyG">',
      '<path d="M130,118 C168,118 194,152 194,192 C194,230 166,248 130,248 C94,248 66,230 66,192 C66,152 92,118 130,118 Z" fill="' + F + '" stroke="' + INK + '" stroke-width="3.5"/>',
      '<g id="belly"><ellipse cx="130" cy="208" rx="40" ry="30" fill="' + M + '"/>',
      '<ellipse cx="130" cy="200" rx="24" ry="16" fill="#FFF3DC" opacity=".65"/></g>',
      '<ellipse cx="130" cy="171" rx="36" ry="8" fill="' + D + '" opacity="0.3"/>',
      '</g>',
      '<g id="pawL"><ellipse cx="104" cy="240" rx="17" ry="11" fill="' + F + '" stroke="' + INK + '" stroke-width="3"/>',
      '<path d="M98,236 L98,242 M104,235 L104,242 M110,236 L110,242" stroke="' + D + '" stroke-width="1.8" stroke-linecap="round" opacity=".7"/></g>',
      '<g id="pawR"><ellipse cx="156" cy="240" rx="17" ry="11" fill="' + F + '" stroke="' + INK + '" stroke-width="3"/>',
      '<path d="M150,236 L150,242 M156,235 L156,242 M162,236 L162,242" stroke="' + D + '" stroke-width="1.8" stroke-linecap="round" opacity=".7"/></g>',
      '<g id="head">',
      '<path d="M118,56 L126,40 L136,58 Z" fill="' + F + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>',
      '<path d="M136,58 L146,42 L156,60 Z" fill="' + F + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>',
      '<g id="earL"><path d="' + s.earL + '" fill="' + F + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>',
      '<path d="' + s.earLIn + '" fill="' + c.inner + '"/></g>',
      '<g id="earR"><path d="' + s.earR + '" fill="' + F + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>',
      '<path d="' + s.earRIn + '" fill="' + c.inner + '"/></g>',
      '<ellipse cx="130" cy="110" rx="58" ry="56" fill="' + F + '" stroke="' + INK + '" stroke-width="3.5"/>',
      '<ellipse cx="112" cy="76" rx="22" ry="11" fill="' + M + '" opacity="0.5"/>',
      '<path d="M112,62 Q118,56 126,60" fill="none" stroke="' + D + '" stroke-width="6" stroke-linecap="round"/>',
      '<path d="M132,60 Q140,55 148,61" fill="none" stroke="' + D + '" stroke-width="6" stroke-linecap="round"/>',
      '<ellipse cx="130" cy="133" rx="25" ry="17" fill="' + M + '" opacity="0.9"/>',
      '<g id="eyesOpen"><g id="pupils">',
      '<circle cx="108" cy="102" r="11" fill="' + INK + '"/><circle cx="152" cy="102" r="11" fill="' + INK + '"/>',
      '<circle cx="112" cy="97" r="4" fill="#FFFFFF"/><circle cx="156" cy="97" r="4" fill="#FFFFFF"/>',
      '<circle cx="105" cy="106" r="2" fill="#FFFFFF" opacity="0.9"/><circle cx="149" cy="106" r="2" fill="#FFFFFF" opacity="0.9"/>',
      '</g></g>',
      '<g id="eyesWide">',
      '<circle cx="108" cy="102" r="14" fill="' + INK + '"/><circle cx="152" cy="102" r="14" fill="' + INK + '"/>',
      '<circle cx="113" cy="96" r="5.5" fill="#FFFFFF"/><circle cx="157" cy="96" r="5.5" fill="#FFFFFF"/>',
      '<circle cx="104" cy="107" r="2.6" fill="#FFFFFF" opacity="0.9"/><circle cx="148" cy="107" r="2.6" fill="#FFFFFF" opacity="0.9"/>',
      '</g>',
      '<g id="eyesHappy">',
      '<path d="M97,104 Q108,93 119,104" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>',
      '<path d="M141,104 Q152,93 163,104" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/></g>',
      '<g id="eyesClosed">',
      '<path d="M97,101 Q108,109 119,101" fill="none" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>',
      '<path d="M141,101 Q152,109 163,101" fill="none" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/></g>',
      '<g id="eyesSleepy">',
      '<path d="M97,100 Q108,106 119,100" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>',
      '<path d="M141,100 Q152,106 163,100" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>',
      '<path d="M99,95 Q108,90 117,95" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".55"/>',
      '<path d="M143,95 Q152,90 161,95" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".55"/></g>',
      '<path d="M123,124 Q130,118 137,124 Q134,133 130,133 Q126,133 123,124 Z" fill="#E8836B" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>',
      '<g id="mouthSmile">',
      '<path d="M130,133 Q123,144 114,139" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>',
      '<path d="M130,133 Q137,144 146,139" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>',
      '<g id="mouthHappy"><path d="M116,136 Q130,154 144,136 Q130,143 116,136 Z" fill="#E8836B" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/></g>',
      '<g id="mouthChew"><ellipse cx="130" cy="141" rx="10" ry="7" fill="#E8836B" stroke="' + INK + '" stroke-width="2.5"/></g>',
      '<g id="mouthSmall"><path d="M124,138 Q130,144 136,138" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>',
      '<g id="mouthLick"><path d="M124,138 Q130,144 136,138" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>',
      '<path d="M132,140 Q140,146 136,152 Q130,150 130,143 Z" fill="#FFD3DC" stroke="' + INK + '" stroke-width="2"/></g>',
      '<g id="blush"><ellipse cx="84" cy="122" rx="12" ry="7" fill="#FFB88A" opacity="0.85"/>',
      '<ellipse cx="176" cy="122" rx="12" ry="7" fill="#FFB88A" opacity="0.85"/></g>',
      '<g id="whiskers" opacity="0.5">',
      '<path d="M64,116 L44,110" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M64,124 L44,128" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M66,132 L50,140" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M196,116 L216,110" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M196,124 L216,128" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M194,132 L210,140" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></g>',
      '</g></g>'
    ].join('');
  }

  /* сборка в переданный svg; возвращает карту групп для рига */
  function mount(svgEl, id) {
    if (!svgEl) { return null; }
    svgEl.setAttribute('viewBox', VIEWBOX);
    svgEl.innerHTML = markup(id || 'ryzhik');
    var refs = {};
    for (var i = 0; i < GROUPS.length; i++) {
      refs[GROUPS[i]] = svgEl.querySelector('#' + GROUPS[i]);
    }
    return refs;
  }

  function register(sp) {
    if (!sp || !sp.id || !sp.c) { return false; }
    SPECIES[sp.id] = sp;
    if (PD.core) { PD.core.emit('species', { id: sp.id }); }
    return true;
  }

  PD.petSvg = {
    VIEWBOX: VIEWBOX, ANCHORS: ANCHORS, GROUPS: GROUPS,
    species: SPECIES, register: register, markup: markup, mount: mount
  };
})();