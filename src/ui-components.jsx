/* Fixtures: the card in the catalogue and the window with all details */
const { useState, useEffect, useRef } = React;
const U = window.Units, say = window.say;

const displayName = name => name.replace(/\s+standard$/i, '').trim();
const specsOf = p => window.PRODUCT_SPECS[p.n] || {};
const needsBulb = specs => (specs.cct || []).some(c => c === 'E26' || c === 'E27');
/* Light output in a few words, also for fixtures that take a bulb or have no light */
const lightOf = specs => (specs.lm ? `${specs.lm} lm, ${specs.watt} W` : needsBulb(specs) ? `${say('Lamp holder', 'Bulb socket')} E27` : 'Acoustic only');

function ProductDetails({ product, onClose }) {
  const ref = useRef(null), specs = specsOf(product);
  useEffect(() => { const el = ref.current; el.showModal(); return () => el.close(); }, []);
  const temps = (specs.cct || []).filter(c => /^\d+(-\d+)?$/.test(c)), colors = specs.colors || [];
  const rows = [
    ['Size', window.getProductDimension(product)],
    ['Sound absorption', `${U.fmtAbs(product.eq, 2)} per fixture`],
    ['Light', lightOf(specs)],
    [`${say('Colour', 'Color')} temperature`, [...temps.map(c => `${c.replace('-', '–')} K`), ...(specs.cct || []).filter(c => c === 'TW').map(() => 'tunable white')].join(', ')],
    ['Dimming', [...new Set((specs.dim || []).map(d => ({ 'Trailing Edge': 'trailing edge', 'TW DALI T8': 'DALI', 'Non-Dimmable': 'not dimmable', 'Non-dim': 'not dimmable' })[d] || d))].join(', ')],
    [say('Felt colours', 'Felt colors'), colors.length ? String(colors.length) : ''],
    ['Mounting', product.mt],
  ].filter(r => r[1]);
  return (
    <dialog ref={ref} className="details" aria-labelledby="details-title" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="details-body">
        <img src={specs.img} alt={`${displayName(product.n)} in felt`} width="840" height="560" />
        <div className="details-text">
          <h2 id="details-title">{displayName(product.n)}</h2>
          <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="details-links">
            {specs.web && <a href={specs.web} target="_blank" rel="noopener noreferrer">Product page</a>}
            {specs.sheet && <a href={specs.sheet} target="_blank" rel="noopener noreferrer">Product sheet (PDF)</a>}
          </p>
        </div>
        <button type="button" className="round details-close" onClick={() => ref.current.close()} aria-label="Close"><Cross /></button>
      </div>
    </dialog>
  );
}

/* need = how many are still needed for both levels: 0 = reached, null = more than 999 */
function ProductCard({ product, qty, need, started, onSetQty }) {
  const [open, setOpen] = useState(false), specs = specsOf(product), name = displayName(product.n);
  const Need = ({ level, label }) => {
    const n = need[level];
    if (n === 0) return level === 'target' && need.ideal === 0 ? null : <span className="need done">{label} reached</span>;
    if (n === null) return <span className="need done">Over 999 for {label.toLowerCase()}</span>;
    return (
      <button type="button" className="need" onClick={() => onSetQty(qty + n)} aria-label={`Add ${n} ${name} for the ${label.toLowerCase()} level`}>
        <b>{started ? `+${n}` : n}</b> {label}
      </button>
    );
  };
  return (
    <article className={`card ${qty > 0 ? 'chosen' : ''}`}>
      <button type="button" className="card-photo" onClick={() => setOpen(true)} aria-label={`Details of ${name}`}>
        <img src={specs.img} alt="" loading="lazy" width="840" height="560" />
        {qty > 0 && <span className="tag" aria-hidden="true"><b>{qty}</b></span>}
      </button>
      <h3>{name}</h3>
      <p>{window.getProductDimension(product)}<br />{lightOf(specs)}<br />{U.fmtAbs(product.eq, 2)} {U.imperial ? '' : 'absorption'}</p>
      <div className="needs">{Need({ level: 'target', label: 'Recommended' })}{Need({ level: 'ideal', label: 'Ideal' })}</div>
      <NumberStepper value={qty} onChange={onSetQty} label={`Quantity of ${name}`} />
      {open && <ProductDetails product={product} onClose={() => setOpen(false)} />}
    </article>
  );
}

Object.assign(window, { ProductCard, displayName, specsOf, needsBulb, lightOf });
