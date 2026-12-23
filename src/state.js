/* The calculation in this browser tab: starting values, loose items, and what stays after a refresh. */
(function () {
  const U = window.Units, ROOM = window.CONFIG.defaultRoom, KEY = window.CONFIG.storeKey || 'acoustic_calc_v1';
  const UNKNOWN = 'Unknown / not sure';

  /* Loose items: key in the saved state, item in data.js, label, whether it is entered as an area, and what one item is */
  const size = (metric, imperial) => (U.imperial ? imperial : metric).replace(/ (?=[×\dcf])/g, '\u00a0');
  const EXTRAS = [
    ['pn', 'panel', 'PET felt wall panels', true, 'Fixed directly to the wall'], ['ch', 'curtain', 'Curtains', true, 'Pleated fabric, the area as it hangs'],
    ['sm', 'small', 'Small acoustic items', false, `Felt art or a tile of about ${size('60 × 60 cm', '2 × 2 ft')}`], ['ds', 'screen', 'Desk screens', false, `Felt, about ${size('160 × 60 cm', '5 × 2 ft')}`],
    ['rd', 'divider', 'Room dividers', false, `Felt, about ${size('120 × 180 cm', '4 × 6 ft')}`], ['pl', 'plant', 'Large plants', false, `In a pot of about ${size('40 cm', '16 in')}`],
  ];

  const mostCommon = list => list.reduce((a, b) => (list.filter(x => x === b).length > list.filter(x => x === a).length ? b : a));

  /* own = which finishes the visitor chose. The others are our guess and follow the room type */
  const START = 'Meeting room', guess = window.ROOM_PRESETS[START];
  const DEFAULTS = {
    step: 1, pn: '', client: '', l: U.fromLen(ROOM.length), w: U.fromLen(ROOM.width), h: U.fromLen(ROOM.height),
    rt: START, fm: guess.fl, wm: guess.wl, cm: guess.cl, fu: guess.fu, w4: null, own: {}, ex: {}, qty: {}, added: 0,
  };

  /* Opening the calculator always starts empty. A refresh continues, and so does a tab that the browser had put to sleep.
   * Going back to the page continues too, but only within the hour: a browser that reopens the tabs of last time reports the same. */
  function continues(at) {
    const how = performance.getEntriesByType('navigation')[0]?.type;
    return how === 'reload' || document.wasDiscarded || (how === 'back_forward' && Date.now() - at < 36e5);
  }

  /* What no longer exists after an update of the calculator falls back to the starting values */
  function check(saved) {
    const s = { ...DEFAULTS, ...saved }, known = (key, dict) => { if (!dict[s[key]]) s[key] = DEFAULTS[key]; };
    known('rt', window.ROOM_PRESETS); known('fm', window.FLOOR_MATERIALS); known('wm', window.WALL_MATERIALS);
    known('cm', window.CEILING_MATERIALS); known('fu', window.FURNISHING);
    if (!s.w4?.every(k => window.WALL_MATERIALS[k])) s.w4 = null;
    const names = new Set(window.PRODUCTS.map(p => p.n));
    s.qty = Object.fromEntries(Object.entries(s.qty).filter(([n]) => names.has(n)));
    return s;
  }

  window.Calculation = {
    UNKNOWN, EXTRAS, mostCommon,
    load() { try { const s = JSON.parse(sessionStorage.getItem(KEY)); return continues(s.at) ? check(s) : DEFAULTS; } catch { return DEFAULTS; } },
    save(s) { try { sessionStorage.setItem(KEY, JSON.stringify({ ...s, at: Date.now() })); } catch { /* storage is blocked: works without */ } },
    clear() { try { sessionStorage.removeItem(KEY); } catch { /* nothing was saved */ } },
  };
})();
