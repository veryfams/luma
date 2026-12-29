import { Invitation, InvitationTheme } from '../models/luma.models';
export const profiles = ['Acción', 'Ciencia ficción', 'Terror', 'Comedia', 'Animación', 'Drama'];
type RGB = number[];
const hex = (c: RGB) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const mix = (c: RGB, target: number, k: number) => c.map((v) => v * (1 - k) + target * k);
export function luminance(rgb: RGB) {
  return rgb.reduce((sum, x, i) => {
    const v = x / 255;
    return (
      sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
export function palette(pixels: Uint8ClampedArray) {
  const bins = new Map<number, { color: RGB; count: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 160) continue;
    const color = Array.from(pixels.slice(i, i + 3));
    const key = color.reduce((n, x) => n * 8 + (x >> 5), 0);
    const bin = bins.get(key) ?? { color, count: 0 };
    bin.count++;
    bins.set(key, bin);
  }
  const ranked = [...bins.values()].sort((a, b) => b.count - a.count);
  const score = ({ color, count }: (typeof ranked)[number]) =>
    Math.sqrt(count) * (Math.max(...color) - Math.min(...color));
  return [
    ranked[0]?.color,
    ...ranked.sort((a, b) => score(b) - score(a)).map((b) => b.color),
  ].filter((c, i, a) => c && a.indexOf(c) === i);
}
async function sample(src: string) {
  const response=await fetch(src,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4000)})
  if(!response.ok)throw Error('Imagen no disponible')
  const img=await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas');
  const ratio = img.width / img.height;
  canvas.width = Math.max(1, Math.round(48 * Math.min(1, ratio)));
  canvas.height = Math.max(1, Math.round(48 * Math.min(1, 1 / ratio)));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close()
  return palette(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
}
export async function generateTheme(
  d: Invitation,
  variant = 0,
  hybrid = false,
): Promise<InvitationTheme> {
  const profile = d.theme.profile || d.movie?.genres.find((g) => profiles.includes(g)) || 'Acción';
  const doom = /doom/i.test(d.title + ' ' + (d.movie?.original || ''));
  const fallback = [
    [12, 141, 98],
    [70, 123, 245],
    [155, 35, 49],
    [255, 145, 34],
    [168, 82, 230],
    [145, 107, 78],
  ][profiles.indexOf(profile)] || [24, 168, 145];
  const chosen = d.media.find((x) => x.isPrimary) || d.media[0];
  const src = chosen?.dataUrl;
  const colors = src
    ? await Promise.race([
        sample(src).catch(() => []),
        new Promise<RGB[]>((resolve) => setTimeout(() => resolve([]), 4500)),
      ])
    : [];
  const base =
    colors[variant % colors.length] || (variant % 2 ? fallback.slice().reverse() : fallback);
  const tone = colors[(1 + variant) % colors.length] || base;
  const bg = hex(mix(base, 0, variant % 2 ? 0.78 : 0.86));
  const light = (c: RGB) => hex(mix(c, 255, 0.68));
  const accent = hybrid || doom ? '#ffd43b' : light(tone);
  const glow = hex(mix(tone, 255, 0.25));
  return {
    ...d.theme,
    profile,
    primaryColor: hybrid ? '#ffd43b' : doom && !variant ? '#cededb' : light(base),
    secondaryColor: hybrid ? '#25d5c4' : glow,
    accentColor: accent,
    backgroundColor: bg,
    surfaceColor: '#fffdf3',
    textColor: '#ffffff',
    mutedTextColor: '#d8e3e1',
    buttonColor: accent,
    buttonTextColor: '#0b211b',
    glowColor: glow,
    gradientColors: [bg, glow],
    particleColor: accent,
    shadowColor: '#00000099',
  };
}
