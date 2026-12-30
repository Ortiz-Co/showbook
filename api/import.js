// Admins only: bring documents in from an export, or download a full backup.
import { tx, get, put, parsePath, isDoc } from '../lib/db.js';
import { guard, send, fail } from '../lib/http.js';

export default async function handler(req, res) {
  const reading = req.method === 'GET';
  const who = await guard(req, res, { admin: true, write: !reading }); if (!who) return;
  try {
    if (reading) {
      const out = await tx(async (c) => ({ docs: (await c.query('select path, data from docs where not deleted order by path')).rows }));
      res.setHeader('Content-Disposition', `attachment; filename="showbook-data-${new Date().toISOString().slice(0, 10)}.json"`);
      return send(res, 200, { format: 'showbook-data', version: 1, ...out });
    }
    const { docs = [], replace = false } = req.body || {};
    if (!Array.isArray(docs) || docs.length > 1000) return send(res, 400, { code: 'bad_request' });
    const items = docs.map((d) => ({ p: parsePath(d && d.path), data: d && d.data }));
    if (items.some((x) => !x.p || !isDoc(x.data) || x.data.id !== x.p.id)) return send(res, 400, { code: 'bad_request' });
    const result = await tx(async (c) => {
      let added = 0, kept = 0;
      for (const { p, data } of items) {
        const have = await get(c, p);
        if (have && !have.deleted && replace !== true) { kept++; continue; }
        await put(c, p, data, who.id); added++;
      }
      return { added, kept };
    });
    send(res, 200, result);
  } catch (e) { fail(res, e); }
}
