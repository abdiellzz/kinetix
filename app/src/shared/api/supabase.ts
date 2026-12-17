import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export const sb = createClient<Database>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY);

export type Tabla<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];

// Desenvuelve la respuesta de Supabase: lanza el error para que TanStack Query lo muestre.
export function ok<R extends { data: unknown; error: { message: string; code?: string } | null }>(r: R): NonNullable<R['data']> {
  if (r.error) throw new Error(r.error.code ? `${r.error.message} (${r.error.code})` : r.error.message);
  if (r.data == null) throw new Error('Supabase no devolvió datos');
  return r.data as NonNullable<R['data']>;
}

export type JsonDoc = NonNullable<import('./database.types').Json>;
export type CambioDe<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update'];

// Para escrituras que no devuelven filas.
export function hecho(r: { error: { message: string } | null }): void {
  if (r.error) throw new Error(r.error.message);
}
