/* The app: state, calculation and the frame around the four steps */
const { useState, useEffect, useMemo, useRef } = React;
const A = window.Acoustics, U = window.Units, W = window.Wording, C = window.CONFIG, secs = A.secs;
const { UNKNOWN, EXTRAS, fourWalls, mostCommon } = window.Calculation;
const NL = C.quoteLanguage === 'nl';     // language of the quote mail, not of the app
const PRODUCTS = window.PRODUCTS, NONE = [];
/* Name in the menu, and the button that leads to the next step */
const STEPS = [['Room', 'Choose materials'], ['Materials', 'Choose fixtures'], ['Fixtures', 'See the result'], ['Result', '']];

function App() {
  const saved = useRef(window.Calculation.load()).current;
  const [step, setStep] = useState(saved.step);
  const [l, setL] = useState(saved.l), [w, setW] = useState(saved.w), [h, setH] = useState(saved.h);
  const [rt, setRt] = useState(saved.rt);
  const [fm, setFm] = useState(saved.fm), [wm, setWm] = useState(saved.wm), [cm, setCm] = useState(saved.cm), [fu, setFu] = useState(saved.fu);
  const [w4, setW4] = useState(saved.w4);     // four finishes, or null when all walls are the same
  const [ex, setEx] = useState(saved.ex);
  const [added, setAdded] = useState(saved.added);     // wall panels added from the fixtures step, on top of what was entered in step 2
  const [qty, setQty] = useState(saved.qty);
  const [details, setDetails] = useState({ name: '', email: '', company: '', message: '', project: saved.pn, client: saved.client });
  const [announce, setAnnounce] = useState('');

  useEffect(() => { window.Calculation.save({ step, pn: details.project, client: details.client, l, w, h, rt, fm, wm, cm, fu, w4, ex, qty, added }); },
    [step, details.project, details.client, l, w, h, rt, fm, wm, cm, fu, w4, ex, qty, added]);

  /* ── Calculation (see acoustics.js) ── */
  const use = window.ROOM_PRESETS[rt].use;
  const room = useMemo(() => ({
    l, w, h,
    floor: window.FLOOR_MATERIALS[fm],
    walls: w4 ? A.mixWalls(l, w, window.WALL_MATERIALS[wm], w4.map((k, i) => ({ a: window.WALL_MATERIALS[k], s: i % 2 ? 'w' : 'l' }))) : window.WALL_MATERIALS[wm],
    ceiling: window.CEILING_MATERIALS[cm],
    furnishing: window.FURNISHING[fu],
    panels: { area: U.fromArea(ex.pn || 0), oct: window.EXTRAS.panel },      // take the place of the wall behind them
    extras: EXTRAS.filter(([k]) => k !== 'pn').map(([k, item, , area]) => A.scale(window.EXTRAS[item], area ? U.fromArea(ex[k] || 0) : ex[k] || 0)),
  }), [l, w, h, fm, wm, cm, fu, w4, ex]);
  const chosen = useMemo(() => { const list = PRODUCTS.filter(p => qty[p.n] > 0).map(p => ({ ...p, q: qty[p.n] })); return list.length ? list : NONE; }, [qty]);
  const base = useMemo(() => A.calculate(room, NONE, use), [room, use]);
  const calc = useMemo(() => (chosen.length ? A.calculate(room, chosen, use) : base), [room, chosen, use, base]);
  const on = chosen.length > 0, count = chosen.reduce((s, p) => s + p.q, 0);
  /* How many of each fixture for both levels. `need`: in the empty room, for the order of the list, so cards never
   * jump while choosing. `left`: still needed on top of what is chosen, shown on the cards. */
  const countAll = list => Object.fromEntries(PRODUCTS.map(p => [p.n, { target: A.countToTarget(room, list, use, p, 0, 'target'), ideal: A.countToTarget(room, list, use, p, 0, 'ideal') }]));
  const need = useMemo(() => countAll(NONE), [room, use]);
  const left = useMemo(() => (on ? countAll(chosen) : need), [need, chosen]);
  const enough = PRODUCTS.some(p => need[p.n].target !== null && need[p.n].target * window.footprintOf(p) <= window.CEILING * base.floorArea);
  const status = W.status(calc, on, step < 3 || enough);
  const catalog = window.useCatalog(need, base);

  /* ── Changes ── */
  const chooseType = key => {
    const p = window.ROOM_PRESETS[key], old = window.ROOM_PRESETS[rt];
    if (key === rt) return;
    setRt(key);
    // Materials the visitor entered are only replaced when they agree
    const own = fm !== old.fl || wm !== old.wl || cm !== old.cl || fu !== old.fu || Object.values(ex).some(v => v > 0)
      || JSON.stringify(w4) !== JSON.stringify(fourWalls(old.wl, old.extra || []));
    if (own && !window.confirm('Use typical materials for this room type? Choose Cancel to keep the materials you entered.')) return;
    setFm(p.fl); setWm(p.wl); setCm(p.cl); setFu(p.fu);
    setEx({}); setAdded(0); setW4(fourWalls(p.wl, p.extra || []));
  };
  const addPanels = v => { setAdded(a => Math.max(0, a + v)); setEx(prev => ({ ...prev, pn: Math.max(0, (prev.pn || 0) + v) })); };
  const setExtra = (k, v) => { setEx(prev => ({ ...prev, [k]: v })); if (k === 'pn') setAdded(0); };
  const setQtyFor = (name, v) => setQty(prev => {
    if (v > 0) return { ...prev, [name]: Math.min(v, 999) };
    const { [name]: _, ...rest } = prev;
    return rest;
  });
  const restart = () => {
    if (!window.confirm('Start a new calculation? This clears the current room and fixtures.')) return;
    window.Calculation.clear();
    window.location.reload();
  };
  const goTo = n => {
    const wrong = n > step && document.querySelector('[aria-invalid="true"]');     // first correct what cannot be right
    if (wrong) wrong.focus(); else setStep(n);
  };

  /* Every step starts at the top, with focus on its heading */
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const title = document.querySelector('[data-step-title]');
    if (title) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => { if (step > 2) setAnnounce(`Reverberation time ${secs(calc.after)} seconds. ${status.title}.`); }, [calc.after, step, status.title]);

  /* ── What goes along with a quote request or a report ── */
  const walls = !w4 ? wm : w4.every(k => k === w4[0]) ? w4[0] : [...new Set(w4)]
    .map(k => `${k} (${w4.flatMap((x, i) => (x === k ? [`${U.fmtLen(i % 2 ? w : l)} ${U.len}`] : [])).join(' + ')})`).join('; ');
  const items = EXTRAS.filter(([k]) => ex[k] > 0).map(([k, , label, area]) => `${ex[k]}${area ? ` ${U.area}` : '×'} ${label.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`);
  const size = `${U.fmtLen(l)} × ${U.fmtLen(w)} × ${U.fmtLen(h)} ${U.len}`, volume = `${Math.round(U.toVol(calc.vol)).toLocaleString(C.locale)} ${U.vol}`;
  const unknown = [fm, cm, ...(w4 || [wm])].includes(UNKNOWN), notes = W.notes(calc, rt, unknown);
  const rows = [
    ['Used as', rt], ['Length × width × height', size], ['Volume', volume], ['Floor', fm], ['Walls', walls], ['Ceiling', cm], ['Furniture', fu],
    ...(items.length ? [['Also in the room', items.join(', ')]] : []), ['Absorption without fixtures', U.fmtAbs(A.speech(calc.total))],
  ];
  const context = () => ({
    project: details.project.trim(), client: details.client.trim(),
    room: { size: `${size} (${Math.round(U.toVol(calc.vol))} ${U.vol})`, type: rt, finishes: [
      `${NL ? 'Vloer' : 'Floor'}: ${fm}`, `${NL ? 'Wanden' : 'Walls'}: ${walls}`, `${NL ? 'Plafond' : 'Ceiling'}: ${cm}`, `${NL ? 'Inrichting' : 'Furnishing'}: ${fu}`,
      ...(items.length ? [`${NL ? 'Ook aanwezig' : 'Also in the room'}: ${items.join(', ')}`] : []),
    ] },
    results: {
      rtBefore: secs(calc.before), rtAfter: secs(calc.after), reductionPct: Math.round(calc.reduction), reached: calc.reached,
      goal: NL ? `${secs(calc.target)} s of korter (ideaal: ${secs(calc.ideal)} s)` : `${secs(calc.target)} s or less (ideal: ${secs(calc.ideal)} s)`,
    },
    products: chosen.map(p => { const { watt, lm } = window.specsOf(p);
      return { name: window.displayName(p.n), qty: p.q, dimension: window.getProductDimension(p), specs: [watt && `${watt} W`, lm && `${lm} lm`].filter(Boolean).join(', ') }; }),
  });
  const report = () => window.generateReportPDF({
    project: details.project.trim(), client: details.client.trim(), date: new Date().toLocaleDateString(C.locale, { year: 'numeric', month: 'long', day: 'numeric' }),
    room, type: rt, calc, status, chosen, count, rows, notes, absorbers: window.absorbers(calc),
  });

  const stage = (
    <aside className="stage" aria-label="Live result">
      <div className="stage-in">
        <div className="stage-draw"><RoomDrawing room={room} type={rt} fixtures={chosen} time={calc.after} calm={status.calm} dims /></div>
        <div className="stage-read"><TimeScale calc={calc} on={on} calm={status.calm} /><Status {...status} /></div>
        {step === 3 && (
          <div className="stage-list">
            <Selection chosen={chosen} calc={calc} onQty={setQtyFor} onClear={() => setQty({})} />
            <FewerFixtures calc={calc} chosen={chosen} room={room} use={use} added={added} onAdd={addPanels} onUndo={() => addPanels(-added)} onMaterials={() => goTo(2)} />
          </div>
        )}
      </div>
      <div className="stage-foot">
        {step > 1 && <Button variant="text" onClick={() => goTo(step - 1)}>Back</Button>}
        <Button onClick={() => goTo(step + 1)}>{STEPS[step - 1][1]}</Button>
      </div>
    </aside>
  );
  const toForm = () => { const el = document.getElementById('contact-name'); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); };

  return (
    <div className="app">
      <LiveRegion message={announce} />
      <header className="top">
        {C.logo ? <img src={C.logo} alt={C.brand} /> : <b>{C.brand}</b>}
        <nav aria-label="Steps"><ol>
          {STEPS.map(([name], i) => <li key={name}><button type="button" aria-current={step === i + 1 ? 'step' : undefined} onClick={() => goTo(i + 1)}>{name}</button></li>)}
        </ol></nav>
        <button type="button" className="link" onClick={restart}>Start again</button>
      </header>

      {step < 4 ? (
        <main className="work">
          <div className="pane">
            {step === 1 && <StepRoom {...{ l, w, h, setL, setW, setH, calc }} type={rt} onType={chooseType} />}
            {step === 2 && <StepMaterials floor={fm} setFloor={setFm} ceiling={cm} setCeiling={setCm} furnishing={fu} setFurnishing={setFu} wall={wm} walls={w4}
              onAllWalls={k => { setWm(k); if (w4) setW4(Array(4).fill(k)); }} onWall={(i, k) => setW4(w4.map((x, n) => (n === i ? k : x)))}
              onToggleWalls={() => { if (w4) { setWm(mostCommon(w4)); setW4(null); } else setW4(Array(4).fill(wm)); }}
              room={room} calc={calc} extras={ex} onExtra={setExtra} />}
            {step === 3 && <StepFixtures catalog={catalog} qty={qty} left={left} onQty={setQtyFor} />}
          </div>
          {stage}
        </main>
      ) : (
        <StepResult calc={calc} room={room} type={rt} chosen={chosen} count={count} notes={notes} rows={rows} onFixtures={() => goTo(3)} onForm={toForm}
          form={<NextStep details={details} onDetails={setDetails} context={context} onReport={report} onAnnounce={setAnnounce} />} />
      )}

      {/* Narrow screens: the time and the next step stay in view */}
      <div className={`bar ${status.calm ? 'calm' : ''}`}>
        <p><b>{secs(calc.after)} s</b> <span>{status.title}</span></p>
        {step < 4 ? <Button onClick={() => goTo(step + 1)} aria-label={STEPS[step - 1][1]}>{STEPS[step][0]}</Button> : <Button onClick={toForm}>Quote or report</Button>}
      </div>
    </div>
  );
}

if (C.accentColor) {
  document.documentElement.style.setProperty('--accent', window.ACCENT);
  document.documentElement.style.setProperty('--on-accent', window.ON_ACCENT);
}
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
