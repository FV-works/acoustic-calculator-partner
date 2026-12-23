/* The parts of the drawing, in metres with y running up from the floor: shapes, fixtures, people, and the furniture of every room type.
 * Pure geometry. room-scene.js puts them in the room; the cards in steps 1 and 2 show them as small pictures. */
(function () {
  const K = 0.5523;                                      // circle with four Bézier curves
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ── Shapes: lists of [command, ...points], ready for SVG and PDF ── */
  const circle = (x, y, rx, ry = rx) => [['M', x + rx, y], ['C', x + rx, y + K * ry, x + K * rx, y + ry, x, y + ry], ['C', x - K * rx, y + ry, x - rx, y + K * ry, x - rx, y],
    ['C', x - rx, y - K * ry, x - K * rx, y - ry, x, y - ry], ['C', x + K * rx, y - ry, x + rx, y - K * ry, x + rx, y], ['Z']];
  const rect = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const round = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); const k = r * (1 - K); return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - k, y, x + w, y + k, x + w, y + r], ['L', x + w, y + h - r],
    ['C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h], ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']]; };
  const line = (...p) => p.map(([x, y], i) => [i ? 'L' : 'M', x, y]);

  /* ── Fixtures ──
   * Most are bodies of revolution: a profile (height from the top, radius, both 0-1) and a pattern of felt:
   * ribs = upright slats, twist = how far they turn, waffle = both directions, rings = level lines, lobes = petal edge. */
  const BODY = {
    Toad: { r: [[0, .34], [.06, .46], [.28, .74], [.58, .93], [.84, 1], [1, .97]], ribs: 9 },
    Nova: { r: [[0, .3], [.22, .86], [.5, 1], [.78, .86], [1, .3]], ribs: 25 },
    Flora: { r: [[0, .56], [.4, .72], [1, 1]], ribs: 13, lobes: 1 },
    Halo: { r: [[0, .62], [.12, .84], [.5, 1], [.88, .84], [1, .62]], ribs: 11, twist: .55, waffle: 1 },
    Blaze: { r: [[0, .74], [.32, .83], [.64, .92], [.95, 1], [1, .98]], ribs: 13, twist: .42, waffle: 1, sharp: 1 },
    Breeze: { r: [[0, .7], [.08, .84], [.3, .98], [.65, 1], [1, .95]], ribs: 23 },
    Orbit: { r: [[0, .24], [.14, .56], [.52, 1], [.84, .72], [1, .36]], ribs: 7 },
    Cloud: { r: [[0, .97], [.1, 1], [.45, .88], [.76, .64], [1, .3]], ribs: 13, rings: [.38, .7] },
    Cone: { r: [[0, .02], [.5, .035], [.52, .1], [.88, 1], [1, 1]], sharp: 1 },
    Float: { r: [[0, .68], [.12, .7], [.6, .82], [.61, 1], [1, 1]], sharp: 1 },
    Sliced: { r: [[0, .4], [.08, .54], [.45, .86], [.86, 1], [1, .97]], rings: [.3, .52, .74] },
    Twist: { r: [[0, .42], [.09, .7], [.5, 1], [.91, .7], [1, .42]], ribs: 11, twist: .8 },
    Blooom: { r: [[0, .3], [.08, .5], [.42, .9], [.72, 1], [1, .84]], ribs: 7, lobes: 1 },
    Edge: { r: [[0, .86], [.2, .74], [.5, .56], [.8, .78], [1, 1]], rings: [.09, .18, .27, .36, .45, .54, .63, .72, .81, .9] },
    Drop: { r: [[0, .18], [.05, .38], [.34, .84], [.62, 1], [.88, .8], [1, .5]], ribs: 11, rings: [.56] },
    Cage: { r: [[0, .22], [.1, .46], [.45, .86], [.86, 1], [1, .98]], ribs: 13, rings: [.93] },
    Podge: { r: [[0, .5], [.12, .78], [.45, 1], [.85, .97], [1, .88]], ribs: 15, rings: [.88] },
    Spott: { r: [[0, .24], [.26, .25], [.42, .52], [.68, 1], [.84, .94], [1, .66]], ribs: 11 },
    Pyknic: { r: [[0, .62], [.33, 1], [.36, .97], [.361, .36], [.94, .62], [1, .63]], ribs: 7, sharp: 1 },
    'Twist Floor': { r: [[0, .5], [.05, .78], [.3, 1], [.7, 1], [.95, .78], [1, .5]], ribs: 11, twist: 1.1 },
  };
  /* Smooth outline: radius at a height, monotone between the given points */
  const radius = ({ r, sharp }, t) => {
    const i = clamp(r.findIndex(p => p[0] >= t) - 1, 0, r.length - 2), [a, ra] = r[i], [b, rb] = r[i + 1];
    const f = clamp((t - a) / (b - a || 1), 0, 1);
    if (sharp) return ra + (rb - ra) * f;
    const slope = n => { if (n <= 0 || n >= r.length - 1) return null; const d0 = (r[n][1] - r[n - 1][1]) / (r[n][0] - r[n - 1][0]), d1 = (r[n + 1][1] - r[n][1]) / (r[n + 1][0] - r[n][0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); };
    const d = (rb - ra) / (b - a), m0 = slope(i) ?? 1.5 * d - (slope(i + 1) ?? d) / 2, m1 = slope(i + 1) ?? 1.5 * d - (slope(i) ?? d) / 2, h = b - a;
    return ra * (2 * f ** 3 - 3 * f ** 2 + 1) + m0 * h * (f ** 3 - 2 * f ** 2 + f) + rb * (3 * f ** 2 - 2 * f ** 3) + m1 * h * (f ** 3 - f ** 2);
  };
  /* cx = centre, top = height of the top, w and h in metres */
  function body(b, cx, top, w, h) {
    const N = b.sharp ? null : 22, at = b.sharp ? b.r.map(p => p[0]) : Array.from({ length: N + 1 }, (_, i) => i / N);
    const R = t => radius(b, t) * w / 2, y = t => top - t * h;
    const right = at.map(t => [cx + R(t), y(t)]), left = at.map(t => [cx - R(t), y(t)]).reverse();
    const lines = [];
    const ribs = b.ribs || 0, foot = b.lobes ? 1 - Math.min(.16, w / 2 / ribs * 1.1 / h) : 1;
    let outline = [...line(...right, ...left), ['Z']];
    if (b.lobes) {            // petal edge: a row of small arcs, wider in the middle like the ribs above them
      const xs = Array.from({ length: ribs + 1 }, (_, i) => cx - R(1) * Math.cos(Math.PI * i / ribs));
      const side = at.filter(t => t <= foot);
      outline = [...line(...[...side].reverse().map(t => [cx - R(t), y(t)]), ...side.map(t => [cx + R(t), y(t)])), ['L', xs[ribs], y(foot)]];
      for (let i = ribs; i > 0; i--) outline.push(['C', xs[i], y(1) - .01 * h, xs[i - 1], y(1) - .01 * h, xs[i - 1], y(foot)]);
      outline.push(['Z']);
    }
    const curve = (phase, turn) => {
      const pts = (b.sharp ? at : at.filter((_, i) => i % 2 === 0)).filter(t => t <= foot + .001).map(t => { const a = phase + turn * (t - .5); return Math.abs(a) > Math.PI / 2 ? null : [cx + R(t) * Math.sin(a), y(t)]; });
      let run = [];
      pts.concat(null).forEach(p => { if (p) run.push(p); else { if (run.length > 1) lines.push(line(...run)); run = []; } });
    };
    for (let i = 0; i < ribs; i++) {
      const spread = b.twist ? Math.PI + b.twist : Math.PI, phase = -spread / 2 + spread * (i + (b.lobes ? 0 : .5)) / ribs;
      if (b.lobes && !i) continue;
      curve(phase, b.twist || 0); if (b.waffle) curve(phase, -b.twist);
    }
    (b.rings || []).forEach(t => lines.push(line([cx - R(t), y(t)], [cx + R(t), y(t)])));
    return { outline, lines };
  }

  /* Width along the wall, height and mounting of a fixture, from its catalogue size */
  function sizeOf(p) {
    const n = (p.dim || '').match(/\d+/g)?.map(v => v / 1000) || [], f = p.f;
    if (f === 'Line') return { w: n[0], h: .3 };                          // 200–400 mm high
    if (f === 'Column') return p.mt === 'Wall' ? { w: n[1], h: n[0] } : { w: n[0], h: n[1] };
    if (f === 'Macaron' || f === 'JoJo') return { w: n[0], h: n[0] };       // a disc, seen from the front
    if (n.length === 3) return { w: Math.max(n[0], n[1]), h: n[2] };
    return { w: n[0] || 1, h: n[1] || .3 };
  }
  function fixture(p, cx, top, k = 1) {
    const s = sizeOf(p), w = s.w * k, h = s.h * k, x = cx - w / 2, b = BODY[/Twist Floor/.test(p.n) ? 'Twist Floor' : p.f];
    if (b) return body(b, cx, top, w, h);
    if (p.f === 'Macaron' || p.f === 'JoJo') return { outline: circle(cx, top - w / 2, w / 2), lines: p.f === 'JoJo' ? [line([cx - w / 2, top + .3 * k], [cx - w / 2, top - w * .62])] : [circle(cx, top - w / 2, w * .44)] };
    if (p.f === 'Wing') return { outline: [['M', x, top - h * .1], ['C', x + w * .1, top - h * 1.32, x + w * .9, top - h * 1.32, x + w, top - h * .1], ['C', x + w * .86, top + h * .04, x + w * .8, top - h * .02, x + w * .74, top - h * .12], ['C', x + w * .62, top - h * .3, x + w * .38, top - h * .3, x + w * .26, top - h * .12], ['C', x + w * .2, top - h * .02, x + w * .14, top + h * .04, x, top - h * .1], ['Z']], lines: [] };
    if (p.f === 'Bold') { const n = 10, t = w / 34; return { outline: Array.from({ length: n }, (_, i) => rect(x + i * (w - t) / (n - 1), top - h, t, h)).flat(), lines: [line([x, top - h * .2], [x + w, top - h * .2])] }; }
    const lines = [];
    if (p.f === 'Column') {
      const upright = h > w, long = upright ? h : w, n = Math.round(long / .13);
      for (let i = 1; i < n; i++) { const t = i / n; lines.push(upright ? line([x, top - t * h], [x + w, top - t * h]) : line([x + t * w, top], [x + t * w, top - h])); }
      [.3, .7].forEach(t => lines.push(upright ? line([x + t * w, top], [x + t * w, top - h]) : line([x, top - t * h], [x + w, top - t * h])));
    } else lines.push(line([x, top - h * .93], [x + w, top - h * .93]));    // Line: the light runs along the bottom
    return { outline: rect(x, top - h, w, h), lines };
  }

  /* ── People and furniture ──
   * A part is { d, look, w }: look = how it is drawn (LOOKS in room-scene.js), w = thickness of an arm or leg in metres. */
  const as = look => (...list) => list.map(d => ({ d, look })), paper = as('paper'), white = as('white'), felt = as('felt'), wire = as('wire');
  const quad = (...p) => [...line(...p), ['Z']];
  const limb = (w, ...p) => ({ d: line(...p), w, look: 'people' }), head = (x, y, r = .105) => ({ d: circle(x, y, r), look: 'people' });
  const me = parts => parts.map(p => ({ ...p, look: 'me' }));      // the person who speaks
  /* dir = 1 looks to the right, -1 to the left */
  const seated = (x, dir) => [head(x + .03 * dir, 1.2), limb(.2, [x - .01 * dir, .97], [x - .06 * dir, .56]), limb(.14, [x - .05 * dir, .52], [x + .36 * dir, .53], [x + .34 * dir, .08], [x + .43 * dir, .06]), limb(.075, [x + .02 * dir, .98], [x + .13 * dir, .78], [x + .4 * dir, .8])];
  const behind = x => [head(x, 1.2), limb(.36, [x, .87], [x, .72])];
  const facing = x => [head(x, 1.2), limb(.36, [x, .87], [x, .66]), limb(.15, [x - .1, .5], [x - .12, .08]), limb(.15, [x + .1, .5], [x + .12, .08])];
  const standing = (x, dir) => [head(x + .02 * dir, 1.65, .11), limb(.24, [x, 1.36], [x, .98]), limb(.13, [x - .05 * dir, .92], [x - .07 * dir, .07], [x + .02 * dir, .065]), limb(.13, [x + .05 * dir, .92], [x + .1 * dir, .07], [x + .19 * dir, .065]),
    limb(.075, [x + .05 * dir, 1.4], [x + .2 * dir, 1.14], [x + .42 * dir, 1.26]), limb(.075, [x - .09 * dir, 1.4], [x - .13 * dir, 1.12], [x - .1 * dir, .9])];
  const headset = (x, dir) => { const h = x + .03 * dir; return wire([['M', h - .13, 1.18], ['C', h - .15, 1.38, h + .15, 1.38, h + .13, 1.18]], line([h, 1.2], [h + .06 * dir, 1.1], [h + .15 * dir, 1.1])); };

  const chair = (x, dir) => wire(line([x - .27 * dir, .88], [x - .2 * dir, .43], [x + .2 * dir, .43]), line([x - .16 * dir, .43], [x - .2 * dir, 0]), line([x + .16 * dir, .43], [x + .2 * dir, 0]));
  const armchair = (x, dir) => [...wire(line([x - .3, .16], [x - .34, 0]), line([x + .3, .16], [x + .34, 0])), ...felt(quad([x - .3 * dir, .3], [x - .46 * dir, .98], [x - .3 * dir, 1.02], [x - .14 * dir, .36]), round(x - .39, .16, .78, .27, .09))];
  const theatreSeat = (x, dir) => [...wire(line([x, .38], [x, 0], [x - .16, 0], [x + .16, 0])), ...felt(quad([x - .16 * dir, .4], [x - .32 * dir, 1], [x - .2 * dir, 1.03], [x - .05 * dir, .44]), round(x - .22, .36, .44, .11, .05))];
  const sofa = (x, w) => felt(round(x + .06, .3, w - .12, .52, .12), round(x + .12, .16, w - .24, .28, .06), round(x, .12, .22, .46, .1), round(x + w - .22, .12, .22, .46, .1));
  const table = (x, w, y = .74) => [...wire(line([x + .18, y - .035], [x + .1, 0]), line([x + w - .18, y - .035], [x + w - .1, 0])), ...white(round(x, y - .035, w, .035, .017))];
  const cafeTable = (x, w = .67, y = .74) => [...wire(line([x + w / 2, y - .035], [x + w / 2, .02]), line([x + w / 2 - .2, .015], [x + w / 2 + .2, .015])), ...white(round(x, y - .035, w, .035, .017))];
  const monitor = (x, dir) => [...wire(line([x + .04 * dir, .74], [x + .04 * dir, .9])), ...white(quad([x - .03 * dir, .85], [x + .01 * dir, 1.22], [x + .05 * dir, 1.22], [x + .01 * dir, .85]))];
  const cup = (x, y = .74) => white(quad([x - .035, y + .1], [x - .025, y], [x + .025, y], [x + .035, y + .1]));
  /* Books of different sizes on shelves, always the same ones */
  function books(x, y, w, h, tall = .4) {
    const n = Math.max(1, Math.round(h / tall)), lines = []; let r = 7;
    const next = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const y0 = y + i * h / n; if (i) lines.push(line([x, y0], [x + w, y0]));
      for (let at = x + .04; at < x + w - .1;) { const t = tall * (.12 + .11 * next()), up = h / n * (.55 + .27 * next()); lines.push(line([at, y0], [at, y0 + up], [at + t, y0 + up], [at + t, y0])); at += t + (next() < .14 ? tall * .4 : 0); }
    }
    return lines;
  }
  const bookcase = (x, w, h = 2) => [...paper(rect(x, 0, w, h)), ...wire(...books(x, .06, w, h - .06))];
  const rack = (x, w) => [...wire(line([x, 0], [x, 1.55], [x + w, 1.55], [x + w, 0]), line([x - .18, 0], [x + .18, 0]), line([x + w - .18, 0], [x + w + .18, 0])),
    ...Array.from({ length: Math.round(w / .19) - 1 }, (_, i) => { const g = x + .19 * (i + 1), long = [.68, .8, .74, .92][i % 4]; return (i % 3 ? paper : felt)(quad([g - .02, 1.5], [g + .02, 1.5], [g + .08, 1.5 - long], [g - .08, 1.5 - long])); }).flat()];
  const counter = (x, w) => [...white(rect(x, 0, w, 1.02), round(x - .07, 1.02, w + .14, .05, .02)), ...wire(...[1, 2, 3].map(i => line([x + w * i / 4, .1], [x + w * i / 4, .92])))];
  const couch = (x, w) => [...wire(line([x + .3, .6], [x + .24, 0]), line([x + w - .3, .6], [x + w - .24, 0])), ...felt(round(x, .56, w * .66, .12, .05), quad([x + w * .66, .57], [x + w, .86], [x + w - .05, .96], [x + w * .63, .68]))];
  const lectern = x => white(quad([x - .13, 0], [x - .13, 1.02], [x + .22, 1.16], [x + .13, 0]));
  const plant = (x, k = 1) => paper([['M', x - .15 * k, .34 * k], ['L', x - .11 * k, 0], ['L', x + .11 * k, 0], ['L', x + .15 * k, .34 * k], ['Z']],
    ...[-1.05, -.7, -.36, 0, .33, .72, 1.08].map((a, i) => { const len = [.55, .74, .92, 1.04, .88, .78, .5][i] * k, bx = x + a * .05, by = .34 * k, tx = bx + Math.sin(a) * len, ty = by + Math.cos(a) * len, nx = Math.cos(a) * .075 * k, ny = -Math.sin(a) * .075 * k, mx = bx + Math.sin(a * .7) * len * .5, my = by + Math.cos(a * .7) * len * .5;
      return [['M', bx, by], ['C', mx - nx * 1.4, my - ny * 1.4, tx - nx, ty - ny - .05 * k, tx, ty], ['C', tx + nx, ty + ny - .05 * k, mx + nx * 1.4, my + ny * 1.4, bx, by], ['Z']]; }));

  /* ── The setting of every room type (`scene` in ROOM_PRESETS) ──
   * group(space, first) = { w: width, parts: back to front, mouth: where the voice starts }; the first group holds the person who speaks.
   * gap = metres between groups next to each other (null = one group across the room) · every = metres between rows · walls = what hangs on the walls: [wall, shape], x along the wall */
  const sit = (x, dir) => [x + .13 * dir, 1.17], stand = (x, dir) => [x + .13 * dir, 1.62];
  function talk(space, first, longest) {
    const t = clamp(space - 1.5, .7, longest), n = Math.floor((t - .5) / .95), a = seated(.32, 1);
    return { w: t + 1.1, mouth: sit(.32, 1), parts: [...chair(.3, 1), ...chair(t + .8, -1), ...Array.from({ length: Math.max(0, n) }, (_, i) => behind(.55 + t * (i + 1) / (n + 1))).flat(), ...seated(t + .78, -1), ...(first ? me(a) : a), ...table(.55, t)] };
  }
  const desks = (first, calls) => { const a = seated(.35, 1); return { w: 2.9, mouth: sit(.35, 1), parts: [...chair(.33, 1), ...chair(2.57, -1), ...(first ? me(a) : a), ...seated(2.55, -1), ...(calls ? [...(first ? [] : headset(.35, 1)), ...headset(2.55, -1)] : []), ...table(.6, 1.7), ...monitor(1.22, 1), ...monitor(1.68, -1)] }; };
  const cafe = (first, x = 0) => { const a = seated(x + .32, 1); return [...chair(x + .3, 1), ...chair(x + 1.45, -1), ...(first ? me(a) : a), ...seated(x + 1.43, -1), ...cafeTable(x + .54), ...cup(x + .72), ...cup(x + 1.03)]; };
  const persons = (first, x0, x1) => { const a = standing(x0, 1); return [...(first ? me(a) : a), ...standing(x1, -1)]; };
  /* Someone in front of a row of people who listen */
  const listeners = (space, first, seat, desk, extra) => {
    const at = Math.min(.9, space * .16), from = Math.min(2.5, space * .42), step = 1.2, n = Math.max(1, Math.floor((space - from - .4) / step));
    return { w: space, mouth: stand(at, 1), parts: [...(first ? [...me(standing(at, 1)), ...extra(at)] : []), ...Array.from({ length: n }, (_, i) => { const x = from + i * step; return [...seat(x + .64, -1), ...seated(x + .62, -1), ...desk(x)]; }).flat()] };
  };
  const SETTINGS = {
    office: { gap: 2.2, every: 9, group: (s, f) => { const a = seated(.35, 1); return { w: 2.6, mouth: sit(.35, 1), parts: [...chair(.33, 1), ...chair(2.27, -1), ...(f ? me(a) : a), ...seated(2.25, -1), ...table(.6, 1.35), ...monitor(1.06, 1)] }; }, walls: [['back', .12, 1.9, 'books']] },
    desks: { gap: 1.4, every: 3.4, group: (s, f) => desks(f), plants: 1 },
    meeting: { gap: 1.8, every: 9, group: (s, f) => talk(s, f, 5.4), walls: [['back', .5, 1.75, 'screen']] },
    calls: { gap: 1.2, every: 3, group: (s, f) => desks(f, true) },
    restaurant: { gap: .75, every: 3, group: (s, f) => ({ w: 1.75, mouth: sit(.32, 1), parts: cafe(f) }) },
    canteen: { gap: 1.1, every: 3.2, group: (s, f) => talk(Math.min(s, 3.9), f, 2.4) },
    lounge: { gap: 1.3, every: 3.6, plants: 1, group: (s, f) => { const a = seated(.46, 1); return { w: 2.7, mouth: sit(.46, 1), parts: [...armchair(.42, 1), ...armchair(2.28, -1), ...(f ? me(a) : a), ...seated(2.24, -1), ...cafeTable(1.03, .64, .44), ...cup(1.35, .44)] }; } },
    shop: { gap: 1.2, every: 3.6, group: (s, f) => ({ w: 3.1, mouth: stand(1.98, 1), parts: [...rack(.15, 1.3), ...persons(f, 1.98, 2.78)] }) },
    classroom: { every: 3, walls: [['left', .5, 1.6, 'board']], group: (s, f) => listeners(s, f, chair, x => [...wire(line([x + .1, .7], [x + .06, 0])), ...white(round(x - .04, .705, .44, .035, .017))], () => []) },
    auditorium: { every: 3.4, walls: [['left', .5, 1.9, 'board']], group: (s, f) => listeners(s, f, theatreSeat, () => [], at => lectern(at + .42)) },
    library: { gap: 1.1, every: 3.4, walls: [['back', .5, 2, 'books']], group: (s, f) => ({ w: 3.35, mouth: sit(1.92, 1), parts: [...bookcase(0, 1.35), ...cafe(f, 1.6)] }) },
    museum: { gap: 2.2, every: 4.4, walls: [['back', .5, 1.6, 'frames'], ['left', .5, 1.6, 'frames'], ['right', .5, 1.6, 'frames']], group: (s, f) => ({ w: 2.3, mouth: stand(.35, 1), parts: [...paper(rect(.98, 0, .34, .92)), ...felt(circle(1.15, 1.13, .21)), ...persons(f, .35, 1.95)] }) },
    waiting: { gap: 1.2, every: 3.4, plants: 1, group: (s, f) => ({ w: 2.5, mouth: [.35, 1.16], parts: [.35, 1.05, 1.75].flatMap((x, i) => [...paper(round(x - .24, .46, .48, .46, .08)), ...wire(line([x - .2, .46], [x - .22, 0]), line([x + .2, .46], [x + .22, 0])), ...(i === 2 ? [] : f && !i ? me(facing(x)) : facing(x)), ...(i === 2 ? paper(round(x - .24, .4, .48, .07, .03)) : [])]) }) },
    treatment: { gap: 2.4, every: 9, group: (s, f) => { const a = standing(.4, 1), up = seated(1.5, -1).map(p => ({ ...p, d: shift(p.d, 0, 1, .16) })); return { w: 2.7, mouth: stand(.4, 1), parts: [...couch(.95, 1.7), ...up, ...(f ? me(a) : a)] }; } },
    reception: { gap: 1.8, every: 4.2, plants: 1, group: (s, f) => { const a = standing(.45, 1); return { w: 2.75, mouth: stand(.45, 1), parts: [head(1.9, 1.58, .11), limb(.38, [1.9, 1.24], [1.9, 1]), ...counter(1.2, 1.45), ...(f ? me(a) : a)] }; } },
    atrium: { gap: 2, every: 4.6, group: (s, f) => ({ w: 2.9, mouth: stand(1.45, 1), parts: [...plant(.55, 1.9), ...persons(f, 1.45, 2.3)] }) },
    other: { gap: 1.6, every: 3.4, group: (s, f) => talk(Math.min(s, 3.4), f, 1.7) },
  };
  /* Someone alone, in a room too small for furniture */
  const alone = () => ({ w: .6, mouth: stand(.2, 1), parts: me(standing(.2, 1)) });

  /* Moves and scales a shape */
  function shift(d, x, k = 1, y = 0) { return d.map(([c, ...p]) => [c, ...p.map((v, i) => (i % 2 ? v * k + y : v * k + x))]); }

  window.DrawingParts = { clamp, circle, rect, round, line, quad, shift, books, fixture, sizeOf, BODY, SETTINGS, alone, plant,
    pictures: { few: () => table(.1, 1.3), hard: () => [...chair(.3, 1), ...chair(1.5, -1), ...table(.45, .9)], fabric: () => [...theatreSeat(.3, 1), ...theatreSeat(1.6, -1), ...table(.5, .9)], sofa: () => sofa(.05, 1.6), seats: () => [0, .62, 1.24].flatMap(x => theatreSeat(x + .3, 1)), books: () => bookcase(.1, 1.5, 1.5) } };
})();
