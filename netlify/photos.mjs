// Fotografías privadas en Supabase Storage. Solo se ejecuta en el servidor.
import { createHash } from 'node:crypto';
export const BUCKET = 'luma-photos';
export const MAX_PHOTO = 2_000_000;
export const GUEST_TTL = 60 * 60;
export const OWNER_TTL = 8 * 60 * 60;
const PATH = /^photos\/[0-9a-f]{64}\.(jpg|png|webp)$/;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Decide el tipo por el contenido real, no por lo que declara el navegador. */
function sniff(bytes) {
  const hex = bytes.subarray(0, 8).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex === '89504e470d0a1a0a') return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP')
    return 'webp';
  return null;
}
function storage(path, init) {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  return fetch(url + '/storage/v1' + path, {
    method: 'POST',
    ...init,
    headers: { apikey: key, ...init.headers },
    signal: AbortSignal.timeout(9000),
  });
}
/** Todas las imágenes que puede contener la instantánea del creador. */
export function mediaOf(snapshot) {
  return [
    ...(snapshot.invitations ?? []).flatMap((i) => [
      ...(i.media ?? []),
      ...(i.movie?.assets ?? []),
    ]),
    ...(snapshot.memories ?? []).flatMap((m) => m.photos ?? []),
  ];
}
/**
 * Deja en el documento solo la referencia: ni Base64 ni URLs firmadas.
 * Devuelve false si queda contenido incrustado o una ruta ajena.
 */
export function dehydrate(snapshot) {
  for (const m of mediaOf(snapshot)) {
    if (m.storagePath != null) {
      if (typeof m.storagePath !== 'string' || !PATH.test(m.storagePath)) return false;
      m.dataUrl = '';
    } else if (m.dataUrl && !/^https:\/\//i.test(m.dataUrl)) return false;
  }
  return true;
}
/** Agrega URLs firmadas temporales. Una foto que falla queda vacía, sin bloquear el plan. */
export async function hydrate(media, ttl) {
  const stored = media.filter((m) => PATH.test(m.storagePath ?? ''));
  const paths = [...new Set(stored.map((m) => m.storagePath))];
  const urls = new Map();
  for (let i = 0; i < paths.length; i += 500) {
    try {
      const response = await storage('/object/sign/' + BUCKET, {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresIn: ttl, paths: paths.slice(i, i + 500) }),
      });
      if (!response.ok) throw Error();
      for (const x of await response.json())
        if (x.signedURL && !x.error)
          urls.set(x.path, process.env.SUPABASE_URL + '/storage/v1' + x.signedURL);
    } catch {
      console.error('LUMA: no se pudieron firmar fotografías');
    }
  }
  for (const m of stored) m.dataUrl = urls.get(m.storagePath) ?? '';
}
/** La ruta deriva del contenido, así que reintentar o reimportar no duplica archivos. */
export async function upload(req, reply) {
  if (Number(req.headers.get('content-length')) > MAX_PHOTO) return reply({}, 413);
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > MAX_PHOTO) return reply({}, 413);
  const type = sniff(bytes);
  if (!type) return reply({}, 415);
  const storagePath = 'photos/' + createHash('sha256').update(bytes).digest('hex') + '.' + type;
  const response = await storage('/object/' + BUCKET + '/' + storagePath, {
    headers: {
      'Content-Type': MIME[type],
      'x-upsert': 'true',
      'cache-control': 'private, max-age=3600',
    },
    body: bytes,
  });
  if (!response.ok) return reply({}, 502);
  const photo = { storagePath, dataUrl: '' };
  await hydrate([photo], OWNER_TTL);
  return photo.dataUrl ? reply(photo) : reply({}, 502);
}
