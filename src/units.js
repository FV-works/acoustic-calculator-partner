/* Settings from config.json: brand color, spelling and units.
 * Units: The calculation is always metric (m, m², m³); only input and output are converted.
 * "imperial" in config.json: feet, ft², ft³, inches, and absorption in sabins (ft²). */
(function () {
  const imperial = window.CONFIG.units === 'imperial';
  const FT = imperial ? 3.28084 : 1, FT2 = FT * FT;
  const round = (v, d) => String(+v.toFixed(d));
  /* Color of the main buttons (`accentColor` in config.json), on the screen and in the report. The text on it is black or white. */
  window.ACCENT = window.CONFIG.accentColor || '#001a16';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(window.ACCENT.slice(i, i + 2), 16) / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
  window.ON_ACCENT = .2126 * r + .7152 * g + .0722 * b > .3 ? '#001a16' : '#ffffff';
  const us = window.CONFIG.locale === 'en-US';
  window.say = (british, american) => (us ? american : british);
  /* American names for materials and rooms; the British name stays the key in data.js */
  const TERMS = [['Plasterboard', 'Drywall'], ['plasterboard', 'drywall'], ['Concrete / sand-lime brick', 'Concrete / calcium silicate brick'],
    ['Fixed carpet', 'Wall-to-wall carpet'], ['carpet + underlay', 'carpet + pad'], ['Exposed timber', 'Exposed wood'], ['Canteen / work café', 'Cafeteria / break room'],
    ['Shop / showroom', 'Store / showroom'], ['Theatre', 'Theater'], ['With underlay', 'With a pad'], ['Also sand-lime brick', 'Also calcium silicate brick']];
  window.term = s => (us && typeof s === 'string' ? TERMS.reduce((t, [a, b]) => t.replace(a, b), s) : s);
  /* Reads what people type, with a comma or a point as decimal sign. NaN when it is not a number. */
  window.parseNumber = v => { const s = String(v).trim().replace(',', '.'); return /^\d*\.?\d+\.?$/.test(s) ? parseFloat(s) : NaN; };
  window.Units = {
    imperial,
    len: imperial ? 'ft' : 'm', area: imperial ? 'ft²' : 'm²', vol: imperial ? 'ft³' : 'm³', abs: imperial ? 'sabins' : 'm²',
    maxLen: imperial ? 330 : 100, minLen: imperial ? 3 : 1,
    toLen: m => m * FT, fromLen: v => v / FT, fmtLen: m => round(m * FT, 2),
    toArea: m2 => m2 * FT2, fromArea: v => v / FT2, toVol: m3 => m3 * FT2 * FT,
    fmtAbs: (m2, d = 1) => `${(m2 * FT2).toFixed(imperial ? Math.min(d, 1) : d)}\u00a0${imperial ? 'sabins' : 'm²'}`,
    /* A whole room in sabins, so nobody reads it as floor area */
    fmtSabins: m2 => `${(m2 * FT2).toFixed(imperial ? 0 : 1)}\u00a0${imperial ? '' : 'metric '}sabins`,
    /* Fixture sizes are stored in mm: "Ø1200 × 125 mm" */
    fmtSize: s => (imperial && s ? s.replace(/[\d.]+/g, n => round(n / 25.4, 1)).replace(/ mm$/, ' in') : s),
  };
})();
