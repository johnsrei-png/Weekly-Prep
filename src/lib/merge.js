// Three-way merge of two edited copies of the kitchen.
//
// `base` is the version both copies started from, `mine` is this device's copy and
// `theirs` is what someone else saved. Whatever only one side changed is kept; when both
// changed the same thing, this device's edit wins (it's the most recent one).
// Lists are merged item by item where possible, so two people adding recipes, pantry
// items or grocery extras at the same time keep both.

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
// Deep equality that ignores key order (the database doesn't keep key order).
export function same(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}

// How to recognize "the same item" in a list, if the list has a natural key.
function keyFn(arrs) {
  const items = arrs.flat().filter((x) => x !== undefined);
  if (!items.length) return null;
  if (items.every((x) => typeof x === "string" || typeof x === "number")) return (x) => String(x);
  if (items.every((x) => isObj(x) && x.id != null)) return (x) => "id:" + x.id;
  if (items.every((x) => isObj(x) && typeof x.item === "string")) return (x) => "item:" + x.item.trim().toLowerCase() + "|" + (x.unit || "");
  return null;
}

function mergeLists(base, mine, theirs) {
  const key = keyFn([base, mine, theirs]);
  if (!key) return mine;   // no way to tell items apart: keep this device's list
  const index = (arr) => { const m = new Map(); arr.forEach((x) => m.set(key(x), x)); return m; };
  const B = index(base), M = index(mine), T = index(theirs);
  const out = [];
  const seen = new Set();
  const add = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const inB = B.has(k), inM = M.has(k), inT = T.has(k);
    if (inB && (!inM || !inT)) {
      // Removed by one side: keep it only if the other side changed it since.
      const kept = inM ? M.get(k) : inT ? T.get(k) : undefined;
      if (kept !== undefined && !same(kept, B.get(k))) out.push(kept);
      return;
    }
    if (inM && inT) out.push(merge3(B.get(k), M.get(k), T.get(k)));
    else if (inM) out.push(M.get(k));
    else if (inT) out.push(T.get(k));
  };
  // Their order first (they saved first), then anything new from this device in its place.
  theirs.forEach((x) => add(key(x)));
  mine.forEach((x, i) => {
    const k = key(x);
    if (seen.has(k)) return;
    const before = out.length;
    add(k);
    if (out.length > before && i < out.length - 1) {
      // keep a newly added item near where it was on this device
      const item = out.pop();
      out.splice(Math.min(i, out.length), 0, item);
    }
  });
  return out;
}

export function merge3(base, mine, theirs) {
  if (same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  if (mine === undefined) return theirs;   // I removed it but they changed it since: keep their change
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out = {};
    new Set([...Object.keys(b), ...Object.keys(mine), ...Object.keys(theirs)]).forEach((k) => {
      const v = merge3(b[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeLists(Array.isArray(base) ? base : [], mine, theirs);
  return mine;   // both changed the same value: this device's edit wins
}
