/* Step 2: finishes, furniture and loose items */
const A = window.Acoustics, U = window.Units;
const { UNKNOWN, EXTRAS } = window.Calculation;

/* Finishes, split into hard and sound-absorbing */
function Options({ dict }) {
  const names = Object.keys(dict).filter(k => k !== UNKNOWN), soft = k => A.speech(dict[k]) >= 0.2;
  return (
    <>
      <option>{UNKNOWN}</option>
      <optgroup label="Hard, reflects sound">{names.filter(k => !soft(k)).map(k => <option key={k}>{k}</option>)}</optgroup>
      <optgroup label="Absorbs sound">{names.filter(soft).map(k => <option key={k}>{k}</option>)}</optgroup>
    </>
  );
}

/* One surface: the finish, and how much of a voice it absorbs */
function Surface({ id, label, value, onChange, dict, share, hint, children, mixed }) {
  return (
    <div className="surface">
      <label htmlFor={id}>{label}</label>
      <div>
        <select id={id} value={mixed ? '' : value} onChange={e => onChange(e.target.value)}>
          {mixed && <option value="" disabled>Different per wall</option>}
          {dict === window.FURNISHING ? Object.keys(dict).map(k => <option key={k}>{k}</option>) : <Options dict={dict} />}
        </select>
        {children}
      </div>
      {hint ? <p className="surface-hint">{hint}</p>
        : <p className="absorbs"><span aria-hidden="true"><i style={{ width: `${Math.min(100, share * 100)}%` }}></i></span>absorbs {Math.round(share * 100)}%</p>}
    </div>
  );
}

function StepMaterials({ floor, setFloor, ceiling, setCeiling, furnishing, setFurnishing, wall, walls, onAllWalls, onWall, onToggleWalls, room, calc, extras, onExtra }) {
  const same = !walls || walls.every(k => k === walls[0]), most = Math.floor(U.toArea(calc.wallArea));
  return (
    <>
      <h1 data-step-title tabIndex={-1}>What is the room made of?</h1>
      <p className="lead">Hard surfaces throw a voice back, soft ones absorb it. Not sure? We count it as hard.</p>
      <div className="surfaces">
        <Surface id="mat-floor" label="Floor" value={floor} onChange={setFloor} dict={window.FLOOR_MATERIALS} share={A.speech(room.floor)} />
        <Surface id="mat-ceiling" label="Ceiling" value={ceiling} onChange={setCeiling} dict={window.CEILING_MATERIALS} share={A.speech(room.ceiling)} />
        <Surface id="mat-walls" label="Walls" value={same && walls ? walls[0] : wall} mixed={!same} onChange={onAllWalls} dict={window.WALL_MATERIALS} share={A.speech(room.walls)}>
          <button type="button" className="link" aria-expanded={!!walls} onClick={onToggleWalls}>{walls ? 'Use one finish for all walls' : 'Set each wall separately'}</button>
        </Surface>
        {walls && (
          <div className="four-walls" role="group" aria-label="Finish per wall">
            {walls.map((k, i) => (
              <div className="field" key={i}>
                <label htmlFor={`wall-${i}`}>Wall {i + 1}, {U.fmtLen(i % 2 ? room.w : room.l)} {U.len}</label>
                <select id={`wall-${i}`} value={k} onChange={e => onWall(i, e.target.value)}><Options dict={window.WALL_MATERIALS} /></select>
              </div>
            ))}
          </div>
        )}
        <Surface id="mat-furnishing" label="Furniture" value={furnishing} onChange={setFurnishing} dict={window.FURNISHING} hint={window.FURNISHING_TEXT[furnishing]} />
      </div>
      <h2 id="extras-title">Anything else that absorbs sound?</h2>
      <p className="note">Optional. A small item is felt art or a tile of about {U.imperial ? '2\u00a0×\u00a02\u00a0ft' : '60\u00a0×\u00a060\u00a0cm'}.</p>
      <div className="extras" role="group" aria-labelledby="extras-title">
        {EXTRAS.map(([k, , label, area]) => (
          <NumberField key={k} id={`ex-${k}`} label={label} value={extras[k] || 0} optional whole={!area} unit={area ? U.area : ''}
            max={area ? most : 999} tooMuch={area ? `Your walls are ${most} ${U.area} in total.` : undefined} onChange={v => onExtra(k, v)} />
        ))}
      </div>
    </>
  );
}
window.StepMaterials = StepMaterials;
