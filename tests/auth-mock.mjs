// Doble en memoria de las tablas de acceso. El SQL real se prueba aparte.
import { createHash, randomUUID } from 'node:crypto';
const DAY = 86_400_000;
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
export function authMock() {
  const db = {
    links: new Map(),
    sessions: new Map(),
    /** Equivale al enlace que entrega supabase/luma.sql. */
    issue(ms = 30 * 60_000) {
      const link = (randomUUID() + randomUUID()).replaceAll('-', '');
      db.links.set(sha256(link), Date.now() + ms);
      return link;
    },
    /** Devuelve una respuesta si la petición es de acceso, o null. */
    respond(input, opts) {
      const url = new URL(input);
      if (!/\/luma_(activate|links|sessions)$/.test(url.pathname)) return null;
      const body = opts.body && JSON.parse(opts.body);
      if (url.pathname.endsWith('luma_activate')) {
        const valid = db.links.get(body.p_link) > Date.now();
        if (valid) {
          db.links.delete(body.p_link);
          db.sessions.set(body.p_session, {
            id: randomUUID(),
            device: body.p_device,
            last_seen: new Date(Date.now()).toISOString(),
            expires_at: new Date(Date.now() + 180 * DAY).toISOString(),
          });
        }
        return Response.json(valid);
      }
      if (url.pathname.endsWith('luma_links')) {
        if (opts.method === 'DELETE') db.links.clear();
        else db.links.set(body.token_hash, Date.parse(body.expires_at));
        return new Response(null, { status: 201 });
      }
      const [column, rule] =
        [...url.searchParams].find(([k]) => k === 'id' || k === 'token_hash') ?? [];
      const [operator, value] = (rule ?? '').split('.');
      const rows = [...db.sessions].filter(([hash, row]) => {
        if (!column) return true;
        return (column === 'id' ? row.id : hash) === value ? operator === 'eq' : operator === 'neq';
      });
      if (!opts.method) return Response.json(rows.map(([, row]) => row));
      for (const [hash, row] of rows)
        if (opts.method === 'DELETE') db.sessions.delete(hash);
        else Object.assign(row, body);
      return new Response(null, { status: 204 });
    },
  };
  return db;
}
