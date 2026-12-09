/* ============================================================
   Пушистый Друг · pd_state.js  (правка 1: скорости и сигналы)
   Было: сытость .85, настроение .95, бодрость .60 в секунду —
   кот требовал через 8 секунд и валился спать через полминуты.
   Стало: бодрость считается от родительского тайминга сна,
   голод и скука приходят через минуты, а не секунды.
   Сон приходит от бодрости, а не от того, куда укатился клубок.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core;

  var FLOOR = 40;                 /* сытость и настроение ниже не падают */
  var E_FLOOR = 18;               /* бодрость может уйти ниже: это путь ко сну */
  var CEIL = 100;
  var HUNGRY_AT = 55, BORED_AT = 55, TIRED_AT = 30;
  var LOW = 52;                   /* оставлено для совместимости */
  var E_START = 88, SLEEP_GAIN = 3.2;
  var H_RATE = 0.09, F_RATE = 0.11;

  var sleepMin = 18;              /* родитель ставит 15 / 20 / 30 */
  var eRate = energyRate(sleepMin);

  var S = {
    pet: 'ryzhik',
    needs: { hunger: 70, fun: 66, energy: E_START },
    bond: 12, cares: 0, flowers: 0, mood: 'idle',
    sleeping: false, quiet: false, sleepMin: sleepMin
  };
  var sent = { hungry: false, bored: false, tired: false };

  function energyRate(min) {
    var m = Math.max(3, Math.min(120, min || 18));
    return (E_START - TIRED_AT) / (m * 60);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function emit(n, d) { if (core) { core.emit(n, d); } }
  function floorOf(k) { return k === 'energy' ? E_FLOOR : FLOOR; }

  function stage() {
    if (S.flowers >= 9) { return 'fluger'; }
    if (S.flowers >= 4) { return 'veranda'; }
    return 'okoshko';
  }

  function setNeed(k, v) {
    if (!(k in S.needs)) { return; }
    var nv = clamp(v, floorOf(k), CEIL);
    if (nv === S.needs[k]) { return; }
    S.needs[k] = nv;
    emit('need', { key: k, value: nv });
    signals();
  }
  function addNeed(k, d) { setNeed(k, S.needs[k] + d); }

  /* сигналы приходят один раз и снимаются, когда потребность закрыта */
  function signals() {
    var n = S.needs;
    if (!S.sleeping && n.hunger <= HUNGRY_AT && !sent.hungry) { sent.hungry = true; emit('hungry', { value: n.hunger }); }
    if (n.hunger > HUNGRY_AT + 8 && sent.hungry) { sent.hungry = false; }
    if (!S.sleeping && n.fun <= BORED_AT && !sent.bored) { sent.bored = true; emit('bored', { value: n.fun }); }
    if (n.fun > BORED_AT + 8 && sent.bored) { sent.bored = false; }
    if (!S.sleeping && n.energy <= TIRED_AT && !sent.tired) { sent.tired = true; emit('tired', { value: n.energy }); }
    if (n.energy > TIRED_AT + 12 && sent.tired) { sent.tired = false; }
  }

  /* падение только по кадру: вкладку свернули — ничего не течёт */
  function decay(dt) {
    if (S.sleeping) { addNeed('energy', SLEEP_GAIN * dt); return; }
    addNeed('hunger', -H_RATE * dt);
    addNeed('fun', -F_RATE * dt);
    addNeed('energy', -eRate * dt);
  }

  function care() {
    S.cares++;
    S.bond = clamp(S.bond + 4, 0, CEIL);
    emit('care', { cares: S.cares, bond: S.bond });
  }
  function addFlower(n) {
    var before = stage();
    S.flowers = Math.max(0, S.flowers + (n || 1));
    emit('flowers', { flowers: S.flowers });
    var after = stage();
    if (after !== before) { emit('stage', { stage: after }); }
  }
  function setMood(m) { if (S.mood !== m) { S.mood = m; emit('mood', { mood: m }); } }
  function setPet(id) { S.pet = id; emit('pet', { pet: id }); }

  /* родительский тайминг: 15 / 20 / 30 минут до естественного сна */
  function setSleepMinutes(m) {
    sleepMin = Math.max(3, Math.min(120, m || 18));
    S.sleepMin = sleepMin;
    eRate = energyRate(sleepMin);
    emit('sleepTiming', { minutes: sleepMin, rate: eRate });
  }

  function snapshot() {
    return { v: 2, pet: S.pet, hunger: S.needs.hunger, fun: S.needs.fun, energy: S.needs.energy,
      bond: S.bond, cares: S.cares, flowers: S.flowers, mood: S.mood,
      quiet: S.quiet, sleepMin: sleepMin };
  }
  function restore(d) {
    if (!d || typeof d !== 'object') { return false; }
    S.pet = d.pet || 'ryzhik';
    setNeed('hunger', typeof d.hunger === 'number' ? d.hunger : 70);
    setNeed('fun', typeof d.fun === 'number' ? d.fun : 66);
    setNeed('energy', typeof d.energy === 'number' ? d.energy : E_START);
    S.bond = clamp(d.bond || 0, 0, CEIL);
    S.cares = d.cares || 0;
    S.flowers = d.flowers || 0;
    S.mood = d.mood || 'idle';
    S.quiet = !!d.quiet;
    setSleepMinutes(typeof d.sleepMin === 'number' ? d.sleepMin : 18);
    sent = { hungry: false, bored: false, tired: false };
    signals();
    emit('restored', snapshot());
    return true;
  }
  function reset() {
    S.needs = { hunger: 70, fun: 66, energy: E_START };
    S.bond = 0; S.cares = 0; S.flowers = 0; S.mood = 'idle'; S.sleeping = false;
    sent = { hungry: false, bored: false, tired: false };
    emit('reset', snapshot());
  }

  if (core) {
    core.on('sleep', function () { S.sleeping = true; });
    core.on('wake', function () { S.sleeping = false; signals(); });
    core.on('destroyed', function () { S.sleeping = false; });
  }

  PD.state = {
    get: function () { return S; },
    need: function (k) { return S.needs[k]; },
    set: setNeed, add: addNeed, decay: decay, care: care, addFlower: addFlower,
    stage: stage, setMood: setMood, setPet: setPet,
    setSleepMinutes: setSleepMinutes,
    sleepMinutes: function () { return sleepMin; },
    isHungry: function () { return S.needs.hunger <= HUNGRY_AT; },
    isBored: function () { return S.needs.fun <= BORED_AT; },
    isTired: function () { return S.needs.energy <= TIRED_AT; },
    snapshot: snapshot, restore: restore, reset: reset,
    FLOOR: FLOOR, LOW: LOW, HUNGRY_AT: HUNGRY_AT, BORED_AT: BORED_AT, TIRED_AT: TIRED_AT,
    rates: function () { return { hunger: H_RATE, fun: F_RATE, energy: +eRate.toFixed(4) }; }
  };
})();