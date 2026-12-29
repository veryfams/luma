import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/luma.mjs';
import { catalog } from '../netlify/catalog.mjs';
const token = 'g'.repeat(24),
  owner = 'a'.repeat(40);
process.env.LUMA_OWNER_TOKEN = owner;
process.env.SUPABASE_URL = 'https://test.invalid';
process.env.SUPABASE_SECRET_KEY = 'test';
delete process.env.TMDB_READ_TOKEN;
function call(data, auth = '') {
  return handler(
    new Request('https://test.invalid', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + auth },
      body: JSON.stringify(data),
    }),
  );
}
test('no entrega el panel y distingue TMDB sin configurar', async () => {
  assert.equal((await call({ action: 'load' })).status, 401);
  assert.equal((await call({ action: 'search', query: 'Avengers Doom' }, owner)).status, 503);
});
test('solo abre token vigente y acepta una vez, con PostgREST simulado', async (t) => {
  let row = {
    revision: 1,
    snapshot: {
      settings: { private: true },
      invitations: [
        { id: 'one', link: { token, active: true }, history: [{ private: true }], responses: [] },
      ],
    },
  };
  t.mock.method(global, 'fetch', async (url, opts) => {
    if (opts.method === 'PATCH') {
      if (!url.endsWith('revision=eq.' + row.revision)) return Response.json([]);
      row = JSON.parse(opts.body);
    }
    return Response.json([row]);
  });
  assert.equal((await call({ action: 'open', token: 'h'.repeat(24) })).status, 404);
  const plan = await (await call({ action: 'open', token })).json();
  assert.deepEqual(plan.history, []);
  assert.equal(plan.settings, undefined);
  const input = { action: 'respond', token, idempotencyKey: 'unique', choice: 'ACCEPT' };
  assert.equal((await call(input)).status, 200);
  assert.equal((await (await call(input)).json()).duplicate, true);
  assert.equal(
    (await call({ action: 'save', revision: 1, snapshot: row.snapshot }, owner)).status,
    409,
  );
  row.snapshot.invitations[0].link.revokedAt = 'now';
  assert.equal((await call(input)).status, 404);
});
test('búsqueda parcial y manejo de límites con TMDB simulado', async (t) => {
  process.env.TMDB_READ_TOKEN = 'test';
  t.mock.method(global, 'fetch', async (url) =>
    url.includes('limit')
      ? new Response('', { status: 429 })
      : Response.json({
          results: url.endsWith('query=avengers&include_adult=false')
            ? [{ id: 1, title: 'Avengers: Doomsday' }]
            : [],
        }),
  );
  const reply = (body, status = 200) => ({ body, status });
  const search = (query) => catalog({ action: 'search', query }, reply);
  assert.equal((await search('Avengers Doom')).body[0].id, 1);
  assert.equal((await search('limit')).status, 429);
});
