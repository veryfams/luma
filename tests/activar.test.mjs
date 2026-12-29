import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import handler from '../netlify/functions/luma.mjs';
import { run, SITE } from '../tools/activar.mjs';
import { authMock } from './auth-mock.mjs';

/** Terminal simulada. `states` son las respuestas sucesivas del sitio. */
async function session(states, answers = []) {
  const seen = { copied: [], opened: [], said: '', waits: 0 };
  const ok = await run({
    check: async () => (states.length > 1 ? states.shift() : states[0]),
    ask: async () => answers.shift() ?? '',
    copy: (text) => seen.copied.push(text),
    open: (url) => seen.opened.push(url),
    wait: async () => seen.waits++,
    say: (text) => (seen.said += text + '\n'),
  });
  return { ok, ...seen };
}
test('desde cero: el comando entrega un enlace que abre el panel una sola vez', async (t) => {
  const s = await session(['tablas', 'listo']);
  assert.equal(s.ok, true);
  const url = s.opened.at(-1);
  assert.ok(url.startsWith(SITE + '/panel#activar='));
  const link = url.split('=')[1];
  const sql = s.copied[0];
  assert.match(sql, /^[\x00-\x7f]*$/);
  assert.equal(sql.includes(link), false);
  const hash = /values \('([0-9a-f]{64})'/.exec(sql)[1];
  assert.equal(hash, createHash('sha256').update(link).digest('hex'));

  process.env.SUPABASE_URL = 'https://test.invalid';
  process.env.SUPABASE_SECRET_KEY = 'server-only';
  const auth = authMock();
  auth.links.set(hash, Date.now() + 60_000);
  t.mock.method(global, 'fetch', async (u, o) => auth.respond(u, o) ?? Response.json([]));
  const call = (data, cookie = '') =>
    handler(
      new Request(SITE, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: SITE, cookie },
        body: JSON.stringify(data),
      }),
    );
  assert.equal(auth.sessions.size, 0);
  const entered = await call({ action: 'activate', link });
  assert.equal(entered.status, 200);
  const cookie = entered.headers.get('set-cookie').split(';')[0];
  assert.equal((await call({ action: 'load' }, cookie)).status, 200);
  assert.equal((await call({ action: 'activate', link })).status, 410);
});
test('para el celular copia el enlace y no lo abre aquí', async () => {
  const s = await session(['listo'], ['', 'c']);
  assert.ok(s.copied[1].startsWith(SITE + '/panel#activar='));
  assert.equal(s.opened.length, 1);
});
test('espera a que se corrija Netlify y sigue solo', async () => {
  const s = await session(['clave-publica', 'clave-publica', 'sitio', 'clave', 'tablas', 'listo']);
  assert.equal(s.ok, true);
  assert.match(s.said, /clave pública[\s\S]*rechazó la clave[\s\S]*Conexión correcta/);
});
test('no entrega un enlace inútil si el SQL se ejecutó en otro proyecto', async () => {
  const s = await session(['tablas']);
  assert.equal(s.ok, false);
  assert.match(s.said, /otro proyecto/);
  assert.equal(s.opened.length, 1);
});
