import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/luma.mjs';
import { authMock, password } from './auth-mock.mjs';
const auth = await authMock();
let owner = '';
process.env.SUPABASE_URL = 'https://test.invalid';
process.env.SUPABASE_SECRET_KEY = 'server-only';
const jpg = (n, size = 64) => {
  const b = Buffer.alloc(size, n);
  b.set([0xff, 0xd8, 0xff]);
  b.writeUInt32BE(n, 8);
  return b;
};
const send = (body, type, cookie = owner) =>
  handler(
    new Request('https://luma.invalid', {
      method: 'POST',
      headers: { 'content-type': type, 'sec-fetch-site': 'same-origin', cookie },
      body,
    }),
  );
const call = (data, cookie) => send(JSON.stringify(data), 'application/json', cookie);
const token = (n) => String(n).padStart(24, 't');
const plan = (n, media, link = {}) => ({
  id: 'inv' + n,
  title: 'Plan ' + n,
  link: { token: token(n), active: true, ...link },
  media,
  history: [],
  responses: [],
});
async function supabase(t) {
  const db = { row: null, files: new Map(), signed: [], down: false };
  t.mock.method(console, 'error', () => {});
  t.mock.method(global, 'fetch', async (input, opts) => {
    const url = String(input);
    const known = auth.respond(input, opts);
    if (known) return known;
    assert.equal(opts.headers.apikey, 'server-only');
    if (url.includes('/storage/v1/')) {
      if (db.down) return new Response('{}', { status: 500 });
      if (url.endsWith('/object/sign/luma-photos')) {
        const { paths, expiresIn } = JSON.parse(opts.body);
        db.signed.push({ paths, expiresIn });
        return Response.json(
          paths.map((path) =>
            db.files.has(path)
              ? { path, error: null, signedURL: `/object/sign/luma-photos/${path}?token=temp` }
              : { path, error: 'not found', signedURL: null },
          ),
        );
      }
      db.files.set(url.split('/object/luma-photos/')[1], opts.body);
      return Response.json({ Key: 'ok' });
    }
    if (opts.body) db.row = JSON.parse(opts.body);
    return Response.json(db.row ? [db.row] : []);
  });
  const session = await call({ action: 'login', password }, '');
  owner = session.headers.get('set-cookie').split(';')[0];
  return db;
}
test('solo el creador sube, y se valida el contenido real', async (t) => {
  const db = await supabase(t);
  assert.equal((await send(jpg(1), 'image/jpeg', 'otra')).status, 401);
  assert.equal((await send('<svg onload=alert(1)>', 'image/jpeg')).status, 415);
  assert.equal((await send(jpg(1, 2_000_001), 'image/jpeg')).status, 413);
  assert.equal(db.files.size, 0);
  const first = await (await send(jpg(1), 'image/jpeg')).json();
  assert.match(first.storagePath, /^photos\/[0-9a-f]{64}\.jpg$/);
  assert.match(first.dataUrl, /^https:\/\/test\.invalid\/storage\/v1\/object\/sign\//);
  assert.equal((await (await send(jpg(1), 'image/jpeg')).json()).storagePath, first.storagePath);
  assert.equal(db.files.size, 1);
});
test('el documento guarda referencias y rechaza Base64 y rutas ajenas', async (t) => {
  const db = await supabase(t);
  const photo = await (await send(jpg(2), 'image/jpeg')).json();
  const save = (media) =>
    call({ action: 'save', revision: 0, snapshot: { invitations: [plan(1, media)] } });
  assert.equal((await save([{ id: 'a', dataUrl: 'data:image/jpeg;base64,AAAA' }])).status, 422);
  assert.equal((await save([{ id: 'a', storagePath: '../otro/x.jpg' }])).status, 422);
  assert.equal(db.row, null);
  assert.equal((await save([{ id: 'a', ...photo }])).status, 200);
  const stored = db.row.snapshot.invitations[0].media[0];
  assert.equal(stored.storagePath, photo.storagePath);
  assert.equal(stored.dataUrl, '');
});
test('el invitado recibe solo sus fotos, con URL temporal y sin la ruta', async (t) => {
  const db = await supabase(t);
  const [a, b] = await Promise.all([3, 4].map(async (n) => (await send(jpg(n), 'image/jpeg')).json()));
  const expiresAt = new Date(Date.now() + 90_000).toISOString();
  db.row = {
    revision: 1,
    snapshot: {
      invitations: [
        plan(1, [{ id: 'a', ...a, dataUrl: '' }]),
        plan(2, [{ id: 'b', ...b, dataUrl: '' }], { expiresAt }),
        plan(3, [{ id: 'c', ...a, dataUrl: '' }], { revokedAt: 'now' }),
      ],
    },
  };
  db.signed.length = 0;
  const guest = await (await call({ action: 'open', token: token(1) }, '')).json();
  assert.ok(guest.media[0].dataUrl.includes(a.storagePath));
  assert.equal('storagePath' in guest.media[0], false);
  assert.deepEqual(db.signed, [{ paths: [a.storagePath], expiresIn: 3600 }]);
  await call({ action: 'open', token: token(2) }, '');
  assert.ok(db.signed[1].expiresIn <= 90);
  assert.equal((await call({ action: 'open', token: token(3) }, '')).status, 404);
  assert.equal(db.signed.length, 2);
  db.down = true;
  const degraded = await call({ action: 'open', token: token(1) }, '');
  assert.equal(degraded.status, 200);
  assert.equal((await degraded.json()).media[0].dataUrl, '');
});
test('una invitación anterior con Base64 sigue abriendo y acepta respuestas', async (t) => {
  const db = await supabase(t);
  const dataUrl = 'data:image/jpeg;base64,AAAA';
  db.row = { revision: 1, snapshot: { invitations: [plan(1, [{ id: 'a', dataUrl }])] } };
  const open = await (await call({ action: 'open', token: token(1) }, '')).json();
  assert.equal(open.media[0].dataUrl, dataUrl);
  const body = { action: 'respond', token: token(1), idempotencyKey: 'k', choice: 'ACCEPT' };
  assert.equal((await call(body, '')).status, 200);
  assert.equal(db.row.snapshot.invitations[0].media[0].dataUrl, dataUrl);
});
test('cuarenta invitaciones con 24 MB de fotos caben en un documento pequeño', async (t) => {
  const db = await supabase(t);
  const invitations = [];
  for (let n = 0; n < 40; n++) {
    const media = [];
    for (let k = 0; k < 3; k++) {
      const photo = await (await send(jpg(1000 + n * 3 + k, 200_000), 'image/jpeg')).json();
      media.push({ id: 'm' + k, ...photo });
    }
    invitations.push(plan(n, media));
  }
  assert.equal((await call({ action: 'save', revision: 0, snapshot: { invitations } })).status, 200);
  assert.equal(db.files.size, 120);
  assert.ok(JSON.stringify(db.row).length < 60_000);
  const loaded = await (await call({ action: 'load' })).json();
  assert.ok(loaded.snapshot.invitations.every((i) => i.media.every((m) => m.dataUrl)));
});
