// Documentos del protocolo (perfil, nutrición, alimentos, metas, reglas). Se editan enteros.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb, type JsonDoc } from '../shared/api/supabase';

export type Clave = 'perfil' | 'nutricion' | 'alimentos' | 'bloque' | 'medidas' | 'peso';

// Tipos de lo que la app lee. Los documentos pueden traer más campos: se conservan al guardar.
export type Macros = { kcal: number; p: number; c: number; g: number };
export type Nutricion = {
  objetivos: { kcal: number; proteina_g: [number, number]; grasa_g: [number, number]; carbos_g: [number, number]; vegetales_g: number; agua_l: number; piso_dia_descontrolado_kcal: number; por_que: string };
  mantenimiento_estimado_kcal?: { hoy: number };
  perilla?: { que: string; por_que: string; escalones: { kcal: number; como: string }[] };
  plan_diario: { total: Macros; tomas: { id: string; nombre: string; hora: string; items: { alimento: string; cantidad: number; unidad: string; nota?: string }[]; subtotal: Macros; nota?: string }[] };
  desayunos: ({ id: number; nombre: string; descripcion: string } & Macros)[];
  snacks: { nombre: string; cantidad: string; kcal: number; sin_nevera: boolean; nota: string }[];
  intercambios: { base: string; aprox: string; equivalentes: string[] }[];
  fin_de_semana?: { problema: string; viernes_noche: string[]; piso_kcal: number };
  suplementos: { nombre: string; veredicto: string; dosis: string }[];
};
export type Alimentos = { alimentos: ({ id: string; nombre: string; unidad: string; compra: string; precio_usd: number } & Macros)[] };
export type Bloque = {
  modelo: string; inicio: string;
  reanudacion?: { fecha: string; gimnasio: string; horizonte: string };
  hitos: { fecha: string; que: string }[];
  fases: { n: number; nombre: string; desde: string; hasta: string; metas: string[] }[];
  pendientes: { que: string; estado: string; por_que?: string }[];
  fiestas?: string;
};
export type Perfil = {
  nombre: string; edad: number; estatura_cm: number; grasa_estimada_pct: number;
  estructura: { muneca_cm: number; tobillo_cm: number };
  restricciones: string[];
  limites: { nota: string; ffmi_hoy: number; ffmi_techo_realista: [number, number]; ffmi_limite_natural: number; peso_techo_realista_lb: [number, number]; casey_butt_cm: Record<string, number> };
};
export type ReglasPeso = { protocolo: string; regla_ajuste: { cada: string; casos: { si: string; accion: string; como: string }[] } };
export type ReglasMedidas = { protocolo: Record<string, string>; objetivos: { fecha: string; peso_lb?: [number, number]; nota?: string; [k: string]: unknown }[]; senal_de_alarma?: string };

type Mapa = { perfil: Perfil; nutricion: Nutricion; alimentos: Alimentos; bloque: Bloque; medidas: ReglasMedidas; peso: ReglasPeso };

export function useDocumento<K extends Clave>(clave: K) {
  return useQuery({
    queryKey: ['documento', clave],
    queryFn: async () => {
      const r = ok(await sb.from('documentos').select('contenido, actualizado_at').eq('clave', clave).single());
      return { contenido: r.contenido as unknown as Mapa[K], actualizado: r.actualizado_at };
    },
  });
}

export function useGuardarDocumento<K extends Clave>(clave: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (contenido: Mapa[K]) =>
      hecho(await sb.from('documentos').update({ contenido: contenido as unknown as JsonDoc, actualizado_at: new Date().toISOString() }).eq('clave', clave)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documento', clave] }),
  });
}
