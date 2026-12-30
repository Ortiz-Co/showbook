import pg from 'pg';

let pool, ready;
function getPool() {
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL, max: 3, idleTimeoutMillis: 10000 });
  return pool;
}
const SCHEMA = `
create sequence if not exists doc_rev;
create table if not exists docs (
  path text primary key, collection text not null, id text not null,
  data jsonb, deleted boolean not null default false,
  rev bigint not null, updated_at timestamptz not null default now(), updated_by text);
create index if not exists docs_rev on docs (rev);
create table if not exists people (id text primary key, name text not null, email text, seen_at timestamptz);
create table if not exists doc_history (
  n bigserial primary key, path text not null, data jsonb, replaced_at timestamptz not null default now(), replaced_by text);
create index if not exists doc_history_path on doc_history (path, replaced_at);
create table if not exists file_parts (
  id text not null, part int not null, parts int not null, type text not null, data bytea not null,
  added_at timestamptz not null default now(), added_by text, primary key (id, part));`;

async function setup() {
  await tx(async (c) => { await c.query('select pg_advisory_xact_lock(727101)'); await c.query(SCHEMA); }, true);
}
export async function tx(fn, raw) {
  if (!raw) { ready ??= setup().catch((e) => { ready = undefined; throw e; }); await ready; }
  const c = await getPool().connect();
  try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; }
  finally { c.release(); }
}
export const ID = /^[A-Za-z0-9_-]{1,100}$/;
export function parsePath(path) {
  const m = /^shows\/([A-Za-z0-9_-]{1,100})$/.exec(String(path || ''));
  return m ? { path: m[0], collection: 'shows', id: m[1] } : null;
}
const obj = (d) => !!d && typeof d === 'object' && !Array.isArray(d);
const DATE = /^(\d{4}-\d\d-\d\d)?$/, text = (x) => x === undefined || typeof x === 'string';
const list = (x, ok) => Array.isArray(x) && x.every((y) => obj(y) && ID.test(y.id) && ok(y));
/** A show has the shape the page expects. */
export const isDoc = (d) => obj(d) && ID.test(d.id) && typeof d.name === 'string' && ['', 'Expo', 'AV', 'Expo and AV', undefined].includes(d.kind)
  && [d.start, d.end, d.past ?? ''].every((x) => DATE.test(x)) && text(d.city) && text(d.client) && obj(d.venue) && Object.values(d.venue).every(text)
  && list(d.team, (p) => typeof p.role === 'string' && typeof p.person === 'string')
  && list(d.files, (f) => typeof f.name === 'string' && (f.size === undefined || typeof f.size === 'number'))
  && list(d.depts, (x) => typeof x.name === 'string' && list(x.tasks, (t) => typeof t.text === 'string' && DATE.test(t.due) && text(t.owner) && text(t.note) && text(t.desc) && text(t.dur)
    && Array.isArray(t.collab) && t.collab.every((c) => typeof c === 'string') && list(t.subs, (s) => typeof s.text === 'string')
    && Array.isArray(t.comments) && t.comments.every((c) => obj(c) && typeof c.text === 'string' && text(c.at) && text(c.by))));

/** Read one document and lock it until the transaction ends. */
export async function get(c, p) {
  await c.query('select pg_advisory_xact_lock(hashtext($1))', [p.path]);
  const r = (await c.query('select data, deleted from docs where path=$1', [p.path])).rows[0];
  return r && { data: r.data, deleted: r.deleted };
}
/** Write one document, or delete it with null. Earlier versions go to doc_history: every delete, and otherwise at most one an hour. */
export async function put(c, p, next, by) {
  const old = await get(c, p), live = old && !old.deleted;
  if (next === null && !live) return null;
  if (live) await c.query(`insert into doc_history(path,data,replaced_by) select $1,$2,$3
    where $4 or not exists (select 1 from doc_history where path=$1 and replaced_at > now() - interval '1 hour')`, [p.path, JSON.stringify(old.data), by, next === null]);
  const r = await c.query(`insert into docs(path,collection,id,data,deleted,rev,updated_by) values($1,$2,$3,$4,$5,nextval('doc_rev'),$6)
    on conflict(path) do update set data=excluded.data, deleted=excluded.deleted, rev=excluded.rev, updated_at=now(), updated_by=excluded.updated_by returning rev`,
    [p.path, p.collection, p.id, next === null ? null : JSON.stringify(next), next === null, by]);
  return Number(r.rows[0].rev);
}
