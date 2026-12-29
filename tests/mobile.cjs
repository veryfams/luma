const { chromium } = require('playwright-core'),
  fs = require('fs'),
  http = require('http'),
  assert = require('node:assert/strict');
(async () => {
  const root = 'dist/luma/browser';
  const files = new Map();
  let row,
    offline = false;
  const handler = (await import('../netlify/functions/luma.mjs')).default;
  const { authMock } = await import('./auth-mock.mjs');
  const auth = authMock();
  process.env.SUPABASE_URL = 'https://test.invalid';
  process.env.SUPABASE_SECRET_KEY = 'test';
  process.env.TMDB_READ_TOKEN = 'test';
  global.fetch = async (url, opts) => {
    const known = auth.respond(url, opts);
    if (known) return known;
    if (url.includes('themoviedb'))
      return Response.json(
        url.includes('search')
          ? {
              results: [
                {
                  id: 1,
                  title: 'Avengers: Doomsday',
                  release_date: '2026',
                  original_title: 'Avengers: Doomsday',
                },
              ],
            }
          : {
              title: 'Avengers: Doomsday',
              genres: [{ name: 'Acción' }],
              poster_path: '/green.jpg',
              backdrop_path: '/missing.jpg',
              overview: 'Test',
              runtime: 100,
            },
      );
    if (url.endsWith('/object/sign/luma-photos'))
      return Response.json(
        JSON.parse(opts.body).paths.map((path) => ({
          path,
          error: null,
          signedURL: '/object/sign/luma-photos/' + path + '?token=temp',
        })),
      );
    if (url.includes('/storage/v1/object/')) {
      files.set(url.split('/luma-photos/')[1], {
        body: Buffer.from(opts.body),
        contentType: opts.headers['Content-Type'],
      });
      return Response.json({});
    }
    if (opts.body) row = JSON.parse(opts.body);
    return Response.json(row ? [row] : []);
  };
  const server = http
    .createServer(async (req, res) => {
      if (req.url.includes('/functions/') || req.url.includes('functions/luma')) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const response = await handler(
          new Request('https://test.invalid', { method: 'POST', body, headers: req.headers }),
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
        return;
      }
      let file = /^\/($|panel|i\/)/.test(req.url) ? '/index.html' : req.url;
      if (!/^\/[\w.-]+$/.test(file) || !fs.existsSync(root + file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.setHeader(
        'Content-Type',
        file.endsWith('.js')
          ? 'application/javascript'
          : file.endsWith('.css')
            ? 'text/css'
            : 'text/html',
      );
      let data = fs.readFileSync(root + file);
      if (file === '/index.html' && !offline)
        data = data.toString().replace('<head>', '<head><meta name="luma-cloud">');
      res.end(data);
    })
    .listen(0, '127.0.0.1');
  let browser;
  try {
    browser = await chromium.launch({
      channel: 'msedge',
      headless: true,
      // Varias páginas abiertas: Edge no debe congelar las que quedan detrás.
      args: [
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-background-timer-throttling',
      ],
    });
    const base = 'http://127.0.0.1:' + server.address().port;
    async function page() {
      const context = await browser.newContext({
        viewport: { width: 360, height: 800 },
        reducedMotion: 'reduce',
      });
      const p = await context.newPage();
      p.setDefaultTimeout(15000);
      p.on('pageerror', (e) => console.log('error', e.message.slice(0, 160)));
      const green = await p.evaluate(() => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#10bc45';
        ctx.fillRect(0, 0, 300, 150);
        return canvas.toDataURL().split(',')[1];
      });
      await p.route(/^https:/, (r) =>
        r.request().url().includes('green.jpg')
          ? r.fulfill({
              contentType: 'image/png',
              headers: { 'access-control-allow-origin': '*' },
              body: Buffer.from(green, 'base64'),
            })
          : r.request().url().includes('/object/sign/')
            ? r.fulfill({
                ...files.get(r.request().url().split('/luma-photos/')[1].split('?')[0]),
                headers: { 'access-control-allow-origin': '*' },
              })
            : r.abort(),
      );
      return p;
    }
    const p = await page();
    async function login(p, path) {
      await p.goto(base + '/panel#activar=' + auth.issue());
      await p.locator('app-panel-shell').waitFor();
      assert.equal(p.url(), base + '/panel');
      if (path !== '/panel') await p.goto(base + path);
    }
    await p.goto(base + '/panel');
    await p.getByText('Este dispositivo no está autorizado.', { exact: false }).waitFor();
    assert.equal(await p.locator('input').count(), 0);
    // Un enlace usado, pegado en la misma pestaña, no autoriza.
    await p.goto(base + '/panel#activar=' + 'x'.repeat(43));
    await p.getByText('El enlace ya se usó o venció.', { exact: false }).waitFor();
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    await login(p, '/panel/crear');
    await p.locator('#catalog').fill('Avengers Doom');
    await p.getByText('Elegir', { exact: true }).click();
    await p.locator('app-media-picker').waitFor();
    await p.getByText('Generar experiencia', { exact: true }).waitFor();
    await p.waitForTimeout(350);
    console.log('editor width', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.getByText('Guardar', { exact: true }).first().click();
    await p.getByText('Invitación guardada.',{exact:true}).waitFor();
    const inv = row.snapshot.invitations[0];
    assert.equal(inv.title, 'Avengers: Doomsday');
    assert.equal(inv.media.length, 2);
    console.log('palette', inv.theme.backgroundColor);
    assert.equal(inv.theme.backgroundColor,'#021a0a');
    const g = await page();
    await g.goto(base + '/i/' + inv.link.token);
    await g.reload();
    await g.locator('.cx-flower-stage app-sunflower-mark').click();
    await g.getByText('Revelar la película').click();
    await g.locator('.cx-poster-title').waitFor();
    await g.locator('.cx-poster-img').waitFor();
    await g.locator('.still').waitFor({ state: 'detached' });
    console.log('poster width', await g.evaluate(() => document.documentElement.scrollWidth));
    await g.getByText('Ver mi entrada', { exact: false }).click();
    await g.locator('.cx-stage .cx-cta-sun').first().click();
    await g.getByText('¡De una!', { exact: true }).click();
    await g.getByText('Enviar mi respuesta').click();
    await g.locator('[data-scene=CONFIRM]').waitFor();
    assert.equal(row.snapshot.invitations[0].status, 'CONFIRMED');
    await p.goto(base + '/panel');
    await p.getByText('Avengers: Doomsday').first().waitFor();
    await p.goto(base + '/panel/calendario');
    await p.getByText('Avengers: Doomsday', { exact: false }).first().waitFor();
    console.log('mobile flow OK, simulated providers');
    // Sesión: cookie invisible para la página, otro dispositivo, caducidad y cierre.
    assert.equal(await p.evaluate(() => document.cookie), '');
    const stored = await p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    assert.equal(stored, '[{},{}]');
    const before = row.snapshot.invitations.length;
    const other = await page();
    await login(other, '/panel/crear');
    await other.locator('input[placeholder^="Ej"], #catalog').first().waitFor();
    await other.locator('.ed-step').nth(1).click();
    auth.sessions.clear();
    await other.getByText('Guardar', { exact: true }).first().click();
    await other.getByText('Tus cambios siguen aquí', { exact: false }).waitFor();
    // Se autoriza desde otra pestaña del mismo navegador y se retoma la edición.
    const tab = await other.context().newPage();
    await tab.route(/^https:/, (r) => r.abort());
    await login(tab, '/panel');
    await tab.close();
    await other.getByRole('button', { name: 'Comprobar de nuevo' }).click();
    await other.locator('.ed-step').nth(1).waitFor();
    await other.waitForFunction(() => !document.querySelector('.sync'));
    assert.equal(row.snapshot.invitations.length, before + 1);
    // Desde Configuración se autoriza otro dispositivo y luego se revoca cada uno.
    other.on('dialog', (d) => d.accept());
    await other.goto(base + '/panel/configuracion');
    await other.getByText('este dispositivo', { exact: false }).first().waitFor();
    await other.getByRole('button', { name: 'Autorizar otro dispositivo' }).click();
    const link = await other.locator('#activation').inputValue();
    assert.ok(link.startsWith(base + '/panel#activar='));
    if (process.env.SHOT) await other.locator('app-devices').screenshot({ path: process.env.SHOT + '.devices.png' });
    assert.ok((await other.evaluate(() => document.documentElement.scrollWidth)) <= 360);
    await p.bringToFront();
    await p.goto(link);
    await p.locator('app-panel-shell').waitFor();
    assert.equal(auth.sessions.size, 2);
    await other.bringToFront();
    await other.reload();
    await other.getByRole('button', { name: 'Revocar los demás' }).click();
    await other.waitForFunction(() => document.querySelectorAll('app-devices li').length === 1);
    await p.goto(base + '/panel');
    await p.getByText('Este dispositivo no está autorizado.', { exact: false }).waitFor();
    await other.getByRole('button', { name: 'Revocar', exact: true }).click();
    await other.waitForURL(base + '/');
    await other.goto(base + '/panel');
    await other.getByText('Este dispositivo no está autorizado.', { exact: false }).waitFor();
    assert.equal(auth.sessions.size, 0);
    await other.close();
    await p.bringToFront();
    await login(p, '/panel');
    // Abrir otro enlace en un dispositivo ya autorizado no lo gasta ni duplica la sesión.
    await login(p, '/panel');
    assert.deepEqual([auth.sessions.size, auth.links.size > 0], [1, true]);
    await p.getByText('Avengers: Doomsday').first().waitFor();
    console.log('access OK: one-time link, persistence, second device, revocation without loss');
    // Fotos privadas: subida desde el editor y traslado de una invitación anterior con Base64.
    const photo = await p.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ff3300';
      ctx.fillRect(0, 0, 2400, 1200);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await p.goto(base + '/panel/crear');
    await p.locator('.ed-step').nth(2).click();
    await p
      .locator('input[type=file]')
      .first()
      .setInputFiles({ name: 'propia.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') });
    await p.locator('.media-thumb img').waitFor();
    await p.getByText('Generar experiencia', { exact: true }).waitFor();
    await p.getByText('Guardar', { exact: true }).first().click();
    await p.getByText('Invitación guardada.', { exact: true }).waitFor();
    const own = row.snapshot.invitations[0].media[0];
    assert.equal(own.dataUrl, '');
    assert.equal(own.width, 1600);
    assert.ok(files.get(own.storagePath).body.length < 100000);
    assert.equal(JSON.stringify(row).includes('data:image'), false);
    const legacy = row.snapshot.invitations[1];
    legacy.media = [
      { ...own, id: 'legacy', storagePath: undefined, dataUrl: 'data:image/png;base64,' + photo },
    ];
    row = JSON.parse(JSON.stringify(row));
    await p.goto(base + '/panel/configuracion');
    const download = p.waitForEvent('download');
    await p.getByText('Mover fotografías', { exact: true }).click();
    const backup = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
    assert.ok(backup.invitations.slice(0, 2).every((i) => i.media[0].dataUrl.startsWith('data:image')));
    await p.getByText('Fotografías en almacenamiento privado.', { exact: true }).waitFor();
    const movedPhoto = row.snapshot.invitations[1].media[0];
    assert.deepEqual(files.get(movedPhoto.storagePath).body, Buffer.from(photo, 'base64'));
    assert.equal(JSON.stringify(row).includes('data:image'), false);
    await g.goto(base + '/i/' + legacy.link.token);
    await g.locator('.cx-flower-stage app-sunflower-mark').click();
    await g.getByText('Revelar la película').click();
    await g.waitForFunction(() => document.querySelector('.cx-poster-img')?.naturalWidth === 2400);
    console.log('private photos OK: upload, migration, backup, guest');
    offline = true;
    const local = await page();
    await local.goto(base + '/panel/crear');
    await local.locator('.ed-step').nth(2).click();
    const png = await local.evaluate(() => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ff3300';
      ctx.fillRect(0, 0, 300, 150);
      return canvas.toDataURL().split(',')[1];
    });
    await local
      .locator('input[type=file]')
      .first()
      .setInputFiles({
        name: 'test.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png, 'base64'),
      });
    await local.locator('.media-thumb img').waitFor();
    await local.getByText('Generar experiencia',{exact:true}).waitFor();
    console.log(
      'own image width',
      await local.evaluate(() => document.documentElement.scrollWidth),
    );
    await local.locator('.ed-step').nth(3).click();
    assert.equal(await local.locator('input[type=color]').nth(2).inputValue(), '#240700');
    await local.locator('input[type=color]').first().fill('#eeccaa');
    await local.getByText('Guardar', { exact: true }).first().click();
    await local.waitForTimeout(250);
    await local.reload();
    const saved = await local.evaluate(
      () => JSON.parse(localStorage.getItem('luma_store_v1')).invitations[0],
    );
    assert.equal(saved.theme.primaryColor, '#eeccaa');
    assert.equal(saved.media[0].provider, 'Propia');
    console.log('upload + palette + edit + local reload OK');
    // Sin nube: panel abierto, enlace autocontenido, otro teléfono y respuesta por WhatsApp.
    for (const [first, title] of [[true, saved.title], [false, 'Tarde de Girasoles']]) {
      await local.goto(base + '/panel/invitaciones');
      const card = local.locator('.inv-card', { hasText: title }).first();
      const share = card.getByRole('link', { name: 'WhatsApp' });
      const text = new URL(await share.getAttribute('href')).searchParams.get('text');
      const link = /http:\S+/.exec(text)[0];
      console.log('link length', link.length);
      assert.ok(link.includes('#1') && link.length < 7000);
      const friend = await page();
      let calls = 0;
      friend.on('request', (r) => (calls += r.url().includes('functions/luma') ? 1 : 0));
      const messages = [];
      await friend.context().route(/^https:\/\/wa\.me/, (r) => {
        messages.push(new URL(r.request().url()).searchParams.get('text'));
        return r.fulfill({ body: 'ok' });
      });
      await friend.goto(link);
      if (first) {
        await friend.locator('.cx-flower-stage app-sunflower-mark').click();
        await friend.getByText('Revelar la película').click();
        await friend.waitForFunction(() => document.querySelector('.cx-poster-img')?.naturalWidth > 0);
        await friend.waitForTimeout(600);
        if (process.env.SHOT) await friend.screenshot({ path: process.env.SHOT + '.friend.png' });
        await friend.getByText('Ver mi entrada', { exact: false }).click();
        await friend.locator('.cx-stage .cx-cta-sun').first().click();
      }
      await friend.getByText('¡De una!', { exact: true }).click();
      const popup = friend.waitForEvent('popup');
      await friend.getByRole('button', { name: 'Responder por WhatsApp' }).click();
      await popup;
      await friend.getByText('Envía el mensaje que se abrió en WhatsApp', { exact: false }).waitFor();
      if (process.env.SHOT) await friend.screenshot({ path: process.env.SHOT + '.reply.png' });
      assert.equal(messages[0], `Mi respuesta a "${title}": ¡De una!`);
      assert.equal(calls, 0);
      await friend.goto('about:blank');
      await friend.goto(link.slice(0, -40));
      await friend.getByText('Invitación no encontrada').waitFor();
      await friend.close();
      await local.bringToFront();
      await card.getByRole('button', { name: 'Dijo que sí' }).click();
      await card.getByText('Confirmad', { exact: false }).first().waitFor();
    }
    console.log('portable links OK: no login, no server, reply by WhatsApp');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 300));
  process.exitCode = 1;
});
