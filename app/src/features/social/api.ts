// Social estilo Hevy: feed de entrenos (Siguiendo / Descubrir), seguir, me gusta y comentarios.
// Las políticas de 0007_social.sql ya filtran: el feed solo ve entrenos terminados
// que son públicos o de la gente que sigo (más los míos).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../../shared/api/supabase';

export type Modo = 'siguiendo' | 'descubrir';
export type PerfilSocial = { user_id: string; usuario: string; nombre: string; bio: string | null; publico: boolean };
export type PersonaSocial = Pick<PerfilSocial, 'user_id' | 'usuario' | 'nombre' | 'bio'>;
export type Post = {
  id: string;
  titulo: string;
  fecha: string;
  iniciadoAt: string;
  minutos: number | null;
  ejercicios: string[] | null;
  user_id: string;
  usuario: string;
  nombre: string;
  esMio: boolean;
  seguido: boolean;
  likes: number;
  liked: boolean;
  comentarios: number;
  publico: boolean;
  nota: string | null;
  racha: number;
  series: { ejercicioId: string; sets: { carga: number | null; reps: number; pr: boolean }[] }[];
};

const CAMPOS = 'id, titulo, fecha, iniciado_at, terminado_at, user_id, ejercicios, publico, nota';

// Compatibilidad durante el despliegue escalonado. Solo PGRST202 indica una
// función ausente. Un error de permisos o de red debe llegar al usuario.
async function seriesFeed(ids: string[]) {
  const r = await sb.rpc('obtener_series_feed', { p_entreno_ids: ids });
  if (r.error?.code !== 'PGRST202') return r;
  return sb.from('series').select('entreno_id, ejercicio_id, orden, carga, reps')
    .in('entreno_id', ids).neq('tipo', 'calentamiento').order('orden');
}

async function filasFeed() {
  const r = await sb.rpc('cargar_feed_entrenos');
  if (r.error?.code !== 'PGRST202') return ok(r);
  const filas = ok(await sb.from('entrenos').select(CAMPOS)
    .eq('publico', true).not('terminado_at', 'is', null)
    .lte('fecha', new Date(Date.now() + 86_400_000).toISOString().slice(0, 10))
    .lte('iniciado_at', new Date(Date.now() + 300_000).toISOString())
    .order('fecha', { ascending: false }).order('iniciado_at', { ascending: false }).limit(40));
  const autores = new Map<string, number>();
  return filas.filter(f => {
    const cantidad = (autores.get(f.user_id) ?? 0) + 1;
    autores.set(f.user_id, cantidad);
    return cantidad <= 5 && f.titulo.length <= 80 && (f.nota?.length ?? 0) <= 280
      && (f.ejercicios?.length ?? 0) <= 30;
  });
}

async function uid(): Promise<string> {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Sin sesión.');
  return user.id;
}

// Duración del entreno en minutos (null si todavía no terminó).
export const duracionMin = (iniciado: string, terminado: string | null): number | null =>
  terminado ? Math.max(1, Math.round((Date.parse(terminado) - Date.parse(iniciado)) / 60000)) : null;

function rachaActual(fechas: string[]): number {
  const dias = [...new Set(fechas)].sort((a, b) => b.localeCompare(a));
  if (!dias.length) return 0;
  let racha = 1;
  for (let i = 1; i < dias.length; i++) {
    const anterior = dias[i - 1]; const actual = dias[i];
    if (!anterior || !actual || Date.parse(`${anterior}T12:00:00Z`) - Date.parse(`${actual}T12:00:00Z`) !== 86_400_000) break;
    racha++;
  }
  return racha;
}

// El perfil propio se crea en la primera visita al feed (usuario único derivado del correo).
export function usePerfil() {
  return useQuery({
    queryKey: ['perfil'],
    staleTime: Infinity,
    queryFn: async () => {
      const id = await uid();
      const propios = ok(await sb.from('perfiles').select('user_id, usuario, nombre, bio, publico').eq('user_id', id));
      const propio = propios[0];
      if (propio) return propio;
      const { data } = await sb.auth.getSession();
      const correo = data.session?.user.email ?? '';
      const local = correo.split('@')[0] ?? '';
      const base = local.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 16) || 'atleta';
      const nombre = local || 'Atleta';
      let ultimo: unknown = null;
      for (const suf of ['', '2', '3', '4', '5']) {
        try {
          hecho(await sb.from('perfiles').insert({ usuario: base + suf, nombre }));
          return { user_id: id, usuario: base + suf, nombre, bio: null, publico: true };
        } catch (e) {
          ultimo = e;
          if (!/duplicate|unique/i.test(String(e))) throw e;
          // Pudo ganar una carrera la misma consulta: si ya existe el nuestro, sirve.
          const otra = ok(await sb.from('perfiles').select('user_id, usuario, nombre, bio, publico').eq('user_id', id));
          if (otra[0]) return otra[0];
        }
      }
      throw ultimo instanceof Error ? ultimo : new Error('No se pudo crear tu perfil.');
    },
  });
}

export function usePersonas(enabled = true) {
  return useQuery({
    queryKey: ['social-people'],
    enabled,
    queryFn: async (): Promise<PersonaSocial[]> => {
      const yo = await uid();
      return ok(await sb.from('perfiles').select('user_id, usuario, nombre, bio')
        .eq('publico', true).neq('user_id', yo).order('nombre').limit(100));
    },
  });
}

export function useRelacionesSocial(enabled = true) {
  return useQuery({
    queryKey: ['social-relations'],
    enabled,
    queryFn: async () => {
      const yo = await uid();
      const [seguidores, siguiendo] = await Promise.all([
        sb.from('seguidores').select('seguidor').eq('seguido', yo),
        sb.from('seguidores').select('seguido').eq('seguidor', yo),
      ]);
      const inbound = ok(seguidores).map(r => r.seguidor);
      const outbound = ok(siguiendo).map(r => r.seguido);
      const ids = [...new Set([...inbound, ...outbound])];
      const perfiles = ids.length
        ? ok(await sb.from('perfiles').select('user_id, usuario, nombre, bio').in('user_id', ids))
        : [];
      const porId = new Map(perfiles.map(p => [p.user_id, p] as const));
      return {
        seguidores: inbound.map(id => porId.get(id)).filter((p): p is PersonaSocial => !!p),
        siguiendo: outbound.map(id => porId.get(id)).filter((p): p is PersonaSocial => !!p),
      };
    },
  });
}

export function useEntrenosPerfil(userId: string) {
  return useQuery({
    queryKey: ['social-profile-workouts', userId],
    enabled: !!userId,
    queryFn: async () => ok(await sb.from('entrenos')
      .select('id, titulo, fecha, iniciado_at, nota')
      .eq('user_id', userId).eq('publico', true).not('terminado_at', 'is', null)
      .order('fecha', { ascending: false }).order('iniciado_at', { ascending: false }).limit(20)),
  });
}

// Tus propios entrenos terminados (públicos o privados) para el sheet «Comparte un entreno».
// Solo los listas tú; el feed público (useFeed) únicamente devuelve publico = true.
export function usePropiosParaCompartir(enabled = true) {
  return useQuery({
    queryKey: ['feed', 'mios-para-compartir'],
    enabled,
    queryFn: async (): Promise<Post[]> => {
      const yo = await uid();
      const filas = ok(await sb.from('entrenos').select(CAMPOS)
        .eq('user_id', yo)
        .not('terminado_at', 'is', null)
        .order('fecha', { ascending: false })
        .order('iniciado_at', { ascending: false })
        .limit(20));
      if (!filas.length) return [];
      const ids = filas.map(f => f.id);
      const sr = ok(await seriesFeed(ids));
      const mapa = new Map<string, { ejercicioId: string; sets: { carga: number | null; reps: number; pr: boolean }[] }[]>();
      for (const id of ids) {
        const agrup = new Map<string, { carga: number | null; reps: number; pr: boolean }[]>();
        for (const s of sr.filter(x => x.entreno_id === id)) {
          const arr = agrup.get(s.ejercicio_id) ?? [];
          arr.push({ carga: s.carga == null ? null : Number(s.carga), reps: s.reps, pr: false });
          agrup.set(s.ejercicio_id, arr);
        }
        mapa.set(id, Array.from(agrup.entries()).map(([ejercicioId, sets]) => ({ ejercicioId, sets })));
      }
      return filas.map(f => ({
        id: f.id, titulo: f.titulo, fecha: f.fecha, iniciadoAt: f.iniciado_at,
        minutos: duracionMin(f.iniciado_at, f.terminado_at),
        ejercicios: f.ejercicios, user_id: f.user_id, usuario: 'yo', nombre: 'Tú',
        esMio: true, seguido: false, likes: 0, liked: false, comentarios: 0,
        publico: f.publico, nota: f.nota, racha: 1, series: mapa.get(f.id) ?? [],
      }));
    },
  });
}

export function useGuardarPerfil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (perfil: { usuario: string; nombre: string; bio: string }) => {
      const id = await uid();
      hecho(await sb.from('perfiles').upsert({
        user_id: id,
        usuario: perfil.usuario.trim().toLowerCase(),
        nombre: perfil.nombre.trim(),
        bio: perfil.bio.trim() || null,
      }, { onConflict: 'user_id' }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['perfil'] });
      void qc.invalidateQueries({ queryKey: ['social-people'] });
      void qc.invalidateQueries({ queryKey: ['social-relations'] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useFeed(modo: Modo, enabled = true) {
  return useQuery({
    queryKey: ['feed', modo],
    enabled,
    queryFn: async (): Promise<Post[]> => {
      const yo = await uid();
      const sigo = new Set(ok(await sb.from('seguidores').select('seguido').eq('seguidor', yo)).map(r => r.seguido));
      const filas = await filasFeed();
      // Regla de oro: en el Feed SOLO aparecen entrenos con publico = true (privados no salen nunca).
      const base = filas.filter(f =>
        f.publico && (modo === 'siguiendo'
          ? f.user_id === yo || sigo.has(f.user_id)
          : f.user_id !== yo && !sigo.has(f.user_id)),
      );
      if (!base.length) return [];
      const ids = base.map(f => f.id);
      const autores = [...new Set(base.map(f => f.user_id))];
      const [pf, lk, cm, sr] = await Promise.all([
        sb.from('perfiles').select('user_id, usuario, nombre').in('user_id', autores),
        sb.from('megusta').select('entreno_id, user_id').in('entreno_id', ids),
        sb.from('comentarios').select('id, entreno_id').in('entreno_id', ids),
        seriesFeed(ids),
      ]);
      const perfiles = new Map(ok(pf).map(p => [p.user_id, p] as const));
      const likes = ok(lk);
      const coms = ok(cm);
      const likesPorEntreno = new Map<string, number>();
      const likedPorEntreno = new Set<string>();
      const comentariosPorEntreno = new Map<string, number>();
      for (const like of likes) {
        likesPorEntreno.set(like.entreno_id, (likesPorEntreno.get(like.entreno_id) ?? 0) + 1);
        if (like.user_id === yo) likedPorEntreno.add(like.entreno_id);
      }
      for (const comentario of coms) comentariosPorEntreno.set(comentario.entreno_id, (comentariosPorEntreno.get(comentario.entreno_id) ?? 0) + 1);
      const filasSeries = ok(sr);
      const porEntreno = new Map<string, typeof filasSeries>();
      for (const serie of filasSeries) {
        const lista = porEntreno.get(serie.entreno_id);
        if (lista) lista.push(serie); else porEntreno.set(serie.entreno_id, [serie]);
      }
      const rachas = new Map(autores.map(user => [user, rachaActual(base.filter(f => f.user_id === user).map(f => f.fecha))]));
      const mejores = new Map<string, number>();
      const seriesEntreno = new Map<string, Post['series']>();
      // Procesa de antiguo a reciente para resaltar un récord frente a lo anterior del mismo atleta.
      for (const f of [...base].reverse()) {
        const agrupadas = new Map<string, typeof filasSeries>();
        for (const serie of porEntreno.get(f.id) ?? []) {
          const lista = agrupadas.get(serie.ejercicio_id);
          if (lista) lista.push(serie); else agrupadas.set(serie.ejercicio_id, [serie]);
        }
        const detalle: Post['series'] = [];
        for (const [ejercicioId, filas] of agrupadas) {
          const key = `${f.user_id}:${ejercicioId}`;
          const cargaMax = Math.max(...filas.map(x => x.carga == null ? -Infinity : Number(x.carga)));
          const anterior = mejores.get(key);
          const esPR = Number.isFinite(cargaMax) && (anterior == null || cargaMax > anterior);
          if (Number.isFinite(cargaMax)) mejores.set(key, Math.max(anterior ?? -Infinity, cargaMax));
          const indiceUltimaCargaMax = filas.findLastIndex(x => x.carga != null && Number(x.carga) === cargaMax);
          detalle.push({
            ejercicioId,
            sets: filas.map((x, i) => ({ carga: x.carga == null ? null : Number(x.carga), reps: x.reps, pr: esPR && i === indiceUltimaCargaMax })),
          });
        }
        seriesEntreno.set(f.id, detalle);
      }
      return base.map(f => ({
        id: f.id,
        titulo: f.titulo,
        fecha: f.fecha,
        iniciadoAt: f.iniciado_at,
        minutos: duracionMin(f.iniciado_at, f.terminado_at),
        ejercicios: f.ejercicios,
        user_id: f.user_id,
        usuario: perfiles.get(f.user_id)?.usuario ?? 'atleta',
        nombre: perfiles.get(f.user_id)?.nombre ?? '',
        esMio: f.user_id === yo,
        seguido: f.user_id !== yo && sigo.has(f.user_id),
        likes: likesPorEntreno.get(f.id) ?? 0,
        liked: likedPorEntreno.has(f.id),
        comentarios: comentariosPorEntreno.get(f.id) ?? 0,
        publico: f.publico,
        nota: f.nota,
        racha: rachas.get(f.user_id) ?? 0,
        series: seriesEntreno.get(f.id) ?? [],
      }));
    },
  });
}

export function useSeguir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ seguido, seguir }: { seguido: string; seguir: boolean }) =>
      seguir
        ? hecho(await sb.from('seguidores').insert({ seguido }))
        : hecho(await sb.from('seguidores').delete().eq('seguido', seguido)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['social-people'] });
      void qc.invalidateQueries({ queryKey: ['social-relations'] });
    },
  });
}

export function useMegusta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ entreno, dar }: { entreno: string; dar: boolean }) =>
      dar
        ? hecho(await sb.from('megusta').insert({ entreno_id: entreno }))
        : hecho(await sb.from('megusta').delete().eq('entreno_id', entreno)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feed'] }),
  });
}

export function useComentarios(entrenoId: string) {
  return useQuery({
    queryKey: ['comentarios', entrenoId],
    queryFn: async () => {
      const filas = ok(
        await sb.from('comentarios').select('id, texto, user_id, creado_at')
          .eq('entreno_id', entrenoId).order('creado_at'),
      );
      if (!filas.length) return [];
      const autores = ok(await sb.from('perfiles').select('user_id, usuario').in('user_id', [...new Set(filas.map(f => f.user_id))]));
      const pf = new Map(autores.map(p => [p.user_id, p.usuario] as const));
      return filas.map(f => ({ id: f.id, texto: f.texto, creado_at: f.creado_at, usuario: pf.get(f.user_id) ?? 'atleta' }));
    },
  });
}

export function useComentar(entrenoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (texto: string) =>
      hecho(await sb.from('comentarios').insert({ entreno_id: entrenoId, texto: texto.trim() })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['comentarios', entrenoId] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}


export function usePublicarEntreno() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ entreno, publico, nota }: { entreno: string; publico: boolean; nota: string | null }) =>
      hecho(await sb.from('entrenos').update({ publico, nota }).eq('id', entreno)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feed'] }),
  });
}
