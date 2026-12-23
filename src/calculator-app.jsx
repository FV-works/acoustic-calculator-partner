/* The app: state, calculation and the frame around the four steps */
const { useState, useEffect, useMemo, useRef } = React;
const A = window.Acoustics, U = window.Units, W = window.Wording, C = window.CONFIG, secs = A.secs;
const { UNKNOWN, EXTRAS, mostCommon } = window.Calculation;
const NL = C.quoteLanguage === 'nl';     // language of the quote mail, not of the app
const PRODUCTS = window.PRODUCTS, NONE = [];
/* Name in the menu, and the button that leads to the next step */
const STEPS = [['Room', 'Next: materials'], ['Materials', 'Next: fixtures'], ['Fixtures', 'See the result'], ['Result', '']];
const HOME = C.website && `https://${C.website.replace(/^https?:\/\//, '')}`, CONTACT = C.contactUrl || `mailto:${C.email}`;
/* A finish in the drawing: its pattern, and whether it absorbs sound */
const finish = (dict, k) => ({ art: window.LOOKS[k][2], soft: A.speech(dict[k]) >= 0.2 });

function App() {
  const saved = useRef(window.Calculation.load()).current;
  const [step, setStep] = useState(saved.step);
  const [l, setL] = useState(saved.l), [w, setW] = useState(saved.w), [h, setH] = useState(saved.h);
  const [rt, setRt] = useState(saved.rt);
  const [fm, setFm] = useState(saved.fm), [wm, setWm] = useState(saved.wm), [cm, setCm] = useState(saved.cm), [fu, setFu] = useState(saved.fu);
  const [w4, setW4] = useState(saved.w4);     // four finishes, or null when all walls are the same
  const [own, setOwn] = useState(saved.own);  // finishes the visitor chose; the others are our guess for this room type
  const [ex, setEx] = useState(saved.ex);
  const [added, setAdded] = useState(saved.added);     // wall panels added from the fixtures step, on top of what was entered in step 2
  const [qty, setQty] = useState(saved.qty);
  const [details, setDetails] = useState({ name: '', email: '', company: '', message: '', project: saved.pn, client: saved.client });
  const [announce, setAnnounce] = useState('');

  useEffect(() => { window.Calculation.save({ step, pn: details.project, client: details.client, l, w, h, rt, fm, wm, cm, fu, w4, own, ex, qty, added }); },
    [step, details.project, details.client, l, w, h, rt, fm, wm, cm, fu, w4, own, ex, qty, added]);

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
  const finishes = useMemo(() => ({ floor: finish(window.FLOOR_MATERIALS, fm), ceiling: finish(window.CEILING_MATERIALS, cm), walls: (w4 || Array(4).fill(wm)).map(k => finish(window.WALL_MATERIALS, k)) }), [fm, wm, cm, w4]);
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
  /* A room type brings our guess of the finishes. What the visitor chose in step 2 stays. */
  const chooseType = key => {
    const p = window.ROOM_PRESETS[key];
    setRt(key);
    if (!own.fm) setFm(p.fl);
    if (!own.wm) { setWm(p.wl); setW4(null); }
    if (!own.cm) setCm(p.cl);
    if (!own.fu) setFu(p.fu);
  };
  const chooseFinish = (key, v) => { ({ fm: setFm, wm: setWm, cm: setCm, fu: setFu })[key](v); setOwn({ ...own, [key]: true }); };
  const chooseWalls = list => { if (!list) setWm(mostCommon(w4)); setW4(list); setOwn({ ...own, wm: true }); };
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
    ...(items.length ? [['Also in the room', items.join(', ')]] : []), ['Absorption without fixtures', U.fmtSabins(A.speech(calc.total))],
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
    room, finishes, type: rt, calc, status, chosen, count, rows, notes, absorbers: window.absorbers(calc),
  });

  /* Step 1 only tells what the room needs. How it sounds now is not known until the finishes are set. */
  const stage = (
    <aside className={`stage ${step === 3 ? 'pick' : ''}`} style={{ '--ratio': window.RoomScene.ratio(room) }} aria-label={step === 1 ? 'Your room' : 'Live result'}>
      <div className="stage-in">
        <div className="stage-draw">
          <RoomDrawing room={room} type={rt} fixtures={step === 1 ? NONE : chosen} finishes={step === 1 ? undefined : finishes} time={step === 1 ? 0 : calc.after} level={calc.after / calc.before} calm={status.calm} dims={step < 3} />
          {step === 2 && <p className="legend"><i className={status.calm ? 'calm' : ''}></i>{W.RINGS}</p>}
        </div>
        <div className="stage-read">{step === 1 ? <RoomGoal type={rt} calc={calc} /> : <><TimeScale calc={calc} on={on} calm={status.calm} /><Status {...status} /></>}</div>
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
  const toForm = id => { const el = document.getElementById(id); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); };

  return (
    <div className="app">
      <LiveRegion message={announce} />
      <header className="top">
        <a className="logo" href={HOME} target="_blank" rel="noopener" aria-label={`${C.brand} website`}>{C.logo ? <img src={C.logo} alt="" /> : <b>{C.brand}</b>}</a>
        <nav aria-label="Steps"><ol>
          {STEPS.map(([name], i) => <li key={name}><button type="button" aria-current={step === i + 1 ? 'step' : undefined} onClick={() => goTo(i + 1)}><span>{i + 1}</span> {name}</button></li>)}
        </ol></nav>
        <div className="top-buttons">
          <button type="button" className="btn btn-outline restart" onClick={restart} aria-label="Start again">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.2 6.2A6.6 6.6 0 1 1 2.4 9.6M3 2.2v4.2h4.2" /></svg><span>Start again</span>
          </button>
          <a className="btn btn-soft" href={CONTACT} target={C.contactUrl ? '_blank' : undefined} rel="noopener"><span>Request info</span></a>
        </div>
      </header>

      {step < 4 ? (
        <main className="work">
          <div className="pane">
            {step === 1 && <StepRoom {...{ l, w, h, setL, setW, setH, calc }} type={rt} onType={chooseType} />}
            {step === 2 && <StepMaterials type={rt} floor={fm} ceiling={cm} furnishing={fu} wall={wm} walls={w4} onFinish={chooseFinish} onWalls={chooseWalls} room={room} calc={calc} extras={ex} onExtra={setExtra} />}
            {step === 3 && <StepFixtures catalog={catalog} qty={qty} left={left} onQty={setQtyFor} />}
          </div>
          {stage}
        </main>
      ) : (
        <StepResult calc={calc} room={room} finishes={finishes} type={rt} chosen={chosen} count={count} notes={notes} rows={rows} onFixtures={() => goTo(3)} onForm={toForm}
          form={<NextStep details={details} onDetails={setDetails} context={context} onReport={report} onAnnounce={setAnnounce} />} />
      )}

      {/* Narrow screens: the time and the next step stay in view */}
      <div className={`bar ${status.calm ? 'calm' : ''}`}>
        {step === 1 ? <p><b>{W.goalText(calc)}</b> <span>Recommended</span></p> : <p><b>{secs(calc.after)} s</b> <span>{status.title}</span></p>}
        {step < 4 ? <Button onClick={() => goTo(step + 1)} aria-label={STEPS[step - 1][1]}>{step < 3 ? 'Next' : 'Result'}</Button> : <Button onClick={() => toForm('contact-name')}>Quote or report</Button>}
      </div>
    </div>
  );
}

if (C.accentColor) {
  document.documentElement.style.setProperty('--accent', window.ACCENT);
  document.documentElement.style.setProperty('--on-accent', window.ON_ACCENT);
}
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
