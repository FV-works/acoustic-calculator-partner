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

/* m² absorption per m² of floor. A room is never empty: there is always some furniture. Averages are project estimates (I). */
window.FURNISHING = {
  "Sparse, hard furniture":               [.008, .012, .016, .020, .024, .024],
  "Normal, mostly hard":                  [.020, .030, .040, .050, .060, .060],
  "Normal with upholstery":               [.032, .048, .064, .080, .096, .096],
  "Dense / heavily upholstered (lounge)": [.048, .072, .096, .120, .144, .144],
  "Rows of upholstered seats": [.25, .33, .40, .44, .41, .35],  // S, upholstered seats over half the floor
  "Rows of filled bookcases":  [.095, .13, .14, .125, .135, .11],  // I, normal furniture plus a quarter m² of filled bookcase per m² of floor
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

/* The room types.
 * use = category in DIN 18041:2016, sets the recommended value. Categories follow the examples in the norm (table in ICA2016-716);
 *   hotel lounge = room for longer stay (our reading).
 * fl, wl, cl, fu = our first guess of the finishes, until the visitor sets them in step 2. People come here because their room echoes,
 *   so the guess has hard, untreated finishes and is always well above the recommended level (guarded by a test).
 * text = on the card · why = what counts in this room · line = what someone says in the picture of the result · scene = its furniture in drawing-parts.js */
const HARD = "Hard floor (concrete, tiles, terrazzo, epoxy)", VINYL = "Linoleum / vinyl / LVT / rubber", CARPET = "Carpet tiles (office)", PLASTER = "Plaster (gypsum, lime, clay)", BOARD = "Plasterboard (standard)",
  CLOSED = "Gypsum ceiling (closed)", OPEN = "Open ceiling (services exposed)", FEW = "Sparse, hard furniture", NORMAL = "Normal, mostly hard";
window.ROOM_PRESETS = {
  "Private office": { group: "Work", use: "B3", fl: VINYL, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "office", line: "Can I call you back?",
    text: "Calls and talks with a few people", why: "Calls and talks should be easy to follow. Too much echo makes every call tiring." },
  "Open office": { group: "Work", use: "B4", fl: CARPET, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "desks", line: "Did you get my message?",
    text: "Many desks in one open space", why: "Many people talk and call at the same time. Less echo keeps their voices from piling up." },
  "Meeting room": { group: "Work", use: "A3", fl: CARPET, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "meeting", line: "Can everyone hear me?",
    text: "Meetings, presentations, video calls", why: "Everyone at the table has to hear every word, and so do people who join by video." },
  [window.say('Call centre', 'Call center')]: { group: "Work", use: "B5", fl: CARPET, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "calls", line: "How can I help you?",
    text: "Many people on the phone at once", why: "Many calls at once ask for a quiet room. Callers should hear your colleague, not everyone else." },
  "Restaurant / café": { group: "Hospitality, retail", use: "B3", fl: HARD, wl: PLASTER, cl: OPEN, fu: NORMAL, scene: "restaurant", line: "Are you ready to order?",
    text: "Guests talking at every table", why: "In a room with echo, guests talk louder and louder. With less echo they hear each other without raising their voice." },
  "Canteen / work café": { group: "Hospitality, retail", use: "B3", fl: VINYL, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "canteen", line: "Is this seat taken?",
    text: "Busy lunches, informal meetings", why: "Lunch brings many voices together. With less echo it stays lively without becoming loud." },
  "Hotel lobby / lounge": { group: "Hospitality, retail", use: "B3", fl: HARD, wl: PLASTER, cl: CLOSED, fu: "Normal with upholstery", scene: "lounge", line: "Welcome to our hotel.",
    text: "Checking in, waiting, meeting", why: "Guests want to understand the front desk, and to sit and talk in comfort." },
  "Shop / showroom": { group: "Hospitality, retail", use: "B3", fl: HARD, wl: PLASTER, cl: OPEN, fu: NORMAL, scene: "shop", line: "Can I help you choose?",
    text: "Customers and staff talking", why: "Customers should be able to hear advice easily, also when it is busy." },
  "Classroom": { group: "Education, culture", use: "A3", fl: VINYL, wl: BOARD, cl: CLOSED, fu: NORMAL, scene: "classroom", line: "Who knows the answer?",
    text: "Lessons and group work", why: "Students can only learn what they can hear, also in the back row." },
  "Auditorium": { group: "Education, culture", use: "A2", fl: "Parquet / laminate", wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "auditorium", line: "Thank you all for coming.",
    text: "One speaker, a large audience", why: "One voice has to reach every seat, up to the last row." },
  "Library": { group: "Education, culture", use: "B3", fl: VINYL, wl: PLASTER, cl: "Concrete ceiling", fu: "Rows of filled bookcases", scene: "library", line: "Where can I find this book?",
    text: "Reading, studying, quiet talks", why: "Voices, chairs and footsteps carry far in a room with echo. Less echo gives people the calm to read." },
  "Museum / exhibition": { group: "Education, culture", use: "B2", fl: HARD, wl: PLASTER, cl: CLOSED, fu: FEW, scene: "museum", line: "Shall we start the tour?",
    text: "Visitors, guides and tours", why: "Guides and visitors talk at the same time, often between high walls and hard floors." },
  "Waiting room": { group: "Care, public", use: "B3", fl: VINYL, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "waiting", line: "The doctor can see you now.",
    text: "Waiting, and talks at the desk", why: "People should hear it when they are called, and the room should feel calm." },
  "Treatment room": { group: "Care, public", use: "B3", fl: VINYL, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "treatment", line: "How are you feeling today?",
    text: "Personal talks with a patient", why: "Patient and practitioner should understand each other the first time." },
  "Lobby / reception": { group: "Care, public", use: "B2", fl: HARD, wl: PLASTER, cl: CLOSED, fu: FEW, scene: "reception", line: "Who are you here to see?",
    text: "Entrance with a reception desk", why: "Visitors should understand the reception desk at once, also when it is busy." },
  "Atrium / public space": { group: "Care, public", use: "B2", fl: HARD, wl: PLASTER, cl: CLOSED, fu: FEW, scene: "atrium", line: "Shall we meet by the stairs?",
    text: "Large, high space with many people", why: "In a large, high space sound lingers for a long time. That makes it hard to talk, or to hear an announcement." },
  "Other": { group: "Something else", use: "B3", fl: VINYL, wl: PLASTER, cl: CLOSED, fu: NORMAL, scene: "other", line: "Can everyone hear me?",
    text: "Any other room where people talk", why: "Where people talk, less echo makes every word easier to follow." },
};

/* How each finish is shown in step 2: short name, one line of explanation, and its pattern in material-art.js.
 * The full names above are used in the report and the mail. * = shown first, before "Show all". */
window.LOOKS = {
  "Unknown / not sure": ["Not sure", "We count it as a hard surface", "unknown"],
  [HARD]: ["Hard floor*", "Concrete, tiles, terrazzo, epoxy", "poured"],
  [VINYL]: ["Vinyl or linoleum*", "Also LVT and rubber", "vinyl"],
  "Parquet / laminate": ["Parquet or laminate*", "Wood or wood look", "parquet"],
  "Wooden floor on joists": ["Wooden floor on joists", "Boards with a cavity below", "boards"],
  [CARPET]: ["Carpet tiles*", "Thin, as in most offices", "carpetTiles"],
  "Carpet tiles (acoustic backing)": ["Acoustic carpet tiles*", "With a soft backing", "carpetTiles"],
  "Fixed carpet (on concrete)": ["Fixed carpet*", "Laid on concrete", "carpet"],
  "Deep pile carpet + underlay": ["Deep pile carpet", "With underlay", "pile"],

  "Concrete / sand-lime brick": ["Concrete*", "Also sand-lime brick", "concrete"],
  "Brickwork (exposed)": ["Exposed brick", "Unpainted, with open joints", "brick"],
  "Painted brick / block": ["Painted brick or block", "Smooth and closed", "block"],
  "Tiles / natural stone": ["Tiles or natural stone", "Ceramic, marble, slate", "tiles"],
  [PLASTER]: ["Plaster*", "Gypsum, lime or clay on a solid wall", "plain"],
  [BOARD]: ["Plasterboard*", "Standard partition wall", "board"],
  "Plasterboard + insulation": ["Insulated plasterboard", "Partition wall with insulation", "insulated"],
  "Wood panels (solid)": ["Wood panels", "Closed, without gaps or holes", "wood"],
  "Glass (facade or partition)": ["Glass*", "Facade or partition", "glass"],
  "Wood slat wall (direct mount)": ["Wood slats on felt*", "Fixed directly to the wall", "slats"],
  "Wood slat wall (on battens + insulation)": ["Wood slats with insulation", "On battens, with a cavity", "slats"],
  "Soft wall covering": ["Soft wall covering", "Padded fabric or wallpaper", "quilt"],
  "Filled bookcases": ["Filled bookcases*", "Along the whole wall", "books"],
  "Preserved moss wall": ["Moss wall", "Preserved moss", "moss"],
  "Wood wool panels (direct mount)": ["Wood wool panels", "Fixed directly, without a cavity", "woodwool"],
  "Perforated plasterboard (with cavity)": ["Perforated plasterboard", "With a cavity behind it", "perforated"],
  "PET felt panels (direct mount)": ["PET felt panels*", "Fixed directly to the wall", "felt"],
  "Acoustic wall panels (cavity or absorber)": ["Acoustic wall panels*", "With a cavity or absorber", "panels"],

  "Concrete ceiling": ["Concrete*", "Bare or painted", "concrete"],
  [CLOSED]: ["Plasterboard ceiling*", "Smooth, without holes", "plain"],
  "Wooden ceiling": ["Wooden ceiling*", "Closed boards or panels", "boards"],
  "Exposed timber (CLT / beams)": ["Exposed timber", "CLT or beams", "beams"],
  "Glass roof / skylight": ["Glass roof", "Or large skylights", "skylight"],
  "Wood slat ceiling (suspended + insulation)": ["Wood slats*", "Suspended, with insulation", "slats"],
  "Acoustic spray plaster": ["Acoustic spray plaster", "Rough, without joints", "spray"],
  "Perforated gypsum (acoustic)": ["Perforated plasterboard*", "With small round holes", "perforated"],
  "Wood wool panels (suspended)": ["Wood wool panels, suspended*", "With a cavity above", "woodwool"],
  "PET felt ceiling panels (suspended)": ["PET felt panels", "Suspended", "felt"],
  "Perforated steel deck roof (insulated)": ["Perforated steel roof", "With insulation", "deck"],
  "Metal ceiling (closed)": ["Closed metal ceiling", "Without holes", "metal"],
  "Metal ceiling (perforated)": ["Perforated metal ceiling", "With small holes", "metalHoles"],
  [OPEN]: ["Open ceiling*", "Pipes and ducts in sight", "services"],
  "System ceiling (old / thin)": ["Old system ceiling", "Thin tiles", "oldTiles"],
  "System ceiling (standard)": ["System ceiling*", "Standard mineral tiles", "mineral"],
  "System ceiling (high absorption)": ["Acoustic system ceiling*", "Thick, very absorbing tiles", "thickTiles"],

  [FEW]: ["Little furniture*", "A few tables, counters or displays", "few"],
  [NORMAL]: ["Normal, hard furniture*", "Tables, cabinets, hard or mesh chairs", "hard"],
  "Normal with upholstery": ["Normal, with fabric chairs*", "Tables, cabinets, fabric chairs", "fabric"],
  "Dense / heavily upholstered (lounge)": ["Lounge furniture*", "Sofas and armchairs throughout", "sofa"],
  "Rows of upholstered seats": ["Rows of upholstered seats*", "Theatre seats over about half the floor", "seats"],
  "Rows of filled bookcases": ["Rows of bookcases*", "Library shelves full of books", "books"],
};

/* American names, only when the locale is en-US */
for (const d of ['FLOOR_MATERIALS', 'WALL_MATERIALS', 'CEILING_MATERIALS', 'ROOM_PRESETS']) {
  window[d] = Object.fromEntries(Object.entries(window[d]).map(([k, v]) => [window.term(k), v]));
}
Object.values(window.ROOM_PRESETS).forEach(p => { ['fl', 'wl', 'cl'].forEach(k => { p[k] = window.term(p[k]); }); });
window.LOOKS = Object.fromEntries(Object.entries(window.LOOKS).map(([k, v]) => [window.term(k), v.map(window.term)]));

/* Floor area one fixture occupies in plan (m²), for the fixture advice */
window.footprintOf = function (p) {
  const nums = (p.dim || '').match(/\d+/g);
  if (!nums) return p.d ? (p.d / 1000) ** 2 : 1;
  const n = nums.map(v => v / 1000);
  return n.length === 2 && !/^\d+ × Ø/.test(p.dim) ? n[0] ** 2 : n[0] * n[1];      // round: Ø × height · others: length × width
};

