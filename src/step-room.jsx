/* Step 1: size and use of the room */
const U = window.Units;
const GROUPS = [...new Set(Object.values(window.ROOM_PRESETS).map(p => p.group))].map(g => [g, Object.keys(window.ROOM_PRESETS).filter(k => window.ROOM_PRESETS[k].group === g)]);

function StepRoom({ l, w, h, setL, setW, setH, type, onType, calc }) {
  const round = v => Math.round(v).toLocaleString(window.CONFIG.locale);
  return (
    <>
      <h1 data-step-title tabIndex={-1}>How clear is speech in your room?</h1>
      <p className="lead">Enter the size and choose what the room is for. The drawing shows how long a voice keeps bouncing around.</p>
      <div className="sizes">
        {[['dim-l', 'Length', l, setL], ['dim-w', 'Width', w, setW], ['dim-h', 'Height', h, setH]].map(([id, label, v, set]) => (
          <NumberField key={id} id={id} label={label} value={Number(U.fmtLen(v))} min={U.minLen} max={U.maxLen} unit={U.len} onChange={n => set(U.fromLen(n))} />
        ))}
      </div>
      <p className="volume">{round(U.toVol(calc.vol))} {U.vol} volume, {round(U.toArea(calc.floorArea))} {U.area} floor, {round(U.toArea(calc.wallArea))} {U.area} walls</p>
      <h2 id="use-title">What is it for?</h2>
      <div className="uses" role="group" aria-labelledby="use-title">
        {GROUPS.map(([group, types]) => (
          <div key={group} role="group" aria-label={group}>
            <h3>{group}</h3>
            {types.map(k => <button type="button" key={k} aria-pressed={type === k} onClick={() => onType(k)}>{k}</button>)}
          </div>
        ))}
      </div>
      <p className="note">Each type starts as a typical room without acoustic treatment. You can enter the real materials in the next step.</p>
    </>
  );
}
window.StepRoom = StepRoom;
