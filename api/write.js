// Save or delete one show. A save sends the version the person started from, so changes other people made meanwhile are kept.
import { tx, get, put, parsePath, isDoc } from '../lib/db.js';
import { guard, send, fail } from '../lib/http.js';
import { merge, same } from '../merge.js';

export default async function handler(req, res) {
  const who = await guard(req, res, { write: true }); if (!who) return;
  try {
    const { op, id, base = null, data } = req.body || {}; const p = parsePath(`shows/${id}`);
    if (!p || !['save', 'delete'].includes(op)) return send(res, 400, { code: 'bad_request' });
    if (op === 'delete') { const rev = await tx((c) => put(c, p, null, who.id)); return send(res, 200, { rev: rev || 0, data: null }); }
    if (!isDoc(data) || data.id !== p.id || (base !== null && !isDoc(base))) return send(res, 400, { code: 'bad_request' });
    if (JSON.stringify(data).length > 1500000) return send(res, 413, { code: 'too_large' });
    send(res, 200, await tx(async (c) => {
      const now = await get(c, p);
      // someone deleted this show while this person was working on it: it stays deleted
      if (now?.deleted && base) return { rev: 0, data: null };
      const next = now && !now.deleted ? merge(base, data, now.data) : data;
      if (now && !now.deleted && same(next, now.data)) return { rev: 0, data: next };
      return { rev: await put(c, p, next, who.id), data: next };
    }));
  } catch (e) { fail(res, e); }
}
