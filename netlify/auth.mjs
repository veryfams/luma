// Acceso del único administrador: contraseña con hash y sesiones revocables en Supabase.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 3 };
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const COOKIE = '__Host-luma_session';
const ATTRIBUTES = '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=';
export const CLEAR_COOKIE = COOKIE + '=' + ATTRIBUTES + '0';
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
/** Un teclado móvil puede añadir espacios o componer las tildes de otra forma. */
const clean = (password) => password.normalize('NFKC').trim();
const failure = (status) => Object.assign(Error(), { status });

/** Motivo por el que una contraseña no sirve, o cadena vacía. */
export function weakness(password) {
  const text = clean(password);
  if (text.length < 12) return 'Usa al menos 12 caracteres. Una frase de varias palabras funciona bien.';
  if (text.length > 128) return 'Usa como máximo 128 caracteres.';
  if (new Set(text.toLowerCase()).size < 6) return 'Repite menos los mismos caracteres.';
  if (/^(.{1,6})\1+$/i.test(text)) return 'No repitas la misma palabra o secuencia.';
  if (/0123456|1234567|7654321|qwerty|password|contrase[nñ]a/i.test(text))
    return 'Evita secuencias y palabras muy comunes.';
  return '';
}
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(clean(password), salt, 32, { ...COST, maxmem: 2 ** 27 });
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('hex'), hash.toString('hex')].join(':');
}
export async function verifyPassword(password, stored) {
  const [scheme, N, r, p, salt, hash] = String(stored).split(':');
  if (scheme !== 'scrypt' || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(clean(password), Buffer.from(salt, 'hex'), expected.length, {
    N: +N,
    r: +r,
    p: +p,
    maxmem: 2 ** 27,
  });
  return timingSafeEqual(actual, expected);
}
async function rest(path, method = 'GET', body) {
  const response = await fetch(process.env.SUPABASE_URL + '/rest/v1/' + path, {
    method,
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  // 404: todavía no existen las tablas de acceso.
  if (response.status === 404) throw failure(503);
  if (!response.ok) throw failure(502);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
/** Solo acepta operaciones administrativas iniciadas desde la propia página de LUMA. */
export function sameOrigin(req) {
  const site = req.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  try {
    return new URL(req.headers.get('origin')).host === new URL(req.url).host;
  } catch {
    return false;
  }
}
function sessionId(req) {
  const token = (req.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(COOKIE + '='))
    ?.slice(COOKIE.length + 1);
  // En la base solo se guarda la huella: leerla no permite suplantar una sesión.
  return token && /^[\w-]{43}$/.test(token) ? sha256(token) : null;
}
export async function hasSession(req) {
  const id = sessionId(req);
  if (!id) return false;
  const rows = await rest('luma_sessions?select=expires_at&token_hash=eq.' + id);
  return Date.parse(rows[0]?.expires_at) > Date.now();
}
function clientId(req, context) {
  const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'desconocido';
  // En IPv6 una sola persona controla toda la red /64.
  return sha256(ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);
}
/** Devuelve la cookie de sesión. El intento se cuenta antes de comprobar la contraseña. */
export async function login(req, context, password) {
  if (typeof password !== 'string' || !password.trim() || password.length > 300) throw failure(400);
  const client = clientId(req, context);
  if (!(await rest('rpc/luma_login_attempt', 'POST', { p_client: client }))) throw failure(429);
  const [auth] = await rest('luma_auth?select=password_hash&id=eq.1');
  if (!auth) throw failure(503);
  if (!(await verifyPassword(password, auth.password_hash))) throw failure(401);
  const token = randomBytes(32).toString('base64url');
  await rest('luma_sessions', 'POST', {
    token_hash: sha256(token),
    expires_at: new Date(Date.now() + SESSION_SECONDS * 1000).toISOString(),
  });
  await rest('luma_login_attempts?client=eq.' + client, 'DELETE').catch(() => {});
  return COOKIE + '=' + token + ATTRIBUTES + SESSION_SECONDS;
}
export async function logout(req, everywhere) {
  if (everywhere) {
    if (!(await hasSession(req))) throw failure(401);
    await rest('luma_sessions?token_hash=not.is.null', 'DELETE');
    return;
  }
  const id = sessionId(req);
  if (id) await rest('luma_sessions?token_hash=eq.' + id, 'DELETE');
}
