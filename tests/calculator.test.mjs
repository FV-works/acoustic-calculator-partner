import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load = (units, locale) => {
  const window = { CONFIG: { units, locale } }, ctx = vm.createContext({ window });
  for (const f of ['units.js', 'acoustics.js', 'products.js', 'data.js', 'product-specs.js', 'product-filters.js']) {
    vm.runInContext(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), ctx);
  }
  return window;
};
const window = load('imperial'), A = window.Acoustics, U = window.Units;
const near = (got, want, tol = 0.01) => assert.ok(Math.abs(got - want) <= tol, `expected ${want}, got ${got}`);
const roomOf = (type, l, w, h) => {
  const p = window.ROOM_PRESETS[type];
  return { l, w, h, floor: window.FLOOR_MATERIALS[p.fl], walls: window.WALL_MATERIALS[p.wl], ceiling: window.CEILING_MATERIALS[p.cl], furnishing: window.FURNISHING[p.fu], extras: [] };
};

test('Sabine in metric and imperial gives the same time', () => {
  near(A.reverberation(100, A.BANDS.map(() => 10))[0], 1.61, 1e-9);
  near(0.049 * U.toVol(100) / U.toArea(10), 1.61, 0.01);      // T = 0.049 V / A with ft³ and sabins
});

test('unit conversion', () => {
  near(U.toLen(1), 3.28084, 1e-9); near(U.fromLen(U.toLen(8)), 8, 1e-12);
  near(U.toArea(1), 10.7639, 1e-3); near(U.toVol(1), 35.3147, 1e-3);
  assert.equal(U.fmtLen(U.fromLen(26)), '26');
  assert.equal(U.fmtAbs(1, 2), '10.8\u00a0sabins');
  assert.equal(U.fmtSize('Ø1219 × 127 mm'), 'Ø48 × 5 in');
  const M = load('metric').Units;
  assert.equal(M.fmtAbs(1.234, 2), '1.23\u00a0m²'); assert.equal(M.fmtSize('Ø1200 × 125 mm'), 'Ø1200 × 125 mm'); assert.equal(M.toVol(5), 5);
});

test('meeting room 8 × 6 × 2.8 m, worked out by hand', () => {
  const c = A.calculate(roomOf('Meeting room', 8, 6, 2.8), [], 'A3');
  near(c.total[2], 2.4 + 1.568 + 2.88 + 1.92 + 0.336, 1e-6);
  near(c.t0[2], 0.161 * 134.4 / 9.104, 1e-6);
});

test('advice: the count reaches the recommended level and one fewer does not', () => {
  const room = roomOf('Restaurant / café', 12, 10, 3.2);
  const big = { n: 'X', oct: [1, 1.5, 3, 4, 4.5, 5] }, n = A.countToTarget(room, [], 'B3', big, 1);
  const t = q => A.calculate(room, [{ ...big, q }], 'B3');
  assert.ok(n > 1 && t(n).reached && !t(n - 1).reached);
});

test('American names: every room type still finds its materials', () => {
  const us = load('imperial', 'en-US');
  assert.ok(us.WALL_MATERIALS['Drywall (standard)'] && us.ROOM_PRESETS['Cafeteria / break room']);
  const names = ['FLOOR_MATERIALS', 'WALL_MATERIALS', 'CEILING_MATERIALS', 'ROOM_PRESETS'].flatMap(d => Object.keys(us[d]));
  const texts = [...Object.values(us.LOOKS).flat(), ...Object.values(us.ROOM_PRESETS).flatMap(p => [p.text, p.why, p.line])];
  assert.ok(![...names, ...texts].some(n => /plasterboard|sand-lime|underlay|canteen|theatre|centre|colour|metre/i.test(n)));
  for (const [k, p] of Object.entries(us.ROOM_PRESETS)) {
    assert.ok(us.FLOOR_MATERIALS[p.fl] && us.CEILING_MATERIALS[p.cl] && us.WALL_MATERIALS[p.wl], k);
  }
});

test('data is complete', () => {
  for (const p of window.PRODUCTS) {
    assert.ok(p.oct.length === 6 && p.eq > 0 && (window.PRODUCT_SPECS[p.n] || p.hidden), p.n);
    assert.ok(window.footprintOf(p) > 0, p.n);
  }
  for (const [k, p] of Object.entries(window.ROOM_PRESETS)) {
    assert.ok(A.USES[p.use] && window.FLOOR_MATERIALS[p.fl] && window.WALL_MATERIALS[p.wl] && window.CEILING_MATERIALS[p.cl] && window.FURNISHING[p.fu], k);
  }
});
