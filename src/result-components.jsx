/* The figures behind the result: per frequency, where the sound is absorbed, the room and the fixtures */
const A = window.Acoustics, U = window.Units, W = window.Wording, BRAND = window.CONFIG.brand, secs = A.secs;

function Figures({ calc, on }) {
  return (
    <dl className={`figures n${on ? 4 : 2}`}>
      {W.figures(calc, on).map(f => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>
            <b>{f.value}</b>
            {f.bars && <span className="bars">{f.bars.map(([name, share, text]) => <span key={name}><em>{name}</em><i style={{ '--share': share }}></i><b>{text}</b></span>)}</span>}
            <span>{f.text}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* Reverberation per octave band. The darker the column, the more that band counts for understanding speech. */
function FrequencyChart({ calc, on }) {
  const [ref, W0] = window.useWidth(640), H = Math.min(320, Math.max(216, Math.round(W0 * .2))), L = W0 < 480 ? 86 : 150, T = 12, B = 14, bands = A.BANDS;      // L = first column of the table below
  const max = Math.min(6, Math.max(...calc.t0, calc.target) * 1.12), col = (W0 - L) / bands.length;
  const x = i => L + (i + 0.5) * col, y = v => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const step = max > 3 ? 1 : max > 1.2 ? 0.5 : 0.2, ticks = Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => i * step);
  const small = W0 < 480, hz = b => (b >= 1000 ? b / 1000 + (small ? 'k' : ' kHz') : b + (small ? '' : ' Hz')), top = Math.max(...A.WEIGHT);
  const Line = ({ t, kind }) => (
    <g className={kind}><polyline points={t.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />{t.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="5" />)}</g>
  );
  return (
    <section>
      <h2>Reverberation by frequency</h2>
      <p>Low tones on the left, high tones on the right. The darker the column, the more it counts for understanding speech.</p>
      <div className="chart" ref={ref} style={{ '--first': `${L}px` }}>
        <svg width={W0} height={H} aria-hidden="true">
          {bands.map((b, i) => <rect key={b} x={L + i * col + 1} width={Math.max(0, col - 2)} y={T} height={H - T - B} className="band" opacity={0.08 + 0.34 * A.WEIGHT[i] / top} />)}
          {ticks.map(v => <g key={v} className="grid"><path d={`M${L} ${y(v)}H${W0}`} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v.toFixed(1)}</text></g>)}
          <path className="limit" d={`M${L} ${y(calc.target)}H${W0}`} />
          {Line({ t: calc.t0, kind: 'line-before' })}
          {on && Line({ t: calc.t1, kind: 'line-now' })}
        </svg>
        <table>
          <caption className="sr-only">Reverberation time in seconds per frequency</caption>
          <thead><tr><th scope="col">{small ? 'Hz' : 'Seconds'}</th>{bands.map(b => <th scope="col" key={b}>{hz(b)}</th>)}</tr></thead>
          <tbody>
            <tr className="line-before"><th scope="row"><i></i>{on ? 'Before' : 'Now'}</th>{calc.t0.map((v, i) => <td key={i}>{secs(v)}</td>)}</tr>
            {on && <tr className="line-now"><th scope="row"><i></i>With {BRAND}</th>{calc.t1.map((v, i) => <td key={i}>{secs(v)}</td>)}</tr>}
          </tbody>
        </table>
        <p className="limit"><i></i>Recommended for all tones together: {W.goalText(calc)}</p>
      </div>
    </section>
  );
}

/* What absorbs the sound, biggest first, with the fixtures on top */
function absorbers(calc) {
  const p = calc.parts, rest = [['Floor', p.floor], ['Walls', p.walls], ['Wall panels', p.panels], ['Ceiling', p.ceiling], ['Furniture', p.furnishing], ['Other items', p.extras], ['Air', p.air]]
    .map(([label, bands]) => ({ label, value: A.speech(bands) })).filter(x => x.value > 0.05).sort((a, b) => b.value - a.value);
  const own = A.speech(calc.fixtures);
  const list = own > 0 ? [{ label: `${BRAND} fixtures`, value: own, own: true }, ...rest] : rest, share = A.shares(list.map(x => x.value));
  return list.map((x, i) => ({ ...x, share: share[i] ? `${share[i]}%` : '<1%' }));
}
function Absorbers({ calc }) {
  const list = absorbers(calc), most = Math.max(...list.map(x => x.value));
  return (
    <section>
      <h2>What absorbs the sound</h2>
      <p>The share of each part in all the sound this room absorbs.</p>
      <ul className="absorbers">
        {list.map(x => <li key={x.label} className={x.own ? 'own' : ''}><span>{x.label}</span><i style={{ '--share': x.value / most }}></i><b>{x.share}</b></li>)}
      </ul>
    </section>
  );
}

function FixtureTable({ chosen, calc, count }) {
  return (
    <section>
      <h2>Fixtures</h2>
      <table className="fixtures">
        <thead><tr><th scope="col" colSpan="2">Fixture</th><th scope="col">Number</th><th scope="col" className="each">Each</th><th scope="col">Absorption{U.imperial ? '' : ' (Aobj)'}</th></tr></thead>
        <tbody>
          {chosen.map(p => (
            <tr key={p.n}>
              <td className="photo"><img src={window.specsOf(p).img} alt="" loading="lazy" width="840" height="560" /></td>
              <th scope="row">{window.displayName(p.n)}<span>{window.getProductDimension(p)}</span></th>
              <td>{p.q}</td><td className="each">{U.fmtAbs(p.eq, 2)}</td><td>{U.fmtAbs(p.q * A.speech(p.oct))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row" colSpan="2">Total with ideal placement</th><td>{count}</td><td className="each"></td><td>{U.fmtAbs(A.speech(calc.fixtures))}</td></tr></tfoot>
      </table>
    </section>
  );
}

/* rows = [label, value] */
function RoomTable({ rows }) {
  return (
    <section>
      <h2>Room</h2>
      <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

function About({ notes }) {
  return (
    <section>
      <h2>About this calculation</h2>
      {notes.map(t => <p key={t}>{t}</p>)}
      <details><summary>How we calculate this</summary>{W.METHOD.map(t => <p key={t}>{t}</p>)}</details>
    </section>
  );
}

Object.assign(window, { Figures, FrequencyChart, Absorbers, absorbers, FixtureTable, RoomTable, About });
