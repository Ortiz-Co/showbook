// Three-way merge, used by the page and by the server, so two people can work on one show at once.
// base: what this person started from. mine: their version. theirs: the version saved by others since.
// Lists are matched by id. Something deleted on either side stays deleted. If both changed one field, mine wins.
const str = (x) => JSON.stringify(x);
export const same = (a, b) => a === b || str(a) === str(b);
const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const key = (x) => (plain(x) && x.id ? `id:${x.id}` : `v:${str(x)}`);
export function merge(base, mine, theirs) {
  if (same(mine, theirs) || same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const B = new Map((Array.isArray(base) ? base : []).map((x) => [key(x), x])), M = new Map(mine.map((x) => [key(x), x])), T = new Set(theirs.map(key));
    const out = [];
    for (const x of theirs) { const k = key(x); if (M.has(k)) out.push(merge(B.get(k), M.get(k), x)); else if (!B.has(k)) out.push(x); }
    mine.forEach((x, i) => {
      const k = key(x); if (T.has(k) || B.has(k)) return;
      let at = i ? out.findIndex((y) => key(y) === key(mine[i - 1])) + 1 : 0;
      if (i && !at) at = out.length;
      if (i === mine.length - 1) at = out.length;
      out.splice(at, 0, x);
    });
    return out;
  }
  if (plain(mine) && plain(theirs)) {
    const b = plain(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge(b[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; }
    return out;
  }
  return mine;
}
