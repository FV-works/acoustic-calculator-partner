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

/* What the empty room needs. The choice is up to the client: the numbers are on the fixture cards. */
const CEILING = 0.35;   // share of the ceiling that fixtures can reasonably cover
/* Nobody hangs 22 fixtures in a small room: then absorbing finishes should do part of the work */
const tooMany = (fixtures, floorArea) => {
  const count = fixtures.reduce((s, f) => s + f.q, 0);
  const cover = fixtures.filter(f => f.mt !== 'Wall' && f.mt !== 'Floor standing').reduce((s, f) => s + f.q * window.footprintOf(f), 0);
  return count > Math.max(4, floorArea / 4) || cover > CEILING * floorArea;
};
const MaterialsLink = ({ onMaterials }) => <button type="button" className="link-btn" onClick={onMaterials}>Add absorbing materials</button>;

function RoomStatus({ base, need, products, onMaterials }) {
  if (base.after <= base.ideal) return (
    <div className="advice-box ok compact"><b>✓ This room already meets the ideal level.</b><p>No extra absorption needed.</p></div>
  );
  if (base.after <= base.target) return (
    <div className="advice-box ok compact"><b>✓ Already at the recommended level</b><p>There is still room to improve. {idealNote(base)}</p></div>
  );
  const enough = products.some(p => need[p.n].target && need[p.n].target * window.footprintOf(p) <= CEILING * base.floorArea);
  return (
    <div className="advice-box compact advice-list">
      <b>{enough ? `Recommended: ${goalText(base)}` : 'Fixtures alone are not enough here'}</b>
      <p>{enough ? `Ideal is ${secs(base.ideal)} s, from the DIN 18041 norm. Each fixture shows how many you need for both levels.` : 'Combine them with an acoustic ceiling, wall panels or carpet.'}</p>
      {enough && <p>Prefer fewer fixtures? Combine them with an acoustic ceiling, wall panels or carpet.</p>}
      <MaterialsLink onMaterials={onMaterials} />
    </div>
  );
}

/* Where the current selection stands. Never names a fixture: the choice is up to the client. */
function SelectionStatus({ calc, fixtures, onMaterials }) {
  const [level, title, text] = calc.rating.key === 'dry' ? ['warn', 'More than needed', 'Fewer fixtures are enough.']
    : calc.after <= calc.ideal ? ['ok', '✓ Ideal level reached', '']
    : calc.after <= calc.target ? ['ok', '✓ Recommended level reached', idealNote(calc)]
    : ['warn', 'Not at the recommended level yet', `Recommended is ${goalText(calc)}, ideal is ${secs(calc.ideal)} s. Add more fixtures to get there.`];
  return (
    <div className={`advice-box compact ${level}`}>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {calc.rating.key !== 'dry' && tooMany(fixtures, calc.floorArea) && (
        <React.Fragment>
          <p>That is a lot of fixtures for this room. Use fewer and add an acoustic ceiling, wall panels or carpet.</p>
          <MaterialsLink onMaterials={onMaterials} />
        </React.Fragment>
      )}
    </div>
  );
}

function MetricCards({ calc, hasProducts, count }) {
  const on = hasProducts;
  const like0 = A.soundsLike(calc.before), like1 = A.soundsLike(calc.after);
  const cards = [
    { value: on ? `−${Math.round(calc.reduction)}%` : '–', label: 'Reverberation', hint: on && !calc.audible ? 'Too small to hear' : 'Shorter echo in the room' },
    { value: on ? `−${s1(calc.levelDrop)}` : '–', unit: 'dB', label: 'Room noise', hint: 'Less build-up of voices' },
    { value: like0 !== like1 ? `${like0} → ${like1}` : like1, small: true, label: 'Sounds like', hint: on && calc.c1 - calc.c0 >= 1 ? 'Easier to follow a conversation' : 'A familiar room with a similar echo' },
    { value: String(count), label: 'Fixtures', hint: `${U.fmtAbs(A.speech(calc.fixtures))} absorption` },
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

Object.assign(window, { secs, goalText, idealText, levelColor, headline, Warnings, RoomStatus, SelectionStatus, MetricCards, FrequencyChart, AbsorptionDonut, absorptionSegments, LiveMeter, WARNINGS });
