/* Shared UI Components */
const { useState, useEffect, useRef } = React;

/* ── Display name — strips trailing "standard" from product names ── */
function displayName(name) {
  return name.replace(/\s+standard$/i, '').trim();
}

/* ── Animated number that counts up/down ── */
function AnimatedNumber({ value, decimals = 1, suffix = '', prefix = '', className = '' }) {
  const [display, setDisplay] = useState(value);
  const ref = useRef(null);
  const prevRef = useRef(value);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;
    if (Math.abs(prev - value) < 0.001) return;
    const start = prev;
    const diff = value - prev;
    const duration = 400;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(start + diff * ease);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    if (ref.current) {
      ref.current.classList.remove('bump');
      void ref.current.offsetWidth;
      ref.current.classList.add('bump');
    }
  }, [value]);

  const formatted = display.toFixed(decimals);
  return (
    <span ref={ref} className={`animated-value ${className}`}>
      {prefix}{formatted}{suffix}
    </span>
  );
}

/* ── Isometric Room Preview ── */
function IsoRoom({ l, w, h, size = 140 }) {
  const mx = Math.max(l, w, h, 1);
  const s = Math.min(size * .35 / mx, size * .08);
  const cx = size / 2, cy = size * .55;
  const cos30 = Math.cos(Math.PI / 6), sin30 = 0.5;
  const proj = (px, py, pz) => [cx + (px - py) * cos30 * s, cy - (px + py) * sin30 * s - pz * s];

  const pts = {
    fbl: proj(0,0,0), fbr: proj(l,0,0), ftr: proj(l,w,0), ftl: proj(0,w,0),
    cbl: proj(0,0,h), cbr: proj(l,0,h), ctr: proj(l,w,h), ctl: proj(0,w,h)
  };
  const poly = arr => arr.map(p => p.join(',')).join(' ');
  const fmt = v => String(+v.toFixed(1));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size }}>
      <polygon points={poly([pts.fbl, pts.fbr, pts.ftr, pts.ftl])} fill="rgb(var(--accent-rgb) / .06)" stroke="var(--accent)" strokeWidth="1" opacity=".6" />
      <polygon points={poly([pts.ftl, pts.ftr, pts.ctr, pts.ctl])} fill="rgb(var(--accent-rgb) / .04)" stroke="var(--accent)" strokeWidth="1" opacity=".4" />
      <polygon points={poly([pts.ftr, pts.fbr, pts.cbr, pts.ctr])} fill="rgb(var(--accent-rgb) / .08)" stroke="var(--accent)" strokeWidth="1" opacity=".5" />
      <polyline points={poly([pts.ctl, pts.ctr, pts.cbr])} fill="none" stroke="var(--accent)" strokeWidth=".5" opacity=".2" strokeDasharray="3,2" />
      <text x={(pts.fbl[0] + pts.fbr[0]) / 2} y={pts.fbl[1] + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--accent)" fontFamily="var(--font-mono)">{fmt(l)} {window.Units.len}</text>
      <text x={(pts.fbr[0] + pts.ftr[0]) / 2 + 8} y={(pts.fbr[1] + pts.ftr[1]) / 2 + 22} textAnchor="start" fontSize="10" fontWeight="600" fill="var(--accent)" fontFamily="var(--font-mono)">{fmt(w)} {window.Units.len}</text>
      <text x={pts.fbr[0] + 6} y={(pts.fbr[1] + pts.cbr[1]) / 2 + 3} textAnchor="start" fontSize="10" fontWeight="600" fill="var(--accent)" fontFamily="var(--font-mono)">{fmt(h)} {window.Units.len}</text>
    </svg>
  );
}

/* ── Product Detail Modal — specs + links (D3) ── */
function ProductDetailModal({ product, specs, onClose }) {
  const closeRef = useRef(null);
  const boxRef = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && boxRef.current) {
        const items = boxRef.current.querySelectorAll('a[href], button');
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    if (closeRef.current) closeRef.current.focus();
    return () => { document.removeEventListener('keydown', onKey); if (opener && opener.focus) opener.focus(); };
  }, []);

  const cct   = specs.cct && specs.cct.length ? specs.cct.join(' / ') + ' K' : null;
  const dim   = specs.dim && specs.dim.length ? specs.dim.join(' · ') : null;
  const light = specs.lm ? `${specs.lm} lm · ${specs.watt} W` : (specs.watt ? `${specs.watt} W` : null);
  const rows = [
    ['Light output', light],
    [`${window.say('Colour', 'Color')} temperature`, cct],
    ['Dimming', dim],
    [window.say('Felt colours', 'Colors'), specs.colors && specs.colors.length ? `${specs.colors.length} ${window.say('colours', 'colors')}` : null],
    ['Sound absorption', `${window.Units.fmtAbs(product.eq, 2)} per fixture`],
    ['Mounting', product.mt],
    ['Dimensions', window.getProductDimension(product)],
  ].filter(r => r[1] != null && r[1] !== '');

  return (
    <div className="kit-modal-overlay" onClick={onClose}>
      <div ref={boxRef} className="kit-modal" role="dialog" aria-modal="true" aria-labelledby="pdm-title"
        onClick={e => e.stopPropagation()}>
        <button ref={closeRef} className="kit-modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="kit-modal-body">
          <div className="t-section-label" style={{ marginBottom: 2 }}>{product.f}</div>
          <h3 id="pdm-title" className="kit-modal-title">{displayName(product.n)}</h3>
          {product.note && <p className="kit-modal-note">{product.note}</p>}
          <dl className="kit-spec-list">
            {rows.map(([k, v]) => (
              <div className="kit-spec-row" key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <div className="kit-modal-actions">
            {specs.web && <a className="btn btn-primary btn-sm" href={specs.web} target="_blank" rel="noopener noreferrer">View page ↗</a>}
            {specs.sheet && <a className="btn btn-ghost btn-sm" href={specs.sheet} target="_blank" rel="noopener noreferrer">Product sheet (PDF) ↓</a>}
          </div>
        </div>
        <div className="kit-modal-media">
          <img src={specs.img || (window.CONFIG.placeholder || `img/${product.f}.jpg`)} alt={product.n}
            onError={e => { e.target.closest('.kit-modal-media').classList.add('is-empty'); }} />
        </div>
      </div>
    </div>
  );
}

/* ── Product Card ── */
function ProductCard({ product, qty, need, onSetQty }) {
  const [showSpecs, setShowSpecs] = useState(false);
  const isSelected = qty > 0;
  const specs = (window.PRODUCT_SPECS || {})[product.n] || {};
  return (
    <div className={`product-card ${isSelected ? 'selected' : ''}`}>
      <div className="product-thumb" onClick={() => setShowSpecs(true)} style={{ cursor: 'pointer' }}>
        <img
          src={specs.img || (window.CONFIG.placeholder || `img/${product.f}.jpg`)}
          alt="" loading="lazy"
          onError={e => { e.target.style.display = 'none'; }}
        />
      </div>
      <div className="product-info">
        <div className="product-name" title={displayName(product.n)}>{displayName(product.n)}</div>
        <div className="product-specs">
          {specs.watt != null && specs.lm != null ? (
            <>
              <span title="Wattage">{specs.watt} W</span>
              <span title="Light output">{specs.lm} lm</span>
            </>
          ) : specs.cct && specs.cct.some(c => c === 'E26' || c === 'E27') ? (
            <span title="Bulb socket: bring your own bulb">E27</span>
          ) : null}
          <span className="product-aeq" title="Sound absorption per fixture, weighted for speech">{window.Units.fmtAbs(product.eq, 2)} absorption</span>
        </div>
        <div className="product-row">
          <NumberStepper
            value={qty}
            onChange={v => onSetQty(Math.max(0, Math.floor(v)))}
            min={0} max={999} step={1} size="sm"
            label={`Quantity — ${product.n}`}
          />
          <button className="product-specs-btn" onClick={() => setShowSpecs(true)}
            aria-label={`Specs and links for ${product.n}`}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5h.01" />
            </svg>
            Specs
          </button>
          <div className="product-need">
            {need.target === null && <span title="Not enough on its own in this room">Combine with others</span>}
            {[['target', 'recommended'], ['ideal', 'ideal']].filter(([k]) => need[k] > 0).map(([k, label]) => (
              <button type="button" key={k} className={k} aria-pressed={qty >= need[k]} onClick={() => onSetQty(need[k])}
                aria-label={`${need[k]} ${displayName(product.n)} for the ${label} level`} title="Click to fill in this number">
                <b>{need[k]}×</b> {label}{qty >= need[k] ? ' ✓' : ''}
              </button>
            ))}
            {need.target !== null && need.ideal === null && <span title="Not enough on its own in this room">Combine for ideal</span>}
          </div>
        </div>
      </div>
      {showSpecs && <ProductDetailModal product={product} specs={specs} onClose={() => setShowSpecs(false)} />}
    </div>
  );
}

/* ── Dual-thumb Range Slider (single track, two handles) ── */
function DualRangeSlider({ min, max, step = 1, value, onChange, labelMin, labelMax }) {
  const [lo, hi] = value;
  const pct = v => (max > min ? ((v - min) / (max - min)) * 100 : 0);
  return (
    <div className="range-slider">
      <div className="range-slider-track"></div>
      <div className="range-slider-fill" style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }}></div>
      <input type="range" className="range-slider-input" min={min} max={max} step={step} value={lo}
        onChange={e => onChange([Math.min(Number(e.target.value), hi), hi])}
        aria-label={labelMin} />
      <input type="range" className="range-slider-input" min={min} max={max} step={step} value={hi}
        onChange={e => onChange([lo, Math.max(Number(e.target.value), lo)])}
        aria-label={labelMax} />
    </div>
  );
}

/* ── Export to window ── */
Object.assign(window, {
  AnimatedNumber, IsoRoom, ProductCard, DualRangeSlider, displayName,
});
