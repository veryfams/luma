import { LumaStoreSnapshot, PersistenceMode } from '../models/luma.models';

export interface PersistenceResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface PersistenceAdapter {
  readonly mode: PersistenceMode;
  readonly modeLabel: string;
  readonly crossDeviceSupported: boolean;
  load(): PersistenceResult<LumaStoreSnapshot | null>;
  save(snapshot: LumaStoreSnapshot): PersistenceResult<void>;
  clear(): void;
}

const STORAGE_KEY = 'luma_store_v1';

/**
 * Adaptador local para desarrollo y demostración en un solo navegador.
 * IMPORTANTE: no sirve por sí solo para compartir una invitación entre
 * distintos teléfonos por internet. Para uso real multi-dispositivo,
 * configura Supabase (ver supabase/schema.sql y README.md).
 */
export class LocalDemoPersistenceAdapter implements PersistenceAdapter {
  readonly mode: PersistenceMode = 'LOCAL_DEMO';
  readonly modeLabel = 'Modo demo local (solo este navegador)';
  readonly crossDeviceSupported = false;

  load(): PersistenceResult<LumaStoreSnapshot | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ok: true, data: null };
      const parsed = JSON.parse(raw) as LumaStoreSnapshot;
      if (!parsed || !Array.isArray(parsed.invitations)) {
        return { ok: false, error: 'Formato local no válido.' };
      }
      return { ok: true, data: parsed };
    } catch {
      return { ok: false, error: 'No se pudo leer el almacenamiento local.' };
    }
  }

  save(snapshot: LumaStoreSnapshot): PersistenceResult<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'No se pudo guardar en este navegador (posible límite de espacio por imágenes grandes).',
      };
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * Verifica si hay credenciales de Supabase configuradas para informar el estado
 * de preparación de persistencia remota sin inventar una conexión inexistente.
 */
export function hasSupabaseConfig(url?: string, anonKey?: string): boolean {
  return Boolean(url?.trim() && anonKey?.trim() && url.startsWith('https://'));
}
