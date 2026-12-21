// Memoria del coach: lo que vale entre conversaciones. Se ve y se edita en Plan → Memoria.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../shared/api/supabase';

export type Recuerdo = { id: string; texto: string; hasta: string | null; origen: string; created_at: string };

export const useMemoria = () => useQuery({
  queryKey: ['memoria'],
  queryFn: async (): Promise<Recuerdo[]> => ok(await sb.from('memoria').select('id, texto, hasta, origen, created_at').order('created_at', { ascending: false })),
});

export async function recordar(texto: string, hasta: string | null, origen: 'coach' | 'manual') {
  hecho(await sb.from('memoria').insert({ texto: texto.trim(), hasta, origen }));
}

export async function olvidar(id: string) {
  hecho(await sb.from('memoria').delete().eq('id', id));
}

export function useEditarMemoria() {
  const qc = useQueryClient();
  const listo = () => qc.invalidateQueries({ queryKey: ['memoria'] });
  return {
    agregar: useMutation({ mutationFn: ({ texto, hasta }: { texto: string; hasta: string | null }) => recordar(texto, hasta, 'manual'), onSuccess: listo }),
    borrar: useMutation({ mutationFn: olvidar, onSuccess: listo }),
  };
}
