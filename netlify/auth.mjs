// Acceso del único administrador: enlaces de activación de un solo uso y sesiones revocables.
import { createHash, randomBytes } from 'node:crypto';
import { failure, rest } from './supabase.mjs';
const DAY = 86_400_000;
const SESSION_DAYS = 180;
const LINK_MINUTES = 15;
const COOKIE = '__Host-luma_session';
const ATTRIBUTES = '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=';
export const CLEAR_COOKIE = COOKIE + '=' + ATTRIBUTES + '0';
const cookieFor = (token) => COOKIE + '=' + token + ATTRIBUTES + SESSION_DAYS * 86400;
// En la base solo se guardan huellas: leerla no permite entrar.
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
const after = (ms) => new Date(Date.now() + ms).toISOString();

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
function sessionToken(req) {
  const token = (req.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(COOKIE + '='))
    ?.slice(COOKIE.length + 1);
  return token && /^[\w-]{43}$/.test(token) ? token : null;
}
const BROWSERS = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
];
const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
  [/Linux/, 'Linux'],
];
/** Nombre legible para reconocer el dispositivo en Configuración. */
export function deviceName(agent) {
  const pick = (options) => options.find(([rule]) => rule.test(agent ?? ''))?.[1];
  return [pick(BROWSERS) ?? 'Navegador', pick(SYSTEMS)].filter(Boolean).join(' en ');
}
/** Sesión vigente de la petición, o null. */
export async function currentSession(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const [row] = await rest(
    'luma_sessions?select=id,last_seen,expires_at&token_hash=eq.' + sha256(token),
  );
  return Date.parse(row?.expires_at) > Date.now() ? { ...row, token } : null;
}
/** Cada día de uso reinicia el plazo, así que un dispositivo activo no caduca. */
export async function renew(session) {
  if (Date.now() - Date.parse(session.last_seen) < DAY) return undefined;
  try {
    await rest('luma_sessions?id=eq.' + session.id, {
      method: 'PATCH',
      body: { last_seen: after(0), expires_at: after(SESSION_DAYS * DAY) },
    });
  } catch {
    return undefined; // No impide abrir el panel: se intentará en la próxima visita.
  }
  return { 'Set-Cookie': cookieFor(session.token) };
}
/** Canjea el enlace. La base lo borra y crea la sesión en una sola operación. */
export async function activate(req, link) {
  if (typeof link !== 'string' || !/^[\w-]{43,64}$/.test(link)) throw failure(410);
  const token = newToken();
  const accepted = await rest('rpc/luma_activate', {
    method: 'POST',
    body: {
      p_link: sha256(link),
      p_session: sha256(token),
      p_device: deviceName(req.headers.get('user-agent')),
    },
  });
  if (accepted !== true) throw failure(410);
  return cookieFor(token);
}
export async function createLink() {
  const link = newToken();
  await rest('luma_links', {
    method: 'POST',
    body: { token_hash: sha256(link), expires_at: after(LINK_MINUTES * 60_000) },
  });
  return { link, minutes: LINK_MINUTES };
}
export async function listDevices(session) {
  const rows = await rest(
    'luma_sessions?select=id,device,created_at,last_seen&order=last_seen.desc&expires_at=gt.' + after(0),
  );
  return rows.map((row) => ({ ...row, current: row.id === session.id }));
}
/** Sin `id` revoca los demás dispositivos y los enlaces pendientes. */
export async function revoke(session, id) {
  if (id === undefined) {
    await rest('luma_links?token_hash=not.is.null', { method: 'DELETE' });
    await rest('luma_sessions?id=neq.' + session.id, { method: 'DELETE' });
  } else if (typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)) {
    await rest('luma_sessions?id=eq.' + id, { method: 'DELETE' });
  } else throw failure(400);
}
