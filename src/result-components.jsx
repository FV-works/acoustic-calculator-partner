/* Result visualisations: advice, clarity, frequency chart, donut, live meter */
const { useMemo } = React;
const A = window.Acoustics, U = window.Units, BRAND = window.CONFIG.brand;
const s1 = v => v.toFixed(1);
const secs = v => (v > 6 ? '>6.0' : v.toFixed(v < 1 ? 2 : 1));
const goalText = calc => `${secs(calc.target)} s or less`;
const idealText = calc => `${secs(calc.ideal)} s`;
const LEVEL = { ok: 'var(--ok)', warn: 'var(--warn)', bad: 'var(--alert)' };
const levelColor = rating => LEVEL[rating.level];

const WARNINGS = {
  absorbent: 'This room already absorbs a lot of sound. The formula is less accurate here, so treat the result as a guide.',
  shape: 'This room is very long or low compared with its other dimensions. Sound will not spread evenly, so results can differ from place to place.',
  large: 'This is a very large space. We recommend a detailed acoustic study alongside this estimate.',
};
function Warnings({ calc, roomType }) {
  const items = calc.warnings.map(w => WARNINGS[w]);
  if (roomType === 'Open office') items.push('In open offices, reverberation is only part of the story. Distance, screens and background sound also decide how far speech carries.');
  if (!items.length) return null;
  return <ul className="note-list">{items.map(t => <li key={t}>{t}</li>)}</ul>;
}

/* One sentence a client understands */
function headline(calc, roomType, hasProducts) {
  const name = roomType === 'Other' ? 'room' : roomType.toLowerCase();
  const room = `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name} of this size`;
  const goal = `The recommended value for ${room} is ${goalText(calc)}.`;
  if (!hasProducts && calc.rating.key === 'ideal') return `Sound lingers for ${secs(calc.before)} s in this room. That is already the ideal level for ${room}.`;
  if (!hasProducts && calc.rating.key === 'target') return `Sound lingers for ${secs(calc.before)} s in this room. That is already an acceptable level for ${room}. ${idealNote(calc)}`;
  if (!hasProducts) return `Sound lingers for ${secs(calc.before)} s in this room. ${goal}`;
  if (calc.rating.key === 'dry') return `Sound now fades in ${secs(calc.after)} s, which is shorter than needed. You could specify fewer fixtures.`;
  const change = `Sound fades in ${secs(calc.after)} s instead of ${secs(calc.before)} s.`;
  if (calc.rating.key === 'ideal') return `${change} That is the ideal level for ${room}.`;
  if (calc.rating.key === 'target') return `${change} That is an acceptable level for ${room}. The ideal value, from the DIN 18041 norm, is even lower: ${secs(calc.ideal)} s. That is harder to reach in practice.`;
  return `${change} ${goal}`;
}

const idealNote = calc => `The ideal value, from the DIN 18041 norm, is ${secs(calc.ideal)} s. More absorption brings you closer to it.`;

const CEILING = 0.35;   // share of the ceiling that fixtures can reasonably cover
/* A number of fixtures people would really hang in this room */
const fitsRoom = (p, n, floorArea) => n > 0 && n * window.footprintOf(p) <= CEILING * floorArea && n <= Math.max(4, floorArea / 4);

/* Where the room stands: [level, title, text]. Never names a fixture: the choice is up to the client. */
function statusOf(calc, hasProducts, need, products) {
  const mix = 'an acoustic ceiling, wall panels or carpet';
  if (hasProducts && calc.rating.key === 'dry') return ['warn', 'More than needed', 'Fewer fixtures are enough.'];
  if (calc.rating.key === 'dry') return ['ok', 'This room is already quiet', 'It absorbs more than needed, so no extra absorption is required.'];
  if (calc.after <= calc.ideal) return ['ok', hasProducts ? '✓ Ideal level reached' : '✓ Already at the ideal level', hasProducts ? '' : 'No extra absorption needed.'];
  if (calc.after <= calc.target) return ['ok', hasProducts ? '✓ Recommended level reached' : '✓ Already at the recommended level', `There is still room to improve. ${idealNote(calc)}`];
  if (hasProducts) return ['warn', 'Not at the recommended level yet', `Add fixtures, or combine them with ${mix}.`];
  if (!products.some(p => need[p.n].target && need[p.n].target * window.footprintOf(p) <= CEILING * calc.floorArea)) return ['warn', 'Fixtures alone are not enough here', `Combine them with ${mix}.`];
  return ['warn', 'This room echoes too long', 'Choose any fixture. Each one shows how many you need, and updates as you choose.'];
}
function RoomStatus({ base, need, products }) {
  const [level, title, text] = statusOf(base, false, need, products);
  return <div className={`advice-box ${level}`}><b>{title}</b>{text && <p>{text}</p>}</div>;
}

/* Big live result beside the fixtures: the time now, how far along, and what it means */
function LivePanel({ calc, hasProducts, need, products }) {
  const [level, title, text] = statusOf(calc, hasProducts, need, products);
  const span = calc.before - calc.ideal, pos = t => Math.max(0, Math.min(100, (calc.before - t) / span * 100));
  return (
    <div className={`live-panel ${level}`}>
      <div className="lp-now">
        <span className="t-display">{secs(calc.after)}</span>
        <span>seconds<small>{hasProducts ? `with ${BRAND}` : 'in this room now'}</small></span>
      </div>
      {span > 0 && (
        <div className="lp-track" aria-hidden="true">
          <i style={{ width: `${pos(calc.after)}%` }}></i>
          {calc.before > calc.target && <em style={{ left: `${pos(calc.target)}%` }}></em>}
        </div>
      )}
      <div className="lp-marks">
        <span>Before<b>{secs(calc.before)} s</b></span>
        <span className="rec">Recommended<b>{secs(calc.target)} s</b></span>
        <span>Ideal<b>{secs(calc.ideal)} s</b></span>
      </div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

/* Wall panels do part of the work, so fewer fixtures are needed. Shows how much each amount saves. */
function FewerFixtures({ calc, fixtures, room, use, products, added, onAdd, onUndo, onMaterials }) {
  const options = useMemo(() => {
    if (added || calc.after <= calc.target) return [];
    const scale = calc.floorArea / 1000 / products.length;
    const unit = { oct: products.reduce((sum, p) => sum.map((v, i) => v + p.oct[i] * scale), [0, 0, 0, 0, 0, 0]) };
    const count = extra => A.countToTarget(extra ? { ...room, extras: [...room.extras, A.scale(window.EXTRAS.panel, extra)] } : room, fixtures, use, unit, 0);
    const now = count(0), step = U.imperial ? 50 : 5;
    if (!now) return [];
    const size = Math.max(step, Math.round(U.toArea(calc.floorArea) * 0.2 / step) * step);
    // At most half of the walls, and only when it makes a real difference
    return [size, size * 2].filter(v => U.fromArea(v) <= (room.l + room.w) * room.h).map(v => ({ v, less: Math.round((1 - (count(U.fromArea(v)) ?? now) / now) * 100) })).filter(o => o.less >= 15);
  }, [calc, added]);
  if (!options.length && !added) return null;
  return (
    <div className="fewer">
      <h2>{added ? `${added} ${U.area} wall panels added` : 'Want fewer fixtures?'}</h2>
      <p>{added ? 'The numbers on the fixtures are updated.' : 'Wall panels do part of the work.'}{' '}
        {added > 0 && <button type="button" className="link-btn" onClick={onUndo}>Undo</button>}</p>
      {options.length > 0 && <div className="fewer-options">
        {options.map(o => (
          <button type="button" key={o.v} onClick={() => onAdd(o.v)}>
            <b>+ {o.v} {U.area}</b> wall panels
            <span>{o.less >= 100 ? `No ${fixtures.length ? 'more ' : ''}fixtures needed` : `${o.less}% fewer ${fixtures.length ? 'to add' : 'fixtures'}`}</span>
          </button>
        ))}
      </div>}
      <button type="button" className="link-btn" onClick={onMaterials}>Other materials</button>
    </div>
  );
}

function MetricCards({ calc, hasProducts, count }) {
  const on = hasProducts;
  const before = A.speech(calc.total), after = before + A.speech(calc.fixtures);
  const cards = [
    { value: on ? `−${Math.round(calc.reduction)}%` : '–', label: 'Reverberation', hint: on && !calc.audible ? 'Too small to hear' : 'Shorter echo in the room' },
    { value: on ? `−${s1(calc.levelDrop)}` : '–', unit: 'dB', label: 'Room noise', hint: 'Less build-up of voices' },
    { value: on ? `+${A.gain(calc)}%` : U.fmtAbs(after, 0), small: !on, label: 'Absorption', hint: on ? `From ${U.fmtAbs(before, 0)} to ${U.fmtAbs(after, 0)}` : 'In this room now' },
    { value: String(count), label: 'Fixtures', hint: `Add ${U.fmtAbs(A.speech(calc.fixtures))} absorption` },
  ];
  return (
    <div className="metric-cards">
      {cards.map(c => (
        <div key={c.label} className="metric-card">
          <div className="metric-label">{c.label}</div>
          <div className={`metric-value ${c.small ? 'metric-small' : ''}`}>{c.value}{c.unit && <span className="metric-unit">{c.unit}</span>}</div>
          <div className="metric-hint">{c.hint}</div>
        </div>
      ))}
    </div>
  );
}

/* Reverberation per octave band, before and after */
function FrequencyChart({ calc, hasProducts }) {
  const W = 640, H = 220, L = 34, B = 30, T = 12;
  const max = Math.min(6, Math.max(...calc.t0, calc.target) * 1.1);
  const x = i => L + (i + 0.5) * ((W - L) / 6);
  const y = v => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const line = t => t.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const step = max > 3 ? 1 : max > 1.2 ? 0.5 : 0.2;
  const ticks = []; for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
  return (
    <div className="panel">
      <h2 className="t-section-label">Result per frequency</h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="freq-chart" role="img"
        aria-label={`Reverberation time per octave band. ${A.BANDS.map((b, i) => `${b} hertz: ${secs(calc.t0[i])}${hasProducts ? ` to ${secs(calc.t1[i])}` : ''} seconds`).join('. ')}`}>
        <rect x={x(0.5)} y={T} width={x(5.5) - x(0.5)} height={H - T - B} fill="rgb(var(--accent-rgb) / .06)" />
        {ticks.map(v => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" className="chart-text">{v.toFixed(1)}</text></g>)}
        <line x1={L} x2={W} y1={y(calc.target)} y2={y(calc.target)} stroke="var(--ok)" strokeDasharray="5 4" strokeWidth="1.5" />
        <polyline points={line(calc.t0)} fill="none" stroke="#94a3b8" strokeWidth="2" />
        {calc.t0.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill="#94a3b8" />)}
        {hasProducts && <polyline points={line(calc.t1)} fill="none" stroke="var(--accent)" strokeWidth="2.5" />}
        {hasProducts && calc.t1.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="var(--accent)" />)}
        {A.BANDS.map((b, i) => <text key={b} x={x(i)} y={H - 10} textAnchor="middle" className="chart-text">{b >= 1000 ? `${b / 1000} kHz` : `${b} Hz`}</text>)}
      </svg>
      <div className="chart-legend">
        <span><i style={{ background: '#94a3b8' }} />Before</span>
        {hasProducts && <span><i style={{ background: 'var(--accent)' }} />With {BRAND}</span>}
        <span><i style={{ background: 'var(--ok)' }} />Recommended</span>
      </div>
      <p className="panel-note">Seconds. Low tones are on the left, high tones on the right. The shaded area is speech. The headline figure is its average, weighted by how much each tone adds to understanding speech.</p>
    </div>
  );
}

function absorptionSegments(calc) {
  const p = calc.parts;
  return [
    ['Floor', p.floor, '#5d8f79'], ['Walls', p.walls, '#94785a'], ['Ceiling', p.ceiling, '#5a7f9c'],
    ['Furnishing', p.furnishing, '#8a9a5b'], ['Extras', p.extras, '#94607a'],
    ['Air', p.air, '#5c5a58'], [BRAND, calc.fixtures, window.ACCENT],
  ].map(([label, bands, color]) => ({ label, value: A.speech(bands), color })).filter(s => s.value > 0.05);
}

function AbsorptionDonut({ calc }) {
  const segments = absorptionSegments(calc);
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = 62, C = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="panel">
      <h2 className="t-section-label">Where the sound is absorbed</h2>
      <div className="donut-layout">
        <svg viewBox="0 0 180 180" className="donut-svg" aria-hidden="true">
          {segments.map(seg => {
            const len = seg.value / total * C;
            const el = <circle key={seg.label} cx="90" cy="90" r={r} fill="none" stroke={seg.color} strokeWidth="22"
              strokeDasharray={`${Math.max(len - 1.5, 0)} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)" />;
            offset += len;
            return el;
          })}
          <text x="90" y="92" textAnchor="middle" fontSize="28" fill="var(--accent)" fontFamily="'DM Serif Display', serif">{s1(U.toArea(total))}</text>
          <text x="90" y="110" textAnchor="middle" fontSize="12" fill="var(--text-sec)">{U.abs}</text>
        </svg>
        <div className="donut-legend">
          {segments.map(seg => (
            <div key={seg.label} className={`legend-row ${seg.label === BRAND ? 'legend-highlight' : ''}`}>
              <span className="legend-dot" style={{ background: seg.color }}></span>
              <span className="legend-name">{seg.label}</span>
              <span className="legend-val">{U.fmtAbs(seg.value)}</span>
              <span className="legend-pct">{Math.round(seg.value / total * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
      <p className="panel-note">{U.imperial ? '1 sabin equals one square foot of surface that absorbs all sound.' : '1 m² equals one square ' + window.say('metre', 'meter') + ' of surface that absorbs all sound.'}</p>
    </div>
  );
}

/* Live bar at the bottom of steps 1–3 */
function LiveMeter({ calc }) {
  const max = Math.max(2, Math.ceil(Math.min(calc.before, 4) * 1.15 * 2) / 2);
  const pct = v => Math.min(v / max * 100, 100);
  const lo = calc.low, hi = calc.target, mid = calc.ideal;
  const changed = calc.reduction > 0.5;
  return (
    <div className="live-meter" role="group" aria-label="Live result">
      <div className="live-vals">
        <span>Reverberation time</span>
        <span>{changed ? 'Before' : 'Now'} <b style={{ color: '#a9b6c8' }}>{secs(calc.before)} s</b></span>
        {changed && <span>With {BRAND} <b style={{ color: 'var(--accent)' }}>{secs(calc.after)} s</b></span>}
        <span>Recommended <b style={{ color: 'var(--ok)' }}>{goalText(calc)}</b></span>
        <span className="live-ideal">Ideal <b style={{ color: 'var(--text)' }}>{idealText(calc)}</b></span>
      </div>
      <div className="live-track" aria-hidden="true">
        <div className="live-zone" style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }}></div>
        <div className="live-zone" style={{ left: `${pct(lo)}%`, width: `${pct(mid) - pct(lo)}%` }}></div>
        <div className="live-marker" style={{ left: `${pct(calc.before)}%`, background: '#94a3b8' }}></div>
        {changed && <div className="live-marker" style={{ left: `${pct(calc.after)}%`, background: 'var(--accent)' }}></div>}
      </div>
    </div>
  );
}

Object.assign(window, { secs, goalText, idealText, levelColor, headline, Warnings, RoomStatus, LivePanel, FewerFixtures, fitsRoom, MetricCards, FrequencyChart, AbsorptionDonut, absorptionSegments, LiveMeter, WARNINGS });
