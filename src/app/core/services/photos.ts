import { InvitationMedia, LumaStoreSnapshot } from '../models/luma.models';
import { send } from './cloud';

export interface StoredPhoto {
  storagePath: string;
  dataUrl: string; // URL firmada temporal
}
/** Margen bajo el tope de 2 MB del bucket. */
const MAX_BYTES = 1_800_000;
const uploads = new Map<string, Promise<StoredPhoto>>();

export const isEmbedded = (m: InvitationMedia) => /^data:/i.test(m.dataUrl ?? '');

export function mediaOf(s: Pick<LumaStoreSnapshot, 'invitations' | 'memories'>) {
  return [
    ...s.invitations.flatMap((i) => [...(i.media ?? []), ...(i.movie?.assets ?? [])]),
    ...(s.memories ?? []).flatMap((m) => m.photos ?? []),
  ];
}
export function uploadPhoto(blob: Blob): Promise<StoredPhoto> {
  return send<StoredPhoto>(blob, blob.type);
}
export function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(blob);
  });
}
async function decode(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
/** Reduce la imagen. Al recodificar también se descartan los metadatos, como la ubicación. */
export async function compressPhoto(file: Blob, maxDim: number) {
  const img = await decode(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let size = maxDim;
  let quality = 0.82;
  while (size > 200) {
    const scale = Math.min(1, size / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let blob = await encode('image/webp', quality);
    if (blob?.type !== 'image/webp') {
      // Safari no codifica WebP: JPEG con fondo blanco para las transparencias.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      blob = await encode('image/jpeg', quality);
    }
    if (!blob) break;
    if (blob.size <= MAX_BYTES) return { blob, width: canvas.width, height: canvas.height };
    if (quality > 0.6) quality -= 0.12;
    else size *= 0.75;
  }
  throw Error('Imagen no disponible');
}
function storeEmbedded(dataUrl: string): Promise<StoredPhoto> {
  let pending = uploads.get(dataUrl);
  if (!pending) {
    pending = (async () => {
      let blob = await (await fetch(dataUrl)).blob();
      // La foto original se conserva intacta salvo que el bucket no la admita.
      if (blob.size > MAX_BYTES || !/^image\/(jpeg|png|webp)$/.test(blob.type))
        blob = (await compressPhoto(blob, 1600)).blob;
      return uploadPhoto(blob);
    })();
    uploads.set(dataUrl, pending);
    pending.catch(() => uploads.delete(dataUrl));
  }
  return pending;
}
/** Sube las fotos incrustadas. Si una falla no se guarda nada y se puede reintentar. */
export async function moveEmbedded(snapshot: LumaStoreSnapshot) {
  const moved = new Map<string, StoredPhoto>();
  const pending = [...new Set(mediaOf(snapshot).filter(isEmbedded).map((m) => m.dataUrl))];
  const worker = async () => {
    for (let next = pending.shift(); next; next = pending.shift())
      moved.set(next, await storeEmbedded(next));
  };
  await Promise.all([worker(), worker(), worker()]);
  return moved;
}
export function applyMoved(snapshot: LumaStoreSnapshot, moved: Map<string, StoredPhoto>) {
  const next = structuredClone(snapshot);
  for (const m of mediaOf(next)) Object.assign(m, moved.get(m.dataUrl));
  return next;
}
/** Incluye las fotos privadas en un respaldo portátil. Devuelve cuántas faltan. */
export async function embedPhotos(snapshot: LumaStoreSnapshot): Promise<number> {
  const pending = mediaOf(snapshot).filter((m) => m.storagePath && !isEmbedded(m));
  let missing = 0;
  const worker = async () => {
    for (let m = pending.shift(); m; m = pending.shift()) {
      try {
        if (!m.dataUrl) throw Error();
        const response = await fetch(m.dataUrl, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw Error();
        m.dataUrl = await toDataUrl(await response.blob());
      } catch {
        m.dataUrl = '';
        missing++;
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return missing;
}
