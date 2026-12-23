/* Calculation core. All values metric.
 * Pure functions: no React, no DOM, no globals read. Tested in tests/.
 *
 * Every quantity is an array of six octave bands: 125, 250, 500, 1000, 2000, 4000 Hz.
 * The headline reverberation time is the speech-weighted mean (see `speech`). */
(function (root) {
  const BANDS = [125, 250, 500, 1000, 2000, 4000];
  const K = 0.161;                              // Sabine constant, s/m
  // Air absorption 4m (1/m), ISO 9613-1 at 20 °C, 50% RH
  const AIR = [0.0004, 0.0012, 0.0025, 0.0043, 0.0091, 0.0273];
  const JND = 0.05;                             // just noticeable difference in T (ISO 3382-1)

  const zero = () => BANDS.map(() => 0);
  const add = (...xs) => BANDS.map((_, i) => xs.reduce((s, x) => s + x[i], 0));
  const scale = (x, k) => x.map(v => v * k);
  /* Speech average: the 250-4000 Hz bands weighted by their share in speech
   * intelligibility (octave importance, ANSI S3.5). Used for room and fixtures alike. */
  const WEIGHT = [0, 0.0617, 0.1671, 0.2373, 0.2648, 0.2142];
  const WSUM = WEIGHT.reduce((s, v) => s + v, 0);
  const speech = x => x.reduce((s, v, i) => s + v * WEIGHT[i], 0) / WSUM;
  /* Fixtures are assumed to hang in the ideal place, above or close to where people talk */
  const PLACEMENT = 1.10;
  const placed = (oct, q) => oct.map(v => v * q * PLACEMENT);

  /* Absorption of the room itself, per part and in total.
   * panels = { area, oct }: wall panels take the place of the wall behind them, up to the whole wall area.
   * A covered wall never absorbs less than the bare one. */
  function roomAbsorption({ l, w, h, floor, walls, ceiling, furnishing, panels = { area: 0, oct: zero() }, extras = [] }) {
    const vol = l * w * h, floorArea = l * w, wallArea = 2 * h * (l + w), covered = Math.min(panels.area, wallArea);
    const parts = {
      floor: scale(floor, floorArea),
      walls: scale(walls, wallArea - covered),
      panels: scale(walls.map((a, i) => Math.max(a, panels.oct[i])), covered),
      ceiling: scale(ceiling, floorArea),
      furnishing: scale(furnishing, floorArea),
      extras: add(zero(), ...extras),          // m² per item, already multiplied by quantity
      air: scale(AIR, vol),
    };
    return { vol, floorArea, wallArea, surface: 2 * floorArea + wallArea, parts, total: add(...Object.values(parts)) };
  }

  const reverberation = (vol, absorption) => absorption.map(a => K * vol / Math.max(a, 0.01));

  /* Times have two decimals below 1 s and one decimal from 1 s. Levels are judged on the number people see:
   * 0.87 s against a limit of 0.87 s is reached. */
  const decimals = t => (t < 0.995 ? 2 : 1);
  const shown = t => +t.toFixed(decimals(t));
  const secs = t => (t > 6 ? '>6.0' : t.toFixed(decimals(t)));
  const reached = (t, limit) => shown(t) <= shown(limit);

  /* Recommended value per room type, after DIN 18041:2016.
   * Group A (speech rooms): T = a·lg V − b.
   * Group B (other rooms): the norm sets A/V ≥ 1/(c + 4.69·lg h); as a
   * reverberation time that is T ≤ 0.161·(c + 4.69·lg h). */
  const USES = {
    A2: { group: 'A', a: 0.37, b: 0.14 },
    A3: { group: 'A', a: 0.32, b: 0.17 },
    B2: { group: 'B', c: 4.80 },
    B3: { group: 'B', c: 3.13 },
    B4: { group: 'B', c: 2.13 },
    B5: { group: 'B', c: 1.47 },
  };
  function target(use, vol, h) {
    const u = USES[use];
    if (u.group === 'A') return u.a * Math.log10(Math.min(5000, Math.max(30, vol))) - u.b;
    return K * (u.c + 4.69 * Math.log10(Math.max(2.5, h)));
  }

  /* Recommended range. Group A: the ±20% tolerance DIN 18041 gives for speech
   * rooms. Group B: the norm only sets a minimum amount of absorption, so there
   * is one upper limit; below half of it is our own advice limit. */
  function range(use, vol, h) {
    const t = target(use, vol, h);
    return USES[use].group === 'A' ? [0.8 * t, 1.2 * t] : [0.5 * t, t];
  }

  /* Two levels. Ideal = the DIN 18041 value. Recommended = 20% above it: our own
   * practical limit, not a norm value. Always explained that way in app and PDF. */
  const PRACTICAL = 1.20;

  /* Average absorption of four walls: `main`, except for the walls listed in `extra`
   * ({ a: absorption, s: 'l' | 'w' } = a wall on the length or the width side). */
  function mixWalls(l, w, main, extra = []) {
    const side = s => (s === 'l' ? l : w), total = 2 * (l + w);
    const rest = Math.max(0, total - extra.reduce((sum, x) => sum + side(x.s), 0));
    return add(scale(main, rest / total), ...extra.map(x => scale(x.a, side(x.s) / total)));
  }

  /* How the result compares with the ideal and recommended values. The sentences are in wording.js. */
  function rate(t, [lo, hi], ideal = 0) {
    if (shown(t) < shown(lo)) return 'dry';
    if (reached(t, ideal)) return 'ideal';
    if (reached(t, hi)) return 'target';
    const r = shown(t) / shown(hi);
    return r <= 1.1 ? 'near' : r <= 1.5 ? 'above' : 'far';
  }

  /* Speech clarity: the share of a voice that arrives within 50 milliseconds and helps to understand it
   * (definition D50, ISO 3382-1), for sound that spreads evenly. The rest is echo. */
  const clarity = t => 1 - Math.exp(-0.691 / t);

  function calculate(room, fixtures, use) {
    const r = roomAbsorption(room);
    const lum = fixtures.reduce((s, f) => add(s, placed(f.oct, f.q)), zero());
    const total = add(r.total, lum);
    const t0 = reverberation(r.vol, r.total), t1 = reverberation(r.vol, total);
    const before = speech(t0), after = speech(t1);
    const [low, ideal] = range(use, r.vol, room.h);
    const goal = ideal * PRACTICAL;
    const group = USES[use].group;
    const alpha = speech(total) / r.surface;
    const dims = [room.l, room.w, room.h];
    const warnings = [];
    if (alpha > 0.3) warnings.push('absorbent');
    if (Math.max(...dims) / Math.min(...dims) > 5) warnings.push('shape');
    if (r.vol > 5000) warnings.push('large');
    return {
      ...r, fixtures: lum, sum: total, t0, t1, before, after, low, ideal, target: goal, group,
      reduction: (1 - after / before) * 100,
      audible: 1 - after / before >= JND,
      levelDrop: 10 * Math.log10(speech(total) / speech(r.total)),
      clarity0: clarity(before), clarity1: clarity(after),
      rating: rate(after, [low, goal], ideal), reached: reached(after, goal),
      warnings,
    };
  }

  /* Smallest number of one fixture that brings the room to its recommended ('target') or 'ideal' level.
   * Returns null when it does not fit: fixtures may cover 35% of the floor. */
  function countToTarget(room, fixtures, use, product, footprint, level = 'target') {
    // footprint 0 = count only, whether or not it fits the ceiling
    const max = footprint ? Math.min(200, Math.floor(0.35 * room.l * room.w / Math.max(footprint, 0.05))) : 999;
    const base = calculate(room, fixtures, use);
    if (reached(base.after, base[level])) return 0;
    const ok = q => reached(speech(reverberation(base.vol, add(base.sum, placed(product.oct, q)))), base[level]);
    if (max < 1 || !ok(max)) return null;
    let lo = 0, hi = max;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; }
    return hi;
  }

  /* How much more sound the room absorbs with the fixtures, in % */
  const gain = calc => Math.round(speech(calc.fixtures) / speech(calc.total) * 100);   // total = room without fixtures

  /* Whole percentages that add up to 100: round down, then the largest remainders get the rest */
  function shares(values) {
    const sum = values.reduce((a, b) => a + b, 0), exact = values.map(v => v / sum * 100), out = exact.map(Math.floor);
    const order = exact.map((v, i) => i).sort((a, b) => (exact[b] - out[b]) - (exact[a] - out[a]));
    for (let i = 0, left = 100 - out.reduce((a, b) => a + b, 0); i < left; i++) out[order[i]]++;
    return out;
  }

  const api = { gain, shares, BANDS, WEIGHT, USES, AIR, add, scale, speech, PLACEMENT, placed, PRACTICAL, mixWalls, roomAbsorption, reverberation, shown, secs, reached, target, range, rate, clarity, calculate, countToTarget };
  root.Acoustics = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
