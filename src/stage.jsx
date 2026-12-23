/* What the stage says next to the drawing. Step 1: what the chosen room needs. From step 2: where the room stands now.
 * The sentences come from wording.js. */
const A = window.Acoustics, W = window.Wording, BRAND = window.CONFIG.brand, secs = A.secs;

/* Step 1. Nothing about the room as it is now: the finishes are not known yet */
function RoomGoal({ type, calc }) {
  return (
    <section className="goal-card" aria-labelledby="goal-title">
      <h2 id="goal-title">{type}</h2>
      <p>{window.ROOM_PRESETS[type].why}</p>
      <dl>
        <div><dt>Ideal</dt><dd><b>{secs(calc.ideal)}</b> seconds</dd></div>
        <div><dt>Recommended</dt><dd><b>{secs(calc.target)}</b> seconds or less</dd></div>
      </dl>
      <p className="note">{W.EXPLAIN}</p>
    </section>
  );
}

/* The ceiling is the time axis, green as far as the recommended value. The levels are marked on top of it;
 * the room hangs below it like a lamp, so the marks and the cables never cross. */
function TimeScale({ calc, on, calm }) {
  const cap = t => Math.min(t, 6), max = Math.max(cap(calc.before), calc.target) * 1.35;
  const At = ({ kind, t, children }) => <div className={kind} style={{ '--x': cap(t) / max }}><i></i><p>{children}</p></div>;
  return (
    <div className={`scale ${calm ? 'calm' : ''}`} role="group" aria-label="Reverberation time">
      {At({ kind: 'mark ideal', t: calc.ideal, children: <>Ideal <b>{secs(calc.ideal)} s</b></> })}
      {At({ kind: 'mark goal', t: calc.target, children: <>Recommended <b>{secs(calc.target)} s</b></> })}
      {on && At({ kind: 'hang before', t: calc.before, children: <>Before <b>{secs(calc.before)} s</b></> })}
      {At({ kind: 'hang now', t: calc.after, children: <><strong>{secs(calc.after)}</strong> <span>seconds {on ? `with ${BRAND}` : 'now'}</span></> })}
    </div>
  );
}

function Status({ title, text }) {
  return <div className="status"><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

Object.assign(window, { RoomGoal, TimeScale, Status });
