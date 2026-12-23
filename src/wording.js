/* Every sentence about the result, for the screen, the report and screen readers.
 * Speech leads. A level is only called reached when it is, judged on the numbers people see. */
(function () {
  const A = window.Acoustics, secs = t => `${t > 6 ? 'more than 6' : A.secs(t)}\u00a0s`;     // number and unit stay on one line
  const MIX = 'an acoustic ceiling, wall panels or carpet';

  const EXPLAIN = 'This is the reverberation time: how long sound lingers after someone stops talking. If it is too long, words run into each other.';
  const RINGS = 'Each ring is a tenth of a second of echo.';
  const goalText = calc => `${secs(calc.target)} or less`;
  const idealNote = calc => `The ideal value for speech, based on DIN\u00a018041, is ${secs(calc.ideal)}.`;
  function roomText(type) {
    const name = type === 'Other' ? 'room' : type.toLowerCase();
    return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name} of this size`;
  }

  /* The echo is under control at time t, so the drawing turns from red to green */
  const calm = (calc, t) => ['dry', 'ideal', 'target'].includes(A.rate(t, [calc.low, calc.target], calc.ideal));

  /* Where the room stands. on = with fixtures · enough = false when no fixture can do it alone.
   * title and text help while choosing; verdict is the title of the result and the report. */
  function status(calc, on, enough = true) {
    const key = calc.rating, say = (title, text, verdict = on ? title : 'Your room today') => ({ calm: calm(calc, calc.after), title, text, verdict });
    if (key === 'dry') return on ? say('More than needed', 'Fewer fixtures are enough.') : say('Already quiet', 'This room absorbs more than speech needs, so nothing has to be added.');
    if (key === 'ideal') return on ? say('Ideal for speech', 'Sound fades fast enough to keep words apart.') : say('Already ideal for speech', 'No extra absorption needed.');
    if (key === 'target') return say(on ? 'Recommended level reached' : 'At the recommended level', 'More absorption brings you closer to the ideal for speech.');
    if (on) return say(key === 'near' ? 'Almost there' : calc.audible ? 'Clearer, not there yet' : 'Not there yet', `Add fixtures, or combine them with ${MIX}.`, calc.audible ? 'Clearer speech' : 'A first step');
    if (!enough) return say('Fixtures alone are not enough', `Combine them with ${MIX}.`);
    if (key === 'near') return say('Slightly too much echo', 'A little extra absorption is enough.');
    return say(`${key === 'far' ? 'Far too' : 'Too'} much echo for speech`, 'Sound lingers, so words run into each other.');
  }

  /* The result in one or two sentences a client understands */
  function headline(calc, type, on) {
    const room = roomText(type), key = calc.rating, goal = `The recommended value for ${room} is ${goalText(calc)}.`;
    if (!on) {
      const now = `Sound lingers for ${secs(calc.before)} in this room.`;
      if (key === 'dry') return `${now} That is already quieter than speech needs.`;
      if (key === 'ideal') return `${now} That is already ideal for speech in ${room}.`;
      if (key === 'target') return `${now} That is already the recommended level for ${room}. ${idealNote(calc)}`;
      return `${now} ${goal}`;
    }
    if (key === 'dry') return `Sound now fades in ${secs(calc.after)}, which is shorter than speech needs. You could specify fewer fixtures.`;
    const before = secs(calc.before), after = secs(calc.after);
    const than = after !== before ? ` instead of ${before}` : calc.audible ? `, ${Math.round(calc.reduction)}% shorter than before` : '';
    const change = `Sound fades in ${after}${than}${calc.audible ? ', so speech is easier to follow' : ''}.`;
    if (key === 'ideal') return `${change} That is ideal for speech in ${room}.`;
    if (key === 'target') return `${change} That is the recommended level for ${room}. ${idealNote(calc)}`;
    return `${change}${calc.audible ? '' : ' It takes more fixtures to hear the difference.'} ${goal}`;
  }

  /* Four figures, speech first: { label, value, text, bars: [[name, length 0-1, text]] }. The bars show before and after on one scale. */
  function figures(calc, on, U) {
    const pct = v => `${Math.round(v * 100)}%`, before = A.speech(calc.total), after = before + A.speech(calc.fixtures);
    const bars = (a, b, text, most = Math.max(a, b)) => [['Before', a / most, text(a)], ['After', b / most, text(b)]];
    if (!on) return [
      { label: 'Speech clarity', value: pct(calc.clarity0), text: 'The part of a voice that helps you understand it.' },
      { label: 'Reverberation', value: `${A.secs(calc.before)}\u00a0s`, text: 'How long sound lingers.' },
      { label: 'Sound absorption', value: U.fmtAbs(before, 0), text: 'In this room now.' },
    ];
    const crowd = Math.round((1 - 10 ** (-calc.levelDrop / 10)) * 100);     // the same level drop as with this much less talk in the room
    const clearer = Math.round((Math.round(calc.clarity1 * 100) / Math.round(calc.clarity0 * 100) - 1) * 100);
    return [
      { label: 'Speech clarity', value: `+${clearer}%`, bars: bars(calc.clarity0, calc.clarity1, pct, 1), text: 'More of every voice arrives in time to understand it.' },
      { label: 'Reverberation', value: `−${Math.round(calc.reduction)}%`, bars: bars(calc.before, calc.after, t => `${A.secs(t)}\u00a0s`), text: calc.audible ? `Ideal is ${secs(calc.ideal)}, recommended ${goalText(calc)}.` : 'Too small to hear.' },
      { label: 'Room noise', value: `−${calc.levelDrop.toFixed(1)} dB`, bars: bars(100, 100 - crowd, v => `${v}%`), text: `Voices build up less, as if ${crowd}% fewer people were talking.` },
      { label: 'Sound absorption', value: `+${A.gain(calc)}%`, bars: bars(before, after, v => U.fmtAbs(v, 0)), text: 'The room takes in more sound.' },
    ];
  }

  /* ── The sentence someone says, with its echo behind it ──
   * Every letter lingers as long as sound does in the room, at the pace of normal speech, on the same scale before and after.
   * Returns { size, trail: [[shift, opacity, time], ...] } for a line of `width`; em = width of the sentence at font size 1; longest = time without fixtures. */
  const PACE = 12, HEARD = .62;        // letters per second · the last part of the echo is too soft to notice
  function echo(sentence, em, width, time, longest, ideal, max = 72) {
    const letter = em / sentence.length, cap = t => Math.min(t, 4);
    const size = Math.min(max, width / (em + PACE * letter * cap(longest) * HEARD * .85)), end = cap(time) * HEARD, step = Math.max(.016, end / 90);
    const strength = (.06 + .1 * Math.min(1, Math.max(0, (time / ideal - 1) / .9)) * time / longest) * step / .016, trail = [];
    for (let t = step; t < end; t += step) trail.unshift([t * PACE * letter * size, +(strength * (1 - t / end) ** 1.6).toFixed(4), +t.toFixed(3)]);
    return { size, trail };
  }

  /* Notes that apply to this room */
  const NOTES = {
    absorbent: 'This room already absorbs a lot of sound. The formula is less accurate here, so treat the result as a guide.',
    shape: 'This room is very long or low compared with its other dimensions. Sound will not spread evenly, so results can differ from place to place.',
    large: 'This is a very large space. We recommend a detailed acoustic study alongside this estimate.',
    office: 'In open offices, reverberation is only part of the story. Distance, screens and background sound also decide how far speech carries.',
    unknown: 'One or more finishes are unknown. A hard surface was assumed for these.',
  };
  const notes = (calc, type, unknown) => [...calc.warnings, ...(type === 'Open office' ? ['office'] : []), ...(unknown ? ['unknown'] : [])].map(k => NOTES[k]);

  /* How the calculation works, the same on the screen and in the report */
  const METHOD = [
    `Reverberation time is how long sound lingers after the source stops. We calculate it with the Sabine formula for six frequency bands from 125 to 4000 Hz. The headline figure is the average from 250 to 4000 Hz, weighted by how much each band adds to understanding speech (ANSI S3.5). Room and fixtures are treated the same way.`,
    `The ideal value follows DIN 18041:2016 and depends on the use and size of the room; for meeting rooms, classrooms and auditoriums it is the upper end of the tolerance range. The recommended value is 20% above it: our own practical limit, not part of the norm.`,
    `Speech clarity is the share of a voice that arrives within 50 milliseconds (D50, ISO 3382-1), estimated from the reverberation time. Room noise is estimated from the added absorption. Both assume that sound spreads evenly; background noise is not included.`,
    `This is an estimate. Room shape, placement and actual finishes can shift the result; a difference of around 20% is normal in practice. The result assumes ideal placement, above or close to where people talk.`,
  ];

  window.Wording = { EXPLAIN, RINGS, goalText, idealNote, roomText, calm, status, headline, figures, echo, notes, METHOD, MIX };
})();
