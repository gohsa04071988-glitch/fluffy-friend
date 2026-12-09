/* ============================================================
   Пушистый Друг · pd_save.js
   Память домика. Версия, атомарная резервная копия, миграция,
   проверка «записал → прочитал → совпало». Тихий сброс запрещён.
   Не знает о DOM. Ошибки не глотает: сообщает шиной.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.save) { return; }
  var core = PD.core, state = PD.state;

  var KEY = 'pdhw:save', BAK = 'pdhw:save:bak', VER = 1;
  var writes = 0, lastRaw = '', lastErr = '', lastSource = 'нет';

  function emit(n, d) { if (core) { core.emit(n, d); } }
  function fail(where, e) {
    lastErr = where + ': ' + (e && e.message ? e.message : String(e));
    emit('save:error', { where: where, message: lastErr });
  }
  function store() {
    try { return window.localStorage || null; } catch (e) { fail('доступ', e); return null; }
  }
  function hash(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  }
  function num(v, def) { return typeof v === 'number' && isFinite(v) ? v : def; }

  /* ---- миграции добавляются одной строкой, старые сейвы не теряются ---- */
  var MIG = {
    0: function (d) {                    /* самый первый формат без версии */
      return { pet: d.pet || 'ryzhik', hunger: num(d.hunger, 64), fun: num(d.fun, 60),
        energy: num(d.energy, 72), bond: num(d.bond, 0), cares: num(d.cares, 0),
        flowers: num(d.flowers, 0), mood: d.mood || 'idle' };
    }
  };
  function migrate(o) {
    var v = num(o.v, 0), d = o.data || o;
    while (v < VER) { var f = MIG[v]; if (!f) { return null; } d = f(d); v++; }
    return d;
  }

  function pack(snap) {
    var body = JSON.stringify(snap);
    return JSON.stringify({ v: VER, ts: Date.now(), sum: hash(body), data: snap });
  }
  function unpack(raw) {
    if (!raw) { return null; }
    var o;
    try { o = JSON.parse(raw); } catch (e) { fail('чтение', e); return null; }
    if (!o || typeof o !== 'object') { return null; }
    var d = migrate(o);
    if (!d) { return null; }
    if (o.sum && hash(JSON.stringify(o.data || o)) !== o.sum) { return null; }   /* побитый сейв */
    if (typeof d.pet !== 'string') { return null; }
    d.hunger = num(d.hunger, 64); d.fun = num(d.fun, 60); d.energy = num(d.energy, 72);
    d.bond = num(d.bond, 0); d.cares = num(d.cares, 0); d.flowers = num(d.flowers, 0);
    return d;
  }

  /* ---- запись: сначала копия последнего хорошего, потом новый ---- */
  function write() {
    var ls = store(); if (!ls || !state) { return false; }
    var raw = pack(state.snapshot());
    if (raw === lastRaw) { return true; }                 /* нечего менять */
    try {
      var prev = ls.getItem(KEY);
      if (prev && unpack(prev)) { ls.setItem(BAK, prev); }
      ls.setItem(KEY, raw);
      var back = ls.getItem(KEY);
      if (back !== raw) {                                  /* запись не легла */
        if (prev) { ls.setItem(KEY, prev); }
        fail('запись', 'прочитанное не совпало с записанным');
        return false;
      }
      lastRaw = raw; writes++; lastErr = '';
      emit('saved', { writes: writes });
      return true;
    } catch (e) { fail('запись', e); return false; }
  }

  /* ---- чтение: основной, при повреждении — резерв ---- */
  function read() {
    var ls = store(); if (!ls) { return null; }
    var d = null;
    try { d = unpack(ls.getItem(KEY)); } catch (e) { fail('чтение', e); }
    if (d) { lastSource = 'основной'; return d; }
    try { d = unpack(ls.getItem(BAK)); } catch (e) { fail('резерв', e); }
    if (d) { lastSource = 'резерв'; emit('save:recovered', {}); return d; }
    lastSource = 'нет';
    return null;
  }

  function apply() {
    var d = read();
    if (!d || !state) { return false; }
    var ok = state.restore(d);
    if (ok) { emit('save:restored', { source: lastSource }); }
    return ok;
  }

  function wipe() {
    var ls = store(); if (!ls) { return false; }
    try { ls.removeItem(KEY); ls.removeItem(BAK); lastRaw = ''; lastSource = 'нет';
      emit('save:wiped', {}); return true; } catch (e) { fail('сброс', e); return false; }
  }

  /* ---- проверка для родительской панели: записал → прочитал → совпало ---- */
  function verify() {
    if (!state) { return { ok: false, detail: 'состояние не готово' }; }
    var before = JSON.stringify(state.snapshot());
    var wrote = write();
    var back = read();
    var same = !!back && JSON.stringify(back) === before;
    return { ok: wrote && same, detail: wrote ? (same ? 'сейв совпал, источник: ' + lastSource : 'прочитанное расходится') : 'запись не прошла' };
  }

  if (core) {
    core.on('pause', write);
    core.on('destroyed', write);
    core.on('reset', function () { lastRaw = ''; write(); });
  }

  PD.save = {
    KEY: KEY, VER: VER,
    write: write, read: read, apply: apply, wipe: wipe, verify: verify,
    stats: function () { return { writes: writes, source: lastSource, error: lastErr }; }
  };
})();