/* Filter helpers for step 3 (light output, color temperature, dimming) */
window.LM_BOUNDS = (() => {
  const vals = Object.values(window.PRODUCT_SPECS).map(s => s.lm).filter(v => v != null);
  return vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 0];
})();

window.CCT_BUCKETS = ["2700", "3000", "4000", "TW", "E27", "Other"];
window.cctBucketsFor = (cctArr) => {
  const set = new Set();
  (cctArr || []).forEach(c => {
    if (c === "2700" || c === "3000" || c === "4000") set.add(c);
    else if (c === "E26" || c === "E27") set.add("E27");
    else if (c === "TW" || c === "2700-6500") set.add("TW");
    else set.add("Other");
  });
  return set;
};

window.DIM_BUCKETS = ["TE", "DALI", "NON-DIM"];
window.dimBucketsFor = (dimArr) => {
  const set = new Set();
  (dimArr || []).forEach(d => {
    if (d === "Trailing Edge") set.add("TE");
    else if (d === "DALI" || d === "TW DALI T8") set.add("DALI");
    else if (d === "Non-Dimmable" || d === "Non-dim") set.add("NON-DIM");
  });
  return set;
};
