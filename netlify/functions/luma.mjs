import {
  CLEAR_COOKIE,
  activate,
  createLink,
  currentSession,
  listDevices,
  renew,
  revoke,
  sameOrigin,
} from '../auth.mjs';
import { catalog } from '../catalog.mjs';
import { dehydrate, hydrate, mediaOf, upload, GUEST_TTL, OWNER_TTL } from '../photos.mjs';
import { rest } from '../supabase.mjs';
const reply = (data, status = 200, headers) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
const fail = (status) => reply({}, status);
export default async function handler(req) {
  const type = req.headers.get('content-type') ?? '';
  const photo = type.startsWith('image/');
  if (req.method !== 'POST' || (!photo && !type.startsWith('application/json'))) return fail(405);
  let guest = false;
  try {
    const body = photo ? { action: 'photo' } : await req.json();
    const { action, token } = body;
    let session;
    guest = action === 'open' || action === 'respond';
    if (!guest) {
      if (!sameOrigin(req)) return fail(403);
      // El catálogo no contiene datos privados: el panel lo usa sin sesión.
      if (['search', 'movie', 'places'].includes(action)) return await catalog(body, reply);
      if (action === 'activate')
        return reply({ ok: true }, 200, { 'Set-Cookie': await activate(req, body.link) });
      session = await currentSession(req);
      if (!session) return fail(401);
      if (action === 'link') return reply(await createLink());
      if (action === 'devices') return reply(await listDevices(session));
      if (action === 'revoke') {
        await revoke(session, body.id);
        const own = body.id === session.id;
        return reply({ ok: true }, 200, own ? { 'Set-Cookie': CLEAR_COOKIE } : undefined);
      }
    } else if (typeof token !== 'string' || !/^[\w-]{24,100}$/.test(token)) return fail(404);
    if (photo) return await upload(req, reply);
    async function db(method = 'GET', revision, snapshot) {
      const query = method === 'POST' ? '' : '?id=eq.1' + (revision ? '&revision=eq.' + revision : '');
      const rows = await rest('luma_state' + query, {
        method,
        accept: [409],
        prefer: 'return=representation',
        body: snapshot && { id: 1, revision: revision + 1, snapshot },
      });
      return rows?.[0];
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
    if (!guest && action !== 'load') return fail(404);
    const row = await db();
    if (action === 'load') {
      if (row) await hydrate(mediaOf(row.snapshot), OWNER_TTL);
      delete row?.snapshot.settings?.creatorPasscode;
      return reply(row || { revision: 0 }, 200, await renew(session));
    }
    const inv = row?.snapshot.invitations.find((i) => i.link.token === token);
    if (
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
    // El motivo orienta al administrador. Al invitado no se le muestra.
    return reply(!guest && e.reason ? { reason: e.reason } : {}, e.status || 502);
  }
}
