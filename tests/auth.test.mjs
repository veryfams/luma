import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/luma.mjs';
import { deviceName } from '../netlify/auth.mjs';
import { authMock } from './auth-mock.mjs';
const DAY = 86_400_000;
function setup(t) {
  process.env.SUPABASE_URL = 'https://test.invalid';
  process.env.SUPABASE_SECRET_KEY = 'server-only';
  const auth = authMock();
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
const call = (data, { cookie = '', site = 'same-origin', headers = {} } = {}) =>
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
  );
const status = async (response) => (await response).status;
const cookieOf = (response) => response.headers.get('set-cookie')?.split(';')[0];
async function enter(link, agent = '') {
  const response = await call({ action: 'activate', link }, { headers: { 'user-agent': agent } });
  assert.equal(response.status, 200);
  return cookieOf(response);
}

test('el enlace autoriza una sola vez y la cookie es segura', async (t) => {
  const { auth } = setup(t);
  const link = auth.issue();
  const [a, b] = await Promise.all([1, 2].map(() => call({ action: 'activate', link })));
  assert.deepEqual([a.status, b.status].sort(), [200, 410]);
  const cookie = (a.status === 200 ? a : b).headers.get('set-cookie');
  for (const part of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', 'Max-Age=15552000'])
    assert.ok(cookie.includes(part), part);
  const [stored] = auth.sessions.keys();
  assert.equal(cookie.includes(stored), false);
  assert.equal(await status(call({ action: 'load' }, { cookie: cookie.split(';')[0] })), 200);
});
test('rechaza enlaces vencidos, inventados o con formato extraño', async (t) => {
  const { auth } = setup(t);
  for (const link of [auth.issue(-1), 'x'.repeat(43), 'corto', '', undefined, { a: 1 }, 'a&b'.repeat(15)]) {
    const response = await call({ action: 'activate', link });
    assert.equal(response.status, 410);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.equal(auth.sessions.size, 0);
});
test('conocer la URL del panel no basta: el servidor exige sesión en todo', async (t) => {
  const { auth } = setup(t);
  const actions = 'load save search movie places photo link devices revoke login inventada';
  for (const action of actions.split(' ')) {
    assert.equal(await status(call({ action })), 401, action);
    const cookie = '__Host-luma_session=' + 'x'.repeat(43);
    assert.equal(await status(call({ action }, { cookie })), 401, action);
  }
  assert.equal(auth.links.size, 0);
});
test('autoriza otro dispositivo, los distingue y los revoca', async (t) => {
  const { auth } = setup(t);
  const laptop = await enter(auth.issue(), 'Windows NT 10.0 Chrome/140 Safari/537 Edg/140');
  const { link, minutes } = await (await call({ action: 'link' }, { cookie: laptop })).json();
  assert.equal(minutes, 15);
  const phone = await enter(link, 'Linux; Android 16 Chrome/140 Mobile Safari/537');
  const devices = await (await call({ action: 'devices' }, { cookie: laptop })).json();
  assert.deepEqual(
    devices.map((d) => [d.device, d.current]),
    [
      ['Edge en Windows', true],
      ['Chrome en Android', false],
    ],
  );
  assert.equal(await status(call({ action: 'revoke', id: 'x' }, { cookie: laptop })), 400);
  assert.equal(await status(call({ action: 'revoke', id: devices[1].id }, { cookie: laptop })), 200);
  assert.equal(await status(call({ action: 'load' }, { cookie: phone })), 401);
  // Revocar los demás anula también los enlaces pendientes.
  const third = await enter(auth.issue());
  auth.issue();
  assert.equal(await status(call({ action: 'revoke' }, { cookie: laptop })), 200);
  assert.equal(auth.links.size, 0);
  assert.equal(await status(call({ action: 'load' }, { cookie: third })), 401);
  const own = await call({ action: 'revoke', id: devices[0].id }, { cookie: laptop });
  assert.match(own.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal(auth.sessions.size, 0);
});
test('la sesión se renueva con el uso y caduca tras 180 días sin él', async (t) => {
  const { auth } = setup(t);
  const cookie = await enter(auth.issue());
  const load = () => call({ action: 'load' }, { cookie });
  assert.equal((await load()).headers.get('set-cookie'), null);
  const start = Date.now();
  const clock = t.mock.method(Date, 'now', () => start + 179 * DAY);
  assert.equal(cookieOf(await load()), cookie);
  clock.mock.mockImplementation(() => start + 358 * DAY);
  assert.equal(await status(load()), 200);
  clock.mock.mockImplementation(() => start + 540 * DAY);
  assert.equal(await status(load()), 401);
});
test('rechaza solicitudes iniciadas desde otro sitio', async (t) => {
  const { auth } = setup(t);
  const cookie = await enter(auth.issue());
  for (const site of ['cross-site', 'same-site', 'none'])
    assert.equal(await status(call({ action: 'load' }, { cookie, site })), 403);
  const from = (origin) => ({ cookie, site: '', headers: origin ? { origin } : {} });
  assert.equal(await status(call({ action: 'load' }, from('https://malo.invalid'))), 403);
  assert.equal(await status(call({ action: 'load' }, from(''))), 403);
  assert.equal(await status(call({ action: 'load' }, from('https://luma.invalid'))), 200);
  const link = auth.issue();
  assert.equal(await status(call({ action: 'activate', link }, { site: 'cross-site' })), 403);
  assert.equal(auth.links.size, 1);
});
test('retira la clave antigua del documento', async (t) => {
  const state = setup(t);
  const cookie = await enter(state.auth.issue());
  const snapshot = { invitations: [], settings: { appName: 'LUMA', creatorPasscode: 'vieja' } };
  state.row = { revision: 1, snapshot };
  const loaded = await (await call({ action: 'load' }, { cookie })).json();
  assert.deepEqual(loaded.snapshot.settings, { appName: 'LUMA' });
  await call({ action: 'save', revision: 1, snapshot }, { cookie });
  assert.deepEqual(state.row.snapshot.settings, { appName: 'LUMA' });
});
test('nombra los dispositivos de forma reconocible', () => {
  assert.equal(deviceName('(iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/604'), 'Safari en iPhone');
  assert.equal(deviceName(null), 'Navegador');
});
