// Social estilo Hevy: feed de entrenos (Siguiendo / Descubrir), seguir, me gusta y comentarios.
// Las políticas de 0007_social.sql ya filtran: el feed solo ve entrenos terminados
// que son públicos o de la gente que sigo (más los míos).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../../shared/api/supabase';

export type Modo = 'siguiendo' | 'descubrir';
export type Post = {
  id: string;
  titulo: string;
  fecha: string;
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
};

const CAMPOS = 'id, titulo, fecha, iniciado_at, terminado_at, user_id, ejercicios, publico';

async function uid(): Promise<string> {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Sin sesión.');
  return user.id;
}

// Duración del entreno en minutos (null si todavía no terminó).
export const duracionMin = (iniciado: string, terminado: string | null): number | null =>
  terminado ? Math.max(1, Math.round((Date.parse(terminado) - Date.parse(iniciado)) / 60000)) : null;

// El perfil propio se crea en la primera visita al feed (usuario único derivado del correo).
export function usePerfil() {
  return useQuery({
    queryKey: ['perfil'],
    staleTime: Infinity,
    queryFn: async () => {
      const id = await uid();
      const propios = ok(await sb.from('perfiles').select('usuario, nombre, bio, publico').eq('user_id', id));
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
          return { usuario: base + suf, nombre, bio: null, publico: true };
        } catch (e) {
          ultimo = e;
          if (!/duplicate|unique/i.test(String(e))) throw e;
          // Pudo ganar una carrera la misma consulta: si ya existe el nuestro, sirve.
          const otra = ok(await sb.from('perfiles').select('usuario, nombre, bio, publico').eq('user_id', id));
          if (otra[0]) return otra[0];
        }
      }
      throw ultimo instanceof Error ? ultimo : new Error('No se pudo crear tu perfil.');
    },
  });
}

export function useFeed(modo: Modo) {
  return useQuery({
    queryKey: ['feed', modo],
    queryFn: async (): Promise<Post[]> => {
      const yo = await uid();
      const sigo = new Set(ok(await sb.from('seguidores').select('seguido').eq('seguidor', yo)).map(r => r.seguido));
      const filas = ok(
        await sb.from('entrenos').select(CAMPOS)
          .not('terminado_at', 'is', null)
          .order('fecha', { ascending: false })
          .order('iniciado_at', { ascending: false })
          .limit(40),
      );
      const base = filas.filter(f =>
        modo === 'siguiendo'
          ? f.user_id === yo || sigo.has(f.user_id)
          : f.publico && f.user_id !== yo && !sigo.has(f.user_id),
      );
      if (!base.length) return [];
      const ids = base.map(f => f.id);
      const autores = [...new Set(base.map(f => f.user_id))];
      const [pf, lk, cm] = await Promise.all([
        sb.from('perfiles').select('user_id, usuario, nombre').in('user_id', autores),
        sb.from('megusta').select('entreno_id, user_id').in('entreno_id', ids),
        sb.from('comentarios').select('id, entreno_id').in('entreno_id', ids),
      ]);
      const perfiles = new Map(ok(pf).map(p => [p.user_id, p] as const));
      const likes = ok(lk);
      const coms = ok(cm);
      return base.map(f => ({
        id: f.id,
        titulo: f.titulo,
        fecha: f.fecha,
        minutos: duracionMin(f.iniciado_at, f.terminado_at),
        ejercicios: f.ejercicios,
        user_id: f.user_id,
        usuario: perfiles.get(f.user_id)?.usuario ?? 'atleta',
        nombre: perfiles.get(f.user_id)?.nombre ?? '',
        esMio: f.user_id === yo,
        seguido: f.user_id !== yo && sigo.has(f.user_id),
        likes: likes.filter(l => l.entreno_id === f.id).length,
        liked: likes.some(l => l.entreno_id === f.id && l.user_id === yo),
        comentarios: coms.filter(c => c.entreno_id === f.id).length,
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feed'] }),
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
