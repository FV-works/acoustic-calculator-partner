/* Main app (4-step wizard) */
const { useState, useEffect, useMemo, useRef } = React;
const A = window.Acoustics, U = window.Units, BRAND = window.CONFIG.brand;
const ROOM = window.CONFIG.defaultRoom, say = window.say;
const NL = window.CONFIG.quoteLanguage === 'nl';     // language of the quote mail, not of the app
const UNKNOWN = 'Unknown / not sure';

const GLASS = 'Glass (facade or partition)';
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
const EXTRA_ITEMS = [
  ['pn', 'panel', 'Acoustic wall panels', true], ['sm', 'small', 'Small acoustic items', false], ['pl', 'plant', 'Large plants', false],
  ['ds', 'screen', 'Desk screens', false], ['rd', 'divider', 'Room dividers', false], ['ch', 'curtain', 'Curtains', true],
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

const STORE_KEY = window.CONFIG.storeKey || 'acoustic_calc_v1';

const DEFAULTS = {
  step: 1, pn: '', client: '', l: U.fromLen(ROOM.length), w: U.fromLen(ROOM.width), h: U.fromLen(ROOM.height),
  rt: 'Meeting room', fm: 'Carpet tiles (office)', wm: window.term('Plasterboard (standard)'),
  cm: 'Gypsum ceiling (closed)', fu: 'Normal, mostly hard', w4: null, ex: {}, qty: {}, added: 0,
};

function loadState() {
  try {
    const s = migrate({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY)) });
    // Ignore saved names that no longer exist in the catalogue or lists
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
    return s;
  } catch { return DEFAULTS; }
}

/* Material choice, split into hard and sound-absorbing finishes */
function MaterialOptions({ dict, skip = [] }) {
  const names = Object.keys(dict).filter(k => k !== UNKNOWN && !skip.includes(k));
  const soft = k => A.speech(dict[k]) >= 0.2;
  return [['Hard, reflects sound', names.filter(k => !soft(k))], ['Absorbs sound', names.filter(soft)]].map(([g, list]) => (
    <optgroup label={g} key={g}>{list.map(k => <option key={k}>{k}</option>)}</optgroup>
  ));
}
function MaterialField({ label, value, onChange, dict, hint, plain }) {
  const id = `mat-${label.replace(/\W+/g, '-')}`;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <select id={id} className="field-select" value={value} onChange={e => onChange(e.target.value)}>
        {plain ? Object.keys(dict).map(k => <option key={k}>{k}</option>)
          : <><option>{UNKNOWN}</option><MaterialOptions dict={dict} /></>}
      </select>
      <div className="alpha-hint">{hint || `Absorbs ${Math.round(A.speech(dict[value]) * 100)}% of speech`}</div>
    </div>
  );
}

function App() {
  const saved = useRef(loadState()).current;
  const [step, setStep] = useState(saved.step || 1);
  const [pn, setPn]       = useState(saved.pn);
  const [client, setClient] = useState(saved.client);
  const [l, setL] = useState(saved.l);
  const [w, setW] = useState(saved.w);
  const [h, setH] = useState(saved.h);
  const [rt, setRt]   = useState(saved.rt);
  const [fm, setFm]   = useState(saved.fm);
  const [wm, setWm]   = useState(saved.wm);
  const [cm, setCm]   = useState(saved.cm);
  const [fu, setFu]   = useState(saved.fu);
  const [w4, setW4]   = useState(saved.w4);     // four finishes, or null when all walls are the same
  const [ex, setEx]   = useState(saved.ex || {});
  /* Wall panels added from the fixtures step, on top of what was entered in step 2 */
  const [added, setAdded] = useState(Math.min(saved.added || 0, (saved.ex || {}).pn || 0));
  const addPanels = v => { setAdded(a => Math.max(0, a + v)); setEx(prev => ({ ...prev, pn: Math.max(0, (prev.pn || 0) + v) })); };
  const [qty, setQty] = useState(saved.qty || {});
  const [fam, setFam]       = useState('All');
  const [search, setSearch] = useState('');
  const [lmRange, setLmRange] = useState(window.LM_BOUNDS);
  const [eqRange, setEqRange] = useState(window.EQ_BOUNDS);
  const [cctSel, setCctSel] = useState([]);
  const [dimSel, setDimSel] = useState([]);
  const [sortBy, setSortBy] = useState('fewest');
  const [shown, setShown] = useState(24);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [announce, setAnnounce] = useState('');

  const [ls, setLs] = useState(U.fmtLen(saved.l));
  const [ws, setWs] = useState(U.fmtLen(saved.w));
  const [hs, setHs] = useState(U.fmtLen(saved.h));

  /* Autosave */
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ step, pn, client, l, w, h, rt, fm, wm, cm, fu, w4, ex, qty, added })); } catch {}
  }, [step, pn, client, l, w, h, rt, fm, wm, cm, fu, w4, ex, qty, added]);

  /* ── Calculation (see acoustics.js) ── */
  const use = window.ROOM_PRESETS[rt].use;
  const room = useMemo(() => {
    return {
      l, w, h,
      floor: window.FLOOR_MATERIALS[fm],
      walls: w4 ? A.mixWalls(l, w, window.WALL_MATERIALS[wm], w4.map((k, i) => ({ a: window.WALL_MATERIALS[k], s: i % 2 ? 'w' : 'l' }))) : window.WALL_MATERIALS[wm],
      ceiling: window.CEILING_MATERIALS[cm],
      furnishing: window.FURNISHING[fu],
      extras: EXTRA_ITEMS.map(([k, item, , area]) => A.scale(window.EXTRAS[item], area ? U.fromArea(ex[k] || 0) : ex[k] || 0)),
    };
  }, [l, w, h, fm, wm, cm, fu, w4, ex]);

  const PP = window.PRODUCTS;
  const sp = useMemo(() => PP.filter(x => qty[x.n] > 0).map(x => ({ ...x, q: qty[x.n] })), [qty]);
  const calc = useMemo(() => A.calculate(room, sp, use), [room, sp, use]);
  const hasProducts = sp.length > 0;
  /* How many of each fixture this room needs on its own: 0 = none needed, null = not enough alone */
  const base = useMemo(() => A.calculate(room, [], use), [room, use]);
  /* How many of each fixture for both levels. `need`: in the empty room, for the order of the list, so
   * cards never jump while choosing. `left`: still needed on top of what is chosen, shown on the cards. */
  const countAll = chosen => {
    const count = (p, level) => A.countToTarget(room, chosen, use, p, 0, level);
    return Object.fromEntries(PP.map(p => [p.n, { target: count(p, 'target'), ideal: count(p, 'ideal') }]));
  };
  const need = useMemo(() => countAll([]), [room, use]);
  const left = useMemo(() => (hasProducts ? countAll(sp) : need), [need, sp]);
  const count = sp.reduce((s, p) => s + p.q, 0);
  const rating = calc.rating;
  const lAb = A.speech(calc.fixtures), rAb = A.speech(calc.total);
  const wallLen = i => (i % 2 ? w : l);
  const sameWalls = !w4 || w4.every(k => k === w4[0]);
  const wallLabel = !w4 ? wm : sameWalls ? w4[0] : [...new Set(w4)]
    .map(k => `${k} (${w4.flatMap((x, i) => (x === k ? [`${U.fmtLen(wallLen(i))} ${U.len}`] : [])).join(' + ')})`).join('; ');
  const extraLabels = EXTRA_ITEMS.filter(([k]) => ex[k] > 0)
    .map(([k, , label, area]) => `${ex[k]}${area ? ` ${U.area}` : '×'} ${label.toLowerCase()}`);

  /* Announce the live result to assistive tech (steps 3–4) */
  useEffect(() => {
    if (step < 3) return;
    setAnnounce(`Reverberation time ${secs(calc.after)} seconds. ${rating.text}.`);
  }, [calc.after, step, rating.text]);

  /* Start every step at the top, with focus on its heading */
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const el = document.querySelector('[data-step-title]');
    if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'end' }); }
    window.scrollTo(0, 0);
  }, [step]);

  /* ── Helpers ── */
  const setPreset = (key) => {
    const p = window.ROOM_PRESETS[key], old = window.ROOM_PRESETS[rt];
    if (!p || key === rt) return;
    setRt(key);
    // Materials the user entered are only replaced when they agree
    const own = fm !== old.fl || wm !== old.wl || cm !== old.cl || fu !== old.fu || Object.values(ex).some(v => v > 0)
      || JSON.stringify(w4) !== JSON.stringify(fourWalls(old.wl, old.extra || []));
    if (own && !window.confirm('Use typical materials for this room type? Choose Cancel to keep the materials you entered.')) return;
    if (p.fl) setFm(p.fl); if (p.wl) setWm(p.wl);
    if (p.cl) setCm(p.cl); if (p.fu) setFu(p.fu);
    setEx({}); setAdded(0); setW4(fourWalls(p.wl, p.extra || []));
  };
  const setAllWalls = k => { setWm(k); if (w4) setW4(Array(4).fill(k)); };
  const toggleWalls = () => { if (w4) { setWm(mostCommon(w4)); setW4(null); } else setW4(Array(4).fill(wm)); };
  const resetAll = () => {
    if (!window.confirm('Start a new calculation? This clears the current room and fixtures.')) return;
    try { localStorage.removeItem(STORE_KEY); } catch {}
    location.reload();
  };
  const setQtyFor = (name, val) => {
    const v = Math.max(0, Math.floor(Number(val) || 0));
    setQty(prev => {
      if (v <= 0) { const { [name]: _, ...rest } = prev; return rest; }
      return { ...prev, [name]: Math.min(v, 999) };
    });
  };

  /* What goes along with a quote request or a report download */
  const formContext = () => ({
    project: pn.trim(),
    client: client.trim(),
    room: { size: `${U.fmtLen(l)} × ${U.fmtLen(w)} × ${U.fmtLen(h)} ${U.len} (${Math.round(U.toVol(calc.vol))} ${U.vol})`, type: rt, finishes: [
      `${NL ? 'Vloer' : 'Floor'}: ${fm}`, `${NL ? 'Wanden' : 'Walls'}: ${wallLabel}`, `${NL ? 'Plafond' : 'Ceiling'}: ${cm}`, `${NL ? 'Inrichting' : 'Furnishing'}: ${fu}`,
      ...(extraLabels.length ? [`${NL ? 'Ook aanwezig' : 'Also in the room'}: ${extraLabels.join(', ')}`] : []),
    ] },
    results: {
      rtBefore: secs(calc.before), rtAfter: secs(calc.after),
      reductionPct: Math.round(calc.reduction), reached: calc.after <= calc.target,
      goal: NL ? `${secs(calc.target)} s of korter (ideaal: ${secs(calc.ideal)} s)` : `${secs(calc.target)} s or less (ideal: ${secs(calc.ideal)} s)`,
    },
    products: sp.map(p => {
      const { watt, lm } = (window.PRODUCT_SPECS || {})[p.n] || {};
      return { name: window.displayName(p.n), qty: p.q, dimension: window.getProductDimension(p),
        specs: [watt && `${watt} W`, lm && `${lm} lm`].filter(Boolean).join(', ') };
    }),
  });

  const [mail, setMail] = useState(''), [firm, setFirm] = useState('');
  const [mailErr, setMailErr] = useState(false);
  const [reportState, setReportState] = useState('idle');   // idle | busy | error
  const handleDownloadReport = async () => {
    if (!window.isEmail(mail)) {
      setMailErr(true);
      setAnnounce('Please enter a valid email address to download the report.');
      const el = document.getElementById('report-email');
      if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
      return;
    }
    setReportState('busy');
    try {
      await window.generateReportPDF({
        projectName: pn.trim(), client: client.trim(), dateStr: printDate,
        roomType: rt, l, w, h, calc, count,
        summary: headline(calc, rt, hasProducts),
        warnings: calc.warnings.map(k => window.WARNINGS[k]),
        segments: window.absorptionSegments(calc),
        floorMaterial: fm, wallMaterial: wallLabel, ceilingMaterial: cm, furnishing: fu,
        extras: extraLabels,
        unknown: [fm, cm, ...(w4 || [wm])].includes(UNKNOWN),
        fixtures: sp.map(p => {
          const specs = (window.PRODUCT_SPECS || {})[p.n] || {};
          return {
            name: window.displayName(p.n), family: p.f, qty: p.q,
            eqEach: p.eq, eqTotal: p.q * A.speech(p.oct), e27: (specs.cct || []).some(c => c === 'E26' || c === 'E27'),
            dimension: window.getProductDimension(p), img: specs.img, watt: specs.watt, lm: specs.lm,
          };
        }),
      });
      setReportState('idle');
      window.submitReport({ contact: { email: mail.trim(), company: firm.trim() }, ...formContext() });
    } catch (e) { setReportState('error'); }
  };

  const parseDim = v => parseFloat(String(v).replace(',', '.')) || 0;
  const clampDim = v => { const n = parseDim(v); return n > 0 ? Math.min(n, U.maxLen) : U.minLen; };
  const dimField = (val, setStr, setNum) => ({
    value: val,
    onChange: e => { setStr(e.target.value); const p = parseDim(e.target.value); if (p > 0 && p <= U.maxLen) setNum(U.fromLen(p)); },
    onBlur:   e => { const v = clampDim(e.target.value); setNum(U.fromLen(v)); setStr(String(v)); },
  });

  const next = () => setStep(s => Math.min(s + 1, 4));
  const prev = () => setStep(s => Math.max(s - 1, 1));
  const goTo = (s) => setStep(s);

  const q = search.trim().toLowerCase();
  const [LM_MIN, LM_MAX] = window.LM_BOUNDS;
  const [EQ_MIN, EQ_MAX] = window.EQ_BOUNDS;
  const specOf = p => (window.PRODUCT_SPECS || {})[p.n] || {};
  const matchesLm = p => {
    const lm = specOf(p).lm;
    if (lm == null) return lmRange[0] === LM_MIN && lmRange[1] === LM_MAX;
    return lm >= lmRange[0] && lm <= lmRange[1];
  };
  const matchesEq = p => p.eq >= eqRange[0] && p.eq <= eqRange[1];
  const matchesCct = p => {
    if (!cctSel.length) return true;
    const buckets = window.cctBucketsFor(specOf(p).cct);
    return cctSel.some(c => buckets.has(c));
  };
  const matchesDim = p => {
    if (!dimSel.length) return true;
    const buckets = window.dimBucketsFor(specOf(p).dim);
    return dimSel.some(d => buckets.has(d));
  };
  const filtered = PP
    .filter(x => !x.hidden && (fam === 'All' || x.f === fam) && (!q || x.n.toLowerCase().includes(q))
      && matchesLm(x) && matchesEq(x) && matchesCct(x) && matchesDim(x))
    .sort((a, b) => {
      if (sortBy === 'fewest') {
        // First the numbers people would really hang in this room, fewest first
        const n = p => need[p.n].target || need[p.n].ideal || 1e4, fit = p => (fitsRoom(p, n(p), base.floorArea) ? 0 : 1);
        return base.after <= base.ideal ? 0 : fit(a) - fit(b) || n(a) - n(b);
      }
      if (sortBy === 'eq-asc')  return a.eq - b.eq;
      if (sortBy === 'eq-desc') return b.eq - a.eq;
      if (sortBy === 'alpha')   return a.n.localeCompare(b.n);
      return 0;
    });
  const toggleSel = (sel, setSel, v) => setSel(sel.includes(v) ? sel.filter(x => x !== v) : [...sel, v]);
  const filtersActive = fam !== 'All'
    || lmRange[0] !== LM_MIN || lmRange[1] !== LM_MAX
    || eqRange[0] !== EQ_MIN || eqRange[1] !== EQ_MAX
    || cctSel.length > 0 || dimSel.length > 0;
  const activeFilterCount = [
    fam !== 'All',
    lmRange[0] !== LM_MIN || lmRange[1] !== LM_MAX,
    eqRange[0] !== EQ_MIN || eqRange[1] !== EQ_MAX,
    cctSel.length > 0,
    dimSel.length > 0,
  ].filter(Boolean).length;
  const resetSpecFilters = () => {
    setFam('All'); setLmRange(window.LM_BOUNDS); setEqRange(window.EQ_BOUNDS);
    setCctSel([]); setDimSel([]);
  };

  const printDate = new Date().toLocaleDateString(window.CONFIG.locale, { year:'numeric', month:'long', day:'numeric' });

  return (
    <div className="app-shell">

      <LiveRegion message={announce} />

      {/* ── Header ── */}
      <div className="app-header">
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          {window.CONFIG.logo
            ? <img src={window.CONFIG.logo} alt={BRAND} style={{ height:26, filter: window.CONFIG.logoInvert ? 'invert(1)' : 'none', objectFit:'contain' }} />
            : <b style={{ fontSize:18, color:'var(--text)' }}>{BRAND}</b>}
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost btn-sm"
            onClick={resetAll}>
            New
          </button>
          <button className="btn btn-primary btn-sm"
            style={step < 4 ? { display:'none' } : {}} disabled={reportState === 'busy'}
            onClick={handleDownloadReport}>
            Download PDF
          </button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      <nav className="progress-bar" aria-label="Steps">
        {[
          { n:1, label:'Space' },
          { n:2, label:'Materials' },
          { n:3, label:'Fixtures' },
          { n:4, label:'Result & Report' },
        ].map((s, i) => (
          <React.Fragment key={s.n}>
            {i > 0 && <div className="progress-connector"></div>}
            <button type="button" className={`progress-step ${step === s.n ? 'active' : ''} ${step > s.n ? 'done' : ''}`}
              aria-current={step === s.n ? 'step' : undefined} onClick={() => goTo(s.n)}>
              <span className="step-num">{step > s.n ? '✓' : s.n}</span>
              <span className="step-label">{s.label}</span>
            </button>
          </React.Fragment>
        ))}
      </nav>

      {/* ══════════════════════════════════════════
          STEP 1 — Space
          ══════════════════════════════════════════ */}
      {step === 1 && (
        <>
        <div className="step-container">
          <div className="step-content">

            <div className="t-section-label">Room</div>
            <h1 className="t-step-title" data-step-title tabIndex={-1}>Define your space</h1>
            <p className="t-step-subtitle">Enter the dimensions and choose the room type. The calculation starts straight away.</p>

            {/* Dimensions + IsoRoom */}
            <div className="dims-row">
              <div style={{ flex:1 }}>
                <div className="dim-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="dim-l">Length ({U.len})</label>
                    <input id="dim-l" className="field-input" type="text" inputMode="decimal" {...dimField(ls, setLs, setL)} />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="dim-w">Width ({U.len})</label>
                    <input id="dim-w" className="field-input" type="text" inputMode="decimal" {...dimField(ws, setWs, setW)} />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="dim-h">Height ({U.len})</label>
                    <input id="dim-h" className="field-input" type="text" inputMode="decimal" {...dimField(hs, setHs, setH)} />
                  </div>
                </div>
                <div className="volume-info">
                  <span className="vol-number"><AnimatedNumber value={U.toVol(calc.vol)} decimals={0} /> {U.vol}</span> volume
                  {' · '}<span className="vol-number"><AnimatedNumber value={U.toArea(calc.floorArea)} decimals={0} /> {U.area}</span> floor
                  {' · '}<span className="vol-number"><AnimatedNumber value={U.toArea(calc.wallArea)} decimals={0} /> {U.area}</span> walls
                </div>
              </div>
              <div className="iso-wrap" aria-hidden="true">
                <IsoRoom l={U.toLen(l)} w={U.toLen(w)} h={U.toLen(h)} size={150} />
              </div>
            </div>

            {/* Room type */}
            <div style={{ marginTop:4 }}>
              <div className="field-label" style={{ marginBottom:8 }}>Room type</div>
              {[...new Set(Object.values(window.ROOM_PRESETS).map(p => p.group))].map(g => (
                <div className="preset-row" role="group" aria-label={g} key={g}>
                  <div className="preset-group">{g}</div>
                  {Object.keys(window.ROOM_PRESETS).filter(k => window.ROOM_PRESETS[k].group === g).map(k => (
                    <button type="button" key={k} className={`preset-card ${rt === k ? 'active' : ''}`}
                      aria-pressed={rt === k} onClick={() => setPreset(k)}>{k}</button>
                  ))}
                </div>
              ))}
              <p className="help">Each type starts as a typical room without acoustic treatment. You can enter the real materials in the next step.</p>
            </div>

            <div className="step-nav">
              <div></div>
              <button className="btn btn-primary" onClick={next}>Materials →</button>
            </div>
          </div>
        </div>
        <LiveMeter calc={calc} />
        </>
      )}

      {/* ══════════════════════════════════════════
          STEP 2 — Materials & Furnishing
          ══════════════════════════════════════════ */}
      {step === 2 && (
        <>
        <div className="step-container">
          <div className="step-content">

            <div className="t-section-label">Materials</div>
            <h1 className="t-step-title" data-step-title tabIndex={-1}>Materials and furnishing</h1>
            <p className="t-step-subtitle">Choose the main finish of each surface. “Unknown” counts as a hard surface.</p>

            <div className="two-col" style={{ marginTop:24 }}>
              <MaterialField label="Floor" value={fm} onChange={setFm} dict={window.FLOOR_MATERIALS} />
              <MaterialField label="Ceiling" value={cm} onChange={setCm} dict={window.CEILING_MATERIALS} />
              <MaterialField label="Furnishing" value={fu} onChange={setFu} dict={window.FURNISHING} plain hint={window.FURNISHING_TEXT[fu]} />
              <div className="field">
                <label className="field-label" htmlFor="mat-walls">Walls (all 4)</label>
                <select id="mat-walls" className="field-select" value={sameWalls ? (w4 ? w4[0] : wm) : ''} onChange={e => setAllWalls(e.target.value)}>
                  {!sameWalls && <option value="" disabled>Different per wall, see below</option>}
                  <option>{UNKNOWN}</option><MaterialOptions dict={window.WALL_MATERIALS} />
                </select>
                <button type="button" className="link-btn" aria-expanded={!!w4} onClick={toggleWalls}>{w4 ? 'Use one finish for all walls' : 'Define all 4 walls'}</button>
              </div>
            </div>

            {w4 && (
              <div className="four-walls" role="group" aria-label="Finish per wall">
                {w4.map((k, i) => (
                  <div className="field" key={i}>
                    <label className="field-label" htmlFor={`wall-${i}`}>Wall {i + 1} ({U.fmtLen(wallLen(i))} {U.len})</label>
                    <select id={`wall-${i}`} className="field-select" value={k} onChange={e => setW4(w4.map((x, n) => (n === i ? e.target.value : x)))}>
                      <option>{UNKNOWN}</option><MaterialOptions dict={window.WALL_MATERIALS} />
                    </select>
                  </div>
                ))}
              </div>
            )}

            <div className="extras-head">
              <h2 id="extras-title">Already in the room? <span>Optional</span></h2>
              <p>Other items that absorb sound. Small items are felt art, tiles or objects of about {U.imperial ? '2 × 2 ft' : '60 × 60 cm'}.</p>
            </div>
            <div className="extras-row" role="group" aria-labelledby="extras-title">
              {EXTRA_ITEMS.map(([k, , label, area]) => (
                <div className="field" key={k}>
                  <label className="field-label" htmlFor={`ex-${k}`}>{label} <span>{area ? U.area : 'pieces'}</span></label>
                  <input id={`ex-${k}`} className="field-input" type="number" min="0" max="5000" value={ex[k] || ''} placeholder="0"
                    onChange={e => { const v = Math.min(5000, Math.max(0, Math.floor(Number(e.target.value) || 0))); setEx(prev => ({ ...prev, [k]: v })); if (k === 'pn') setAdded(0); }} />
                </div>
              ))}
            </div>

            <div className="step-nav">
              <button className="btn btn-ghost" onClick={prev}>← Back</button>
              <button className="btn btn-primary" onClick={next}>Select fixtures →</button>
            </div>
          </div>
        </div>
        <LiveMeter calc={calc} />
        </>
      )}

      {/* ══════════════════════════════════════════
          STEP 3 — Select Fixtures
          ══════════════════════════════════════════ */}
      {step === 3 && (
        <>
        <div className="split-layout">

          {/* Catalog */}
          <div className="split-main">
            <div className="catalog-head">
              <div>
                <div className="t-section-label">Fixtures</div>
                <h1 className="t-step-title" data-step-title tabIndex={-1}>Add {BRAND} fixtures</h1>
              </div>
              <div style={{ display:'flex', gap:8 }}>
                <select className="field-select" value={sortBy} onChange={e => setSortBy(e.target.value)}
                  style={{ width:185, fontSize:12 }} aria-label="Sort products">
                  <option value="fewest">Sort: fewest needed</option>
                  <option value="catalog">{say('Sort: catalogue', 'Sort: catalog')}</option>
                  <option value="eq-asc">Absorption ↑</option>
                  <option value="eq-desc">Absorption ↓</option>
                  <option value="alpha">A–Z</option>
                </select>
                <input className="field-input" type="search" placeholder="Search products…" aria-label="Search products"
                  value={search} onChange={e => setSearch(e.target.value)}
                  style={{ maxWidth:200, fontSize:12 }} />
              </div>
            </div>

            <div className="filter-panel">
              <div className="filter-panel-head">
                <button type="button" className="filter-panel-toggle"
                  onClick={() => setFiltersOpen(o => !o)}
                  aria-expanded={filtersOpen} aria-controls="step3-filter-body">
                  <svg className="filter-funnel-icon" width="15" height="15"
                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 4h18l-7 8v6l-4 2v-8z" />
                  </svg>
                  <span className="filter-panel-label">Filter</span>
                  {activeFilterCount > 0 && <span className="filter-count-badge">{activeFilterCount}</span>}
                  <svg className={`filter-chevron ${filtersOpen ? 'open' : ''}`} width="12" height="12"
                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
                {filtersActive && (
                  <button className="filter-reset-btn"
                    onClick={e => { e.stopPropagation(); resetSpecFilters(); }}>Reset filters</button>
                )}
              </div>

              <div id="step3-filter-body" className={`filter-panel-body ${filtersOpen ? 'open' : ''}`} hidden={!filtersOpen}>
                <div className="filter-panel-body-inner">

                  <div className="filter-row">
                    <div className="filter-tabs" style={{ marginBottom:0 }}>
                      {window.FAMILIES.map(f => (
                        <button key={f} aria-pressed={fam === f} className={`filter-tab ${fam === f ? 'active' : ''}`}
                          onClick={() => setFam(f)}>{f}</button>
                      ))}
                    </div>
                  </div>

                  <div className="filter-row">
                    <div className="filter-row-label">
                      <span>Light output</span>
                      <span className="filter-row-value">{lmRange[0]}–{lmRange[1]} lm</span>
                    </div>
                    <DualRangeSlider min={LM_MIN} max={LM_MAX} value={lmRange} onChange={setLmRange}
                      labelMin="Minimum light output (lm)" labelMax="Maximum light output (lm)" />
                  </div>

                  <div className="filter-row">
                    <div className="filter-row-label"><span>{say('Colour', 'Color')} temperature</span></div>
                    <div className="filter-tabs" style={{ marginBottom:0 }}>
                      {window.CCT_BUCKETS.map(c => (
                        <button key={c} aria-pressed={cctSel.includes(c)} className={`filter-tab ${cctSel.includes(c) ? 'active' : ''}`}
                          onClick={() => toggleSel(cctSel, setCctSel, c)}>
                          {c === 'TW' ? 'Tunable white' : (c === 'E27' || c === 'Other') ? c : `${c} K`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="filter-row">
                    <div className="filter-row-label"><span>Dimming</span></div>
                    <div className="filter-tabs" style={{ marginBottom:0 }}>
                      {window.DIM_BUCKETS.map(d => (
                        <button key={d} aria-pressed={dimSel.includes(d)} className={`filter-tab ${dimSel.includes(d) ? 'active' : ''}`}
                          onClick={() => toggleSel(dimSel, setDimSel, d)}>{({ TE:'Trailing edge', 'NON-DIM':'Not dimmable' })[d] || d}</button>
                      ))}
                    </div>
                  </div>

                  <div className="filter-row">
                    <div className="filter-row-label">
                      <span>Sound absorption</span>
                      <span className="filter-row-value">{U.toArea(eqRange[0]).toFixed(U.imperial ? 1 : 2)}–{U.fmtAbs(eqRange[1], 2)}</span>
                    </div>
                    <DualRangeSlider min={EQ_MIN} max={EQ_MAX} step={0.01} value={eqRange} onChange={setEqRange}
                      labelMin="Minimum equivalent absorption" labelMax="Maximum equivalent absorption" />
                  </div>

                </div>
              </div>
            </div>

            <div className="product-grid">
              {filtered.slice(0, shown).map(p => (
                <ProductCard key={p.n} product={p} qty={qty[p.n] || 0}
                  need={left[p.n]} started={hasProducts} onSetQty={v => setQtyFor(p.n, v)} />
              ))}
            </div>
            {filtered.length > shown && (
              <div style={{ textAlign:'center', padding:'20px 0' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShown(filtered.length)}>Show all {filtered.length} fixtures</button>
              </div>
            )}
            {filtered.length === 0 && (
              <div style={{ textAlign:'center', padding:40, color:'var(--text-sec)', fontSize:13 }}>
                No products match{search ? ` “${search}”` : ''}{filtersActive ? ' with these filters' : ''}.{' '}
                <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); resetSpecFilters(); }}>Clear search and filters</button>
              </div>
            )}
            <div className="step-nav only-narrow">
              <button className="btn btn-ghost" onClick={prev}>← Back</button>
              <button className="btn btn-primary" onClick={next}>View result →</button>
            </div>
          </div>

          {/* Sidebar */}
          <div className="split-sidebar">
            <div className="t-section-label">Live result</div>
            <LivePanel calc={calc} hasProducts={hasProducts} need={need} products={PP} />

            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:8 }}>
              <div className="t-section-label" style={{ margin:0 }}>Selected fixtures</div>
              {sp.length > 0 && (
                <button onClick={() => setQty({})}
                  title="Remove all selected fixtures" aria-label="Remove all selected fixtures"
                  style={{ background:'none', border:'none', color:'var(--text-sec)', cursor:'pointer',
                    fontSize:12, display:'flex', alignItems:'center', gap:3, padding:4 }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
                  </svg>
                  Clear all
                </button>
              )}
            </div>
            {sp.length > 0 ? (
              <div style={{ background:'var(--bg)', borderRadius:'var(--radius)', padding:10, marginBottom:12 }}>
                {sp.map(p => (
                  <div key={p.n} style={{ padding:'6px 0', borderBottom:'1px solid var(--border)' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
                      <span style={{ color:'var(--text)', fontSize:12, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginRight:6 }}>{window.displayName(p.n)}</span>
                      <button onClick={() => setQtyFor(p.n, 0)}
                        style={{ background:'none', border:'none', color:'var(--text-sec)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'4px 6px', flexShrink:0 }}
                        aria-label={`Remove ${window.displayName(p.n)}`}>×</button>
                    </div>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
                      <NumberStepper
                        value={p.q}
                        onChange={v => setQtyFor(p.n, v)}
                        min={0} max={999} step={1} size="sm"
                        label={`Quantity — ${p.n}`}
                      />
                      <span style={{ color:'var(--accent)', fontWeight:600, fontFamily:'var(--font-mono)', fontSize:12 }}>
                        {U.fmtAbs(p.q * A.speech(p.oct))}
                      </span>
                    </div>
                  </div>
                ))}
                <div style={{ display:'flex', justifyContent:'space-between', paddingTop:8, marginTop:4, fontWeight:700, color:'var(--accent)', fontSize:12, borderTop:'2px solid var(--accent)' }}>
                  <span>Total</span>
                  <span><AnimatedNumber value={U.toArea(lAb)} suffix={` ${U.abs}`} /></span>
                </div>
              </div>
            ) : (
              <div style={{ padding:'8px 0 18px', color:'var(--text-sec)', fontSize:13, lineHeight:1.6 }}>
                Select fixtures from the {say('catalogue', 'catalog')} using the + button.
              </div>
            )}

            {(calc.after > calc.target || !hasProducts || added > 0) && <FewerFixtures calc={calc} fixtures={sp} room={room} use={use} products={PP} added={added} onAdd={v => addPanels(v)} onUndo={() => addPanels(-added)} onMaterials={() => goTo(2)} />}
            <div className="sidebar-actions">
              <button className="btn btn-primary" style={{ width:'100%', justifyContent:'center' }} onClick={next}>View result →</button>
              <button className="btn btn-ghost" style={{ width:'100%', justifyContent:'center', marginTop:6 }} onClick={prev}>← Back</button>
            </div>
          </div>
        </div>
        <LiveMeter calc={calc} />
        </>
      )}

      {/* ══════════════════════════════════════════
          STEP 4 — Result & Report
          ══════════════════════════════════════════ */}
      {step === 4 && (
        <div className="step-container">
          <div className="step-content" key="s3" style={{ maxWidth:720 }}>

            <div className="t-section-label">Result</div>
            <h1 className="t-step-title" data-step-title tabIndex={-1}>{hasProducts ? `What ${BRAND} changes` : 'Your room today'}</h1>

            <div className="result-hero-v2">
              <div className="rh2-number">
                <div className="rh2-label">{hasProducts ? 'Before' : 'Now'}</div>
                <div className="rh2-value" style={{ color:'#a9b6c8' }}>{secs(calc.before)}</div>
                <div className="rh2-unit">seconds</div>
              </div>
              {hasProducts && <div className="rh2-arrow" aria-hidden="true">→</div>}
              {hasProducts && (
                <div className="rh2-number">
                  <div className="rh2-label">With {BRAND}</div>
                  <div className="rh2-value" style={{ color:'var(--accent)' }}>{secs(calc.after)}</div>
                  <div className="rh2-unit">seconds</div>
                </div>
              )}
              <div className={`rh2-status ${rating.level}`}>
                <b>{rating.text}</b>
                <span>Recommended {goalText(calc)}</span>
                <span>Ideal {idealText(calc)}</span>
              </div>
            </div>
            <p className="result-headline">{headline(calc, rt, hasProducts)}</p>

            {!hasProducts && (
              <div style={{ marginBottom:20 }}>
                <RoomStatus base={base} need={need} products={PP} />
                <button className="btn btn-primary btn-sm" onClick={prev}>Choose fixtures</button>
              </div>
            )}

            <MetricCards calc={calc} hasProducts={hasProducts} count={count} />
            <FrequencyChart calc={calc} hasProducts={hasProducts} />
            <AbsorptionDonut calc={calc} />
            <Warnings calc={calc} roomType={rt} />

            {/* Room details */}
            <div style={{ marginBottom:20, marginTop:20 }}>
              <div className="t-section-label">Room details</div>
              <table className="summary-table">
                <tbody>
                  <tr><td className="row-label">Dimensions</td><td className="row-value">{U.fmtLen(l)} × {U.fmtLen(w)} × {U.fmtLen(h)} {U.len}</td></tr>
                  <tr><td className="row-label">Volume</td><td className="row-value">{Math.round(U.toVol(calc.vol)).toLocaleString(window.CONFIG.locale)} {U.vol}</td></tr>
                  <tr><td className="row-label">Room type</td><td className="row-value">{rt}, recommended {goalText(calc)}</td></tr>
                  <tr><td className="row-label">Floor</td><td className="row-value">{fm}</td></tr>
                  <tr><td className="row-label">Walls</td><td className="row-value">{wallLabel}</td></tr>
                  <tr><td className="row-label">Ceiling</td><td className="row-value">{cm}</td></tr>
                  <tr className="row-total"><td>Absorption without fixtures</td><td className="row-value">{U.fmtAbs(rAb)}</td></tr>
                </tbody>
              </table>
            </div>

            {/* Fixture table */}
            {hasProducts && (
              <div style={{ marginBottom:20 }}>
                <div className="t-section-label">Specified fixtures</div>
                <table className="summary-table">
                  <thead>
                    <tr>
                      <td style={{ color:'var(--text-sec)', fontSize:12, fontWeight:600 }}>Product</td>
                      <td className="row-value" style={{ color:'var(--text-sec)', fontSize:12, fontWeight:600 }}>Qty</td>
                      <td className="row-value" style={{ color:'var(--text-sec)', fontSize:12, fontWeight:600 }}>Each</td>
                      <td className="row-value" style={{ color:'var(--text-sec)', fontSize:12, fontWeight:600 }}>Total</td>
                    </tr>
                  </thead>
                  <tbody>
                    {sp.map(p => (
                      <tr key={p.n}>
                        <td style={{ color:'var(--text)' }}>{window.displayName(p.n)}</td>
                        <td className="row-value">{p.q}×</td>
                        <td className="row-value">{U.fmtAbs(p.eq, 2)}</td>
                        <td className="row-value" style={{ color:'var(--accent)', fontWeight:600 }}>{U.fmtAbs(p.q * A.speech(p.oct))}</td>
                      </tr>
                    ))}
                    <tr className="row-total">
                      <td>Total with ideal placement</td>
                      <td className="row-value">{count}×</td>
                      <td className="row-value"></td>
                      <td className="row-value">{U.fmtAbs(lAb)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            <details className="method">
              <summary>How we calculate this</summary>
              <p>We use the Sabine formula for six frequency bands from 125 to 4000 Hz. The headline figure is the average from 250 to 4000 Hz, weighted by how much each band adds to understanding speech (ANSI S3.5). Room and fixtures are treated the same way. The ideal value follows DIN 18041:2016 and depends on the use and size of the room; for meeting rooms, classrooms and auditoriums it is the upper end of the tolerance range. The recommended value is 20% above it: our own practical limit, not part of the norm.</p>
              <p>Room noise is estimated from the added absorption, assuming sound spreads evenly. Background noise is not included.</p>
              <p>This is an estimate. Room shape, placement and actual finishes can shift the result; a difference of around 20% is normal in practice. The result assumes ideal placement, above or close to where people talk.</p>
            </details>

            {/* Report form — hidden in print */}
            <div className="no-print" style={{ marginTop:32, paddingTop:24, borderTop:'1px solid var(--border)' }}>
              <div className="t-section-label">Report</div>
              <h2 style={{ fontSize:20, fontWeight:300, color:'var(--text)', marginBottom:4 }}>Generate report</h2>
              <p style={{ fontSize:13, color:'var(--text-sec)', marginBottom:20 }}>
                A PDF you can share directly with your client.
              </p>
              <div className="two-col">
                <Field label="Your email" id="report-email" required error={mailErr && !window.isEmail(mail) ? 'Please enter a valid email address.' : ''}>
                  <input className="field-input" type="email" autoComplete="email" inputMode="email" value={mail}
                    onChange={e => setMail(e.target.value)} placeholder="jane@studio.com" />
                </Field>
                <Field label="Company / studio">
                  <input className="field-input" autoComplete="organization" value={firm} onChange={e => setFirm(e.target.value)} placeholder="Optional" />
                </Field>
              </div>
              <div className="two-col">
                <Field label="Project name" hint="Optional, shown at the top of the report.">
                  <input className="field-input" value={pn} onChange={e => setPn(e.target.value)}
                    placeholder="e.g. Office renovation, Building A" />
                </Field>
                <Field label={say('Client / organisation', 'Client / organization')} hint="Optional, shown on the report.">
                  <input className="field-input" value={client} onChange={e => setClient(e.target.value)}
                    placeholder="Optional" />
                </Field>
              </div>
              <p style={{ fontSize:12, color:'var(--text-sec)' }}>
                When you download the report, we receive your email address and this calculation, and may contact you about it. <a href={window.CONFIG.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy policy</a>
              </p>
            </div>

            <div className="step-nav step-nav-solid no-print">
              <div style={{ display:'flex', gap:8 }}>
                <Button variant="ghost" onClick={prev}>← Fixtures</Button>
              </div>
              <Button variant="primary" size="lg" loading={reportState === 'busy'} onClick={handleDownloadReport}>
                Download report
              </Button>
            </div>

            {reportState === 'error' && <div className="kit-field-error" role="alert">The report could not be created. Please try again.</div>}

            {/* Sales conversion — separate from the report (Su3) */}
            <div className="no-print" style={{ marginTop:8, paddingTop:24, borderTop:'1px solid var(--border)' }}>
              <QuoteRequest
                onAnnounce={setAnnounce}
                context={formContext}
                contact={{ email: mail, company: firm }}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

if (window.CONFIG.accentColor) {
  const css = document.documentElement.style;
  css.setProperty('--accent', window.ACCENT); css.setProperty('--accent-rgb', window.ACCENT_RGB.join(' '));
  css.setProperty('--accent-dim', `rgb(${window.ACCENT_RGB.map(v => Math.round(v * 0.6)).join(' ')})`);
}
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
