// Persistencia de rutinas a través de la RPC transaccional guardar_rutina (1 llamada por guardado).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Json } from '../../shared/api/database.types';
import { hecho, ok, sb } from '../../shared/api/supabase';
import { num } from '../../shared/lib/formato';
import type { Rutina } from '../../dominio/rutinas';
import { serializarRutinaParaRpc } from '../../dominio/rutinas';
import type { TipoSerie } from '../../dominio/progresion';

export function useGuardarRutinaCompleta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: Rutina): Promise<string> => {
      const payload = serializarRutinaParaRpc(r);
      const id = ok(await sb.rpc('guardar_rutina', { p_rutina: payload as unknown as Json }));
      return id;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['plan'] });
    },
  });
}

export function useEliminarRutina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await sb.auth.getUser();
      let q = sb.from('sesiones_plan').delete().eq('id', id);
      if (data.user?.id) q = q.eq('user_id', data.user.id);
      hecho(await q);
      return id;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['plan'] });
      await qc.invalidateQueries({ queryKey: ['historial'] });
    },
  });
}

export type EntrenoResumidoParaRutina = {
  id: string;
  titulo: string;
  fecha: string;
  sesion_id: string | null;
  iniciado_at: string;
  series: { ejercicio_id: string; item_id: string | null; orden: number; carga: number | null; reps: number; tipo: TipoSerie }[];
};

// Últimos entrenos terminados que tengan al menos una serie, con sus series en orden para «Guardar como rutina».
export function useEntrenosParaRutina(enabled = true) {
  return useQuery({
    queryKey: ['entrenos-para-rutina'],
    enabled,
    queryFn: async (): Promise<EntrenoResumidoParaRutina[]> => {
      const { data: uData } = await sb.auth.getUser();
      const uid = uData.user?.id;
      let qEnt = sb.from('entrenos')
        .select('id, titulo, fecha, sesion_id, iniciado_at')
        .not('terminado_at', 'is', null);
      if (uid) qEnt = qEnt.eq('user_id', uid);
      const ents = ok(await qEnt
        .order('fecha', { ascending: false })
        .order('iniciado_at', { ascending: false })
        .limit(20));
      if (!ents.length) return [];
      const ids = ents.map(e => e.id);
      const ser = ok(await sb.from('series')
        .select('entreno_id, ejercicio_id, item_id, orden, carga, reps, tipo')
        .in('entreno_id', ids)
        .order('orden'));
      const porEntreno = new Map<string, EntrenoResumidoParaRutina['series']>();
      for (const s of ser) {
        const l = porEntreno.get(s.entreno_id) ?? [];
        l.push({
          ejercicio_id: s.ejercicio_id,
          item_id: s.item_id,
          orden: s.orden,
          carga: num(s.carga),
          reps: s.reps,
          tipo: (['calentamiento', 'normal', 'fallo', 'descenso'].includes(s.tipo) ? s.tipo : 'normal') as TipoSerie,
        });
        porEntreno.set(s.entreno_id, l);
      }
      return ents
        .map(e => ({
          id: e.id, titulo: e.titulo, fecha: e.fecha, sesion_id: e.sesion_id, iniciado_at: e.iniciado_at,
          series: porEntreno.get(e.id) ?? [],
        }))
        .filter(e => e.series.length > 0);
    },
  });
}

// Series de un entreno concreto (para cargar «Guardar este entreno como rutina» por URL).
export function useSeriesDeEntreno(entrenoId: string | null) {
  return useQuery({
    queryKey: ['series-de-entreno', entrenoId],
    enabled: !!entrenoId,
    queryFn: async () => {
      const { data } = await sb.auth.getUser();
      let q = sb.from('series')
        .select('ejercicio_id, item_id, orden, carga, reps, tipo')
        .eq('entreno_id', entrenoId!);
      if (data.user?.id) q = q.eq('user_id', data.user.id);
      const ser = ok(await q.order('orden'));
      return ser.map(s => ({
        ejercicio_id: s.ejercicio_id,
        item_id: s.item_id,
        orden: s.orden,
        carga: num(s.carga),
        reps: s.reps,
        tipo: (['calentamiento', 'normal', 'fallo', 'descenso'].includes(s.tipo) ? s.tipo : 'normal') as TipoSerie,
      }));
    },
  });
}

// Cambios rápidos (favorita/archivar) con 1 UPDATE sin tocar líneas ni regenerar linea_id.
export function useActualizarCamposRutina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, campos }: { id: string; campos: { favorita?: boolean; archivada?: boolean } }) => {
      hecho(await sb.from('sesiones_plan').update(campos).eq('id', id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}
