/* Step 2: finishes, furniture and loose items */
const { useState } = React;
const A = window.Acoustics, U = window.Units;
const { UNKNOWN, EXTRAS } = window.Calculation;
const isSoft = a => A.speech(a) >= 0.2;

/* All finishes for one surface as cards: hard ones on the left, absorbing ones on the right. The usual ones first, the others after a click. */
function Finishes({ id, title, plural, dict, value, onChange, children }) {
  const [all, setAll] = useState(false), looks = window.LOOKS, names = Object.keys(dict).sort((a, b) => (a === UNKNOWN) - (b === UNKNOWN));
  const usual = k => looks[k][0].endsWith('*'), rest = names.filter(k => !usual(k)).length;
  const soft = k => (dict === window.FURNISHING ? !/hard/.test(k) : isSoft(dict[k]));
  const shown = names.filter(k => all || usual(k) || k === value);
  const column = (label, list) => (
    <div role="group" aria-label={label}>
      <h3>{label}</h3>
      {list.map(k => <Choice key={k} group={id} name={looks[k][0].replace('*', '')} text={looks[k][1]} picture={<Swatch art={looks[k][2]} soft={soft(k)} />} checked={value === k} onChoose={() => onChange(k)} />)}
    </div>
  );
  return (
    <section className="finishes" role="radiogroup" aria-labelledby={`${id}-title`} id={id}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
      <div className="columns">
        {column('Hard, reflects sound', shown.filter(k => !soft(k)))}
        {column('Soft, absorbs sound', shown.filter(soft))}
      </div>
      {rest > 0 && <button type="button" className="btn btn-quiet" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? 'Show fewer' : `Show all ${names.length} ${plural}`}</span></button>}
    </section>
  );
}

/* Which wall is being set, with a small floor plan: the sides are length, width, length, width */
function WallTabs({ walls, room, wall, onWall }) {
  const wide = 30, deep = 22, sides = [[1, deep - 1, wide - 1, deep - 1], [wide - 1, 1, wide - 1, deep - 1], [1, 1, wide - 1, 1], [1, 1, 1, deep - 1]];
  return (
    <div className="wall-tabs" role="group" aria-label="Which wall">
      {walls.map((k, i) => (
        <button type="button" key={i} aria-pressed={wall === i} onClick={() => onWall(i)}>
          <svg width={wide} height={deep} aria-hidden="true"><rect x="1" y="1" width={wide - 2} height={deep - 2} /><path d={`M${sides[i][0]} ${sides[i][1]}L${sides[i][2]} ${sides[i][3]}`} /></svg>
          <span><b>Wall {i + 1}, {U.fmtLen(i % 2 ? room.w : room.l)} {U.len}</b><br />{window.LOOKS[k][0].replace('*', '')}</span>
        </button>
      ))}
    </div>
  );
}

function StepMaterials({ type, floor, ceiling, furnishing, wall, walls, onFinish, onWalls, room, calc, extras, onExtra }) {
  const most = Math.floor(U.toArea(calc.wallArea)), [now, setNow] = useState(0), name = type === 'Other' ? 'room like this' : type.toLowerCase();
  return (
    <>
      <h1 data-step-title tabIndex={-1}>Step 2: Materials</h1>
      <p className="lead">We guessed the finishes of your {name}. Click what is different in your room.</p>
      <Finishes id="mat-floor" title="Floor" plural="floors" dict={window.FLOOR_MATERIALS} value={floor} onChange={v => onFinish('fm', v)} />
      <Finishes id="mat-walls" title="Walls" plural="walls" dict={window.WALL_MATERIALS} value={walls ? walls[now] : wall}
        onChange={v => (walls ? onWalls(walls.map((k, i) => (i === now ? v : k))) : onFinish('wm', v))}>
        <button type="button" className="link" aria-expanded={!!walls} onClick={() => { setNow(0); onWalls(walls ? null : Array(4).fill(wall)); }}>{walls ? 'Use one finish for all walls' : 'My walls are not all the same'}</button>
        {walls && <WallTabs walls={walls} room={room} wall={now} onWall={setNow} />}
      </Finishes>
      <Finishes id="mat-ceiling" title="Ceiling" plural="ceilings" dict={window.CEILING_MATERIALS} value={ceiling} onChange={v => onFinish('cm', v)} />
      <Finishes id="mat-furnishing" title="Furniture" plural="" dict={window.FURNISHING} value={furnishing} onChange={v => onFinish('fu', v)} />
      <section className="finishes">
        <h2 id="extras-title">Already in the room?</h2>
        <p className="note">Only fill in what you have.</p>
        <div className="extras" role="group" aria-labelledby="extras-title">
          {EXTRAS.map(([k, , label, area, text]) => (
            <div className="extra" key={k}>
              <p><b id={`ex-${k}-name`}>{label}</b>{text}</p>
              {area ? <NumberField id={`ex-${k}`} label={<span className="sr-only">{label} in {U.area}</span>} value={extras[k] || 0} optional unit={U.area} max={most} tooMuch={`Your walls are ${most} ${U.area} in total.`} onChange={v => onExtra(k, v)} />
                : <NumberStepper value={extras[k] || 0} onChange={v => onExtra(k, v)} label={label} />}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
window.StepMaterials = StepMaterials;
