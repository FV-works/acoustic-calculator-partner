/* The room as a drawing: a section along the longest side, to scale, in metres (y runs up from the floor).
 * Pure geometry, drawn by the screen as SVG and by the report as PDF. Nothing here affects the calculation.
 *
 * The lines follow a voice that bounces between floor, ceiling and walls. Their length is proportional to the
 * reverberation time, at one scale for every room: half the time gives half the lines. */
(function () {
  const K = 0.5523;                                      // circle with four Bézier curves
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ── The voice ── */
  const REACH = 30;                                      // metres of drawn path per second of reverberation (sound itself travels 343)
  const RAYS = 12, FADE = 7, STEEP = .33;                // rays leave in all directions, except nearly straight up and down
  function voice({ L, H, x, y, time }) {
    const reach = REACH * Math.min(time, 8), steps = Array.from({ length: FADE }, () => []);
    for (let i = 0; i < RAYS; i++) {
      const left = i % 2, a = STEEP - Math.PI / 2 + (i - left + 0.62 + left * 0.75) / RAYS * (Math.PI - 2 * STEEP) + left * Math.PI;
      let px = x, py = y, dx = Math.cos(a), dy = Math.sin(a), gone = 0;
      while (gone < reach - 1e-6) {
        const tx = dx > 0 ? (L - px) / dx : -px / dx, ty = dy > 0 ? (H - py) / dy : dy < 0 ? -py / dy : Infinity;
        const wall = Math.min(tx, ty), fade = Math.min(FADE - 1, Math.floor(gone / reach * FADE + 1e-9));
        const len = Math.min(wall, reach - gone, (fade + 1) / FADE * reach - gone);
        if (len > 1e-6) steps[fade].push([px, py, px + dx * len, py + dy * len]);
        px += dx * len; py += dy * len; gone += Math.max(len, 1e-6);
        if (len >= wall - 1e-9) { if (tx <= ty) dx = -dx; else dy = -dy; }
      }
    }
    return steps.map((lines, i) => ({ strength: 1 - i / FADE, lines }));
  }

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

  /* Where the fixtures hang: along the room, each with space for its own width, so every fixture someone adds shows up.
   * When one row gets crowded, every second one belongs to a row behind (`back`), drawn paler. More than two rows are not drawn. */
  const row = (list, n) => { const out = [], used = list.map(() => 0), all = list.reduce((s, x) => s + x.q, 0);
    for (let i = 0; i < n; i++) { let best = 0; list.forEach((x, j) => { if (x.q * (i + 1) / all - used[j] > list[best].q * (i + 1) / all - used[best] + 1e-9) best = j; }); used[best]++; out.push(list[best]); }
    return out; };
  function place(fixtures, L, D, H, spots) {
    const on = mt => fixtures.filter(f => (mt === 'air' ? !/Wall|Floor/.test(f.mt) : f.mt.startsWith(mt))), sum = list => list.reduce((s, x) => s + x.q, 0);
    const lineUp = (list, n, rows) => {
      const all = row(list, n).map((f, i) => ({ f, w: Math.min(sizeOf(f).w, L - .1), back: rows > 1 && i % 2 === 1 })), total = all.reduce((s, a) => s + a.w, 0); let at = 0;
      all.forEach(a => { a.x = (at + a.w / 2) / total * L; at += a.w; });
      const [a, b] = [all[0], all[n - 1]], lo = Math.max(a.x, a.w / 2 + .05), hi = Math.min(b.x, L - b.w / 2 - .05), from = a.x, k = n > 1 ? (hi - lo) / (b.x - from) : 0;
      all.forEach(p => { p.x = clamp(lo + (p.x - from) * k, p.w / 2 + .05, L - p.w / 2 - .05); });
      return all;
    };
    const free = (spots, gap) => spots.every((a, i) => spots.every((b, j) => j <= i || a.back !== b.back || b.x - a.x >= (a.w + b.w) / 2 * (1 + gap) + .04));
    const spread = (list, rows) => {
      const n = sum(list); if (!n) return [];
      const most = Math.min(n, Math.ceil(rows * L / Math.min(...list.map(f => sizeOf(f).w))));
      for (let i = most; i > 1; i--) {
        const one = lineUp(list, i, 1); if (free(one, rows > 1 ? .6 : .1)) return one;
        const two = lineUp(list, i, rows); if (rows > 1 && free(two, 0)) return two;
      }
      return lineUp(list, 1, 1);
    };
    const hung = spread(on('air'), D < 2 ? 1 : 2).map(({ f, x, back }) => {
      const s = sizeOf(f), k = Math.min(1, H * .45 / s.h, (L - .1) / s.w), h = s.h * k, disc = f.f === 'Macaron' || f.f === 'JoJo';
      const top = f.mt === 'Ceiling baffle' ? H - Math.min(.35, H * .1) : Math.min(H - Math.min(.1, H * .04), Math.max(2.12 + h, H - 2));
      const half = s.w * k * (disc ? .28 : f.f === 'Line' || f.f === 'Column' || f.f === 'Wing' || f.mt === 'Ceiling baffle' ? .36 : .12), end = top - (disc ? s.w * k * .08 : 0);
      return { ...fixture(f, x, top, k), back, cables: [line([x - half, H], [x - half, end]), line([x + half, H], [x + half, end])] };
    });
    const wall = spread(on('Wall'), 1).map(({ f, x }) => { const s = sizeOf(f), k = Math.min(1, H * .7 / s.h); return { ...fixture(f, x, Math.min(H * .95, 1.9 + s.h * k / 2), k), cables: [] }; });
    const floor = on('Floor'), stand = row(floor, Math.min(sum(floor), spots.length)).map((f, i) => { const s = sizeOf(f), k = Math.min(1, H * .92 / s.h); return { ...fixture(f, spots[i], s.h * k, k), cables: [] }; });
    return { hung, wall, stand };
  }

  /* ── People and furniture: what the room is for ──
   * Figures are thick rounded lines ({ d, w } with w in metres). `me` = the person who speaks. */
  const limb = (w, ...p) => ({ d: line(...p), w });
  const head = (x, y, r) => ({ d: circle(x, y, r), solid: 1 });
  const seated = (x, dir) => [head(x + .03 * dir, 1.2, .105), limb(.2, [x - .01 * dir, .97], [x - .06 * dir, .56]), limb(.14, [x - .05 * dir, .52], [x + .36 * dir, .53], [x + .34 * dir, .08], [x + .43 * dir, .06]), limb(.075, [x + .02 * dir, .98], [x + .13 * dir, .78], [x + .4 * dir, .8])];
  const behind = x => [head(x, 1.2, .105), limb(.36, [x, .87], [x, .72])];
  const standing = (x, dir) => [head(x + .02 * dir, 1.65, .11), limb(.24, [x, 1.36], [x, .98]), limb(.13, [x - .05 * dir, .92], [x - .07 * dir, .07], [x + .02 * dir, .065]), limb(.13, [x + .05 * dir, .92], [x + .1 * dir, .07], [x + .19 * dir, .065]),
    limb(.075, [x + .05 * dir, 1.4], [x + .2 * dir, 1.14], [x + .42 * dir, 1.26]), limb(.075, [x - .09 * dir, 1.4], [x - .13 * dir, 1.12], [x - .1 * dir, .9])];
  const chair = (x, dir) => [line([x - .27 * dir, .88], [x - .2 * dir, .43], [x + .2 * dir, .43]), line([x - .16 * dir, .43], [x - .2 * dir, 0]), line([x + .16 * dir, .43], [x + .2 * dir, 0])];
  const table = (x, w, y = .74) => [round(x, y - .035, w, .035, .017), line([x + .18, y - .035], [x + .1, 0]), line([x + w - .18, y - .035], [x + w - .1, 0])];
  const plant = (x, k = 1) => [[['M', x - .15 * k, .34 * k], ['L', x - .11 * k, 0], ['L', x + .11 * k, 0], ['L', x + .15 * k, .34 * k], ['Z']],
    ...[-1.05, -.7, -.36, 0, .33, .72, 1.08].map((a, i) => { const len = [.55, .74, .92, 1.04, .88, .78, .5][i] * k, bx = x + a * .05, by = .34 * k, tx = bx + Math.sin(a) * len, ty = by + Math.cos(a) * len, nx = Math.cos(a) * .075 * k, ny = -Math.sin(a) * .075 * k, mx = bx + Math.sin(a * .7) * len * .5, my = by + Math.cos(a * .7) * len * .5;
      return [['M', bx, by], ['C', mx - nx * 1.4, my - ny * 1.4, tx - nx, ty - ny - .05 * k, tx, ty], ['C', tx + nx, ty + ny - .05 * k, mx + nx * 1.4, my + ny * 1.4, bx, by], ['Z']]; })];

  /* One group of people and furniture: width and what is in it. `mouth` = where the voice starts */
  const GROUPS = {
    talk: w => { const t = clamp(w - 1.5, .7, 5.4), n = Math.floor((t - .5) / .95); return { w: t + 1.1, people: [seated(.32, 1), seated(t + .78, -1), ...Array.from({ length: Math.max(0, n) }, (_, i) => behind(.55 + t * (i + 1) / (n + 1)))], furniture: [...chair(.3, 1), ...chair(t + .8, -1)], front: table(.55, t), mouth: [.45, 1.18] }; },
    desks: () => ({ w: 2.9, people: [seated(.35, 1), seated(2.55, -1)], furniture: [...chair(.33, 1), ...chair(2.57, -1)], front: [...table(.6, 1.7), line([1.24, .74], [1.24, .84], [1.16, .84], [1.2, 1.2]), line([1.66, .74], [1.66, .84], [1.74, .84], [1.7, 1.2])], mouth: [.48, 1.18] }),
    cafe: () => ({ w: 1.75, people: [seated(.32, 1), seated(1.43, -1)], furniture: [...chair(.3, 1), ...chair(1.45, -1)], front: [round(.54, .705, .67, .035, .017), line([.875, .705], [.875, .02]), line([.68, .015], [1.07, .015])], mouth: [.45, 1.18] }),
    pair: () => ({ w: 1.5, people: [standing(.35, 1), standing(1.15, -1)], furniture: [], front: [], mouth: [.48, 1.62] }),
  };
  const kindOf = type => (/meeting|private|treatment|other|library/i.test(type) ? 'talk' : /office|call/i.test(type) ? 'desks' : /class|auditor/i.test(type) ? 'rows' : /restaurant|caf|canteen|break|lounge|waiting/i.test(type) ? 'cafe' : 'pair');
  const shift = (cmds, x, k) => cmds.map(([c, ...p]) => [c, ...p.map((v, i) => (i % 2 ? v * k : v * k + x))]);
  function setting(type, L, H) {
    const k = Math.min(1, H * .9 / 1.8), out = { people: [], furniture: [], front: [], mouth: null, spots: [], plants: [] }, kind = kindOf(type), len = L / k;
    const add = (g, x) => { const at = d => shift(d, x * k, k);
      g.people.forEach(p => out.people.push({ speaks: !out.mouth && p === g.people[0], parts: p.map(q => ({ ...q, d: at(q.d), w: q.w && q.w * k })) }));
      out.furniture.push(...g.furniture.map(at)); out.front.push(...g.front.map(at)); if (!out.mouth) out.mouth = [(g.mouth[0] + x) * k, g.mouth[1] * k]; };
    const speaker = { people: [standing(0, 1)], furniture: [], front: [], mouth: [.13, 1.62] };
    if (len < 2.1) { add(speaker, len / 2 - .1); return out; }
    if (kind === 'rows') {
      const at = Math.min(.9, len * .16), from = Math.min(2.6, len * .42), step = 1.22, n = Math.max(1, Math.floor((len - from - .5) / step));
      add(speaker, at);
      for (let i = 0; i < n; i++) add({ people: [seated(.62, -1)], furniture: chair(.64, -1), front: /class/i.test(type) ? [round(0, .705, .36, .03, .015), line([.08, .705], [.08, 0])] : [], mouth: [0, 0] }, from + i * step);
      out.spots = [L - .45, (at + from) / 2 * k + .1];
      return out;
    }
    const gap = { talk: 1.6, desks: 1.5, cafe: .75, pair: 2.4 }[kind], one = GROUPS[kind](Math.min(len - 1, len > 9 ? 5.2 : 6.5));
    const fits = Math.max(1, Math.floor((len - .5 + gap) / (one.w + gap))), free = (len - fits * one.w) / (fits + 1);
    for (let i = 0; i < fits; i++) add(one, free + i * (one.w + free));
    out.spots = Array.from({ length: fits + 1 }, (_, i) => (i * (one.w + free) + free / 2) * k).reverse();
    if ((kind === 'pair' || kind === 'desks') && free > 1.05) out.plants = out.spots.map(x => [x, Math.min(1, (free - .25) / 1.55) * k]);
    return out;
  }

  /* Felt panels on the back wall, in a row at ear height. `share` = part of all walls they cover */
  function onWall(share, L, H) {
    const area = Math.min(1, share) * L * H, w = Math.min(1.2, L * .3), most = Math.max(1, Math.floor((L - .3) / (w + .15)));
    if (area < .05) return [];
    const n = Math.min(most, Math.max(1, Math.ceil(area / (w * 1.2)))), h = Math.min(H - .3, area / (n * w)), y = clamp(1.5 - h / 2, .12, Math.max(.12, H - h - .15));
    return Array.from({ length: n }, (_, i) => rect(L * (i + .5) / n - w / 2, y, w, h));
  }

  const LONGEST = 3.6;     // a room longer than this many times its height is drawn in part
  /* Everything together. fixtures = products with q · time = reverberation time in seconds ·
   * soft = how much of speech floor, walls and ceiling absorb (0-1) · panels = part of the walls with felt panels */
  function scene({ l, w, h, type, fixtures = [], time, soft = {}, panels = 0 }) {
    const real = Math.max(l, w), L = Math.min(real, h * LONGEST), D = Math.min(l, w), H = h, set = setting(type, L, H);
    const { hung, wall, stand } = place(fixtures.map(f => ({ ...f, q: Math.ceil(f.q * L / real) })), L, D, H, set.spots);
    return { L, H, cut: real > L, ...set, hung, wall, stand, panels: onWall(panels, L, H),
      plants: set.plants.slice(stand.length).flatMap(([x, k]) => plant(0, k).map(d => shift(d, x, 1))),
      soft: [[rect(0, H - .09, L, .09), soft.ceiling], [rect(0, 0, L, .05), soft.floor], [rect(0, 0, .06, H), soft.walls], [rect(L - .06, 0, .06, H), soft.walls]].filter(x => x[1] > .12),
      voice: voice({ L, H, x: set.mouth[0], y: set.mouth[1], time }) };
  }

  /* The scene as a short list of paths, back to front. Colours are names: the screen and the report fill them in.
   * px = line width in pixels or points, m = line width in metres */
  function layers(s, calm) {
    const out = [], put = (list, style) => { const d = list.flat(); if (d.length) out.push({ d, ...style }); };
    const lamp = (list, cable = 'ink', edge = 'lamp') => { put(list.flatMap(f => f.cables), { stroke: cable, px: .8 }); put(list.map(f => f.outline), { fill: 'felt', stroke: edge, px: 1.2 }); put(list.flatMap(f => f.lines), { stroke: edge, px: .6 }); };
    s.soft.forEach(([d, a]) => put([d], { fill: 'sage', opacity: Math.min(1, a) }));
    put(s.panels, { fill: 'felt', stroke: 'sage', px: .8 });
    s.voice.forEach(v => put(v.lines.map(([a, b, c, d]) => line([a, b], [c, d])), { stroke: calm ? 'calm' : 'echo', px: 1.1, opacity: +(v.strength ** 1.1 * (calm ? .46 : .66)).toFixed(3), voice: true }));
    lamp(s.wall); lamp(s.hung.filter(f => f.back), 'sage', 'sage');
    put([...s.furniture, ...s.plants], { fill: 'paper', stroke: 'ink', px: 1.1 });
    [false, true].forEach(speaks => {
      const parts = s.people.filter(p => p.speaks === speaks).flatMap(p => p.parts), color = speaks ? 'ink' : 'people';
      put(parts.filter(q => q.solid).map(q => q.d), { fill: color });
      [...new Set(parts.filter(q => !q.solid).map(q => q.w))].forEach(w => put(parts.filter(q => q.w === w).map(q => q.d), { stroke: color, m: w }));
    });
    put(s.front, { fill: 'white', stroke: 'ink', px: 1.2 });
    lamp([...s.stand, ...s.hung.filter(f => !f.back)]);
    // Floor, walls and ceiling; a break line where the drawing stops short of the real length
    const { L, H } = s, z = H * .035;
    put([s.cut ? [['M', L, H], ['L', 0, H], ['L', 0, 0], ['L', L, 0], ['L', L, H / 2 - z], ['L', L - z, H / 2 - z / 3], ['L', L + z, H / 2 + z / 3], ['L', L, H / 2 + z], ['Z']] : rect(0, 0, L, H)], { stroke: 'ink', px: 1.6 });
    return out;
  }

  window.RoomScene = { scene, layers, voice, fixture, sizeOf, place, setting, BODY, REACH };
})();
