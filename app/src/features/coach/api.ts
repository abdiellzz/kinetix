// Chat con el coach: historial guardado en Supabase y envío por la Edge Function "coach" (SSE).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../../shared/api/supabase';

export type Bloque =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: unknown }
  | { type: string; [k: string]: unknown };

export type Mensaje = { id: string; rol: 'user' | 'assistant'; contenido: Bloque[]; decisiones: Record<string, 'aplicada' | 'descartada'>; created_at: string };
export type Conversacion = { id: string; titulo: string | null; actualizada_at: string };

export const useConversaciones = () => useQuery({
  queryKey: ['conversaciones'],
  queryFn: async (): Promise<Conversacion[]> => ok(await sb.from('conversaciones').select('id, titulo, actualizada_at').order('actualizada_at', { ascending: false }).limit(20)),
});

export const useMensajes = (conversacionId: string | null) => useQuery({
  queryKey: ['mensajes', conversacionId],
  enabled: !!conversacionId,
  queryFn: async (): Promise<Mensaje[]> =>
    ok(await sb.from('mensajes').select('id, rol, contenido, decisiones, created_at').eq('conversacion_id', conversacionId!).order('created_at')) as unknown as Mensaje[],
});

export function useRefrescarChat() {
  const qc = useQueryClient();
  return (conversacionId: string | null) => {
    qc.invalidateQueries({ queryKey: ['conversaciones'] });
    qc.invalidateQueries({ queryKey: ['mensajes', conversacionId] });
  };
}

export async function marcarDecision(mensaje: Mensaje, toolUseId: string, decision: 'aplicada' | 'descartada') {
  const r = await sb.rpc('decidir_mensaje', { p_mensaje_id: mensaje.id, p_tool_use_id: toolUseId, p_decision: decision });
  if (r.error?.code !== 'PGRST202') return hecho(r);
  // Antes de la migración 0018 se actualizan solo las decisiones propias.
  const { data } = await sb.auth.getUser();
  if (!data.user) throw new Error('Sin sesión.');
  const decisiones = { ...mensaje.decisiones, [toolUseId]: decision };
  hecho(await sb.from('mensajes').update({ decisiones }).eq('id', mensaje.id).eq('user_id', data.user.id));
}

export type Evento =
  | { tipo: 'conversacion'; id: string }
  | { tipo: 'texto'; delta: string }
  | { tipo: 'consultando'; nombre: string }
  | { tipo: 'propuesta'; id: string; nombre: string; entrada: Record<string, unknown> }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'fin' };

export class CoachApagado extends Error {}

// Envía un mensaje y entrega cada evento del stream a medida que llega.
export async function enviar(texto: string, conversacionId: string | null, hoy: string, alEvento: (e: Evento) => void) {
  const { data } = await sb.auth.getSession();
  const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/coach`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session?.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_KEY,
    },
    body: JSON.stringify({ texto, conversacion_id: conversacionId, hoy }),
  });
  if (r.status === 503) throw new CoachApagado((await r.json()).mensaje);
  if (r.status === 404) throw new CoachApagado('La función del coach todavía no está publicada en Supabase.');
  if (r.status === 403) throw new Error((await r.json()).mensaje ?? 'Tu cuenta no tiene acceso al coach.');
  if (!r.ok || !r.body) throw new Error(`El coach respondió ${r.status}`);

  const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let resto = '';
  for (;;) {
    const { value, done } = await lector.read();
    if (done) break;
    resto += value;
    const partes = resto.split('\n\n');
    resto = partes.pop() ?? '';
    for (const p of partes) if (p.startsWith('data: ')) alEvento(JSON.parse(p.slice(6)) as Evento);
  }
}
