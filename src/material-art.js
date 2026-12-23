/* How the finishes look, as line patterns like those on an architect's drawing. The same pattern is on the card in step 2
 * and on the floor, walls and ceiling of the room.
 * materialArt(kind, w, h) = shapes for a surface of w by h metres, from the lower left corner. */
(function () {
  const { line, circle, rect, round, books } = window.DrawingParts;
  const range = (from, to, step) => { const out = []; for (let v = from; v < to - 1e-6; v += step) out.push(v); return out; };
  const across = (w, ys) => ys.map(y => line([0, y], [w, y])), up = (h, xs) => xs.map(x => line([x, 0], [x, h]));
  const dot = (x, y) => line([x, y], [x + .002, y]);          // drawn as a dot, because lines have round ends
  /* Points spread at random, about n per m². The same ones every time */
  function scatter(w, h, n, draw) {
    let r = 11; const next = () => (r = (r * 16807) % 2147483647) / 2147483647, size = 1 / Math.sqrt(n), out = [];
    for (const x of range(0, w, size)) for (const y of range(0, h, size)) { const a = x + size * (.15 + .7 * next()), b = y + size * (.15 + .7 * next()), t = next(); if (a < w && b < h) out.push(draw(a, b, t)); }
    return out;
  }
  const grid = (w, h, a, b = a) => [...across(w, range(b, h, b)), ...up(h, range(a, w, a))];
  const bond = (w, h, a, b) => [...across(w, range(b, h, b)), ...range(0, h, b).flatMap((y, i) => range(i % 2 ? a / 2 : a, w, a).map(x => line([x, y], [x, Math.min(h, y + b)])))];
  const planks = (w, h, a, long) => [...up(h, range(a, w, a)), ...range(0, w, a).flatMap((x, i) => range((.35 + (i * .618) % 1) * long, h, long).map(y => line([x, y], [Math.min(w, x + a), y])))];
  const glint = (w, h, a, b) => range(0, w, a).flatMap(x => range(0, h, b).flatMap(y => { const p = Math.min(a, w - x), q = Math.min(b, h - y), s = Math.min(p, q) * .32; return s < .1 ? [] : [line([x + p * .3, y + q * .42], [x + p * .3 + s, y + q * .42 + s]), line([x + p * .42, y + q * .38], [x + p * .42 + s * .7, y + q * .38 + s * .7])]; }));
  const wave = (x, h, a, side) => { const out = [['M', x, 0]]; for (let y = 0, i = 0; y < h - .01; y += .7, i++) { const s = (i % 2 ? -a : a) * side, to = Math.min(h, y + .7); out.push(['C', x + s, y + (to - y) * .3, x + s, y + (to - y) * .7, x, to]); } return out; };
  const curl = s => (x, y, t) => { const a = t * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s; return [['M', x - c, y - d], ['C', x - d, y + c, x + d * 1.4, y - c * 1.4, x + c, y + d]]; };
  const dash = s => (x, y, t) => { const a = t * 3.14, c = Math.cos(a) * s, d = Math.sin(a) * s; return line([x - c, y - d], [x + c, y + d]); };
  const panels = (w, h, a, b, gap) => range(0, w - a * .4, a).flatMap(x => range(0, h - b * .4, b).map(y => round(x + gap, y + gap, Math.min(a, w - x) - 2 * gap, Math.min(b, h - y) - 2 * gap, .05)));

  const ART = {
    plain: (w, h) => scatter(w, h, 7, dot),
    poured: (w, h) => [...grid(w, h, 1.2), ...scatter(w, h, 5, dot)],
    vinyl: (w, h) => scatter(w, h, 14, dash(.045)),
    parquet: (w, h) => planks(w, h, .16, 1),
    boards: (w, h) => planks(w, h, .28, 2.2),
    carpetTiles: (w, h) => [...grid(w, h, .5), ...range(0, w, .5).flatMap((x, i) => range(0, h, .5).flatMap((y, j) => [.13, .25, .37].flatMap(k => ((i + j) % 2 ? (x + k < w ? [line([x + k, y + .08], [x + k, Math.min(h, y + .42)])] : []) : (y + k < h ? [line([x + .08, y + k], [Math.min(w, x + .42), y + k])] : [])))))],
    carpet: (w, h) => scatter(w, h, 42, (x, y) => line([x - .035, y - .05], [x, y + .03], [x + .035, y - .05])),
    pile: (w, h) => scatter(w, h, 60, curl(.07)),
    concrete: (w, h) => [...grid(w, h, 1.25, 1.25), ...range(0, w, 1.25).flatMap(x => range(0, h, 1.25).flatMap(y => [[.25, .25], [1, .25], [.25, 1], [1, 1]].filter(([a, b]) => x + a < w && y + b < h).map(([a, b]) => circle(x + a, y + b, .028))))],
    brick: (w, h) => bond(w, h, .5, .16),
    block: (w, h) => bond(w, h, .8, .3),
    tiles: (w, h) => grid(w, h, .33),
    board: (w, h) => [...up(h, range(.6, w, 1.2)), ...range(.6, w, 1.2).flatMap(x => range(.15, h, .3).flatMap(y => [dot(x - .06, y), dot(x + .06, y)]))],
    insulated: (w, h) => [...up(h, range(.6, w, 1.2)), ...range(.15, w, .6).map(x => wave(x, h, .1, 1))],
    wood: (w, h) => [...up(h, range(.9, w, .9)), ...range(.22, w, .9).flatMap(x => [0, .2, .44].map((d, i) => (x + d < w ? wave(x + d, h, .05, i % 2 ? -1 : 1) : [])))].filter(d => d.length),
    glass: (w, h) => [...up(h, range(1.2, w, 1.2)), ...glint(w, h, 1.2, 1.5)],
    slats: (w, h) => range(.04, w, .12).flatMap(x => [line([x, 0], [x, h]), line([x + .05, 0], [x + .05, h])]),
    quilt: (w, h) => { const a = .4, out = []; for (let c = -h; c < w; c += a) { const x0 = Math.max(0, c), x1 = Math.min(w, c + h); if (x1 > x0) out.push(line([x0, x0 - c], [x1, x1 - c]), line([x0, h - (x0 - c)], [x1, h - (x1 - c)])); } return out; },
    books: (w, h) => books(0, 0, w, h, .44),
    moss: (w, h) => scatter(w, h, 34, (x, y, t) => circle(x, y, .035 + .055 * t)),
    woodwool: (w, h) => [...grid(w, h, 1.2, .6), ...scatter(w, h, 46, curl(.06))],
    perforated: (w, h) => range(.1, w, .2).flatMap(x => range(.1, h, .2).map(y => circle(x, y, .024))),
    felt: (w, h) => [...grid(w, h, 1.2, .6), ...scatter(w, h, 30, dash(.04))],
    panels: (w, h) => panels(w, h, .7, .7, .06),
    mineral: (w, h) => [...grid(w, h, .6), ...scatter(w, h, 20, dot)],
    oldTiles: (w, h) => grid(w, h, .6),
    thickTiles: (w, h) => panels(w, h, .6, .6, .04),
    spray: (w, h) => scatter(w, h, 70, dot),
    deck: (w, h) => range(.1, w, .3).flatMap(x => [line([x, 0], [x, h]), line([x + .09, 0], [x + .09, h])]),
    metal: (w, h) => up(h, range(.3, w, .3)),
    metalHoles: (w, h) => [...up(h, range(.6, w, .6)), ...range(.15, w, .15).filter((_, i) => i % 4 !== 3).flatMap(x => range(.1, h, .2).map(y => dot(x, y)))],
    beams: (w, h) => range(.3, w, 1.1).flatMap(x => [line([x, 0], [x, h]), line([x + .22, 0], [x + .22, h])]),
    services: (w, h) => [...range(.7, h, 1.7).flatMap(y => [line([0, y], [w, y]), line([0, y + .1], [w, y + .1])]), ...[.22, .3, .72].flatMap(f => { const x = w * f, d = f === .72 ? .2 : .05; return [line([x, 0], [x, h]), line([x + d, 0], [x + d, h])]; }), ...range(1.1, h, 1.7).map(y => circle(w * .72 + .1, y, .07))],
    skylight: (w, h) => [...grid(w, h, 1.2), ...glint(w, h, 1.2, 1.2)],
    unknown: () => [],
  };
  window.materialArt = (kind, w, h) => (ART[kind] || ART.unknown)(w, h);
})();
