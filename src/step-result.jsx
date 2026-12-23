/* Step 4: the result, the next step, and the figures behind it */
const A = window.Acoustics, W = window.Wording, BRAND = window.CONFIG.brand;
const NONE = [];

function StepResult({ calc, room, type, chosen, count, notes, rows, form, onFixtures, onForm }) {
  const on = chosen.length > 0, now = W.status(calc, on);
  const View = ({ label, time, fixtures, calm }) => (
    <figure className={calm ? 'calm' : ''}>
      <RoomDrawing room={room} type={type} fixtures={fixtures} time={time} calm={calm} />
      <figcaption><strong>{A.secs(time)}</strong> <span>seconds<br />{label}</span></figcaption>
    </figure>
  );
  return (
    <main className="result">
      <header className="result-head">
        <h1 data-step-title tabIndex={-1}>{now.verdict}</h1>
        <div className="result-intro">
          <p className="lead">{W.headline(calc, type, on)}</p>
          {on && !calc.reached && <p>{now.text}</p>}
          {on && <div className="result-buttons"><Button onClick={onForm}>Get a quote or the report</Button>{!calc.reached && <Button variant="outline" onClick={onFixtures}>Add fixtures</Button>}</div>}
        </div>
        <div className="views">
          {View({ label: on ? 'before' : 'now', time: calc.before, fixtures: NONE, calm: W.calm(calc, calc.before) })}
          {on ? View({ label: `with ${BRAND}`, time: calc.after, fixtures: chosen, calm: now.calm })
            : <div className="empty"><h2>{now.title}</h2><p>{now.text}</p><Button onClick={onFixtures}>Choose fixtures</Button></div>}
        </div>
      </header>
      <Figures calc={calc} on={on} />
      <aside className="result-next">{form}</aside>
      <div className="result-more">
        <FrequencyChart calc={calc} on={on} />
        <Absorbers calc={calc} />
        {on && <FixtureTable chosen={chosen} calc={calc} count={count} />}
        <RoomTable rows={rows} />
        <About notes={notes} />
      </div>
    </main>
  );
}
window.StepResult = StepResult;
