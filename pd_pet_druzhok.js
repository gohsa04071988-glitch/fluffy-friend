/* ============================================================
   Пушистый Друг · pd_pet_druzhok.js
   Второй вид одним объектом данных. Скелет, группы и id берутся
   от Рыжика без изменений — меняется только палитра, поэтому
   риг, лицо, мозг и все комнаты работают с ним как есть.
   Регистрация вида терпит любую форму PD.petSvg.species и не
   роняет цепочку запуска. Ядро не переписывается.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, state = PD.state, save = PD.save, clock = PD.clock;

  var SPEC = {
    id: 'druzhok',
    name: 'Дружок',
    tag: 'серый, спокойный, любит тишину',
    base: 'ryzhik',
    calm: 1.25,
    remap: {
      '#F2A65A': '#A9B6C4',
      '#F7A855': '#B6C3CF',
      '#D97E3B': '#7C8B9C',
      '#E08A54': '#8E9DAE',
      '#FFB88A': '#C7D2DC',
      '#FFC98A': '#D8E1E8',
      '#FFE4BF': '#F5EADA',
      '#FFE0C4': '#EDF2F6',
      '#FFD98E': '#DCE6EC',
      '#FFC61A': '#8FC98A',
      '#E8768C': '#E8909F',
      '#C98A5B': '#9AA8B6',
      '#A96F42': '#7E8C9A'
    }
  };

  var original = null, observer = null, announced = false, binds = [];

  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} }
    binds.length = 0;
  }
  function isArray(v) { return Object.prototype.toString.call(v) === '[object Array]'; }

  function recolor(src) {
    var out = String(src);
    for (var from in SPEC.remap) {
      if (!Object.prototype.hasOwnProperty.call(SPEC.remap, from)) { continue; }
      out = out.split(from).join(SPEC.remap[from]);
      out = out.split(from.toLowerCase()).join(SPEC.remap[from]);
    }
    return out;
  }

  function markup(id) {
    if (id === SPEC.id && original) { return recolor(original(SPEC.base)); }
    return original ? original(id) : '';
  }

  /* species может быть массивом, картой или отсутствовать — всё терпим */
  function registerSpecies() {
    var svg = PD.petSvg;
    if (!svg) { return; }
    var sp = svg.species;
    if (isArray(sp)) {
      if (sp.indexOf(SPEC.id) < 0) { sp.push(SPEC.id); }
    } else if (sp && typeof sp === 'object') {
      if (!sp[SPEC.id]) { sp[SPEC.id] = { id: SPEC.id, name: SPEC.name, base: SPEC.base }; }
    } else {
      svg.species = ['ryzhik', SPEC.id];
    }
    var calm = svg.calm;
    if (isArray(calm)) { /* не трогаем чужой формат */ }
    else if (calm && typeof calm === 'object') { calm[SPEC.id] = SPEC.calm; }
    else { svg.calm = {}; svg.calm[SPEC.id] = SPEC.calm; }
  }

  function install() {
    try {
      if (!PD.petSvg || typeof PD.petSvg.markup !== 'function') { return false; }
      if (!original) {
        original = PD.petSvg.markup;
        PD.petSvg.markup = markup;
      }
      registerSpecies();
      if (!announced && core) {
        announced = true;
        core.emit('pet:species', { id: SPEC.id, name: SPEC.name });
      }
      return true;
    } catch (e) {
      if (core) { core.emit('pet:species-error', { message: String(e && e.message || e) }); }
      return false;
    }
  }

  function cardSvg() {
    if (!PD.petSvg || !PD.petSvg.VIEWBOX) { return ''; }
    return '<svg class="pd-breathe" viewBox="' + PD.petSvg.VIEWBOX + '" aria-hidden="true">' +
      markup(SPEC.id) + '</svg>';
  }

  function choose() {
    if (state) { state.setPet(SPEC.id); }
    try { localStorage.setItem('pdhw:intro', '1'); } catch (e) {}
    if (save) { save.write(); }
    if (PD.ui && PD.ui.showHome) { PD.ui.showHome(); }
    else {
      var home = document.getElementById('scHome');
      var pick = document.getElementById('scPick');
      var story = document.getElementById('scStory');
      if (pick) { pick.classList.remove('on'); }
      if (story) { story.classList.remove('on'); }
      if (home) { home.classList.add('on'); }
      var el = document.getElementById('scene');
      if (PD.roomKitchen && el && !PD.roomKitchen.isBuilt()) { PD.roomKitchen.attach(el); }
    }
    if (core) { core.emit('ui:done', { pet: SPEC.id }); }
  }

  function upgrade() {
    try {
      var pick = document.getElementById('scPick');
      if (!pick) { return; }
      var lead = pick.querySelector('.pd-sx');
      if (lead && lead.textContent.indexOf('Дружок придёт позже') >= 0) {
        lead.textContent = 'Рыжик рыжий и озорной. Дружок серый и спокойный. Выбери, кто будет жить в домике.';
      }
      var lock = pick.querySelector('.pd-card.lock');
      if (!lock || lock.getAttribute('data-spec') === SPEC.id) { return; }
      lock.setAttribute('data-spec', SPEC.id);
      lock.classList.remove('lock');
      lock.classList.add('sel');
      lock.removeAttribute('aria-disabled');
      lock.setAttribute('role', 'button');
      lock.setAttribute('tabindex', '0');
      lock.setAttribute('aria-label', 'Выбрать Дружка');
      lock.innerHTML = cardSvg() + '<b>' + SPEC.name + '</b><s>' + SPEC.tag + '</s>';
      var rz = pick.querySelector('#pdRyzhik');
      on(lock, 'click', function (e) {
        e.stopPropagation();
        if (rz) { rz.classList.remove('sel'); }
        lock.classList.add('sel');
        choose();
      });
      on(lock, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); }
      });
      if (rz) {
        on(rz, 'click', function () { lock.classList.remove('sel'); rz.classList.add('sel'); });
      }
      var start = pick.querySelector('#pdStart');
      if (start) {
        start.textContent = 'Позвать друга';
        on(start, 'click', function () {
          if (lock.classList.contains('sel') && rz && !rz.classList.contains('sel')) { choose(); }
        });
      }
    } catch (e) {
      if (core) { core.emit('pet:species-error', { message: String(e && e.message || e) }); }
    }
  }

  function watchPick() {
    var pick = document.getElementById('scPick');
    if (!pick) { return; }
    if (window.MutationObserver) {
      if (observer) { observer.disconnect(); }
      observer = new MutationObserver(function () {
        if (pick.querySelector('.pd-card.lock')) { upgrade(); }
      });
      observer.observe(pick, { childList: true, subtree: true });
    }
    upgrade();
  }

  function boot() {
    if (!install()) {
      if (clock) { clock.after('druzhok:install', function () { install(); watchPick(); }, 80); }
      return;
    }
    watchPick();
  }

  if (core) {
    core.ready(boot);
    core.on('ui:done', function (d) {
      if (d && d.pet === SPEC.id && PD.rig && PD.rig.setCalm) { PD.rig.setCalm(SPEC.calm); }
    });
    core.on('destroyed', function () {
      offAll();
      if (observer) { observer.disconnect(); observer = null; }
      if (original && PD.petSvg) { PD.petSvg.markup = original; original = null; }
      if (clock) { clock.cancel('druzhok:install'); }
    });
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else { boot(); }

  PD.petDruzhok = {
    spec: SPEC,
    markup: function () { return markup(SPEC.id); },
    calm: function (id) { return id === SPEC.id ? SPEC.calm : 1; },
    choose: choose,
    refresh: upgrade,
    stats: function () {
      return { installed: !!original, active: state ? state.get().pet === SPEC.id : false,
        speciesForm: isArray(PD.petSvg && PD.petSvg.species) ? 'array' : typeof (PD.petSvg && PD.petSvg.species) };
    }
  };
})();