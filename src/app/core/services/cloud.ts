export const cloud = !!document.querySelector('meta[name="luma-cloud"]');
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
export function api<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  return send<T>(JSON.stringify(body), 'application/json', signal);
}
/** Causas que comunica el servidor cuando falla Supabase. */
const REASONS: Record<string, string> = {
  'sin-configurar': 'Falta la dirección o la clave secreta de Supabase en Netlify.',
  url: 'La dirección de Supabase en Netlify no es la del proyecto (https://….supabase.co).',
  'clave-publica': 'Netlify tiene una clave pública de Supabase. Usa la clave secreta.',
  clave: 'Supabase rechazó la clave. Comprueba que sea la secreta del mismo proyecto.',
  permisos: 'A la clave le faltan permisos. Ejecuta supabase/luma.sql en Supabase.',
  tablas: 'La base de datos no está preparada. Ejecuta supabase/luma.sql en Supabase.',
  conexion: 'No hay conexión con el proyecto de Supabase. Revisa su dirección y que no esté pausado.',
  tiempo: 'Supabase tardó demasiado en responder. Inténtalo en un momento.',
  supabase: 'Supabase devolvió un error. Inténtalo en un momento.',
};
export async function send<T>(body: BodyInit, type: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/.netlify/functions/luma', {
    method: 'POST',
    // La sesión viaja en una cookie HttpOnly que JavaScript no puede leer.
    headers: { 'Content-Type': type },
    credentials: 'same-origin',
    body,
    signal: signal ?? AbortSignal.timeout(20000),
    redirect: 'error',
  }).catch(() => {
    throw new ApiError('Sin conexión. Revisa tu internet e inténtalo de nuevo.', 0);
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    const errors: Record<number, string> = {
      401: 'Este dispositivo no está autorizado.',
      403: 'Acceso restringido.',
      409: 'Hay cambios más recientes. Exporta una copia y recarga antes de editar.',
      410: 'El enlace ya se usó o venció. Crea uno nuevo.',
      413: 'El contenido supera el tamaño permitido.',
      415: 'Formato de imagen no admitido.',
      422: 'Hay una fotografía sin subir. Recarga e inténtalo de nuevo.',
      429: 'Límite alcanzado. Intenta más tarde.',
      503: 'Servicio sin configurar. Puedes editar manualmente.',
    };
    const { reason } = await response.json().catch(() => ({}));
    throw new ApiError(
      REASONS[reason] ||
        errors[response.status] ||
        (response.status === 404 || response.ok || response.status === 405
          ? 'Servicio o enlace no disponible. Para búsquedas locales usa npm run studio con el proveedor configurado.'
          : 'No se pudo conectar al proveedor.'),
      response.status,
    );
  }
  return response.json();
}
