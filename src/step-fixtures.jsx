/* Step 3: the catalogue, the selection, and wall panels as a way to need fewer fixtures */
const { useState, useMemo } = React;
const A = window.Acoustics, U = window.Units, say = window.say;
const CEILING = 0.35;   // share of the ceiling that fixtures can reasonably cover
const [LM_MIN, LM_MAX] = window.LM_BOUNDS, [EQ_MIN, EQ_MAX] = window.EQ_BOUNDS;
const CATALOG = window.PRODUCTS.filter(p => !p.hidden);
const CCT = c => (c === 'TW' ? 'Tunable white' : /^\d/.test(c) ? `${c} K` : c), DIM = { TE: 'Trailing edge', 'NON-DIM': 'Not dimmable' };

/* A number of fixtures people would really hang in this room */
const fits = (p, n, floorArea) => n > 0 && n * window.footprintOf(p) <= CEILING * floorArea && n <= Math.max(4, floorArea / 4);

/* Search, order and filters. Lives in the app, so it stays put when someone looks at the result and comes back.
 * need = counts in the empty room: the order never changes while choosing. */
function useCatalog(need, base) {
  const [search, setSearch] = useState(''), [sort, setSort] = useState('fewest'), [family, setFamily] = useState('All');
  const [lm, setLm] = useState(window.LM_BOUNDS), [eq, setEq] = useState(window.EQ_BOUNDS), [cct, setCct] = useState([]), [dim, setDim] = useState([]);
  const [open, setOpen] = useState(false), [shown, setShown] = useState(24);
  const q = search.trim().toLowerCase(), wide = lm[0] === LM_MIN && lm[1] === LM_MAX;
  const active = [family !== 'All', !wide, eq[0] !== EQ_MIN || eq[1] !== EQ_MAX, cct.length > 0, dim.length > 0].filter(Boolean).length;
  const reset = () => { setFamily('All'); setLm(window.LM_BOUNDS); setEq(window.EQ_BOUNDS); setCct([]); setDim([]); };
  const list = useMemo(() => {
    const some = (chosen, buckets) => !chosen.length || chosen.some(c => buckets.has(c));
    const count = p => need[p.n].target || need[p.n].ideal || 1e4, rank = p => (fits(p, count(p), base.floorArea) ? 0 : 1);
    const quiet = base.rating === 'dry' || base.rating === 'ideal';
    const order = {
      fewest: (a, b) => (quiet ? 0 : rank(a) - rank(b) || count(a) - count(b)),
      catalog: () => 0, low: (a, b) => a.eq - b.eq, high: (a, b) => b.eq - a.eq, name: (a, b) => a.n.localeCompare(b.n),
    }[sort];
    return CATALOG.filter(p => {
      const s = window.specsOf(p);
      return (family === 'All' || p.f === family) && (!q || p.n.toLowerCase().includes(q)) && (s.lm == null ? wide : s.lm >= lm[0] && s.lm <= lm[1])
        && p.eq >= eq[0] && p.eq <= eq[1] && some(cct, window.cctBucketsFor(s.cct)) && some(dim, window.dimBucketsFor(s.dim));
    }).sort(order);
  }, [need, base, q, sort, family, lm, eq, cct, dim]);
  return { search, setSearch, sort, setSort, family, setFamily, lm, setLm, eq, setEq, cct, setCct, dim, setDim, open, setOpen, shown, setShown, active, reset, list };
}

function Choices({ label, options, chosen, onToggle, text = x => x }) {
  return (
    <div className="filter" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="chips">{options.map(o => <button type="button" key={o} aria-pressed={chosen.includes(o)} onClick={() => onToggle(o)}>{text(o)}</button>)}</div>
    </div>
  );
}

function Filters({ c }) {
  const toggle = (list, set) => v => set(list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
  return (
    <div className="filters" id="filters">
      <Choices label="Family" options={window.FAMILIES} chosen={[c.family]} onToggle={c.setFamily} />
      <div className="filter-pair">
        <div className="filter"><h3>Light output <span>{c.lm[0]}–{c.lm[1]} lm</span></h3>
          <DualRangeSlider min={LM_MIN} max={LM_MAX} value={c.lm} onChange={c.setLm} labelMin="Minimum light output in lumen" labelMax="Maximum light output in lumen" /></div>
        <div className="filter"><h3>Sound absorption <span>{U.toArea(c.eq[0]).toFixed(U.imperial ? 1 : 2)}–{U.fmtAbs(c.eq[1], 2)}</span></h3>
          <DualRangeSlider min={EQ_MIN} max={EQ_MAX} step={0.01} value={c.eq} onChange={c.setEq} labelMin="Minimum sound absorption" labelMax="Maximum sound absorption" /></div>
      </div>
      <div className="filter-pair">
        <Choices label={`${say('Colour', 'Color')} temperature`} options={window.CCT_BUCKETS} chosen={c.cct} onToggle={toggle(c.cct, c.setCct)} text={CCT} />
        <Choices label="Dimming" options={window.DIM_BUCKETS} chosen={c.dim} onToggle={toggle(c.dim, c.setDim)} text={d => DIM[d] || d} />
      </div>
    </div>
  );
}

/* left = still needed on top of what is chosen */
function StepFixtures({ catalog: c, qty, left, onQty }) {
  const started = Object.keys(qty).length > 0;
  return (
    <>
      <h1 data-step-title tabIndex={-1}>Choose your fixtures</h1>
      <p className="lead">Every fixture shows how many this room needs. Pick a number and they hang in the drawing.</p>
      <div className="tools">
        <input type="search" placeholder="Search" aria-label="Search fixtures" value={c.search} onChange={e => c.setSearch(e.target.value)} />
        <select aria-label="Order" value={c.sort} onChange={e => c.setSort(e.target.value)}>
          <option value="fewest">Fewest needed</option><option value="catalog">{say('Catalogue order', 'Catalog order')}</option>
          <option value="high">Most absorption</option><option value="low">Least absorption</option><option value="name">Name</option>
        </select>
        <button type="button" className="btn btn-outline" aria-expanded={c.open} aria-controls="filters" onClick={() => c.setOpen(!c.open)}><span>{c.active ? `Filters (${c.active})` : 'Filters'}</span></button>
        {c.active > 0 && <button type="button" className="link" onClick={c.reset}>Reset</button>}
      </div>
      {c.open && <Filters c={c} />}
      <div className="cards">
        {c.list.slice(0, c.shown).map(p => <ProductCard key={p.n} product={p} qty={qty[p.n] || 0} need={left[p.n]} started={started} onSetQty={v => onQty(p.n, v)} />)}
      </div>
      {c.list.length > c.shown && <p className="more"><Button variant="outline" onClick={() => c.setShown(999)}>Show all {c.list.length} fixtures</Button></p>}
      {!c.list.length && <p className="note">No fixtures match{c.search && ` “${c.search}”`}. <button type="button" className="link" onClick={() => { c.setSearch(''); c.reset(); }}>Clear search and filters</button></p>}
    </>
  );
}

function Selection({ chosen, calc, onQty, onClear }) {
  if (!chosen.length) return <section className="selection"><h2>Your fixtures</h2><p>None yet. Pick a number on a fixture to add it.</p></section>;
  return (
    <section className="selection" aria-label="Your fixtures">
      <h2>Your fixtures <button type="button" className="link" onClick={onClear}>Remove all</button></h2>
      <ul>
        {chosen.map(p => (
          <li key={p.n}>
            <span>{window.displayName(p.n)}</span>
            <NumberStepper value={p.q} onChange={v => onQty(p.n, v)} label={`Quantity of ${window.displayName(p.n)} in your selection`} />
            <button type="button" className="round" onClick={() => onQty(p.n, 0)} aria-label={`Remove ${window.displayName(p.n)}`}><Cross /></button>
          </li>
        ))}
      </ul>
      <p>With these, the room absorbs {A.gain(calc) || 'less than 1'}% more sound.</p>
    </section>
  );
}

/* Wall panels do part of the work, so fewer fixtures are needed. Shows how much each amount saves. */
function FewerFixtures({ calc, chosen, room, use, added, onAdd, onUndo, onMaterials }) {
  const options = useMemo(() => {
    if (added || calc.reached) return [];
    const scale = calc.floorArea / 1000 / CATALOG.length;       // a small piece of the average fixture, to compare in fine steps
    const unit = { oct: CATALOG.reduce((sum, p) => sum.map((v, i) => v + p.oct[i] * scale), [0, 0, 0, 0, 0, 0]) };
    const count = extra => A.countToTarget({ ...room, panels: { ...room.panels, area: room.panels.area + extra } }, chosen, use, unit, 0);
    const now = count(0), step = U.imperial ? 50 : 5, size = Math.max(step, Math.round(U.toArea(calc.floorArea) * 0.2 / step) * step);
    if (!now) return [];
    // At most half of the walls, and only when it makes a real difference
    return [size, size * 2].filter(v => U.fromArea(v) + room.panels.area <= calc.wallArea / 2)
      .map(v => ({ v, less: Math.round((1 - (count(U.fromArea(v)) ?? now) / now) * 100) })).filter(o => o.less >= 15);
  }, [calc, added]);
  if (!options.length && !added) return null;
  return (
    <section className="fewer">
      <h2>{added ? `${added} ${U.area} of wall panels added` : 'Want fewer fixtures?'}</h2>
      <p>{added ? <>The numbers on the fixtures are updated. <button type="button" className="link" onClick={onUndo}>Undo</button></> : 'Felt wall panels do part of the work.'}</p>
      {options.length > 0 && (
        <div className="fewer-options">
          {options.map(o => (
            <button type="button" key={o.v} onClick={() => onAdd(o.v)}><b>Add {o.v} {U.area}</b> {o.less >= 100 ? `No ${chosen.length ? 'more ' : ''}fixtures needed` : `${o.less}% fewer ${chosen.length ? 'to add' : 'fixtures'}`}</button>
          ))}
        </div>
      )}
      <button type="button" className="link" onClick={onMaterials}>Change the materials</button>
    </section>
  );
}

Object.assign(window, { StepFixtures, Selection, FewerFixtures, useCatalog, CEILING });
