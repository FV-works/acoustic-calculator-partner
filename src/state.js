/* The calculation as the browser keeps it: starting values, loose items, and calculations saved by older versions. */
(function () {
  const U = window.Units, ROOM = window.CONFIG.defaultRoom, KEY = window.CONFIG.storeKey || 'acoustic_calc_v1';
  const UNKNOWN = 'Unknown / not sure', GLASS = 'Glass (facade or partition)';

  /* Names used by calculations saved before 2026-12-22 */
  const RENAMED = {
    'Office': 'Open office', 'Public space': 'Atrium / public space',
    'Hard floor (concrete / tiles / poured)': 'Hard floor (concrete, tiles, terrazzo, epoxy)',
    'Linoleum / vinyl / PVC': 'Linoleum / vinyl / LVT / rubber',
    'Plaster': 'Plaster (gypsum, lime, clay)', 'Glass': GLASS, 'Glass partition wall': GLASS,
    'Acoustic panels with cavity/absorber': 'Acoustic wall panels (cavity or absorber)',
    'Concrete / calcium silicate': 'Concrete / sand-lime brick',
    'Empty / shell': 'Sparse, hard furniture',
    'Wood slat ceiling on felt': 'Wood slat ceiling (suspended + insulation)',
  };

  /* Loose items: key in the saved state, item in data.js, label, and whether it is entered as an area */
  const EXTRAS = [
    ['pn', 'panel', 'PET felt wall panels', true], ['ch', 'curtain', 'Curtains', true], ['sm', 'small', 'Small acoustic items', false],
    ['ds', 'screen', 'Desk screens', false], ['rd', 'divider', 'Room dividers', false], ['pl', 'plant', 'Large plants', false],
  ];

  /* Four walls in order: length, width, length, width */
  const fourWalls = (main, others) => (others.length ? [0, 1, 2, 3].map(i => others[i] || main) : null);
  const mostCommon = list => list.reduce((a, b) => (list.filter(x => x === b).length > list.filter(x => x === a).length ? b : a));

  function migrate(s) {
    ['rt', 'fm', 'wm', 'wb', 'cm', 'cb', 'fu'].forEach(k => { s[k] = RENAMED[s[k]] || s[k]; });
    if (s.wm === 'Mostly glass (>50%)') Object.assign(s, { wm: 'Plaster (gypsum, lime, clay)', wb: GLASS, wp: 60 });
    else if (s.gl > 0) Object.assign(s, { wb: GLASS, wp: s.gl });
    if (Array.isArray(s.w4)) s.w4 = s.w4.map(k => RENAMED[k] || k);
    else if (s.wb && s.wb !== s.wm) {    // second finish as a percentage of all walls
      s.w4 = fourWalls(s.wm, Array(Math.min(3, Math.max(1, Math.round(s.wp / 25)))).fill(s.wb));
    } else if (Array.isArray(s.xw) && s.xw.length) {   // separate walls on a length or width side
      s.w4 = Array(4).fill(s.wm);
      const taken = [];
      s.xw.forEach(x => { const i = (x.s === 'l' ? [0, 2] : [1, 3]).find(n => !taken.includes(n)); if (i !== undefined) { s.w4[i] = x.k; taken.push(i); } });
    }
    if (s.cb && s.cp > 50) s.cm = s.cb;
    if (Array.isArray(s.ex)) {           // checkboxes counted a fixed amount per m² of floor
      const floor = s.l * s.w, had = k => s.ex.includes(k);
      s.ex = {
        ch: Math.round(floor * ((had('Curtains (light)') ? 0.03 : 0) + (had('Curtains (heavy)') ? 0.08 : 0))),
        ds: had('Acoustic desk screens') ? Math.round(floor * 0.07) : 0,
        rd: had('Room dividers') ? Math.round(floor * 0.045) : 0,
      };
    } else if (s.ex.cl) s.ex = { ...s.ex, ch: (s.ex.ch || 0) + Math.round(s.ex.cl / 3), cl: 0 };
    ['wb', 'wp', 'xw', 'cb', 'cp', 'gl'].forEach(k => { delete s[k]; });
    return s;
  }

  const DEFAULTS = {
    step: 1, pn: '', client: '', l: U.fromLen(ROOM.length), w: U.fromLen(ROOM.width), h: U.fromLen(ROOM.height),
    rt: 'Meeting room', fm: 'Carpet tiles (office)', wm: window.term('Plasterboard (standard)'),
    cm: 'Gypsum ceiling (closed)', fu: 'Normal, mostly hard', w4: null, ex: {}, qty: {}, added: 0,
  };

  /* Reads a saved calculation. Names that no longer exist fall back to the starting values. */
  function read(json) {
    const s = migrate({ ...DEFAULTS, ...JSON.parse(json) });
    ['rt', 'fm', 'wm', 'cm', 'fu'].forEach(k => { s[k] = window.term(s[k]); });
    if (Array.isArray(s.w4)) s.w4 = s.w4.map(window.term);
    const known = (key, dict) => { if (!dict[s[key]]) s[key] = DEFAULTS[key]; };
    known('rt', window.ROOM_PRESETS); known('fm', window.FLOOR_MATERIALS); known('wm', window.WALL_MATERIALS);
    known('cm', window.CEILING_MATERIALS); known('fu', window.FURNISHING);
    if (!Array.isArray(s.w4) || s.w4.length !== 4 || !s.w4.every(k => window.WALL_MATERIALS[k])) s.w4 = null;
    const names = new Set(window.PRODUCTS.map(p => p.n));
    s.qty = Object.fromEntries(Object.entries(s.qty || {}).filter(([n, q]) => names.has(n) && q > 0));
    ['l', 'w', 'h'].forEach(k => { if (!(s[k] > 0)) s[k] = DEFAULTS[k]; });
    s.step = Math.min(Math.max(s.step || 1, 1), 4);
    s.added = Math.min(s.added || 0, s.ex.pn || 0);
    return s;
  }

  window.Calculation = {
    UNKNOWN, EXTRAS, DEFAULTS, fourWalls, mostCommon, read,
    load() { try { return read(localStorage.getItem(KEY)); } catch { return DEFAULTS; } },
    save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: works without saving */ } },
    clear() { try { localStorage.removeItem(KEY); } catch { /* nothing was saved */ } },
  };
})();
