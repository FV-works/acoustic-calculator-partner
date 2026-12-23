/* The room as a drawing: one-point perspective, seen along the longest side, to scale. Sizes in metres, y runs up.
 * Pure geometry, drawn by the screen as SVG and by the report as PDF. Nothing here affects the calculation.
 *
 * The rings around the person who speaks are the reverberation: one ring for every tenth of a second, in every room.
 * Half the time gives half the rings. */
(function () {
  const { clamp, circle, rect, line, shift, fixture, sizeOf, SETTINGS, alone, plant } = window.DrawingParts;
  const WIDEST = 3.6, DEEPEST = 2.6;       // a room that is wider or deeper than this (times its height or width) is drawn in part
  const RING = .1, STEP = .052;            // seconds per ring, and the space between rings as a part of the width
  const COARSE = 1.6;                      // patterns are drawn larger than real, or a brick wall turns grey

  /* How each part is drawn. Colours are names: the screen and the report fill them in. px = line width in pixels or points */
  const LOOKS = {
    paper: { fill: 'paper', stroke: 'ink', px: 1 }, white: { fill: 'white', stroke: 'ink', px: 1.1 }, felt: { fill: 'felt', stroke: 'ink', px: 1 }, wire: { stroke: 'ink', px: 1 },
    lamp: { fill: 'felt', stroke: 'lamp', px: 1.25 }, ribs: { stroke: 'lamp', px: .65 }, cable: { stroke: 'ink', px: .8 }, panel: { fill: 'felt', stroke: 'sage', px: 1 }, wall: { fill: 'white', stroke: 'sage', px: 1 }, art: { stroke: 'grain', px: 1 },
  };

  /* The eye stands in front of the open side. to(x, y, z) = where a point z metres into the room is on the drawing */
  function camera(W, H) {
    const eye = Math.min(1.5, H * .56), far = Math.max(3.4, W * .8), cx = W / 2, at = z => far / (far + z);
    return { at, to: (x, y, z) => { const s = at(z); return [cx + (x - cx) * s, eye + (y - eye) * s]; } };
  }
  const map = (d, f) => d.map(([c, ...p]) => { const out = [c]; for (let i = 0; i < p.length; i += 2) out.push(...f(p[i], p[i + 1])); return out; });

  /* ── People and furniture: rows from front to back ── */
  function arrange(scene, W, L, H) {
    const set = SETTINGS[scene] || SETTINGS.other, k = Math.min(1, H * .9 / 1.8), space = W / k;
    if (space < 2.1 || L < 1.2) return [{ x: W / 2 - .3 * k, z: L * .4, k, ...alone(), first: true }];
    const rows = clamp(Math.round(L / set.every), 1, 4), out = [];
    for (let r = 0; r < rows; r++) {
      const z = rows === 1 ? L * .3 : L * (r + .5) / rows;
      if (set.gap == null) { const first = r === Math.min(1, rows - 1); out.push({ x: 0, z, k, ...set.group(space, first), first }); continue; }
      const w = set.group(space - .9, false).w, n = clamp(Math.floor((space - .7 + set.gap) / (w + set.gap)), 1, 5), free = (space - n * w) / (n + 1);
      for (let i = 0; i < n; i++) { const first = !r && i === (n - 1 >> 1); out.push({ x: (free + i * (w + free)) * k, z, k, ...set.group(space - .9, first), first }); }
      if (set.plants && !r && free > .9) [free / 2, space - free / 2].forEach(x => out.push({ x: x * k, z: z + .01, k, parts: plant(0, Math.min(1.1, free / 1.3)) }));
    }
    return out;
  }

  /* ── Fixtures: spread evenly over the ceiling, along the walls or on the floor ──
   * Different fixtures are mixed evenly, so every fixture someone adds shows up while there is space. */
  const sum = list => list.reduce((s, x) => s + x.q, 0);
  const mix = (list, n) => { const out = [], used = list.map(() => 0), all = sum(list);
    for (let i = 0; i < n; i++) { let best = 0; list.forEach((x, j) => { if (x.q * (i + 1) / all - used[j] > list[best].q * (i + 1) / all - used[best] + 1e-9) best = j; }); used[best]++; out.push(list[best]); }
    return out; };
  const deepOf = f => { const n = (f.dim || '').match(/\d+/g)?.map(v => v / 1000) || []; return n.length === 3 ? Math.min(n[0], n[1]) : f.f === 'Line' || f.f === 'Column' ? .3 : sizeOf(f).w; };
  function hang(list, W, L) {
    for (let n = Math.min(sum(list), 60); n > 0; n--) {
      const all = mix(list, n).map(f => ({ f, w: Math.min(sizeOf(f).w, W - .1), deep: deepOf(f) }));
      let best = null;
      for (let rows = 1; rows <= n; rows++) {
        const cut = Array.from({ length: rows }, (_, r) => all.slice(Math.round(r * n / rows), Math.round((r + 1) * n / rows))).sort((a, b) => b.length - a.length);
        if (cut.some(r => r.reduce((s, a) => s + a.w + .08, 0) > W) || cut.some(r => Math.max(...r.map(a => a.deep)) > L / rows)) continue;
        const score = Math.abs(Math.log((W / cut[0].length) / (L / rows) / .62));
        if (!best || score < best.score) best = { score, cut };
      }
      if (best) return best.cut.flatMap((row, r) => { let at = 0; const free = (W - row.reduce((s, a) => s + a.w, 0)) / row.length; return row.map(a => { const x = at + free / 2 + a.w / 2; at += a.w + free; return { f: a.f, x, z: L * (r + .5) / best.cut.length, r }; }); });
    }
    return [];
  }
  /* Every fixture: { x, z, on: wall, shapes: [[look, list]] } with x along the width, or along the wall it hangs on */
  function place(fixtures, W, L, H) {
    const on = mt => fixtures.filter(f => (mt === 'air' ? !/Wall|Floor/.test(f.mt) : f.mt.startsWith(mt))), out = [];
    const put = (f, x, top, k, where, cables = []) => { const { outline, lines } = fixture(f, x, top, k); out.push({ name: f.n, x, ...where, shapes: [['cable', cables], ['lamp', [outline]], ['ribs', lines]] }); };
    hang(on('air'), W, L).forEach(({ f, x, z }) => {
      const s = sizeOf(f), k = Math.min(1, H * .45 / s.h, (W - .1) / s.w), h = s.h * k, disc = f.f === 'Macaron' || f.f === 'JoJo';
      const top = f.mt === 'Ceiling baffle' ? H - Math.min(.35, H * .1) : Math.min(H - Math.min(.1, H * .04), Math.max(2.12 + h, H - 2));
      const half = s.w * k * (disc ? .28 : f.f === 'Line' || f.f === 'Column' || f.f === 'Wing' || f.mt === 'Ceiling baffle' ? .36 : .12), end = top - (disc ? s.w * k * .08 : 0);
      put(f, x, top, k, { z }, [line([x - half, H], [x - half, end]), line([x + half, H], [x + half, end])]);
    });
    const wall = on('Wall'), walls = mix(wall, Math.min(sum(wall), 2 * Math.max(1, Math.floor(L / Math.max(...wall.map(f => sizeOf(f).w + .2), .5))))), side = Math.ceil(walls.length / 2);
    walls.forEach((f, i) => { const s = sizeOf(f), k = Math.min(1, H * .7 / s.h), left = i % 2 === 0, n = left ? side : walls.length - side, z = L * ((i >> 1) + .5) / n; put(f, z, Math.min(H * .95, 1.75 + s.h * k / 2), k, { z, on: left ? 'left' : 'right' }); });
    const floor = on('Floor'), n = Math.min(sum(floor), 8);
    mix(floor, n).forEach((f, i) => { const s = sizeOf(f), k = Math.min(1, H * .92 / s.h), z = L * ((i >> 1) + .7) / Math.ceil(n / 2 + .4); put(f, i % 2 ? W - s.w * k / 2 - .15 : s.w * k / 2 + .15, s.h * k, k, { z }); });
    return out;
  }

  /* ── The voice ──
   * Rings around a point, cut off at the edges of the drawing. Returns [{ d, opacity }], the inner ring first.
   * level = how loud the echo still is, compared with the room without fixtures */
  function rings({ W, H, mouth: [x, y] }, time, level = 1) {
    const n = Math.min(time, 6) / RING, out = [];
    for (let i = 1; i < n + 1 - 1e-9; i++) {
      const r = i * STEP * W, cuts = [0, Math.PI * 2];
      [[(0 - x) / r, 0], [(W - x) / r, 0], [(0 - y) / r, 1], [(H - y) / r, 1]].forEach(([v, sine]) => { if (Math.abs(v) < 1) (sine ? [Math.asin(v), Math.PI - Math.asin(v)] : [Math.acos(v), -Math.acos(v)]).forEach(a => cuts.push((a + Math.PI * 2) % (Math.PI * 2))); });
      cuts.sort((a, b) => a - b);
      const d = [];
      for (let j = 1; j < cuts.length; j++) {
        const a = cuts[j - 1], b = cuts[j], m = (a + b) / 2, px = x + r * Math.cos(m), py = y + r * Math.sin(m);
        if (b - a < 1e-6 || px < 0 || px > W || py < 0 || py > H) continue;
        const parts = Math.ceil((b - a) / .8), t = (b - a) / parts, k = 4 / 3 * Math.tan(t / 4) * r;
        d.push(['M', x + r * Math.cos(a), y + r * Math.sin(a)]);
        for (let q = 0; q < parts; q++) { const u = a + q * t, v = u + t; d.push(['C', x + r * Math.cos(u) - k * Math.sin(u), y + r * Math.sin(u) + k * Math.cos(u), x + r * Math.cos(v) + k * Math.sin(v), y + r * Math.sin(v) - k * Math.cos(v), x + r * Math.cos(v), y + r * Math.sin(v)]); }
      }
      if (d.length) out.push({ d, opacity: +(Math.min(1, n + 1 - i) * (1 - .85 * (i - 1) / Math.max(n, 6)) * (.3 + .7 * level)).toFixed(3) });
    }
    return out;
  }

  /* ── Everything together ──
   * scene = setting of the room type · fixtures = products with q · panels = part of the walls with felt panels (0-1)
   * finishes = { floor, ceiling, walls: [length, width, length, width] }, each { art, soft }; without them the surfaces stay empty */
  function scene({ l, w, h, scene: kind, fixtures = [], panels = 0, finishes, empty }) {
    const long = Math.max(l, w), wide = Math.min(l, w), H = h, W = Math.min(wide, H * WIDEST), L = Math.min(long, W * DEEPEST), cam = camera(W, H);
    const back = [], items = [], put = (list, d, look, s = 1) => d.length && list.push({ d, ...LOOKS[look], ...(s < 1 ? { px: LOOKS[look].px * Math.max(.5, s) } : {}) });
    const sides = l >= w ? [0, 1, 2] : [3, 0, 1];                  // which of the four walls is left, at the back and right
    const plane = { floor: (x, z) => cam.to(x, 0, z), ceiling: (x, z) => cam.to(x, H, z), left: (z, y) => cam.to(0, y, z), right: (z, y) => cam.to(W, y, z), back: (x, y) => cam.to(x, y, L) };
    const surfaces = [['ceiling', W, L, finishes?.ceiling], ['floor', W, L, finishes?.floor], ['left', L, H, finishes?.walls[sides[0]]], ['right', L, H, finishes?.walls[sides[2]]], ['back', W, H, finishes?.walls[sides[1]]]];
    surfaces.forEach(([name, a, b, look]) => {
      back.push({ d: map(rect(0, 0, a, b), plane[name]), fill: look?.soft ? 'felt' : name === 'back' ? 'white' : 'paper' });
      if (look) put(back, window.materialArt(look.art, a / COARSE, b / COARSE).flatMap(d => map(d, (x, y) => plane[name](x * COARSE, y * COARSE))), 'art', cam.at(name === 'back' ? L : L * .3));
    });
    // Felt panels at ear height, on the back wall and along both sides
    const covered = Math.min(1, panels);
    if (covered > .004) [['back', W], ['left', L], ['right', L]].forEach(([name, a]) => {
      const area = covered * a * H, high = Math.min(H - .3, Math.max(1.2, area / (a - .3))), y = clamp(1.45 - high / 2, .15, H - high - .15), n = Math.max(1, Math.round(area / high / 1.2)), one = Math.min(area / high / n, (a - .2) / n - .06);
      put(back, Array.from({ length: n }, (_, i) => rect(a * (i + .5) / n - one / 2, y, one, high)).flatMap(d => map(d, plane[name])), 'panel');
    });
    const groups = empty ? [] : arrange(kind, W, L, H);
    // What hangs on the walls: [wall, place along it, width, what]
    if (!empty && covered < .1) (SETTINGS[kind] || SETTINGS.other).walls?.forEach(([name, at, size, what]) => {
      const a = name === 'back' ? W : L, k = Math.min(1, H / 2.6), one = Math.min(size, a * .8) * k, x0 = clamp(a * at - one / 2, .1, a - one - .1), add = (d, look) => put(back, d.flatMap(p => map(p, plane[name])), look);
      if (what === 'screen') add([rect(x0, 1.05 * k, one, one * .56)], 'wall');
      if (what === 'board') add([rect(x0, .95 * k, one, 1.15 * k)], 'wall');
      if (what === 'books') { add([rect(x0, 0, one, 2 * k)], 'wall'); add(window.DrawingParts.books(x0, .05, one, 1.95 * k), 'art'); }
      if (what === 'frames') { const n = Math.max(1, Math.floor((a - .8) / 2)); add(Array.from({ length: n }, (_, i) => { const w1 = [.9, .6, 1.15][i % 3], h1 = [.7, .85, .75][i % 3] * k; return rect(a * (i + .5) / n - w1 / 2, 1.55 * k - h1 / 2, w1, h1); }), 'wall'); }
    });
    back.push({ d: [...map(rect(0, 0, W, H), plane.back), ...[[0, 0], [W, 0], [W, H], [0, H]].flatMap(([x, y]) => line([x, y], cam.to(x, y, L)))], stroke: 'sage', px: 1.1 });

    // Furniture, people and fixtures, from back to front
    const share = W * L / (wide * long), lamps = place(fixtures.map(f => ({ ...f, q: Math.ceil(f.q * share - 1e-6) })), W, L, H);
    const all = [...groups.map(g => ({ z: g.z, g })), ...lamps.map(p => ({ z: p.z, p }))].sort((a, b) => b.z - a.z || (a.p ? 1 : -1));
    all.forEach(({ z, g, p }) => {
      const s = cam.at(z);
      if (p) p.shapes.forEach(([look, list]) => put(items, list.flatMap(d => map(d, p.on ? plane[p.on] : (x, y) => cam.to(x, y, z))), look, s));
      else {
        let last = null;
        g.parts.forEach(q => {
          const d = map(shift(q.d, g.x, g.k), (x, y) => cam.to(x, y, z)), person = q.look === 'people' || q.look === 'me', color = q.look === 'me' ? 'ink' : s < .52 ? 'far' : 'people';
          if (last && last.look === q.look && last.w === q.w) { last.layer.d.push(...d); return; }
          const layer = person ? (q.w ? { d: [...d], stroke: color, m: q.w * g.k * s } : { d: [...d], fill: color }) : { ...LOOKS[q.look], px: LOOKS[q.look].px * Math.max(.5, s), d: [...d] };
          items.push(layer); last = { look: q.look, w: q.w, layer };
        });
      }
    });
    const first = groups.find(g => g.first), mouth = first ? cam.to(first.x + first.mouth[0] * first.k, first.mouth[1] * first.k, first.z) : cam.to(W / 2, 1.2, L / 2);
    return { W, H, L, back, items, mouth, lamps, front: wide, deep: long, cut: [wide > W + .01, long > L + .01], corner: cam.to(W, 0, L), plane };
  }

  /* The rings as they are drawn: red while there is too much echo, green when it is under control. time = 0: none */
  const voice = (s, time, calm, level) => rings(s, time, calm ? 1 : level).map(r => ({ ...r, stroke: calm ? 'calm' : 'echo', px: 1.4, voice: true }));
  const frame = s => ({ d: rect(0, 0, s.W, s.H), stroke: 'ink', px: 1.6 });
  /* Width of the drawing divided by its height. The style sheet uses it to fit the drawing to the height of the window */
  const ratio = ({ l, w, h }) => Math.min(l, w, h * WIDEST) / h;
  /* The whole drawing as one list of paths, back to front */
  const layers = (s, time = 0, calm = false, level = 1) => [...s.back, ...voice(s, time, calm, level), ...s.items, frame(s)];

  window.RoomScene = { scene, ratio, layers, voice, frame, place, LOOKS };
})();
