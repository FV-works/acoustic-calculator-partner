/* The report as a PDF, in the style of the app: it shares the colours, the drawing and the sentences.
 * Real text and lines (jsPDF), so it can be searched and prints sharp. Exports: window.generateReportPDF(data) */
(function () {
  const A = window.Acoustics, U = window.Units, W = window.Wording, C = window.CONFIG, secs = A.secs;
  const LETTER = C.paper === 'letter', PW = LETTER ? 612 : 595.28, PH = LETTER ? 792 : 841.89;   // points
  const M = 44, CW = PW - 2 * M, BOTTOM = PH - 58;
  /* Colours come from the stylesheet */
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const color = name => (name[0] === '#' ? name : css(`--draw-${name}`) || css(`--${name}`));

  /* The PDF library (400 KB) loads only when someone asks for a report */
  const loadLibrary = () => window.jspdf || new Promise((ok, fail) => {
    const el = document.createElement('script');
    el.src = 'vendor/jspdf.umd.min.js'; el.onload = ok;
    el.onerror = () => { el.remove(); fail(new Error('PDF library failed to load')); };
    document.head.appendChild(el);
  });
  async function addFont(doc, file, family, style) {
    const res = await fetch(`fonts/${file}`);
    if (!res.ok) throw new Error(`${file} failed to load`);
    let bin = '';
    new Uint8Array(await res.arrayBuffer()).forEach(b => { bin += String.fromCharCode(b); });
    doc.addFileToVFS(file, btoa(bin));
    doc.addFont(file, family, style);
  }
  /* The letters in Outfit. A name with other letters (Greek, Chinese) goes in as a picture, see `drawn` */
  const LATIN = /^[\n\x20-\x7e\xa0-\u0107\u010a-\u0113\u0116-\u011b\u011e-\u0123\u0126\u0127\u012a\u012b\u012e-\u0133\u0136\u0137\u0139-\u013e\u0141-\u0148\u014a-\u014d\u0150-\u015b\u015e-\u0161\u0164\u0165\u016a-\u017e\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u20ac\u2212]*$/;

  const loadImage = src => new Promise(ok => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => ok(null); img.src = src; });
  /* Photo as a small JPEG: a report with twenty fixtures still fits in a mail */
  async function photo(src) {
    const img = await loadImage(src);
    if (!img) return null;
    const c = document.createElement('canvas'); c.width = 540; c.height = 360;
    c.getContext('2d').drawImage(img, 0, 0, 540, 360);
    return c.toDataURL('image/jpeg', .84);
  }

  /* ── Tools for text, lines and the drawing. `y` = where the next part starts ── */
  function sheet(doc) {
    const s = { y: M };
    const font = (style, size) => { doc.setFont('Outfit', style); doc.setFontSize(size); };
    /* y = baseline of the first line. Returns the height of the text. */
    s.text = (text, x, y, { size = 10, style = 'regular', ink = 'ink', align = 'left', width, lead = 1.4, most, url, charSpace = 0 } = {}) => {
      font(style, size); doc.setTextColor(color(ink));
      const all = width ? doc.splitTextToSize(text, width) : [text], lines = most && all.length > most ? [...all.slice(0, most - 1), `${all[most - 1]}…`] : all;
      if (url) doc.textWithLink(text, x, y, { url, align }); else doc.text(lines, x, y, { align, lineHeightFactor: lead, charSpace });
      return lines.length * size * lead;
    };
    s.widthOf = (text, size, style = 'regular') => { font(style, size); return doc.getTextWidth(text); };
    s.height = (text, width, size, lead = 1.4) => { font('regular', size); return doc.splitTextToSize(text, width).length * size * lead; };
    /* One line drawn by the browser, which has a font for every language. Ends at `right`. */
    s.drawn = (text, right, y, size, ink, width) => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), k = 4, letters = [...text]; let t = text;
      c.width = width * k; c.height = size * 1.5 * k;
      g.font = `400 ${size * k}px Outfit, sans-serif`; g.fillStyle = color(ink); g.textAlign = 'right';
      while (g.measureText(t).width > c.width) { letters.pop(); t = `${letters.join('').trimEnd()}…`; }
      g.fillText(t, c.width, size * 1.1 * k);
      doc.addImage(c.toDataURL('image/png'), 'PNG', right - width, y - size * 1.1, width, size * 1.5);
      return size * 1.4;
    };
    s.line = (x0, y0, x1, y1, ink = 'line', w = .6, dash = []) => { doc.setDrawColor(color(ink)); doc.setLineWidth(w); doc.setLineDashPattern(dash, 0); doc.line(x0, y0, x1, y1); doc.setLineDashPattern([], 0); };
    s.box = (x, y, w, h, ink) => { doc.setFillColor(color(ink)); doc.rect(x, y, w, h, 'F'); };
    s.dot = (x, y, r, ink, ring) => { doc.setFillColor(color(ink)); if (ring) { doc.setDrawColor(color(ring)); doc.setLineWidth(1.2); } doc.circle(x, y, r, ring ? 'FD' : 'F'); };
    const alpha = v => doc.setGState(new doc.GState({ opacity: v, 'stroke-opacity': v }));
    s.fade = (v, draw) => { alpha(v); draw(); alpha(1); };
    /* Paths from room-scene.js: x to the right, y up, k points per metre, (x0, y0) = lower left corner */
    s.paths = (list, x0, y0, k) => {
      doc.setLineCap(1); doc.setLineJoin(1);
      list.forEach(p => {
        alpha(p.opacity ?? 1);
        if (p.fill) doc.setFillColor(color(p.fill));
        if (p.stroke) { doc.setDrawColor(color(p.stroke)); doc.setLineWidth(p.m ? p.m * k : p.px * .62); }
        doc.path(p.d.map(([c, ...v]) => ({ op: { M: 'm', L: 'l', C: 'c', Z: 'h' }[c], c: v.map((n, i) => (i % 2 ? y0 - n * k : x0 + n * k)) })))[p.fill && p.stroke ? 'fillStroke' : p.fill ? 'fill' : 'stroke']();
      });
      alpha(1); doc.setLineCap(0); doc.setLineJoin(0);
    };
    /* A new page when `h` points no longer fit */
    s.need = h => { if (s.y + h > BOTTOM) { doc.addPage(); s.y = M + 8; } };
    /* Title of a part, kept together with the first `follow` points below it */
    s.title = (text, follow) => { if (s.y > M + 8) s.y += 30; s.need(24 + follow); s.text(text, M, s.y + 12, { size: 15 }); s.y += 28; };
    return s;
  }

  function head(s, doc, d, logo) {
    if (logo) doc.addImage(logo, 'PNG', M, M - 4, 118, 118 * logo.naturalHeight / logo.naturalWidth);
    else s.text(C.brand, M, M + 12, { size: 18 });
    let y = M + 4;
    [[d.project, 'ink'], [d.client, 'muted'], [`Acoustic report, ${d.date}`, 'muted']].forEach(([t, ink]) => { if (t) y += LATIN.test(t) ? s.text(t, PW - M, y, { size: 9.5, ink, align: 'right', width: 280, most: 1 }) : s.drawn(t, PW - M, y, 9.5, ink, 280); });
    s.y = M + 78;
  }

  /* What someone says in the room: the words as text, and their echo as a picture over it */
  function sentence(s, doc, d, text, x, y, width, time, calm) {
    const { size, trail } = W.echo(text, s.widthOf(text, 100) / 100, width, time, d.calc.before, d.calc.ideal, 34), k = 3, w = PW - x, h = size * 1.4;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = w * k; c.height = h * k;
    g.font = `400 ${size * k}px Outfit`; g.fillStyle = color(calm ? 'calm' : 'echo');
    trail.forEach(([dx, o]) => { g.globalAlpha = o; g.fillText(text, dx * k, size * k); });
    s.text(text, x, y, { size });
    doc.addImage(c.toDataURL('image/png'), 'PNG', x, y - size, w, h, undefined, 'FAST');
  }

  function result(s, doc, d) {
    const { calc } = d, on = d.count > 0;
    s.y += s.text(d.status.verdict, M, s.y, { size: 34, lead: 1.1 }) - 8;
    s.y += s.text(W.headline(calc, d.type, on), M, s.y, { size: 12.5, ink: 'muted', width: 420, lead: 1.42 });
    /* Before and after, or only the room today */
    const gap = 28, w = (CW - gap) / 2, { room } = d, { line, scene: kind } = window.ROOM_PRESETS[d.type];
    const scene = fixtures => window.RoomScene.scene({ l: room.l, w: room.w, h: room.h, scene: kind, finishes: d.finishes, fixtures, panels: room.panels.area / calc.wallArea });
    const states = [{ scene: scene([]), calm: W.calm(calc, calc.before), time: calc.before, label: on ? 'before' : 'now' }];
    if (on) states.push({ scene: scene(d.chosen), calm: d.status.calm, time: calc.after, label: `with ${C.brand}` });
    const [{ scene: { W: wide, H: high } }] = states, k = Math.min(w / wide, (LETTER ? 118 : 138) / high), h = high * k, top = s.y + 8, row = 48;
    const low = on ? 0 : Math.min(54, h - 50), band = h + 124 - low + states.length * row;      // one drawing: the number stands beside it
    s.box(0, top, PW, band, 'mist');
    states.forEach(({ scene: sc, calm, time, label }, i) => {
      const x = M + i * (w + gap), y = top + 26 + h, nx = on ? x : M + w + gap, ny = on ? y + 50 : top + 60, number = { size: 46, style: 'light', charSpace: -1.4 };
      s.paths(window.RoomScene.layers(sc, time, calm, time / calc.before), x, y, k);
      s.text(secs(time), nx - 2, ny, number);
      const beside = nx + s.widthOf(secs(time), 46, 'light') - 1.4 * secs(time).length + 10;
      s.text('seconds', beside, ny - 14, { size: 10.5, ink: 'muted' }); s.text(label, beside, ny - 1, { size: 10.5, ink: 'muted' });
      if (!on) s.text(d.status.title, nx, ny + 34, { size: 15 }), s.text(d.status.text, nx, ny + 52, { size: 10.5, ink: 'muted', width: w });
      if (!i) s.text(W.RINGS, M, y + 72 - low, { size: 8.5, ink: 'muted' });
      const at = y + 122 - low + i * row;
      s.text(label[0].toUpperCase() + label.slice(1), M, at - 7, { size: 10, ink: 'muted' });
      sentence(s, doc, d, line, M + 84, at, CW - 84, time, calm);
    });
    s.y = top + band + 32;
    const list = W.figures(calc, on, U), col = CW / list.length, small = { size: 8.5, ink: 'muted' };
    s.y += Math.max(...list.map((f, i) => {
      const x = M + i * col, right = x + col - 18; let y = 44;
      s.text(f.label, x, s.y, { size: 10, style: 'semibold' });
      s.text(f.value, x - 1, s.y + 27, { size: 25, style: 'light' });
      const track = right - x - 35 - Math.max(0, ...(f.bars || []).map(b => s.widthOf(b[2], 8.5)));
      (f.bars || []).forEach(([name, share, t], n) => { s.text(name, x, s.y + y, small); s.box(x + 29, s.y + y - 6, track * share, 6.5, n ? 'calm' : 'echo'); s.text(t, right, s.y + y, { size: 8.5, align: 'right' }); y += 12; });
      return y + (f.bars ? 6 : 0) + s.text(f.text, x, s.y + y + (f.bars ? 6 : 0), { ...small, width: col - 18, lead: 1.35 });
    })) - 8;
  }

  function frequencies(s, d) {
    const { calc } = d, on = d.count > 0, H = LETTER ? 84 : 104, L = 96, w = (CW - L) / 6;
    s.title('Reverberation by frequency', H + (on ? 78 : 62));
    s.y += s.text('The darker the column, the more it counts for understanding speech.', M, s.y + 2, { size: 9.5, ink: 'muted' }) - 2;
    const top = s.y, max = Math.min(6, Math.max(...calc.t0, calc.target) * 1.12), x = i => M + L + (i + .5) * w, y = v => top + (1 - Math.min(v, max) / max) * H;
    A.BANDS.forEach((_, i) => s.fade(.08 + .34 * A.WEIGHT[i] / Math.max(...A.WEIGHT), () => s.box(M + L + i * w + .8, top, w - 1.6, H, 'sage')));
    const step = max > 3 ? 1 : max > 1.2 ? .5 : .2;
    for (let v = 0; v <= max + 1e-9; v += step) { s.line(M + L, y(v), PW - M, y(v), 'line', .5); s.text(v.toFixed(1), M + L - 8, y(v) + 3, { size: 8.5, ink: 'muted', align: 'right' }); }
    s.line(M + L, y(calc.target), PW - M, y(calc.target), 'ink', .8, [4, 3]);
    const plot = (t, ink) => { t.forEach((v, i) => i && s.line(x(i - 1), y(t[i - 1]), x(i), y(v), ink, 1.5)); t.forEach((v, i) => s.dot(x(i), y(v), 3.2, ink, 'white')); };
    plot(calc.t0, 'echo'); if (on) plot(calc.t1, 'calm');
    s.y = top + H + 15;
    s.text('Seconds', M, s.y, { size: 9, ink: 'muted' }); A.BANDS.forEach((b, i) => s.text(b >= 1000 ? `${b / 1000} kHz` : `${b} Hz`, x(i), s.y, { size: 9, ink: 'muted', align: 'center' }));
    [[on ? 'Before' : 'Now', calc.t0, 'echo'], ...(on ? [[`With ${C.brand}`, calc.t1, 'calm']] : [])].forEach(([label, t, ink]) => {
      s.line(M, s.y + 5, PW - M, s.y + 5); s.y += 16;
      s.dot(M + 3, s.y - 3, 3, ink); s.text(label, M + 11, s.y, { size: 9 }); t.forEach((v, i) => s.text(secs(v), x(i), s.y, { size: 9, align: 'center' }));
    });
    s.y += 16; s.line(M, s.y - 3, M + 17, s.y - 3, 'ink', .8, [4, 3]); s.text(`Recommended for all tones together: ${W.goalText(calc)}`, M + 24, s.y, { size: 9, ink: 'muted' });
  }

  function fixtures(s, doc, d, photos) {
    const cols = 3, gap = 18, w = (CW - gap * (cols - 1)) / cols, ph = w * 2 / 3, rowH = ph + 82;
    s.title('Fixtures', rowH);
    d.chosen.forEach((p, i) => {
      const c = i % cols, x = M + c * (w + gap);
      if (!c) { if (i) s.y += rowH; s.need(rowH); }
      if (photos[i]) doc.addImage(photos[i], 'JPEG', x, s.y, w, ph);
      else { // no photo: the line drawing
        s.box(x, s.y, w, ph, 'photo');
        const { sizeOf, fixture } = window.DrawingParts, z = sizeOf(p), k = Math.min(w * .7 / z.w, ph * .7 / z.h), f = fixture(p, w / 2 / k, (ph + z.h * k) / 2 / k);
        s.paths([{ d: f.outline, fill: 'felt', stroke: 'lamp', px: 1.2 }, { d: f.lines.flat(), stroke: 'lamp', px: .6 }].filter(q => q.d.length), x, s.y + ph, k);
      }
      const y = s.y + ph + 16;
      s.text(`${p.q}× ${window.displayName(p.n)}`, x, y, { size: 11, style: 'semibold', width: w, most: 1 });
      [window.getProductDimension(p), window.lightOf(window.specsOf(p)), `${U.fmtAbs(p.eq, 2)} each, ${U.fmtAbs(p.q * A.speech(p.oct))} together`]
        .forEach((t, n) => s.text(t, x, y + 14 + n * 12.5, { size: 9, ink: 'muted' }));
    });
    s.y += rowH - 6; s.need(24);
    s.line(M, s.y, PW - M, s.y, 'ink', .8);
    s.text('Total with ideal placement', M, s.y + 16, { size: 10.5, style: 'semibold' });
    s.text(U.fmtAbs(A.speech(d.calc.fixtures)), PW - M, s.y + 16, { size: 10.5, style: 'semibold', align: 'right' });
    s.y += 20;
  }

  function absorption(s, d) {
    const L = 110, R = 62, list = d.absorbers, most = Math.max(...list.map(x => x.value));
    s.title('What absorbs the sound', list.length * 18);
    list.forEach(x => {
      const y = s.y + 6, style = x.own ? 'semibold' : 'regular', h = x.own ? 11 : 7;
      s.text(x.label, M, y + 3, { size: 10, style });
      s.box(M + L, y - h / 2, (CW - L - R) * x.value / most, h, x.own ? 'calm' : 'sage');
      s.text(U.fmtAbs(x.value), PW - M, y + 3, { size: 10, style, align: 'right' });
      s.y += 18;
    });
  }

  function roomFacts(s, d) {
    const L = 170, rows = d.rows.map(([k, v]) => [k, v, s.height(v, CW - L, 10)]);
    s.title('Room', rows.reduce((h, r) => h + r[2] + 7, 0));
    rows.forEach(([k, v, h]) => {
      s.text(k, M, s.y + 9, { size: 10, ink: 'muted' }); s.text(v, M + L, s.y + 9, { size: 10, width: CW - L });
      s.y += h + 7; s.line(M, s.y - 5, PW - M, s.y - 5); s.y += 1;
    });
  }

  function about(s, d) {
    const list = [...d.notes, ...W.METHOD], size = { size: 9.5, ink: 'muted', width: CW - 40 };
    s.title('About this calculation', list.reduce((h, t) => h + s.height(t, size.width, size.size) + 5, 0));
    list.forEach(t => { s.y += s.text(t, M, s.y + 8, size) + 5; });
  }

  /* What to do next, on the bottom of the last page */
  function closing(s, doc) {
    const H = 128, white = window.ON_ACCENT;
    if (s.y + 24 > PH - H) { doc.addPage(); s.y = M; }
    const y = PH - H, web = C.url || (C.website && `https://${C.website}`);
    s.box(0, y, PW, H, window.ACCENT);
    s.text('Ready for a quote, a sample or advice?', M, y + 38, { size: 19, style: 'light', ink: white });
    s.text(C.email, M, y + 60, { size: 11.5, style: 'semibold', ink: white, url: `mailto:${C.email}` });
    if (web) s.text(web.replace(/^https?:\/\/|\/$/g, ''), M + s.widthOf(C.email, 11.5, 'semibold') + 22, y + 60, { size: 11.5, style: 'semibold', ink: white, url: web });
    s.fade(.78, () => {
      s.text('Estimate based on the information entered, not a guarantee or a formal assessment against DIN 18041. Placement, room shape and finishes affect the result.', M, y + 88, { size: 8, ink: white, width: CW - 60 });
      if (C.legalLine) s.text(C.legalLine, M, y + 112, { size: 8, ink: white });
    });
  }

  /* data = { project, client, date, room, finishes, type, calc, status, chosen, count, rows, notes, absorbers } */
  async function generateReportPDF(d) {
    await loadLibrary();
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: LETTER ? 'letter' : 'a4', compress: true });
    const [logo, photos] = await Promise.all([
      C.logo ? loadImage(C.logo) : null,
      Promise.all(d.chosen.map(p => photo(window.specsOf(p).img))),
      ...['light', 'regular', 'semibold'].map(x => addFont(doc, `outfit-${x}.ttf`, 'Outfit', x)),
    ]);
    const s = sheet(doc);
    doc.setProperties({ title: `Acoustic report${d.project ? `: ${d.project}` : ''}`, author: C.brand });
    head(s, doc, d, logo); result(s, doc, d);
    if (d.count) fixtures(s, doc, d, photos);
    frequencies(s, d);
    absorption(s, d); roomFacts(s, d); about(s, d); closing(s, doc);

    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      if (p < pages) { s.text(C.website || C.brand, M, PH - 28, { size: 8.5, ink: 'muted' }); s.text(`${p} of ${pages}`, PW - M, PH - 28, { size: 8.5, ink: 'muted', align: 'right' }); }
    }
    const clean = t => t.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').slice(0, 80).trim();
    doc.save(`${clean(C.brand)} - ${clean(d.project || d.type)} - acoustic report.pdf`);
  }

  window.generateReportPDF = generateReportPDF;
})();
