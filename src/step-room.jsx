/* Step 1: size and use of the room */
const U = window.Units;
const TYPES = Object.entries(window.ROOM_PRESETS), GROUPS = [...new Set(TYPES.map(([, p]) => p.group))].map(g => [g, TYPES.filter(([, p]) => p.group === g)]);

function StepRoom({ l, w, h, setL, setW, setH, type, onType, calc }) {
  const round = v => Math.round(v).toLocaleString(window.CONFIG.locale);
  return (
    <>
      <h1 data-step-title tabIndex={-1}>Step 1: Room setup</h1>
      <p className="lead">Enter the size and select your room. You will see which reverberation time fits.</p>
      <div className="sizes">
        {[['dim-l', 'Length', l, setL], ['dim-w', 'Width', w, setW], ['dim-h', 'Height', h, setH]].map(([id, label, v, set]) => (
          <NumberField key={id} id={id} label={label} value={Number(U.fmtLen(v))} min={U.minLen} max={U.maxLen} unit={U.len} onChange={n => set(U.fromLen(n))} />
        ))}
      </div>
      <p className="volume">{round(U.toVol(calc.vol))} {U.vol} volume, {round(U.toArea(calc.floorArea))} {U.area} floor, {round(U.toArea(calc.wallArea))} {U.area} walls</p>
      <h2 id="use-title">Select your room</h2>
      <div className="rooms" role="radiogroup" aria-labelledby="use-title">
        {GROUPS.map(([group, types]) => (
          <div key={group} role="group" aria-label={group}>
            <h3>{group}</h3>
            {types.map(([k, p]) => <Choice key={k} group="room" name={k} text={p.text} picture={<TypePicture type={k} />} checked={type === k} onChoose={() => onType(k)} />)}
          </div>
        ))}
      </div>
    </>
  );
}
window.StepRoom = StepRoom;
