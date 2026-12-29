import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/luma.mjs';
import { hashPassword, verifyPassword, weakness } from '../netlify/auth.mjs';
import { authMock, password } from './auth-mock.mjs';
process.env.SUPABASE_URL = 'https://test.invalid';
process.env.SUPABASE_SECRET_KEY = 'server-only';
delete process.env.LUMA_OWNER_TOKEN;
const DAY = 86_400_000;

async function setup(t) {
  const auth = await authMock();
  const state = { auth, row: null };
  t.mock.method(global, 'fetch', async (url, opts) => {
    assert.equal(opts.headers.apikey, 'server-only');
    const known = auth.respond(url, opts);
    if (known) return known;
    if (opts.body) state.row = JSON.parse(opts.body);
    return Response.json(state.row ? [state.row] : []);
  });
  return state;
}
const call = (data, { cookie = '', site = 'same-origin', ip = '1.1.1.1', headers = {} } = {}) =>
  handler(
    new Request('https://luma.invalid/.netlify/functions/luma', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(site && { 'sec-fetch-site': site }),
        ...(cookie && { cookie }),
        ...headers,
      },
      body: JSON.stringify(data),
    }),
    { ip },
  );
async function login(options) {
  const response = await call({ action: 'login', password }, options);
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}
const status = async (response) => (await response).status;

test('entra con la contraseña y rechaza la incorrecta', async (t) => {
  const { auth } = await setup(t);
  const wrong = await call({ action: 'login', password: 'otra frase distinta' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get('set-cookie'), null);
  const right = await call({ action: 'login', password: password + ' ' });
  const cookie = right.headers.get('set-cookie');
  for (const part of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', 'Max-Age=2592000'])
    assert.ok(cookie.includes(part), part);
  assert.equal(await right.text(), '{"ok":true}');
  const [stored] = auth.sessions.keys();
  assert.equal(cookie.includes(stored), false);
});
test('ninguna operación administrativa funciona sin sesión', async (t) => {
  await setup(t);
  for (const action of ['load', 'save', 'search', 'movie', 'places', 'photo', 'inventada'])
    assert.equal(await status(call({ action })), 401, action);
  const headers = { authorization: 'Bearer ' + 'a'.repeat(40) };
  assert.equal(await status(call({ action: 'load' }, { headers })), 401);
  const cookie = '__Host-luma_session=' + 'x'.repeat(43);
  assert.equal(await status(call({ action: 'load' }, { cookie })), 401);
});
test('la sesión dura 30 días, sirve en varios dispositivos y se revoca', async (t) => {
  const { auth } = await setup(t);
  const [phone, laptop] = [await login(), await login({ ip: '2.2.2.2' })];
  for (const cookie of [phone, laptop])
    assert.equal(await status(call({ action: 'load' }, { cookie })), 200);
  const out = await call({ action: 'logout' }, { cookie: phone });
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal(await status(call({ action: 'load' }, { cookie: phone })), 401);
  assert.equal(await status(call({ action: 'load' }, { cookie: laptop })), 200);
  const now = Date.now();
  const clock = t.mock.method(Date, 'now', () => now + 29 * DAY);
  assert.equal(await status(call({ action: 'load' }, { cookie: laptop })), 200);
  clock.mock.mockImplementation(() => now + 31 * DAY);
  assert.equal(await status(call({ action: 'load' }, { cookie: laptop })), 401);
  clock.mock.restore();
  assert.equal(await status(call({ action: 'logout', everywhere: true })), 401);
  assert.equal(await status(call({ action: 'logout', everywhere: true }, { cookie: laptop })), 200);
  assert.equal(auth.sessions.size, 0);
});
test('bloquea tras cinco intentos, incluso con la contraseña correcta', async (t) => {
  await setup(t);
  for (let i = 0; i < 5; i++)
    assert.equal(await status(call({ action: 'login', password: 'incorrecta ' + i })), 401);
  assert.equal(await status(call({ action: 'login', password })), 429);
  await login({ ip: '3.3.3.3' });
});
test('rechaza solicitudes iniciadas desde otro sitio', async (t) => {
  await setup(t);
  const cookie = await login();
  for (const site of ['cross-site', 'same-site', 'none'])
    assert.equal(await status(call({ action: 'load' }, { cookie, site })), 403);
  const from = (origin) => ({ cookie, site: '', headers: origin ? { origin } : {} });
  assert.equal(await status(call({ action: 'load' }, from('https://malo.invalid'))), 403);
  assert.equal(await status(call({ action: 'load' }, from(''))), 403);
  assert.equal(await status(call({ action: 'load' }, from('https://luma.invalid'))), 200);
  assert.equal(await status(call({ action: 'login', password }, { site: 'cross-site' })), 403);
});
test('avisa si falta configurar el acceso', async (t) => {
  const { auth } = await setup(t);
  auth.hash = null;
  assert.equal(await status(call({ action: 'login', password })), 503);
  auth.missing = true;
  assert.equal(await status(call({ action: 'login', password })), 503);
});
test('retira la clave antigua del documento', async (t) => {
  const state = await setup(t);
  const cookie = await login();
  const snapshot = { invitations: [], settings: { appName: 'LUMA', creatorPasscode: 'vieja' } };
  state.row = { revision: 1, snapshot };
  const loaded = await (await call({ action: 'load' }, { cookie })).json();
  assert.deepEqual(loaded.snapshot.settings, { appName: 'LUMA' });
  await call({ action: 'save', revision: 1, snapshot }, { cookie });
  assert.deepEqual(state.row.snapshot.settings, { appName: 'LUMA' });
});
test('hash con sal y requisitos razonables', async () => {
  const [a, b] = await Promise.all([hashPassword(password), hashPassword(password)]);
  assert.notEqual(a, b);
  assert.equal(await verifyPassword(password.toUpperCase(), a), false);
  assert.equal(await verifyPassword('cafe\u0301 con canela', await hashPassword('café con canela')), true);
  assert.equal(weakness(password), '');
  for (const weak of ['corta', 'aaaaaaaaaaaaaaa', 'solsolsolsolsol', '1234567890123', 'contraseña luma'])
    assert.notEqual(weakness(weak), '', weak);
});
