// Floor plans, contracts and other uploads, kept in the database in parts of up to 3 MB.
import { tx, ID } from '../lib/db.js';
import { send, fail } from '../lib/http.js';
import { missingSettings, person } from '../lib/session.js';

const PART = 3 * 1024 * 1024, MOST = 9; // 9 parts: 27 MB
export default async function handler(req, res) {
  if (missingSettings().length) return send(res, 503, { code: 'not_configured' });
  const who = await person(req.headers.cookie); if (!who) return send(res, 401, { code: 'signed_out' });
  try {
    const q = new URL(req.url, 'http://x').searchParams, id = q.get('id') || '', part = Number(q.get('part') || 0);
    if (!ID.test(id) || !Number.isInteger(part) || part < 0 || part >= MOST) return send(res, 400, { code: 'bad_request' });
    if (req.method === 'GET') {
      const f = await tx(async (c) => (await c.query('select data, parts, type from file_parts where id=$1 and part=$2', [id, part])).rows[0]);
      if (!f) return send(res, 404, { code: 'not_found' });
      // always sent as plain bytes, so a browser never opens an uploaded file as a page of this site
      res.statusCode = 200; res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Parts', String(f.parts)); res.setHeader('X-Type', encodeURIComponent(f.type)); return res.end(f.data);
    }
    let host = ''; try { host = new URL(req.headers.origin || '').host; } catch {}
    const parts = Number(q.get('parts') || 0), body = req.body;
    if (req.method !== 'POST' || host !== req.headers.host || !/^application\/octet-stream/.test(req.headers['content-type'] || '')) return send(res, 400, { code: 'bad_request' });
    if (!Buffer.isBuffer(body) || body.length > PART || !Number.isInteger(parts) || parts < 1 || parts > MOST || part >= parts) return send(res, 400, { code: 'bad_request' });
    // a part can be sent again by the person who sent it, but nobody can replace another person's file
    const ok = await tx(async (c) => {
      const other = await c.query('select 1 from file_parts where id=$1 and added_by is distinct from $2 limit 1', [id, who.id]);
      if (other.rowCount) return false;
      await c.query('insert into file_parts(id,part,parts,type,data,added_by) values($1,$2,$3,$4,$5,$6) on conflict(id,part) do update set data=excluded.data, parts=excluded.parts, type=excluded.type', [id, part, parts, String(q.get('type') || '').slice(0, 100), body, who.id]);
      return true;
    });
    send(res, ok ? 200 : 403, ok ? { ok: true } : { code: 'invalid_argument' });
  } catch (e) { fail(res, e); }
}
