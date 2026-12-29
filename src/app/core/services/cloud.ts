export const cloud = !!document.querySelector('meta[name="luma-cloud"]');
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
export function api<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  return send<T>(JSON.stringify(body), 'application/json', signal);
}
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
      401: 'Tu sesión terminó. Vuelve a entrar.',
      403: 'Acceso restringido.',
      409: 'Hay cambios más recientes. Exporta una copia y recarga antes de editar.',
      413: 'El contenido supera el tamaño permitido.',
      415: 'Formato de imagen no admitido.',
      422: 'Hay una fotografía sin subir. Recarga e inténtalo de nuevo.',
      429: 'Límite alcanzado. Intenta más tarde.',
      503: 'Servicio sin configurar. Puedes editar manualmente.',
    };
    throw new ApiError(
      errors[response.status] ||
        (response.status === 404 || response.ok || response.status === 405
          ? 'Servicio o enlace no disponible. Para búsquedas locales usa npm run studio con el proveedor configurado.'
          : 'No se pudo conectar al proveedor.'),
      response.status,
    );
  }
  return response.json();
}
