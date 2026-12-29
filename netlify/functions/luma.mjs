import { CLEAR_COOKIE, hasSession, login, logout, sameOrigin } from '../auth.mjs';
import { catalog } from '../catalog.mjs';
import { dehydrate, hydrate, mediaOf, upload, GUEST_TTL, OWNER_TTL } from '../photos.mjs';
const reply = (data, status = 200, headers) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
const fail = (status) => reply({}, status);
export default async function handler(req, context) {
  const type = req.headers.get('content-type') ?? '';
  const photo = type.startsWith('image/');
  if (req.method !== 'POST' || (!photo && !type.startsWith('application/json'))) return fail(405);
  try {
    const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
    const body = photo ? { action: 'photo' } : await req.json();
    const { action, token } = body;
    const guest = action === 'open' || action === 'respond';
    if (!guest) {
      if (!sameOrigin(req)) return fail(403);
      if (!url || !key) return fail(503);
      if (action === 'login')
        return reply({ ok: true }, 200, { 'Set-Cookie': await login(req, context, body.password) });
      if (action === 'logout') {
        await logout(req, body.everywhere === true);
        return reply({ ok: true }, 200, { 'Set-Cookie': CLEAR_COOKIE });
      }
      if (!(await hasSession(req))) return fail(401);
      if (['search', 'movie', 'places'].includes(action)) return await catalog(body, reply);
    } else if (typeof token !== 'string' || !/^[\w-]{24,100}$/.test(token)) return fail(404);
    if (!url || !key) return fail(503);
    if (photo) return await upload(req, reply);
    async function db(method = 'GET', revision, snapshot) {
      const response = await fetch(
        url +
          '/rest/v1/luma_state' +
          (method === 'POST' ? '' : '?id=eq.1' + (revision ? '&revision=eq.' + revision : '')),
        {
          method,
          headers: {
            apikey: key,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: snapshot ? JSON.stringify({ id: 1, revision: revision + 1, snapshot }) : undefined,
          signal: AbortSignal.timeout(9000),
        },
      );
      if (response.status === 409) return null;
      if (!response.ok) throw Error();
      return (await response.json())[0];
    }
    if (action === 'save') {
      const { revision, snapshot } = body;
      if (!Number.isSafeInteger(revision) || !Array.isArray(snapshot?.invitations))
        return fail(400);
      // Las fotos viven en Storage. El tope solo mide textos y referencias.
      if (!dehydrate(snapshot)) return fail(422);
      delete snapshot.settings?.creatorPasscode;
      if (Buffer.byteLength(JSON.stringify(snapshot)) > 3500000) return fail(413);
      const tokens = snapshot.invitations.map((i) => i.link.token);
      if (
        new Set(tokens).size !== tokens.length ||
        tokens.some((t) => typeof t !== 'string' || !/^[a-zA-Z0-9_-]{24,100}$/.test(t))
      )
        return fail(400);
      const row = await db(revision ? 'PATCH' : 'POST', revision, snapshot);
      return row ? reply({ revision: row.revision }) : fail(409);
    }
    const row = await db();
    if (action === 'load') {
      if (row) await hydrate(mediaOf(row.snapshot), OWNER_TTL);
      delete row?.snapshot.settings?.creatorPasscode;
      return reply(row || { revision: 0 });
    }
    const inv = row?.snapshot.invitations.find((i) => i.link.token === token);
    if (
      !guest ||
      !inv ||
      !inv.link.active ||
      inv.link.revokedAt ||
      (inv.link.expiresAt && !(Date.parse(inv.link.expiresAt) > Date.now()))
    )
      return fail(404);
    if (action === 'open') {
      const { history, responses, ...plan } = inv;
      const media = plan.media ?? [];
      // La URL de la foto nunca dura más que el propio enlace.
      const left = inv.link.expiresAt
        ? Math.ceil((Date.parse(inv.link.expiresAt) - Date.now()) / 1000)
        : GUEST_TTL;
      await hydrate(media, Math.max(1, Math.min(GUEST_TTL, left)));
      return reply({
        ...plan,
        media: media.map(({ storagePath, ...m }) => m),
        movie: plan.movie ? { ...plan.movie, assets: [] } : undefined,
        history: [],
        responses: [],
      });
    }
    const { choice, idempotencyKey, proposedTime, proposedDate, comment, responderName } = body;
    const statuses = {
      ACCEPT: 'CONFIRMED',
      DECLINE: 'DECLINED',
      CHANGE_TIME: 'CHANGE_REQUESTED',
      CHANGE_DAY: 'CHANGE_REQUESTED',
    };
    if (
      typeof choice !== 'string' ||
      !Object.hasOwn(statuses, choice) ||
      !idempotencyKey ||
      [idempotencyKey, proposedTime, proposedDate, comment, responderName].some(
        (x) => x != null && (typeof x !== 'string' || x.length > 600),
      )
    )
      return fail(400);
    if (inv.responses.some((r) => r.idempotencyKey === idempotencyKey))
      return reply({ ok: true, duplicate: true });
    if (inv.responses.length >= 100) return fail(429);
    inv.status = statuses[choice];
    inv.updatedAt = new Date().toISOString();
    inv.responses.unshift({
      id: crypto.randomUUID(),
      invitationId: inv.id,
      idempotencyKey,
      choice,
      proposedTime,
      proposedDate,
      comment,
      responderName,
      respondedAt: inv.updatedAt,
    });
    return (await db('PATCH', row.revision, row.snapshot)) ? reply({ ok: true }) : fail(409);
  } catch (e) {
    return fail(e.status || 502);
  }
}
