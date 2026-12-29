// Única puerta a Supabase. Si algo falla, explica la causa sin revelar direcciones ni claves.
export const failure = (status, reason) => Object.assign(Error(reason ?? ''), { status, reason });
/** Al copiar y pegar suelen colarse comillas, espacios o saltos de línea. */
const tidy = (value) => (value ?? '').replace(/[\s"'`]/g, '');
function baseUrl() {
  const text = tidy(process.env.SUPABASE_URL);
  if (!text) throw failure(503, 'sin-configurar');
  const project = /supabase\.com\/dashboard\/project\/([a-z0-9]{20})/.exec(text)?.[1];
  if (project) return `https://${project}.supabase.co`;
  try {
    const url = new URL(/^\w+:\/\//.test(text) ? text : 'https://' + text);
    if (url.protocol === 'https:') return url.origin;
  } catch {
    /* Se informa abajo. */
  }
  throw failure(503, 'url');
}
function credentials() {
  const key = tidy(process.env.SUPABASE_SECRET_KEY);
  if (!key) throw failure(503, 'sin-configurar');
  if (key.startsWith('sb_publishable_')) throw failure(503, 'clave-publica');
  if (!key.startsWith('eyJ')) return { apikey: key };
  // Las claves antiguas son JWT: sin Authorization, Supabase las trata como visitante anónimo.
  let role;
  try {
    role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role;
  } catch {
    /* Clave incompleta: Supabase la rechazará. */
  }
  if (role === 'anon') throw failure(503, 'clave-publica');
  return { apikey: key, Authorization: 'Bearer ' + key };
}
export const publicUrl = (path) => baseUrl() + path;

function report(status, reason, code) {
  console.error('LUMA · Supabase:', reason, /^\w{1,40}$/.test(code ?? '') ? code : '');
  return failure(status, reason);
}
/** Devuelve la respuesta si es correcta o si su estado figura en `accept`. */
export async function supabase(path, { accept = [], headers, ...init } = {}) {
  const url = baseUrl() + path;
  const auth = credentials();
  let response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...auth, ...headers },
      signal: AbortSignal.timeout(9000),
    });
  } catch (e) {
    throw report(502, e.name === 'TimeoutError' ? 'tiempo' : 'conexion', e.cause?.code);
  }
  if (response.ok || accept.includes(response.status)) return response;
  const { code } = (await response.json().catch(() => null)) ?? {};
  if (code === '42501') throw report(502, 'permisos', code);
  if (response.status === 401 || response.status === 403) throw report(502, 'clave', code);
  if (response.status === 404) throw report(503, 'tablas', code);
  throw report(502, 'supabase', code ?? response.status);
}
/** Consulta a la base de datos con respuesta JSON. Un conflicto aceptado devuelve null. */
export async function rest(path, { body, prefer, ...init } = {}) {
  const response = await supabase('/rest/v1/' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(prefer && { Prefer: prefer }) },
    body: body && JSON.stringify(body),
  });
  if (response.status === 409) return null;
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    throw report(503, 'url'); // Respondió una página web, no la API del proyecto.
  }
}
