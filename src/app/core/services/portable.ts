// La invitación viaja dentro del enlace, después de #: no pasa por ningún servidor ni necesita claves.
import { Invitation, InvitationMedia } from '../models/luma.models';

// El orden forma parte del formato. Para ampliarlo, agrega campos solo al final.
const PLAN = ['title', 'category', 'templateId', 'recipientName', 'organizerName', 'peopleCount', 'eventDate', 'startTime', 'endTime', 'timezone', 'venueName', 'address', 'mapUrl', 'description', 'recommendations', 'place'];
const COPY = ['openingLine1', 'openingLine2Override', 'openingCta', 'revealHeadline', 'subtitle', 'ticketNotes', 'questionHeadline', 'confirmHeadline', 'confirmSublineOverride'];
const THEME = ['primaryColor', 'secondaryColor', 'backgroundColor', 'surfaceColor', 'textColor', 'buttonColor', 'buttonTextColor', 'accentColor', 'displayFont', 'bodyFont', 'motionIntensity', 'particleDensity', 'buttonStyle', 'illustrationStyle', 'ticketStyle', 'backgroundStyle', 'profile', 'mutedTextColor', 'glowColor', 'gradientColors', 'shadowColor', 'particleColor'];
const MOVIE = ['id', 'title', 'original', 'release', 'genres', 'runtime', 'overview', 'rating', 'trailer'];
const MEDIA = ['dataUrl', 'alt', 'isPrimary', 'focalX', 'focalY', 'kind', 'background', 'provider', 'attribution', 'width', 'height'];
const VERSION = '1';
const MAX_LINK = 60_000;
const MAX_JSON = 200_000;
/** Las fotos propias se reducen para que el enlace quepa en un mensaje. */
const PHOTO_BYTES = 3_600;
const MAX_MEDIA = 8;

const pick = (source: object, keys: string[]) =>
  keys.map((key) => (source as Record<string, unknown>)[key] ?? 0);
const unpick = (values: unknown, keys: string[]) => {
  if (!Array.isArray(values)) throw Error('Enlace incompleto');
  return Object.fromEntries(keys.map((key, i) => [key, values[i]]).filter(([, value]) => value !== 0 && value != null));
};

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream, limit = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const parts: BlobPart[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
    if ((size += value.length) > limit) throw Error('Enlace demasiado grande');
    parts.push(value);
  }
}
/** Miniatura de una foto propia, o null si no se puede leer. */
async function thumbnail(dataUrl: string): Promise<{ url: string; width: number; height: number } | null> {
  try {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    for (let side = 360; side >= 90; side *= 0.8) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.6, 0.4, 0.25]) {
        let url = canvas.toDataURL('image/webp', quality);
        if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', quality);
        if (url.length * 0.75 <= PHOTO_BYTES) return { url, width: image.width, height: image.height };
      }
    }
  } catch {
    /* La invitación usa su composición original. */
  }
  return null;
}
async function portableMedia(media: InvitationMedia[]) {
  const remote = media.filter((m) => /^https:\/\//i.test(m.dataUrl));
  const own = media.filter((m) => /^data:image\//i.test(m.dataUrl));
  const chosen = own.find((m) => m.isPrimary) ?? own[0];
  const small = chosen && (await thumbnail(chosen.dataUrl));
  const list = small ? [{ ...chosen, dataUrl: small.url }, ...remote] : remote;
  return list.slice(0, MAX_MEDIA).map((m) => pick(m, MEDIA));
}
export async function encodeInvitation(inv: Invitation): Promise<string> {
  const movie = inv.movie && { ...inv.movie, overview: inv.movie.overview?.slice(0, 400) };
  const json = JSON.stringify([
    pick(inv, PLAN),
    pick(inv.copy, COPY),
    pick(inv.theme, THEME),
    await portableMedia(inv.media),
    movie ? pick(movie, MOVIE) : 0,
    inv.link.expiresAt ?? 0,
  ]);
  const bytes = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return VERSION + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
/** Reconstruye la invitación. El contenido del enlace no es de confianza: Angular lo muestra como texto. */
export async function decodeInvitation(code: string, token: string): Promise<Invitation> {
  if (!/^1[\w-]+$/.test(code) || code.length > MAX_LINK) throw Error('Enlace incompleto');
  const binary = atob(code.slice(1).replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const text = new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON));
  const [plan, copy, theme, media, movie, expiresAt] = JSON.parse(text);
  const texts = { recipientName: '', organizerName: '', startTime: '', endTime: '', venueName: '', address: '', mapUrl: '', description: '', recommendations: '' };
  return {
    ...texts,
    ...unpick(plan, PLAN),
    id: 'enlace_' + token,
    copy: { subtitle: '', ticketNotes: '', ...unpick(copy, COPY) },
    theme: { particleDensity: 0, ...unpick(theme, THEME) },
    media: (Array.isArray(media) ? media : [])
      .slice(0, MAX_MEDIA)
      .map((m, order) => ({ alt: '', isPrimary: false, focalX: 0, focalY: 0, ...unpick(m, MEDIA), id: 'foto' + order, order }))
      .filter((m) => /^(https:\/\/|data:image\/(webp|jpeg);)/i.test((m as { dataUrl?: string }).dataUrl ?? '')),
    movie: movie ? { genres: [], overview: '', ...unpick(movie, MOVIE), assets: [] } : undefined,
    link: { token, active: true, expiresAt: expiresAt || null, createdAt: '' },
    status: 'SHARED',
    responses: [],
    history: [],
    createdAt: '',
    updatedAt: '',
  } as unknown as Invitation;
}
