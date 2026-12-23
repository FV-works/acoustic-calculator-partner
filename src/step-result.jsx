/* Step 4: the result, the next step, and the figures behind it */
const A = window.Acoustics, W = window.Wording, BRAND = window.CONFIG.brand;
const NONE = [];

function StepResult({ calc, room, finishes, type, chosen, count, notes, rows, form, onFixtures, onForm }) {
  const on = chosen.length > 0, now = W.status(calc, on), line = window.ROOM_PRESETS[type].line;
  /* The same room twice: how long a voice lingers without and with fixtures */
  const states = [{ label: on ? 'before' : 'now', time: calc.before, fixtures: NONE, calm: W.calm(calc, calc.before) }];
  if (on) states.push({ label: `with ${BRAND}`, time: calc.after, fixtures: chosen, calm: now.calm });
  return (
    <main className="result">
      <header className="result-head">
        <h1 data-step-title tabIndex={-1}>{now.verdict}</h1>
        <div className="result-intro">
          <p className="lead">{W.headline(calc, type, on)}</p>
          {on && !calc.reached && <p>{now.text}</p>}
          {on && (
            <div className="result-buttons">
              <Button className="to-form" onClick={() => onForm('contact-name')}>Request a quote</Button>
              <Button className="to-form" variant="outline" onClick={() => onForm('contact-email')}>Download report (PDF)</Button>
              {!calc.reached && <Button variant="text" onClick={onFixtures}>Add fixtures</Button>}
            </div>
          )}
        </div>
      </header>
      <section className="compare" aria-label="Before and after">
        <div className="views">
          {states.map((s, i) => (
            <figure key={s.label}>
              <RoomDrawing room={room} type={type} finishes={finishes} fixtures={s.fixtures} time={s.time} level={s.time / calc.before} calm={s.calm} />
              <figcaption><strong>{A.secs(s.time)}</strong> <span>seconds<br />{s.label}</span>{!i && <small>{W.RINGS}</small>}</figcaption>
            </figure>
          ))}
          {!on && <div className="empty"><h2>{now.title}</h2><p>{now.text}</p><Button onClick={onFixtures}>Choose fixtures</Button></div>}
        </div>
        <div className="heard">
          <h2>How speech sounds in this room</h2>
          {states.map(s => <div key={s.label}><p>{s.label[0].toUpperCase() + s.label.slice(1)}</p><Sentence text={line} time={s.time} longest={calc.before} ideal={calc.ideal} calm={s.calm} /></div>)}
        </div>
      </section>
      <Figures calc={calc} on={on} />
      <aside className="result-next">{form}</aside>
      <div className="result-more">
        {on && <FixtureTable chosen={chosen} calc={calc} count={count} />}
        <FrequencyChart calc={calc} on={on} />
        <Absorbers calc={calc} />
        <RoomTable rows={rows} />
        <About notes={notes} />
      </div>
    </main>
  );
}
window.StepResult = StepResult;
