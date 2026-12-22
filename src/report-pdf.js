/* Native vector PDF report generator.
   Draws the report entirely with jsPDF (no screenshot / no window.print()),
   so "Download report" produces a real, searchable .pdf file.
   Exports: window.generateReportPDF(data) */

(function () {
  const U = window.Units, C = window.CONFIG, BRAND = C.brand;
  const LETTER = C.paper === 'letter';
  const PAGE_W = LETTER ? 612 : 595.28, PAGE_H = LETTER ? 792 : 841.89; // pt
  const MARGIN = 42;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const HEADER_BOTTOM = MARGIN + 54; // fixed height regardless of how many meta lines render
  const TOP_Y = HEADER_BOTTOM + 24; // page 1 — below the logo header
  const CONTINUATION_TOP = MARGIN + 14; // page 2+ — no repeated header
  const FOOTER_TOP = PAGE_H - MARGIN - 34;
  const BOTTOM_LIMIT = FOOTER_TOP - 6;

  const COLOR = {
    text: [26, 26, 26],
    textSec: [90, 88, 86],
    border: [216, 214, 211],
    trackBg: [236, 235, 232],
    accent: window.ACCENT_RGB,
    accentDim: C.accentColor ? window.ACCENT_RGB.map(v => Math.round(v * 0.65)) : [139, 123, 99],
    ok: [74, 112, 80],
    warn: [138, 101, 16],
    alert: [138, 69, 40],
    before: [148, 163, 184],
  };

  const PALETTE = [
    [93, 126, 111], [126, 111, 93], [93, 111, 126],
    [111, 126, 93], [126, 93, 111], [107, 123, 139],
    COLOR.accent,
  ];

  function setFill(doc, c) { doc.setFillColor(c[0], c[1], c[2]); }
  function setDraw(doc, c) { doc.setDrawColor(c[0], c[1], c[2]); }
  function setText(doc, c) { doc.setTextColor(c[0], c[1], c[2]); }

  function sanitizeFilename(s) {
    return s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').slice(0, 80).trim();
  }

  function loadImage(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /* The built-in PDF fonts only know Western European letters. Names with other letters
     (Polish, Hungarian, Greek, Cyrillic) use an embedded font, loaded only when needed. */
  const WESTERN = /^[\x20-\x7e\xa0-\xff\u20ac\u2013\u2014\u2018\u2019\u201c\u201d\u2026]*$/;
  async function loadNameFont(doc, texts) {
    if (texts.every(t => WESTERN.test(t || ''))) return;
    try {
      const res = await fetch('fonts/inter-pdf.ttf');
      if (!res.ok) return;
      let bin = '';
      new Uint8Array(await res.arrayBuffer()).forEach(b => { bin += String.fromCharCode(b); });
      doc.addFileToVFS('inter-pdf.ttf', btoa(bin));
      doc.addFont('inter-pdf.ttf', 'InterPDF', 'normal');
      doc.addFont('inter-pdf.ttf', 'InterPDF', 'bold');
    } catch (e) { /* the report still works without this font */ }
  }
  const nameFont = (doc, text, style) => doc.setFont(!WESTERN.test(text) && doc.getFontList().InterPDF ? 'InterPDF' : 'helvetica', style);

  // Cross-origin images (fixture photos) throw at addImage() time if the
  // host doesn't send CORS headers, even though they loaded fine as an
  // <img>. Never let a missing/blocked photo break the whole PDF.
  function safeAddImage(doc, img, ...args) {
    if (!img) return false;
    try { doc.addImage(img, ...args); return true; }
    catch (e) { return false; }
  }

  /* ── Header (page 1 only) / Footer ── */
  function drawHeader(doc, data, logoImg) {
    // Left: project + client + date, then the tagline
    let leftY = MARGIN + 9;
    if (data.projectName) {
      nameFont(doc, data.projectName, 'bold'); doc.setFontSize(11); setText(doc, COLOR.text);
      const [first, ...more] = doc.splitTextToSize(`Project: ${data.projectName}`, CONTENT_W - 130);
      doc.text(more.length ? `${first}...` : first, MARGIN, leftY);
      leftY += 12;
    }
    if (data.client) {
      nameFont(doc, data.client, 'normal'); doc.setFontSize(9.5); setText(doc, COLOR.textSec);
      doc.text(doc.splitTextToSize(data.client, CONTENT_W - 130)[0], MARGIN, leftY);
      leftY += 11;
    }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); setText(doc, COLOR.textSec);
    doc.text(data.dateStr, MARGIN, leftY);
    leftY += 13;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); setText(doc, COLOR.accentDim);
    doc.text('ACOUSTIC REPORT', MARGIN, leftY, { charSpace: 1.2 });

    // Right: logo only (bigger)
    if (logoImg) {
      const logoH = 30;
      const logoW = logoH * (logoImg.naturalWidth / logoImg.naturalHeight);
      safeAddImage(doc, logoImg, 'PNG', PAGE_W - MARGIN - logoW, MARGIN - 2, logoW, logoH);
    } else {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); setText(doc, COLOR.text);
      doc.text(BRAND.toUpperCase(), PAGE_W - MARGIN, MARGIN + 14, { align: 'right' });
    }

    setDraw(doc, COLOR.text); doc.setLineWidth(1.1);
    doc.line(MARGIN, HEADER_BOTTOM, PAGE_W - MARGIN, HEADER_BOTTOM);
  }

  function drawFooter(doc, pageNum, totalPages, isLastPage) {
    setDraw(doc, COLOR.border); doc.setLineWidth(0.6);
    doc.line(MARGIN, FOOTER_TOP, PAGE_W - MARGIN, FOOTER_TOP);

    if (isLastPage) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); setText(doc, COLOR.textSec);
      doc.text([C.website, C.email, C.legalLine].filter(Boolean).join('  ·  '), PAGE_W / 2, FOOTER_TOP + 13, { align: 'center' });
      doc.setFontSize(6.6);
      const legal = doc.splitTextToSize(
        'Estimate based on the information entered, not a guarantee or a formal assessment against DIN 18041. Placement, room shape and finishes affect the result.',
        CONTENT_W - 40
      );
      doc.text(legal, PAGE_W / 2, FOOTER_TOP + 22, { align: 'center' });
    }

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setText(doc, COLOR.textSec);
    doc.text(`${pageNum} / ${totalPages}`, PAGE_W - MARGIN, FOOTER_TOP + 13, { align: 'right' });
  }

  function ensureSpace(doc, cur, data, needed) {
    if (cur.y + needed > BOTTOM_LIMIT) {
      doc.addPage();
      setFill(doc, [255, 255, 255]); doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
      cur.y = CONTINUATION_TOP;
    }
  }

  function sectionTitle(doc, cur, data, text, minFollow) {
    // Reserve room for the title plus a minimum slice of the content that
    // follows it, so a heading never ends up stranded alone at page-bottom.
    ensureSpace(doc, cur, data, 24 + (minFollow || 0));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); setText(doc, COLOR.accentDim);
    doc.text(text.toUpperCase(), MARGIN, cur.y, { charSpace: 0.6 });
    cur.y += 16;
  }

  const secs = v => (v > 6 ? '>6.0' : v.toFixed(v < 1 ? 2 : 1));

  function paragraph(doc, cur, data, text, size, color) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); setText(doc, color);
    const lines = doc.splitTextToSize(text, CONTENT_W - 8);
    const lh = size * 1.4;
    ensureSpace(doc, cur, data, lines.length * lh);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); setText(doc, color);
    doc.text(lines, MARGIN, cur.y, { lineHeightFactor: 1.4 });
    cur.y += lines.length * lh;
  }

  /* ── Result: headline, two numbers, four facts ── */
  function drawResult(doc, cur, data) {
    const { calc } = data, on = data.count > 0;
    sectionTitle(doc, cur, data, on ? `What ${BRAND} changes` : 'Your room today', 60);
    paragraph(doc, cur, data, data.summary, 12, COLOR.text);
    cur.y += 18;

    const colW = CONTENT_W / 3;
    const cols = on ? [['BEFORE', calc.before, COLOR.before], [`WITH ${BRAND.toUpperCase()}`, calc.after, COLOR.accentDim]] : [['NOW', calc.before, COLOR.before]];
    cols.forEach(([label, v, color], i) => {
      const cx = MARGIN + colW * (i + 0.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setText(doc, COLOR.textSec);
      doc.text(label, cx, cur.y, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(30); setText(doc, color);
      doc.text(`${secs(v)} s`, cx, cur.y + 28, { align: 'center' });
    });
    const statusColor = { ok: COLOR.ok, warn: COLOR.warn, bad: COLOR.alert }[calc.rating.level];
    const sx = MARGIN + colW * 2.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setText(doc, COLOR.textSec);
    doc.text(`RECOMMENDED: ${window.goalText(calc).toUpperCase()}`, sx, cur.y, { align: 'center' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); setText(doc, statusColor);
    doc.text(calc.rating.text, sx, cur.y + 20, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setText(doc, COLOR.textSec);
    doc.text(`Ideal: ${window.idealText(calc)}`, sx, cur.y + 33, { align: 'center' });
    cur.y += 50;

    const A = window.Acoustics;
    const tiles = [
      [on ? `-${Math.round(calc.reduction)}%` : '-', 'Reverberation'],
      [on ? `-${calc.levelDrop.toFixed(1)} dB` : '-', 'Room noise'],
      [on ? `+${A.gain(calc)}%` : U.fmtAbs(A.speech(calc.total), 0), 'Sound absorption'],
      [String(data.count), 'Fixtures'],
    ];
    const gap = 10, tileW = (CONTENT_W - gap * 3) / 4, tileH = 44;
    ensureSpace(doc, cur, data, tileH + 16);
    tiles.forEach(([value, label], i) => {
      const tx = MARGIN + i * (tileW + gap);
      setDraw(doc, COLOR.border); doc.setLineWidth(0.7);
      doc.roundedRect(tx, cur.y, tileW, tileH, 3, 3, 'S');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(value.length > 20 ? 9 : value.length > 9 ? 11 : 15); setText(doc, COLOR.text);
      doc.text(value, tx + tileW / 2, cur.y + 21, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); setText(doc, COLOR.textSec);
      doc.text(label, tx + tileW / 2, cur.y + 34, { align: 'center' });
    });
    cur.y += tileH + 26;
  }

  /* ── Reverberation per octave band: chart + table ── */
  function drawFrequency(doc, cur, data) {
    const { calc } = data, on = data.count > 0;
    const H = LETTER ? 90 : 110, L = 62, W = CONTENT_W - L;
    sectionTitle(doc, cur, data, 'Reverberation time per frequency (seconds)', H + 80);
    const top = cur.y, max = Math.min(6, Math.max(...calc.t0, calc.target) * 1.1);
    const x = i => MARGIN + L + (i + 0.5) * W / 6;
    const y = v => top + (1 - Math.min(v, max) / max) * H;
    setFill(doc, [246, 243, 238]); doc.rect(x(0.5), top, x(5.5) - x(0.5), H, 'F');
    const step = max > 3 ? 1 : max > 1.2 ? 0.5 : 0.2;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    for (let v = 0; v <= max + 1e-9; v += step) {
      setDraw(doc, COLOR.border); doc.setLineWidth(0.4); doc.line(MARGIN + L, y(v), PAGE_W - MARGIN, y(v));
      setText(doc, COLOR.textSec); doc.text(v.toFixed(1), MARGIN + L - 6, y(v) + 2.5, { align: 'right' });
    }
    setDraw(doc, COLOR.ok); doc.setLineWidth(1.1); doc.setLineDashPattern([4, 3], 0);
    doc.line(MARGIN + L, y(calc.target), PAGE_W - MARGIN, y(calc.target)); doc.setLineDashPattern([], 0);
    const plot = (t, color, w) => {
      setDraw(doc, color); setFill(doc, color); doc.setLineWidth(w);
      t.forEach((v, i) => { if (i) doc.line(x(i - 1), y(t[i - 1]), x(i), y(v)); doc.circle(x(i), y(v), 2.2, 'F'); });
    };
    plot(calc.t0, COLOR.before, 1.4);
    if (on) plot(calc.t1, COLOR.accentDim, 1.8);
    cur.y = top + H + 14;

    const rows = [['', window.Acoustics.BANDS.map(b => (b >= 1000 ? `${b / 1000} kHz` : `${b} Hz`)), COLOR.textSec],
      [on ? 'Before' : 'Now', calc.t0.map(secs), COLOR.before]];
    if (on) rows.push([BRAND.length > 10 ? 'After' : BRAND, calc.t1.map(secs), COLOR.accentDim]);
    rows.forEach(([label, vals, color], r) => {
      doc.setFont('helvetica', r ? 'bold' : 'normal'); doc.setFontSize(8.5); setText(doc, color);
      doc.text(label, MARGIN, cur.y);
      vals.forEach((v, i) => doc.text(v, x(i), cur.y, { align: 'center' }));
      cur.y += 14;
    });
    cur.y += 2;
    paragraph(doc, cur, data, 'Dashed line: recommended maximum. Shaded area: speech. The headline figure is its average, weighted by how much each band adds to understanding speech (ANSI S3.5).', 8, COLOR.textSec);
    cur.y += 16;
  }

  /* ── Absorption donut ── */
  function drawDonut(doc, cx, cy, r, strokeW, segments) {
    const total = segments.reduce((s, x) => s + x.value, 0);
    if (total <= 0.01) return;
    const steps = 240;
    let cum = 0;
    const bounds = segments.map(s => (cum += s.value / total));
    doc.setLineWidth(strokeW);
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1.6) / steps, mid = (i + 0.5) / steps;   // overlap hides the seams
      let idx = bounds.findIndex(b => mid < b);
      if (idx === -1) idx = segments.length - 1;
      setDraw(doc, segments[idx].color);
      const a0 = -Math.PI / 2 + t0 * 2 * Math.PI;
      const a1 = -Math.PI / 2 + t1 * 2 * Math.PI;
      doc.line(cx + r * Math.cos(a0), cy + r * Math.sin(a0), cx + r * Math.cos(a1), cy + r * Math.sin(a1));
    }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(19); setText(doc, COLOR.accentDim);
    doc.text(U.toArea(total).toFixed(1), cx, cy - 2, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.6); setText(doc, COLOR.textSec);
    doc.text(`${U.abs} in total`, cx, cy + 9, { align: 'center', charSpace: 0.3 });
  }

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  function drawAbsorptionSection(doc, x, y, w, data) {
    const raw = data.segments.map(s => ({ ...s, color: rgb(s.color) }));
    const total = raw.reduce((s, x) => s + x.value, 0);

    const r = 46, cx = x + r + 6, cy = y + r;
    drawDonut(doc, cx, cy, r, 17, raw);

    let ly = y + 4;
    const legendX = x + r * 2 + 30;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    raw.forEach(s => {
      const pct = Math.round((s.value / total) * 100);
      setFill(doc, s.color); doc.rect(legendX, ly - 7, 8, 8, 'F');
      setText(doc, COLOR.text);
      doc.text(s.label, legendX + 14, ly);
      doc.setFont('helvetica', 'bold');
      doc.text(U.fmtAbs(s.value), legendX + 200, ly, { align: 'right' });
      doc.setFont('helvetica', 'normal'); setText(doc, COLOR.textSec);
      doc.text(`${pct}%`, legendX + 230, ly, { align: 'right' });
      ly += 17;
    });
    return Math.max(r * 2 + 10, raw.length * 17);
  }

  /* ── Generic key/value table ── */
  function drawKeyValueTable(doc, cur, data, rows) {
    const rowH = 20, lineH = 12;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    const values = rows.map(row => doc.splitTextToSize(row.value, CONTENT_W - 150));
    const offsets = []; let height = 0;
    values.forEach(v => { offsets.push(height); height += rowH + (v.length - 1) * lineH; });
    ensureSpace(doc, cur, data, height + 10);
    rows.forEach((row, i) => {
      const ry = cur.y + offsets[i];
      // Divider sits 8pt below the previous row's baseline and 12pt above
      // this row's text — enough clearance so the line never cuts through
      // either row's ascenders.
      const dividerY = ry - rowH + 8;
      if (row.total) {
        setDraw(doc, COLOR.text); doc.setLineWidth(1);
        doc.line(MARGIN, dividerY, PAGE_W - MARGIN, dividerY);
      } else if (i > 0) {
        setDraw(doc, COLOR.border); doc.setLineWidth(0.5);
        doc.line(MARGIN, dividerY, PAGE_W - MARGIN, dividerY);
      }
      doc.setFont('helvetica', row.total ? 'bold' : 'normal'); doc.setFontSize(9.5);
      setText(doc, row.total ? COLOR.text : COLOR.textSec);
      doc.text(row.label, MARGIN, ry);
      setText(doc, row.total ? COLOR.accentDim : COLOR.text);
      values[i].forEach((line, n) => doc.text(line, PAGE_W - MARGIN, ry + n * lineH, { align: 'right' }));
    });
    cur.y += height + 16;
  }

  /* ── Fixtures table + share bar ── */
  function drawFixturesTable(doc, cur, data) {
    const fixtureAb = window.Acoustics.speech(data.calc.fixtures);
    if (!data.fixtures.length) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); setText(doc, COLOR.textSec);
      ensureSpace(doc, cur, data, 20);
      doc.text('No fixtures specified for this room yet.', MARGIN, cur.y);
      cur.y += 24;
      return;
    }

    const cols = [
      { key: 'name', label: 'Product', x: MARGIN, align: 'left' },
      { key: 'qty', label: 'Qty', x: PAGE_W - MARGIN - 150, align: 'right' },
      { key: 'eqEach', label: 'Each', x: PAGE_W - MARGIN - 75, align: 'right' },
      { key: 'eqTotal', label: 'Total', x: PAGE_W - MARGIN, align: 'right' },
    ];
    const rowH = 18;
    // Reserve room for the header row + at least one data row, so the
    // header never ends up alone at the bottom of a page.
    ensureSpace(doc, cur, data, 26 + rowH);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); setText(doc, COLOR.textSec);
    cols.forEach(c => doc.text(c.label.toUpperCase(), c.x, cur.y, { align: c.align }));
    cur.y += 8;
    setDraw(doc, COLOR.text); doc.setLineWidth(0.8);
    doc.line(MARGIN, cur.y, PAGE_W - MARGIN, cur.y);
    cur.y += 14;

    data.fixtures.forEach((f, i) => {
      // Reserve room for the totals row too when drawing the last fixture,
      // so that row never ends up stranded alone on the next page.
      const isLast = i === data.fixtures.length - 1;
      ensureSpace(doc, cur, data, isLast ? rowH + 30 : rowH);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); setText(doc, COLOR.text);
      doc.text(f.name, MARGIN, cur.y);
      setText(doc, COLOR.textSec);
      doc.text(`${f.qty}×`, PAGE_W - MARGIN - 150, cur.y, { align: 'right' });
      doc.text(U.fmtAbs(f.eqEach, 2), PAGE_W - MARGIN - 75, cur.y, { align: 'right' });
      doc.setFont('helvetica', 'bold'); setText(doc, COLOR.accentDim);
      doc.text(U.fmtAbs(f.eqTotal), PAGE_W - MARGIN, cur.y, { align: 'right' });
      cur.y += rowH;
    });

    ensureSpace(doc, cur, data, rowH + 6);
    setDraw(doc, COLOR.text); doc.setLineWidth(0.8);
    doc.line(MARGIN, cur.y - 12, PAGE_W - MARGIN, cur.y - 12);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); setText(doc, COLOR.text);
    doc.text('Total with ideal placement', MARGIN, cur.y);
    setText(doc, COLOR.accentDim);
    doc.text(U.fmtAbs(fixtureAb), PAGE_W - MARGIN, cur.y, { align: 'right' });
    cur.y += rowH + 12;
    paragraph(doc, cur, data, 'Absorption per fixture, weighted for speech.', 8, COLOR.textSec);
    cur.y += 20;
  }

  /* ── Fixture photo grid — 3 cards per row, photo + key specs ── */
  function drawFixtureGrid(doc, cur, data) {
    if (!data.fixtures.length) return;
    sectionTitle(doc, cur, data, 'Product details', 172);

    const cols = 3, gap = 14;
    const cardW = (CONTENT_W - gap * (cols - 1)) / cols;
    const imgBoxH = LETTER ? 66 : 82, cardH = imgBoxH + 78;

    const rowsCount = Math.ceil(data.fixtures.length / cols);
    for (let row = 0; row < rowsCount; row++) {
      ensureSpace(doc, cur, data, cardH + 10);
      for (let c = 0; c < cols; c++) {
        const idx = row * cols + c;
        if (idx >= data.fixtures.length) break;
        const f = data.fixtures[idx];
        const cx = MARGIN + c * (cardW + gap);
        const cy = cur.y;

        setDraw(doc, COLOR.border); doc.setLineWidth(0.7);
        doc.roundedRect(cx, cy, cardW, cardH, 3, 3, 'S');

        if (f._img) {
          const iw = f._img.naturalWidth, ih = f._img.naturalHeight;
          const boxW = cardW - 16, boxH = imgBoxH;
          const scale = Math.min(boxW / iw, boxH / ih);
          const dw = iw * scale, dh = ih * scale;
          safeAddImage(doc, f._img, 'PNG', cx + (cardW - dw) / 2, cy + 8 + (boxH - dh) / 2, dw, dh);
        }

        // Quantity badge — top-right corner, drawn after the photo so it
        // always stays on top and stays legible.
        const badgeW = 30, badgeH = 17;
        setFill(doc, COLOR.accent);
        doc.roundedRect(cx + cardW - badgeW - 7, cy + 7, badgeW, badgeH, 8, 8, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); setText(doc, COLOR.text);
        doc.text(`× ${f.qty}`, cx + cardW - badgeW / 2 - 7, cy + 7 + badgeH / 2 + 3.2, { align: 'center' });

        let ty = cy + imgBoxH + 24;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9); setText(doc, COLOR.text);
        const nameLines = doc.splitTextToSize(f.name, cardW - 14).slice(0, 2);
        doc.text(nameLines, cx + cardW / 2, ty, { align: 'center' });
        ty += nameLines.length * 11 + 6;

        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); setText(doc, COLOR.textSec);
        const specLine = f.watt != null && f.lm != null ? `${f.lm} lm · ${f.watt} W` : f.e27 ? 'E27 lamp holder' : 'Acoustic element';
        doc.text(specLine, cx + cardW / 2, ty, { align: 'center' });
        ty += 11;

        if (f.dimension) {
          doc.text(f.dimension, cx + cardW / 2, ty, { align: 'center' });
          ty += 11;
        }

        doc.text(`${U.fmtAbs(f.eqEach, 2)} absorption each`, cx + cardW / 2, ty, { align: 'center' });
      }
      cur.y += cardH + 12;
    }
  }

  /* ── Main entry point ── */
  async function generateReportPDF(data) {
    // The PDF library (400 KB) loads only when someone asks for a report
    if (!window.jspdf) await new Promise((ok, fail) => {
      const el = document.createElement('script');
      el.src = 'vendor/jspdf.umd.min.js'; el.onload = ok;
      el.onerror = () => { el.remove(); fail(new Error('PDF library failed to load')); };
      document.head.appendChild(el);
    });
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: LETTER ? 'letter' : 'a4' });
    const cur = { y: TOP_Y };
    await loadNameFont(doc, [data.projectName, data.client]);
    const [logoImg, fixtureImgs] = await Promise.all([
      C.logo ? loadImage(C.logo) : null,
      Promise.all(data.fixtures.map(async f => (f.img && await loadImage(/^https:/.test(f.img) && C.imageProxy ? C.imageProxy + encodeURIComponent(f.img) : f.img))
        || loadImage(`img/${f.family}.jpg`))),      // no proxy on this host: use the family photo
    ]);
    data.fixtures.forEach((f, i) => { f._img = fixtureImgs[i]; });

    drawHeader(doc, data, logoImg);
    drawResult(doc, cur, data);
    drawFrequency(doc, cur, data);

    sectionTitle(doc, cur, data, 'Where the sound is absorbed', 122);
    cur.y += drawAbsorptionSection(doc, MARGIN, cur.y, CONTENT_W, data) + 20;

    const { calc } = data;
    sectionTitle(doc, cur, data, 'Room', 200);
    drawKeyValueTable(doc, cur, data, [
      { label: 'Room type', value: data.roomType },
      { label: 'Length × width × height', value: `${U.fmtLen(data.l)} × ${U.fmtLen(data.w)} × ${U.fmtLen(data.h)} ${U.len} (${Math.round(U.toVol(calc.vol)).toLocaleString(C.locale)} ${U.vol})` },
      { label: 'Floor', value: data.floorMaterial },
      { label: 'Walls', value: data.wallMaterial },
      { label: 'Ceiling', value: data.ceilingMaterial },
      { label: 'Furnishing', value: data.furnishing },
      ...(data.extras.length ? [{ label: 'Also in the room', value: data.extras.join(', ') }] : []),
      { label: 'Absorption without fixtures', value: U.fmtAbs(window.Acoustics.speech(calc.total)), total: true },
    ]);

    sectionTitle(doc, cur, data, 'Fixtures specified', 44);
    drawFixturesTable(doc, cur, data);
    drawFixtureGrid(doc, cur, data);

    cur.y += 14;
    sectionTitle(doc, cur, data, 'About this calculation', 100);
    const notes = [
      'Reverberation time is how long sound lingers after the source stops. It is calculated with the Sabine formula in six octave bands. The ideal value follows DIN 18041:2016 and depends on the use and size of the room; for meeting rooms, classrooms and auditoriums it is the upper end of the tolerance range. The recommended value is 20% above it: ' + (`a practical limit set by ${BRAND}`) + ', not part of the norm.',
      'Room noise is derived from the added absorption, assuming sound spreads evenly. Background noise is not included.',
      'A difference of around 20% between estimate and practice is normal. The result assumes ideal placement, above or close to where people talk.',
      ...(data.unknown ? ['One or more finishes are unknown. A hard surface was assumed for these.'] : []),
      ...data.warnings,
    ];
    notes.forEach(t => { paragraph(doc, cur, data, t, 9, COLOR.textSec); cur.y += 5; });

    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      drawFooter(doc, p, totalPages, p === totalPages);
    }

    const label = data.projectName || data.roomType;
    doc.save(`${sanitizeFilename(BRAND)} - ${sanitizeFilename(label)} - acoustic report.pdf`);
  }

  Object.assign(window, { generateReportPDF });
})();
