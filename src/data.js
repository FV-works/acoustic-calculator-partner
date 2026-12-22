/* Room data: materials, furnishing and room types.
   Absorption per octave band: 125, 250, 500, 1000, 2000, 4000 Hz.
   S = published textbook tables · V = Vorländer, Auralization · M = manufacturer's laboratory data ·
   L = laboratory data of a comparable product · I = indicative estimate. */

window.FAMILIES = ["All", ...[...new Set(window.PRODUCTS.filter(p => !p.hidden).map(p => p.f))]];

window.EQ_BOUNDS = (() => {
  const vals = window.PRODUCTS.filter(p => !p.hidden).map(p => p.eq);
  return [Math.min(...vals), Math.max(...vals)];
})();

/* Size as shown to the user */
const sizeOf = p => {
  if (p.dim) return p.dim;
  if (p.d) return `Ø${p.d} mm`;
  const rect = p.n.match(/(\d+)\s*×\s*(\d+)/);
  if (rect) return `${rect[1]} × ${rect[2]} mm`;
  const single = p.n.match(/(\d{3,4})(?!.*\d)/);
  if (single) return `${single[1]} mm`;
  return null;
};
window.getProductDimension = p => window.Units.fmtSize(sizeOf(p));

window.FLOOR_MATERIALS = {
  "Unknown / not sure":                     [.01, .01, .015, .02, .02, .02],  // as hard floor
  "Hard floor (concrete, tiles, terrazzo, epoxy)": [.01, .01, .015, .02, .02, .02],  // S
  "Linoleum / vinyl / LVT / rubber":                 [.02, .03, .03, .03, .03, .02],   // S
  "Parquet / laminate":                     [.04, .04, .07, .06, .06, .07],   // S
  "Wooden floor on joists":                 [.15, .11, .10, .07, .06, .07],   // S
  "Carpet tiles (office)":                  [.02, .02, .05, .15, .30, .40],   // V, needle felt 5 mm
  "Carpet tiles (acoustic backing)": [.04, .08, .18, .35, .45, .55],  // I
  "Fixed carpet (on concrete)":             [.02, .06, .14, .37, .60, .65],   // S
  "Deep pile carpet + underlay":            [.08, .24, .57, .69, .71, .73],   // S
};

window.WALL_MATERIALS = {
  "Unknown / not sure":                       [.01, .01, .02, .02, .02, .03],  // as concrete
  "Concrete / sand-lime brick":               [.01, .01, .02, .02, .02, .03],  // S
  "Brickwork (exposed)":                      [.03, .03, .03, .04, .05, .07],  // S
  "Painted brick / block": [.01, .01, .02, .02, .02, .03],  // S
  "Tiles / natural stone":                    [.01, .01, .01, .01, .02, .02],  // S
  "Plaster (gypsum, lime, clay)":                                  [.013, .015, .02, .03, .04, .05],// S
  "Plasterboard (standard)":                  [.29, .10, .05, .04, .07, .09],  // S
  "Plasterboard + insulation":                [.15, .10, .06, .04, .04, .05],  // V
  "Wood panels (solid)":                      [.18, .12, .10, .09, .08, .07],  // V
  "Glass (facade or partition)":                                    [.18, .06, .04, .03, .02, .02],  // S
  "Wood slat wall (direct mount)":            [.00, .07, .28, .75, 1.0, .85],  // L (slats on felt)
  "Wood slat wall (on battens + insulation)": [.29, .55, .98, 1.0, .92, .88],  // L
  "Soft wall covering":                       [.05, .10, .20, .30, .40, .45],  // I
  "Filled bookcases": [.30, .40, .40, .30, .30, .20],  // I
  "Preserved moss wall": [.05, .15, .35, .60, .75, .80],  // I, suppliers state αw 0.52-0.65; set lower
  "Wood wool panels (direct mount)": [.10, .15, .30, .65, .95, .85],  // M, Troldtekt 25 mm, SRL 2017
  "Perforated plasterboard (with cavity)": [.14, .32, .58, .71, .59, .51],  // M, Knauf 8/12/50 R, 65 mm, A 002-10.09
  "PET felt panels (direct mount)":           [.05, .10, .22, .36, .50, .60],  // I
  "Acoustic wall panels (cavity or absorber)":     [.24, .57, .88, .98, .84, .96],  // L
};

window.CEILING_MATERIALS = {
  "Unknown / not sure":              [.01, .01, .02, .02, .02, .03],  // as concrete
  "Concrete ceiling":                [.01, .01, .02, .02, .02, .03],  // S
  "Gypsum ceiling (closed)":         [.15, .10, .06, .04, .04, .05],  // V
  "Wooden ceiling":                  [.18, .12, .10, .09, .08, .07],  // V
  "Exposed timber (CLT / beams)": [.10, .07, .05, .04, .04, .04],  // S, solid wood
  "Glass roof / skylight": [.18, .06, .04, .03, .02, .02],  // S
  "Wood slat ceiling (suspended + insulation)": [.29, .55, .98, 1.0, .92, .88],  // L
  "Acoustic spray plaster":          [.17, .40, .66, .65, .62, .68],  // L
  "Perforated gypsum (acoustic)": [.45, .59, .67, .59, .52, .54],  // M, Knauf 8/12/50 R, 200 mm, A 002-10.09
  "Wood wool panels (direct mount)": [.10, .15, .30, .65, .95, .85],  // M, Troldtekt 25 mm, SRL 2017
  "Wood wool panels (suspended)": [.25, .50, .60, .50, .70, .90],  // M, Troldtekt 25 mm, 200 mm, SRL 2020
  "PET felt ceiling panels (suspended)": [.20, .40, .60, .65, .70, .75],  // I
  "Perforated steel deck roof (insulated)": [.19, .69, .99, .88, .52, .27],  // S
  "Metal ceiling (closed)":          [.15, .10, .06, .06, .06, .06],  // I
  "Metal ceiling (perforated)":      [.30, .45, .50, .48, .46, .40],  // I
  "Open ceiling (services exposed)": [.05, .05, .06, .06, .06, .07],  // I
  "System ceiling (old / thin)":     [.15, .30, .42, .44, .40, .35],  // I
  "System ceiling (standard)":       [.35, .45, .55, .68, .72, .70],  // I
  "System ceiling (high absorption)":[.45, .80, .90, .93, .93, .90],  // I
};

/* m² absorption per m² of floor. Averages are project estimates (I). */
window.FURNISHING = {
  "Empty / shell":                        [.002, .003, .004, .005, .006, .006],
  "Sparse, hard furniture":               [.008, .012, .016, .020, .024, .024],
  "Normal, mostly hard":                  [.020, .030, .040, .050, .060, .060],
  "Normal with upholstery":               [.032, .048, .064, .080, .096, .096],
  "Dense / heavily upholstered (lounge)": [.048, .072, .096, .120, .144, .144],
  "Rows of upholstered seats": [.25, .33, .40, .44, .41, .35],  // S, upholstered seats over half the floor
};

/* What each furnishing level looks like, shown under the choice */
window.FURNISHING_TEXT = {
  "Empty / shell": "No furniture yet",
  "Sparse, hard furniture": "A few tables, counters or displays",
  "Normal, mostly hard": "Desks or tables, cabinets, hard or mesh chairs",
  "Normal with upholstery": "As above, with fabric chairs",
  "Dense / heavily upholstered (lounge)": "Sofas and armchairs throughout",
  "Rows of upholstered seats": "Theatre seating over about half the floor",
};
/* Loose items, by quantity: per m², screens and dividers per piece */
const FELT = window.WALL_MATERIALS["PET felt panels (direct mount)"];
window.EXTRAS = {
  curtain: [.07, .31, .49, .75, .70, .60],        // S, 476 g/m², pleated to half width
  panel: FELT,                                    // felt panel or art directly on the wall
  screen:  FELT.map(a => a * 1.92),               // I, felt desk screen 1600 × 600 mm, both sides
  divider: FELT.map(a => a * 4.32),               // I, felt divider 1200 × 1800 mm, both sides
  small:   FELT.map(a => a * 0.36),               // I, felt art, tile or other small panel of about 600 × 600 mm
  plant: [.01, .03, .07, .12, .15, .18],          // I, large plant: mostly the open soil in a 40 cm pot, plus leaves
};

/* Typical room WITHOUT acoustic treatment. The interface says so, and asks
 * the user to replace the finishes with the real ones.
 * use = category in DIN 18041:2016, sets the recommended value. Categories follow the
 * examples in the norm (table in ICA2016-716); hotel lounge = room for longer stay (our reading). */
window.ROOM_PRESETS = {
  "Private office": { group:"Work", fl:"Carpet tiles (office)", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B3" },
  "Open office": { group:"Work", fl:"Carpet tiles (office)", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B4" },
  "Meeting room": { group:"Work", fl:"Carpet tiles (office)", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"A3" },
  [window.say('Call centre', 'Call center')]: { group:"Work", fl:"Carpet tiles (office)", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B5" },
  "Restaurant / café": { group:"Hospitality, retail", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", cl:"Open ceiling (services exposed)", fu:"Normal, mostly hard", use:"B3" },
  "Canteen / work café": { group:"Hospitality, retail", fl:"Linoleum / vinyl / LVT / rubber", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B3" },
  "Hotel lobby / lounge": { group:"Hospitality, retail", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Normal with upholstery", use:"B3" },
  "Shop / showroom": { group:"Hospitality, retail", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", cl:"Open ceiling (services exposed)", fu:"Normal, mostly hard", use:"B3" },
  "Classroom": { group:"Education, culture", fl:"Linoleum / vinyl / LVT / rubber", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"A3" },
  "Auditorium": { group:"Education, culture", fl:"Parquet / laminate", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Rows of upholstered seats", use:"A2" },
  "Library": { group:"Education, culture", fl:"Carpet tiles (office)", wl:"Plaster (gypsum, lime, clay)", extra:["Filled bookcases"], cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B3" },
  "Museum / exhibition": { group:"Education, culture", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Sparse, hard furniture", use:"B2" },
  "Waiting room": { group:"Care, public", fl:"Linoleum / vinyl / LVT / rubber", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B3" },
  "Treatment room": { group:"Care, public", fl:"Linoleum / vinyl / LVT / rubber", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B3" },
  "Lobby / reception": { group:"Care, public", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", extra:["Glass (facade or partition)", "Glass (facade or partition)"], cl:"Gypsum ceiling (closed)", fu:"Normal, mostly hard", use:"B2" },
  "Atrium / public space": { group:"Care, public", fl:"Hard floor (concrete, tiles, terrazzo, epoxy)", wl:"Plaster (gypsum, lime, clay)", cl:"Gypsum ceiling (closed)", fu:"Sparse, hard furniture", use:"B2" },
  "Other": { group:"Something else", fl:"Carpet tiles (office)", wl:"Plasterboard (standard)", cl:"Gypsum ceiling (closed)", fu:"Normal with upholstery", use:"B3" },
};

/* American names, only when the locale is en-US */
for (const d of ['FLOOR_MATERIALS', 'WALL_MATERIALS', 'CEILING_MATERIALS', 'ROOM_PRESETS']) {
  window[d] = Object.fromEntries(Object.entries(window[d]).map(([k, v]) => [window.term(k), v]));
}
Object.values(window.ROOM_PRESETS).forEach(p => {
  ['fl', 'wl', 'cl'].forEach(k => { p[k] = window.term(p[k]); });
  if (p.extra) p.extra = p.extra.map(window.term);
});
Object.keys(window.FURNISHING_TEXT).forEach(k => { window.FURNISHING_TEXT[k] = window.term(window.FURNISHING_TEXT[k]); });

/* Floor area one fixture occupies in plan (m²), for the fixture advice */
window.footprintOf = function (p) {
  const nums = (p.dim || '').match(/\d+/g);
  if (!nums) return p.d ? (p.d / 1000) ** 2 : 1;
  const n = nums.map(v => v / 1000);
  if (/^\d+ × Ø/.test(p.dim)) return n[1] ** 2;      // column: height × diameter
  return n.length === 2 ? n[0] ** 2 : n[0] * n[1];
};

