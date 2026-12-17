// Aplica en la app lo que el coach propuso, solo cuando el usuario toca "Aplicar".
import { hecho, ok, sb, type CambioDe, type JsonDoc } from '../../shared/api/supabase';
import type { Clave } from '../../datos/documentos';
import { olvidar, recordar } from '../../datos/memoria';

export const NOMBRES_DOC: Record<string, string> = { perfil: 'Perfil', nutricion: 'Nutrición', alimentos: 'Alimentos', bloque: 'Metas', medidas: 'Medidas', peso: 'Regla de peso' };

// Texto corto de la propuesta para la tarjeta y para avisarle al coach qué se decidió.
export function describir(nombre: string, e: Record<string, unknown>, nombreEj?: (id: string) => string): string {
  if (nombre === 'proponer_peso') return `Registrar ${e.lb} lb el ${e.fecha}`;
  if (nombre === 'proponer_memoria') return `Recordar: ${e.texto}${e.hasta ? ` (hasta ${e.hasta})` : ''}`;
  if (nombre === 'proponer_olvidar') return `Olvidar un recuerdo: ${e.motivo}`;
  if (nombre === 'proponer_cambio_documento') return `${NOMBRES_DOC[String(e.clave)] ?? e.clave}: ${e.ruta} → ${JSON.stringify(e.valor)}`;
  if (nombre === 'proponer_cambio_ejercicio') {
    const ej = nombreEj?.(String(e.ejercicio_id)) ?? String(e.ejercicio_id);
    const partes = [
      e.carga !== undefined && (e.carga === null ? 'peso corporal' : `${e.carga} lb`),
      e.series !== undefined && `${e.series} series`,
      (e.reps_min !== undefined || e.reps_max !== undefined) && `${e.reps_min ?? '?'}–${e.reps_max ?? '?'} reps`,
      e.paso !== undefined && `paso ${e.paso}`,
      e.nota !== undefined && 'nota nueva',
    ].filter(Boolean);
    return `${ej}: ${partes.join(' · ')}`;
  }
  return nombre;
}

const PELIGROSAS = new Set(['__proto__', 'constructor', 'prototype']);

export function fijarRuta(obj: unknown, ruta: string, valor: unknown): unknown {
  const pasos = ruta.split('.').map(p => (/^\d+$/.test(p) ? Number(p) : p));
  if (!pasos.length || pasos.some(p => typeof p === 'string' && (PELIGROSAS.has(p) || !p))) {
    throw new Error(`La ruta ${ruta} no es válida.`);
  }
  const copia = structuredClone(obj) as Record<string | number, unknown>;
  let nodo: Record<string | number, unknown> = copia;
  for (const p of pasos.slice(0, -1)) {
    if (nodo[p] == null || typeof nodo[p] !== 'object') throw new Error(`La ruta ${ruta} no existe en el documento.`);
    nodo = nodo[p] as Record<string | number, unknown>;
  }
  const ultimo = pasos[pasos.length - 1];
  if (ultimo === undefined) throw new Error(`La ruta ${ruta} no es válida.`);
  if (typeof ultimo === 'string' && PELIGROSAS.has(ultimo)) throw new Error(`La ruta ${ruta} no es válida.`);
  nodo[ultimo] = valor;
  return copia;
}

export async function aplicar(nombre: string, e: Record<string, unknown>): Promise<void> {
  if (nombre === 'proponer_memoria') return recordar(String(e.texto), e.hasta ? String(e.hasta) : null, 'coach');
  if (nombre === 'proponer_olvidar') return olvidar(String(e.id));
  if (nombre === 'proponer_peso') {
    hecho(await sb.from('peso').upsert({ fecha: String(e.fecha), lb: Number(e.lb), nota: 'registrado desde el coach' }, { onConflict: 'user_id,fecha' }));
    return;
  }
  if (nombre === 'proponer_cambio_ejercicio') {
    const campos = ['carga', 'series', 'reps_min', 'reps_max', 'paso', 'nota'] as const;
    const cambio = Object.fromEntries(campos.filter(k => e[k] !== undefined).map(k => [k, e[k]])) as CambioDe<'ejercicios'>;
    hecho(await sb.from('ejercicios').update(cambio).eq('id', String(e.ejercicio_id)));
    return;
  }
  if (nombre === 'proponer_cambio_documento') {
    const clave = String(e.clave) as Clave;
    const doc = ok(await sb.from('documentos').select('contenido').eq('clave', clave).single());
    const nuevo = fijarRuta(doc.contenido, String(e.ruta), e.valor);
    hecho(await sb.from('documentos').update({ contenido: nuevo as JsonDoc, actualizado_at: new Date().toISOString() }).eq('clave', clave));
    return;
  }
  throw new Error('Propuesta desconocida');
}

// Qué datos de la app hay que recargar después de aplicar.
export const consultasAfectadas = (nombre: string, e: Record<string, unknown>) =>
  nombre === 'proponer_peso' ? [['peso']] : nombre === 'proponer_memoria' || nombre === 'proponer_olvidar' ? [['memoria']] : nombre === 'proponer_cambio_ejercicio' ? [['plan']] : [['documento', String(e.clave)]];
