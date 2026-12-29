// Doble en memoria de las tablas de acceso. El SQL real se prueba aparte.
import { hashPassword } from '../netlify/auth.mjs';
export const password = 'girasoles en el parque';
export async function authMock() {
  const db = {
    hash: await hashPassword(password),
    sessions: new Map(),
    attempts: new Map(),
    missing: false,
    /** Devuelve una respuesta si la petición es de acceso, o null. */
    respond(input, opts) {
      const url = String(input);
      if (!/\/rest\/v1\/(rpc\/)?luma_(auth|sessions|login)/.test(url)) return null;
      if (db.missing) return new Response('{}', { status: 404 });
      const value = decodeURIComponent(url.split('=eq.')[1] ?? '');
      if (url.includes('/rpc/')) {
        const { p_client } = JSON.parse(opts.body);
        db.attempts.set(p_client, (db.attempts.get(p_client) ?? 0) + 1);
        return Response.json(db.attempts.get(p_client) <= 5);
      }
      if (url.includes('luma_login_attempts')) db.attempts.delete(value);
      else if (url.includes('luma_auth'))
        return Response.json(db.hash ? [{ password_hash: db.hash }] : []);
      else if (opts.method === 'POST') {
        const row = JSON.parse(opts.body);
        db.sessions.set(row.token_hash, row);
        return new Response(null, { status: 201 });
      } else if (opts.method === 'DELETE') {
        if (url.includes('not.is.null')) db.sessions.clear();
        else db.sessions.delete(value);
      } else return Response.json(db.sessions.has(value) ? [db.sessions.get(value)] : []);
      return new Response(null, { status: 204 });
    },
  };
  return db;
}
