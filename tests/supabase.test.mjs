import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/luma.mjs';
const jwt = (role) =>
  'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.firma';
const call = (data) =>
  handler(
    new Request('https://luma.invalid', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body: JSON.stringify(data),
    }),
  );
function setup(t) {
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  const state = { logs, answer: null, sent: null };
  t.mock.method(global, 'fetch', async (url, opts) => {
    state.sent = { url, headers: opts.headers };
    return state.answer();
  });
  state.check = async (reason, status, { url = 'https://test.invalid', key = 'server-only' } = {}) => {
    process.env.SUPABASE_URL = url;
    process.env.SUPABASE_SECRET_KEY = key;
    const response = await call({ action: 'activate', link: 'x'.repeat(43) });
    assert.equal(response.status, status, reason);
    assert.deepEqual(await response.json(), reason ? { reason } : {}, reason);
  };
  return state;
}
const json = (status, body) => () => Response.json(body, { status });

test('explica por qué falla Supabase sin revelar datos privados', async (t) => {
  const s = setup(t);
  const cases = [
    ['clave', 502, json(401, { message: 'Invalid API key' })],
    ['permisos', 502, json(401, { code: '42501' })],
    ['tablas', 503, json(404, { code: 'PGRST202' })],
    ['supabase', 502, json(500, null)],
    ['url', 503, () => new Response('<html>')],
    ['conexion', 502, () => Promise.reject(new TypeError('fetch failed'))],
    ['tiempo', 502, () => Promise.reject(new DOMException('', 'TimeoutError'))],
  ];
  for (const [reason, status, answer] of cases) {
    s.answer = answer;
    await s.check(reason, status);
  }
  assert.equal(s.logs.length, cases.length);
  assert.doesNotMatch(s.logs.join(), /server-only|test\.invalid/);
  s.answer = json(401, {});
  const guest = await call({ action: 'open', token: 'g'.repeat(24) });
  assert.deepEqual([guest.status, await guest.json()], [502, {}]);
});
test('detecta la configuración incorrecta antes de conectar', async (t) => {
  const s = setup(t);
  await s.check('sin-configurar', 503, { key: ' ' });
  await s.check('sin-configurar', 503, { url: '' });
  await s.check('url', 503, { url: 'http://test.invalid' });
  await s.check('clave-publica', 503, { key: 'sb_publishable_abc' });
  await s.check('clave-publica', 503, { key: jwt('anon') });
  assert.equal(s.sent, null);
});
test('tolera errores de copiado y admite los dos tipos de clave', async (t) => {
  const s = setup(t);
  s.answer = json(200, false);
  await s.check(undefined, 410, { url: ' "https://test.invalid/rest/v1/"\n', key: ' "sb_secret_x"\n' });
  assert.equal(s.sent.url, 'https://test.invalid/rest/v1/rpc/luma_activate');
  assert.equal(s.sent.headers.apikey, 'sb_secret_x');
  assert.equal(s.sent.headers.Authorization, undefined);
  await s.check(undefined, 410, { key: jwt('service_role') });
  assert.equal(s.sent.headers.Authorization, 'Bearer ' + jwt('service_role'));
  await s.check(undefined, 410, { url: 'https://supabase.com/dashboard/project/' + 'a'.repeat(20) });
  assert.ok(s.sent.url.startsWith('https://' + 'a'.repeat(20) + '.supabase.co/rest/'));
});
