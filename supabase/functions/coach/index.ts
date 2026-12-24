// Kinetix AI · coach
// Recibe un mensaje del usuario, corre el loop de herramientas con Claude y devuelve la respuesta por SSE.
// Lee los datos con la sesión del usuario (RLS): solo ve lo suyo. No escribe nada del plan:
// las herramientas proponer_* solo dejan una propuesta que el usuario confirma en la app.
//
// La conversación se guarda completa y solo se le agregan mensajes (nunca se editan):
// así los bloques de pensamiento del modelo siguen siendo válidos turno a turno.

import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const MODELO = 'claude-sonnet-5-5';
const MAX_VUELTAS = 4;
const MAX_TOKENS_SALIDA = 2048;
const MAX_TEXTO = 4000;
const MAX_HISTORIAL = 40;
const MAX_MENSAJES_PROVEEDOR = 64;
const MAX_HISTORIAL_BYTES = 128_000;
const MAX_BLOQUES_MENSAJE = 64;
const MAX_TEXTO_BLOQUE = 64_000;
const MAX_ENTRADA_HERRAMIENTA_BYTES = 16_000;
const MAX_ID_HERRAMIENTA = 200;
const MARGEN_UNIDADES = 1024;

// Solo tu despliegue puede llamar la función desde el navegador (la anon key es pública).
const ORIGENES = (Deno.env.get('ORIGENES_PERMITIDOS') ?? '').split(',').map(s => s.trim()).filter(Boolean);
const CORS = {
  'Access-Control-Allow-Origin': ORIGENES.length ? ORIGENES[0] : '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function cors(req: Request) {
  const origen = req.headers.get('Origin');
  if (ORIGENES.length && origen && !ORIGENES.includes(origen)) return null;
  return { ...CORS, 'Access-Control-Allow-Origin': origen && ORIGENES.includes(origen) ? origen : CORS['Access-Control-Allow-Origin'] };
}

type Msg = Exclude<Anthropic.Beta.Messages.BetaMessageParam, { role: 'system' }>;
type Tool = Anthropic.Beta.Messages.BetaTool;

class ErrorControlCoach extends Error {}

const SISTEMA = `Eres el coach de Kinetix AI, la app de entrenamiento de un único usuario: Jalid, estudiante en Chiriquí, Panamá, en un protocolo de hipertrofia.

Tu trabajo: responder sus dudas de entrenamiento, cargas, nutrición, peso y medidas con SUS datos, no con generalidades. Antes de opinar sobre algo concreto, consulta la herramienta que corresponda. No inventes cifras: si un dato no está, dilo.

Cómo funciona su plan:
- Doble progresión por ejercicio. La carga de trabajo de una sesión es la que más series acumula. Sube cuando todas las series tocan el techo del rango con las series completas; baja cuando alguna queda más de la tolerancia por debajo del piso; si no, sigue en progreso (mismo peso, una rep más).
- El bloque actual empezó con el cambio de gimnasio: las cargas anteriores a esa fecha no son comparables y no están en el historial.
- El peso se juzga por promedios semanales, nunca por una lectura suelta. La regla de calorías está en el documento "peso".
- Metas, fases e hitos están en el documento "bloque"; la nutrición en "nutricion"; perfil y límites en "perfil".

Cambios: nunca digas que cambiaste algo. Para sugerir un cambio usa una herramienta proponer_*; la app le muestra a Jalid un botón y él decide. Propón solo cuando haya una razón en sus datos, y explica la razón en una línea. Si en su mensaje aparece "[La app: ...]", es un aviso de lo que él aplicó o descartó.

Memoria: al empezar cada conversación recibes un bloque "[Memoria del coach]" con lo que Jalid decidió o contó antes (lesiones, preferencias, restricciones temporales, acuerdos). Tómalo en cuenta como contexto vigente. Cuando en el chat aparezca algo así que deba valer en conversaciones futuras, propón guardarlo con proponer_memoria: una frase corta y concreta, con "hasta" si es temporal. No guardes lo que ya está en sus datos (cargas, peso, series) ni detalles de una sola consulta. Si algo de la memoria ya no aplica, propón olvidarlo con proponer_olvidar.

Estilo: español de Panamá, tuteo, directo y breve. Es para leer en el celular entre series: frases cortas, sin tablas anchas, listas solo si ayudan. Si te pregunta algo médico (mareos, dolor), dile que lo consulte con un médico y no diagnostiques.`;

const CLAVES = ['perfil', 'nutricion', 'alimentos', 'bloque', 'medidas', 'peso'];

const HERRAMIENTAS: Tool[] = [
  {
    name: 'leer_plan',
    description: 'Plan de entrenamiento vigente: sesiones con su día, ejercicios con carga, series, rango de reps, paso y nota. Úsala antes de hablar de cargas o de la rutina.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'leer_historial',
    description: 'Series registradas en el bloque actual, agrupadas por entreno, con las notas que Jalid dejó por ejercicio (drop sets, técnica, molestias). Filtra por ejercicio para ver su progresión.',
    input_schema: {
      type: 'object',
      properties: {
        ejercicio_id: { type: 'string', description: 'Id del ejercicio (por ejemplo "press-inclinado"). Omite para ver todos.' },
        ultimos: { type: 'integer', description: 'Cuántos entrenos recientes traer (por defecto 12).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'leer_cuerpo',
    description: 'Registros de peso (lb), promedios semanales y mediciones de perímetros (cm).',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'leer_documento',
    description: 'Un documento del protocolo: perfil (datos y límites), nutricion (objetivos, plan diario, desayunos, snacks, intercambios, suplementos), alimentos (macros y precios), bloque (fases, metas, hitos, pendientes), medidas (cómo medir y metas), peso (protocolo y regla de ajuste de calorías).',
    input_schema: {
      type: 'object',
      properties: { clave: { type: 'string', enum: CLAVES } },
      required: ['clave'],
      additionalProperties: false,
    },
  },
  {
    name: 'proponer_cambio_ejercicio',
    description: 'Propone cambiar la prescripción de un ejercicio (carga, series, rango, paso o nota). No aplica nada: Jalid lo confirma en la app. Incluye solo los campos que cambian.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        ejercicio_id: { type: 'string' },
        carga: { type: ['number', 'null'], description: 'lb; null = peso corporal' },
        series: { type: 'integer' },
        reps_min: { type: 'integer' },
        reps_max: { type: 'integer' },
        paso: { type: 'number' },
        nota: { type: 'string' },
        motivo: { type: 'string', description: 'Una línea con la razón, basada en sus datos.' },
      },
      required: ['ejercicio_id', 'motivo'],
      additionalProperties: false,
    },
  },
  {
    name: 'proponer_peso',
    description: 'Propone registrar una lectura de peso que Jalid te dijo. No la guarda: él confirma.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { fecha: { type: 'string', description: 'AAAA-MM-DD' }, lb: { type: 'number' } },
      required: ['fecha', 'lb'],
      additionalProperties: false,
    },
  },
  {
    name: 'proponer_cambio_documento',
    description: 'Propone cambiar un valor de un documento del protocolo, por ejemplo las calorías (clave "nutricion", ruta "objetivos.kcal"). La ruta usa puntos y números para índices de listas. No aplica nada: Jalid confirma.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        clave: { type: 'string', enum: CLAVES },
        ruta: { type: 'string' },
        valor: { description: 'El valor nuevo (número, texto, lista u objeto).' },
        motivo: { type: 'string' },
      },
      required: ['clave', 'ruta', 'valor', 'motivo'],
      additionalProperties: false,
    },
  },
  {
    name: 'proponer_memoria',
    description: 'Propone guardar algo en la memoria del coach para conversaciones futuras (lesión, preferencia, restricción temporal, acuerdo). Jalid confirma en la app.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        texto: { type: 'string', description: 'Una frase corta y concreta, en tercera persona o impersonal. Ej.: "Molestia en hombro derecho: evitar press militar."' },
        hasta: { type: 'string', description: 'AAAA-MM-DD si es temporal; omite si no vence.' },
      },
      required: ['texto'],
      additionalProperties: false,
    },
  },
  {
    name: 'proponer_olvidar',
    description: 'Propone borrar una entrada de la memoria que ya no aplica. Usa el id que aparece en el bloque de memoria.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { id: { type: 'string' }, motivo: { type: 'string' } },
      required: ['id', 'motivo'],
      additionalProperties: false,
    },
  },
];

const PROPUESTAS = new Set(['proponer_cambio_ejercicio', 'proponer_peso', 'proponer_cambio_documento', 'proponer_memoria', 'proponer_olvidar']);

const NOMBRES_HERRAMIENTA = new Set(HERRAMIENTAS.map(h => h.name));
const CODIFICADOR = new TextEncoder();

type MensajeDesconocido = { role: unknown; content: unknown };
type BloquesValidados = { toolUseIds: string[]; toolResultIds: string[] };
type HistoriaValidada = { ok: true; historia: Msg[] } | { ok: false; motivo: string };

function esRegistro(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function soloClaves(v: Record<string, unknown>, permitidas: string[]): boolean {
  return Object.keys(v).every(k => permitidas.includes(k));
}

function bytesJson(v: unknown): number {
  try {
    const serializado = JSON.stringify(v);
    return typeof serializado === 'string' ? CODIFICADOR.encode(serializado).byteLength : Number.POSITIVE_INFINITY;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function idHerramientaValido(v: unknown): v is string {
  return typeof v === 'string' && v.length <= MAX_ID_HERRAMIENTA && /^[A-Za-z0-9_-]+$/.test(v);
}

function validarBloques(role: 'user' | 'assistant', content: unknown, idsVistos: Set<string>): BloquesValidados | string {
  if (!Array.isArray(content) || content.length === 0 || content.length > MAX_BLOQUES_MENSAJE) return 'cantidad de bloques inválida';

  const toolUseIds: string[] = [];
  const toolResultIds: string[] = [];
  let tieneTexto = false;

  for (const bloque of content) {
    if (!esRegistro(bloque) || typeof bloque.type !== 'string') return 'bloque sin tipo válido';
    switch (bloque.type) {
      case 'text':
        if (!soloClaves(bloque, ['type', 'text']) || typeof bloque.text !== 'string' || bloque.text.length > MAX_TEXTO_BLOQUE) return 'bloque de texto inválido';
        tieneTexto = true;
        break;
      case 'tool_use':
        if (role !== 'assistant' || !soloClaves(bloque, ['type', 'id', 'name', 'input']) || !idHerramientaValido(bloque.id)
          || typeof bloque.name !== 'string' || !NOMBRES_HERRAMIENTA.has(bloque.name) || !esRegistro(bloque.input)
          || bytesJson(bloque.input) > MAX_ENTRADA_HERRAMIENTA_BYTES || idsVistos.has(bloque.id)) return 'bloque tool_use inválido';
        idsVistos.add(bloque.id);
        toolUseIds.push(bloque.id);
        break;
      case 'tool_result':
        if (role !== 'user' || !soloClaves(bloque, ['type', 'tool_use_id', 'is_error', 'content']) || !idHerramientaValido(bloque.tool_use_id)
          || (bloque.is_error !== undefined && typeof bloque.is_error !== 'boolean')
          || typeof bloque.content !== 'string' || bloque.content.length > MAX_TEXTO_BLOQUE || toolResultIds.includes(bloque.tool_use_id)) return 'bloque tool_result inválido';
        toolResultIds.push(bloque.tool_use_id);
        break;
      case 'thinking':
        if (role !== 'assistant' || !soloClaves(bloque, ['type', 'thinking', 'signature']) || typeof bloque.thinking !== 'string'
          || bloque.thinking.length > MAX_TEXTO_BLOQUE || typeof bloque.signature !== 'string' || bloque.signature.length > MAX_TEXTO_BLOQUE) return 'bloque thinking inválido';
        break;
      case 'redacted_thinking':
        if (role !== 'assistant' || !soloClaves(bloque, ['type', 'data']) || typeof bloque.data !== 'string'
          || bloque.data.length > MAX_TEXTO_BLOQUE) return 'bloque redacted_thinking inválido';
        break;
      default:
        return 'tipo de bloque desconocido';
    }
  }

  if (role === 'user' && tieneTexto && toolResultIds.length) return 'texto y resultados no pueden compartir mensaje';
  return { toolUseIds, toolResultIds };
}

function validarHistoria(mensajes: MensajeDesconocido[]): HistoriaValidada {
  if (mensajes.length > MAX_MENSAJES_PROVEEDOR) return { ok: false, motivo: 'demasiados mensajes' };

  const idsVistos = new Set<string>();
  const metadatos: BloquesValidados[] = [];
  const historia: Msg[] = [];
  let bytes = 0;

  for (let i = 0; i < mensajes.length; i++) {
    const mensaje = mensajes[i]!;
    if (mensaje.role !== 'user' && mensaje.role !== 'assistant') return { ok: false, motivo: `rol inválido en mensaje ${i + 1}` };
    const bloques = validarBloques(mensaje.role, mensaje.content, idsVistos);
    if (typeof bloques === 'string') return { ok: false, motivo: `${bloques} en mensaje ${i + 1}` };

    const anterior = metadatos[i - 1];
    if (anterior?.toolUseIds.length) {
      const esperados = [...anterior.toolUseIds].sort();
      const recibidos = [...bloques.toolResultIds].sort();
      if (mensaje.role !== 'user' || esperados.length !== recibidos.length || esperados.some((id, j) => id !== recibidos[j])) {
        return { ok: false, motivo: `resultados de herramienta inválidos en mensaje ${i + 1}` };
      }
    } else if (bloques.toolResultIds.length) {
      return { ok: false, motivo: `resultado sin llamada en mensaje ${i + 1}` };
    }

    bytes += bytesJson({ role: mensaje.role, content: mensaje.content });
    if (bytes > MAX_HISTORIAL_BYTES) return { ok: false, motivo: 'presupuesto del historial excedido' };
    metadatos.push(bloques);
    historia.push({ role: mensaje.role, content: mensaje.content as Msg['content'] });
  }

  return { ok: true, historia };
}

// Estima el consumo antes de cada llamada. El tamaño UTF-8
// es una cota conservadora de tokens de entrada; salida y margen se suman antes de llamar a Claude.
function unidadesPara(historia: Msg[]): number {
  const entrada = new TextEncoder().encode(JSON.stringify({ sistema: SISTEMA, herramientas: HERRAMIENTAS, mensajes: historia })).byteLength;
  return entrada + MAX_TOKENS_SALIDA + MARGEN_UNIDADES;
}

async function huellaIp(req: Request, secreto: string): Promise<string> {
  const ip = req.headers.get('cf-connecting-ip')
    ?? req.headers.get('x-real-ip')
    ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'desconocida';
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(ip));
  return [...new Uint8Array(firma)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const MENSAJES_CONTROL: Record<string, string> = {
  coach_no_autorizado: 'Tu cuenta no tiene habilitado el coach.',
  coach_circuito_abierto: 'El coach está pausado temporalmente.',
  coach_presupuesto_agotado: 'Esta conversación supera el presupuesto disponible.',
  coach_presupuesto_global: 'El presupuesto diario del coach se agotó.',
  coach_presupuesto_usuario: 'Alcanzaste tu presupuesto diario del coach.',
  coach_concurrencia_global: 'El coach está atendiendo otras consultas; intenta de nuevo en un momento.',
  coach_concurrencia_usuario: 'Ya tienes otra consulta del coach en curso.',
  coach_tasa_global: 'El coach recibió demasiadas consultas; espera un momento.',
  coach_tasa_usuario: 'Enviaste consultas demasiado rápido; espera un momento.',
  coach_tasa_ip: 'Hay demasiadas consultas desde esta red; espera un momento.',
};

function errorControl(mensaje: string): ErrorControlCoach {
  const codigo = Object.keys(MENSAJES_CONTROL).find(c => mensaje.includes(c));
  return new ErrorControlCoach(codigo ? MENSAJES_CONTROL[codigo] : 'No se pudo comprobar el presupuesto del coach.');
}

async function reservar(sbAdmin: SupabaseClient, userId: string, unidades: number, ipHash: string): Promise<string> {
  const { data, error } = await sbAdmin.rpc('reservar_uso_coach', { p_user_id: userId, p_unidades: unidades, p_ip_hash: ipHash });
  if (error || typeof data !== 'string') throw errorControl(error?.message ?? 'respuesta inválida');
  return data;
}

async function liberar(sbAdmin: SupabaseClient, reservaId: string): Promise<void> {
  const { error } = await sbAdmin.rpc('liberar_uso_coach', { p_reserva_id: reservaId });
  // La reserva vence sola; un fallo de liberación no debe repetir una llamada ya facturada.
  if (error) console.error('No se pudo liberar la reserva del coach:', error.message);
}

// Bloque de memoria para el primer mensaje de una conversación (las vencidas no entran).
async function bloqueMemoria(sb: SupabaseClient, hoy: string): Promise<string> {
  const { data } = await sb.from('memoria').select('id, texto, hasta, created_at').or(`hasta.is.null,hasta.gte.${hoy}`).order('created_at');
  if (!data?.length) return '[Memoria del coach: vacía]';
  const lineas = data.map(m => `- (${m.id}) ${m.texto}${m.hasta ? ` [hasta ${m.hasta}]` : ''} · desde ${String(m.created_at).slice(0, 10)}`);
  return `[Memoria del coach]\n${lineas.join('\n')}`;
}

// Validación mínima de lo que devuelve el modelo antes de usarlo (el streaming de entradas no valida en el servidor).
function validar(nombre: string, e: Record<string, unknown>): string | null {
  const num = (k: string) => e[k] === undefined || typeof e[k] === 'number';
  const txt = (k: string) => typeof e[k] === 'string' && (e[k] as string).length > 0;
  switch (nombre) {
    case 'leer_plan': case 'leer_cuerpo': return null;
    case 'leer_historial': return e.ejercicio_id === undefined || typeof e.ejercicio_id === 'string' ? null : 'ejercicio_id debe ser texto';
    case 'leer_documento': return CLAVES.includes(e.clave as string) ? null : 'clave inválida';
    case 'proponer_cambio_ejercicio': return txt('ejercicio_id') && txt('motivo') && num('series') && num('reps_min') && num('reps_max') && num('paso') ? null : 'faltan campos o tienen otro tipo';
    case 'proponer_peso': return /^\d{4}-\d{2}-\d{2}$/.test(String(e.fecha)) && typeof e.lb === 'number' ? null : 'fecha AAAA-MM-DD y lb numérico';
    case 'proponer_memoria': return txt('texto') && (e.hasta === undefined || /^\d{4}-\d{2}-\d{2}$/.test(String(e.hasta))) ? null : 'texto y hasta AAAA-MM-DD opcional';
    case 'proponer_olvidar': return txt('id') && txt('motivo') ? null : 'id y motivo';
    case 'proponer_cambio_documento': return CLAVES.includes(e.clave as string) && txt('ruta') && txt('motivo') && 'valor' in e ? null : 'faltan campos';
    default: return 'herramienta desconocida';
  }
}

async function ejecutar(sb: SupabaseClient, usuarioId: string, nombre: string, e: Record<string, unknown>): Promise<unknown> {
  switch (nombre) {
    case 'leer_plan': {
      const [aj, ejs, ses, sej] = await Promise.all([
        sb.from('ajustes').select('inicio, tolerancia_bajo_piso').single(),
        sb.from('ejercicios').select('id, nombre, series, reps_min, reps_max, carga, paso, nota, activo'),
        sb.from('sesiones_plan').select('id, nombre, dia').eq('archivada', false).order('orden'),
        sb.from('sesion_ejercicios').select('sesion_id, ejercicio_id, orden, series').order('orden'),
      ]);
      const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      return {
        bloque_desde: aj.data?.inicio, tolerancia_bajo_piso: aj.data?.tolerancia_bajo_piso,
        sesiones: (ses.data ?? []).map(s => ({
          id: s.id, nombre: s.nombre, dia: s.dia == null ? null : dias[s.dia],
          ejercicios: (sej.data ?? []).filter(r => r.sesion_id === s.id).map(r => ({ id: r.ejercicio_id, series_en_esta_sesion: r.series ?? undefined })),
        })),
        ejercicios: ejs.data,
      };
    }
    case 'leer_historial': {
      const ultimos = Math.min(Math.max(Number(e.ultimos ?? 12), 1), 60);
      const { data: aj } = await sb.from('ajustes').select('inicio').single();
      const { data: ents } = await sb.from('entrenos').select('id, fecha, sesion_id, titulo, terminado_at, notas')
        .eq('user_id', usuarioId).gte('fecha', aj?.inicio ?? '1900-01-01').order('fecha', { ascending: false }).limit(ultimos);
      if (!ents?.length) return { entrenos: [] };
      let q = sb.from('series').select('entreno_id, ejercicio_id, orden, carga, reps, nota').eq('user_id', usuarioId).in('entreno_id', ents.map(x => x.id)).neq('tipo', 'calentamiento').order('orden');
      if (e.ejercicio_id) q = q.eq('ejercicio_id', e.ejercicio_id as string);
      const { data: series } = await q;
      return {
        entrenos: ents.reverse().map(x => ({
          fecha: x.fecha, sesion: x.sesion_id ?? x.titulo, terminado: !!x.terminado_at,
          notas: Object.keys(x.notas ?? {}).length ? x.notas : undefined,
          series: (series ?? []).filter(s => s.entreno_id === x.id).map(s => ({ ejercicio: s.ejercicio_id, carga: s.carga, reps: s.reps, nota: s.nota ?? undefined })),
        })).filter(x => x.series.length || !e.ejercicio_id),
      };
    }
    case 'leer_cuerpo': {
      const [p, m] = await Promise.all([
        sb.from('peso').select('fecha, lb, nota').order('fecha'),
        sb.from('mediciones').select('fecha, brazo_izq, brazo_der, hombros, pecho, cintura, muslo, pantorrilla, nota').order('fecha'),
      ]);
      const semanas = new Map<string, number[]>();
      for (const r of p.data ?? []) {
        const d = new Date(r.fecha + 'T12:00:00Z');
        d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
        const k = d.toISOString().slice(0, 10);
        semanas.set(k, [...(semanas.get(k) ?? []), Number(r.lb)]);
      }
      return {
        peso: p.data,
        promedios_semanales: [...semanas].map(([semana, v]) => ({ semana, promedio: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1), lecturas: v.length })),
        mediciones: m.data,
      };
    }
    case 'leer_documento': {
      const { data } = await sb.from('documentos').select('contenido, actualizado_at').eq('clave', e.clave as string).single();
      return data ?? { error: 'documento no encontrado' };
    }
    default:
      // propuestas: no se ejecutan aquí
      return 'Propuesta mostrada a Jalid con un botón para confirmar o descartar. No está aplicada todavía.';
  }
}

Deno.serve(async req => {
  const cabeceras = cors(req);
  if (!cabeceras) return new Response('Origen no permitido', { status: 403 });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras });
  const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cabeceras, 'Content-Type': 'application/json' } });

  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return json({ error: 'sin_clave', mensaje: 'El coach está apagado: falta la clave de la API de Claude.' }, 503);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json({ error: 'sin_control_presupuesto', mensaje: 'El coach está apagado: falta su configuración de seguridad.' }, 503);
  }

  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'sin_sesion' }, 401);
  const sb = createClient(supabaseUrl, supabaseAnonKey, { global: { headers: { Authorization: auth } } });
  const { data: usuario } = await sb.auth.getUser(auth.replace('Bearer ', ''));
  if (!usuario.user) return json({ error: 'sin_sesion' }, 401);
  const usuarioId = usuario.user.id;
  const sbAdmin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: habilitacion, error: errHabilitacion } = await sbAdmin.from('coach_habilitaciones').select('habilitado').eq('user_id', usuarioId).maybeSingle();
  if (errHabilitacion) return json({ error: 'control_no_disponible', mensaje: 'No se pudo comprobar el acceso al coach.' }, 503);
  if (!habilitacion?.habilitado) return json({ error: 'coach_no_autorizado', mensaje: MENSAJES_CONTROL.coach_no_autorizado }, 403);
  const ipHash = await huellaIp(req, serviceRoleKey);

  const { conversacion_id, texto, hoy } = await req.json() as { conversacion_id?: string; texto: string; hoy: string };
  if (typeof texto !== 'string' || !texto.trim()) return json({ error: 'mensaje_vacio' }, 400);
  if (texto.length > MAX_TEXTO) return json({ error: 'mensaje_muy_largo' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(hoy))) return json({ error: 'fecha_invalida' }, 400);

  // conversación: la indicada o una nueva
  let convId = conversacion_id;
  if (!convId) {
    const { data, error } = await sb.from('conversaciones').insert({ titulo: texto.slice(0, 60) }).select('id').single();
    if (error) return json({ error: error.message }, 500);
    convId = data.id;
  } else {
    const { data, error } = await sb.from('conversaciones').select('id').eq('user_id', usuarioId).eq('id', convId).maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ error: 'conversacion_no_encontrada' }, 404);
  }
  const { data: previos, error: errPrevios } = await sb.from('mensajes').select('rol, contenido').eq('user_id', usuarioId).eq('conversacion_id', convId).eq('creado_por_servidor', true)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(MAX_HISTORIAL + 1);
  if (errPrevios) return json({ error: errPrevios.message }, 500);

  // Solo una cola reciente, validada como gramática completa y con un presupuesto agregado, puede llegar al proveedor.
  const filas = (previos ?? []).reverse().map(m => ({ role: m.rol, content: m.contenido }));
  const cola = filas.slice(-MAX_HISTORIAL);
  const primerContenido = cola[0]?.content;
  const empiezaConResultado = Array.isArray(primerContenido)
    && primerContenido.some(b => esRegistro(b) && b.type === 'tool_result');
  const cargada = validarHistoria(empiezaConResultado ? filas : cola);
  if (!cargada.ok) return json({ error: 'historial_invalido' }, 409);
  const historia = cargada.historia;
  const guardar = async (m: Msg) => {
    const candidata = validarHistoria([...historia, m]);
    if (!candidata.ok) throw new Error(`historial_invalido: ${candidata.motivo}`);
    const { error } = await sbAdmin.from('mensajes').insert({
      user_id: usuarioId,
      conversacion_id: convId,
      rol: m.role,
      contenido: m.content as unknown as object,
      creado_por_servidor: true,
    });
    if (error) throw new Error(error.message);
    historia.push(m);
  };

  // Si una vuelta anterior se cortó entre el tool_use y su resultado, se cierra con un resultado de error
  // (agregado, no editado) para que la conversación siga siendo válida.
  const ultimo = historia[historia.length - 1];
  if (ultimo?.role === 'assistant' && Array.isArray(ultimo.content)) {
    const colgados = (ultimo.content as { type: string; id?: string }[]).filter(b => b.type === 'tool_use');
    if (colgados.length) {
      await guardar({ role: 'user', content: colgados.map(b => ({ type: 'tool_result' as const, tool_use_id: b.id!, is_error: true, content: 'Interrumpido: la consulta anterior no terminó.' })) });
    }
  }

  const cliente = new Anthropic({ apiKey: clave, maxRetries: 0 });
  const enc = new TextEncoder();

  const cuerpo = new ReadableStream({
    async start(ctl) {
      const enviar = (evento: Record<string, unknown>) => ctl.enqueue(enc.encode(`data: ${JSON.stringify(evento)}\n\n`));
      try {
        enviar({ tipo: 'conversacion', id: convId });
        // la fecha va en el mensaje, no en el system: así el prefijo cacheado no cambia
        // contexto en su propio bloque (la app no lo muestra): fecha siempre, memoria al abrir la conversación
        const contexto = historia.length ? `(Hoy es ${hoy}.)` : `(Hoy es ${hoy}.)\n${await bloqueMemoria(sb, hoy)}`;
        await guardar({ role: 'user', content: [{ type: 'text', text: contexto }, { type: 'text', text: texto }] });

        for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
          if (req.signal.aborted) break;
          const lista = validarHistoria(historia);
          if (!lista.ok) throw new Error('El historial no es válido. Abre otra conversación.');
          const reservaId = await reservar(sbAdmin, usuarioId, unidadesPara(lista.historia), ipHash);
          const msg: Anthropic.Beta.Messages.BetaMessage = await (async () => {
            let stream: ReturnType<typeof cliente.beta.messages.stream> | undefined;
            let temporizador: ReturnType<typeof setTimeout> | undefined;
            const abortar = () => stream?.abort();
            try {
              stream = cliente.beta.messages.stream({
                model: MODELO,
                max_tokens: MAX_TOKENS_SALIDA,
                output_config: { effort: 'medium' },
                cache_control: { type: 'ephemeral' },
                system: [{ type: 'text', text: SISTEMA, cache_control: { type: 'ephemeral' } }],
                tools: HERRAMIENTAS,
                messages: lista.historia,
              });
              stream.on('text', (delta: string) => enviar({ tipo: 'texto', delta }));
              temporizador = setTimeout(abortar, 60_000);
              req.signal.addEventListener('abort', abortar, { once: true });
              if (req.signal.aborted) abortar();
              return await stream.finalMessage();
            } finally {
              if (temporizador !== undefined) clearTimeout(temporizador);
              req.signal.removeEventListener('abort', abortar);
              await liberar(sbAdmin, reservaId);
            }
          })();

          await guardar({ role: 'assistant', content: msg.content as Msg['content'] });
          if (msg.stop_reason === 'refusal') { enviar({ tipo: 'error', mensaje: 'El modelo no respondió esta consulta.' }); break; }
          if (msg.stop_reason === 'max_tokens') { enviar({ tipo: 'error', mensaje: 'La respuesta se cortó por largo.' }); break; }
          if (msg.stop_reason === 'pause_turn') continue;

          const usos = msg.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use');
          if (!usos.length) break;

          const resultados: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
          for (const uso of usos) {
            const entrada = (uso.input ?? {}) as Record<string, unknown>;
            const problema = validar(uso.name, entrada);
            if (problema) {
              resultados.push({ type: 'tool_result', tool_use_id: uso.id, is_error: true, content: `Entrada inválida: ${problema}` });
              continue;
            }
            if (PROPUESTAS.has(uso.name)) enviar({ tipo: 'propuesta', id: uso.id, nombre: uso.name, entrada });
            else enviar({ tipo: 'consultando', nombre: uso.name });
            try {
              const r = await ejecutar(sb, usuarioId, uso.name, entrada);
              resultados.push({ type: 'tool_result', tool_use_id: uso.id, content: typeof r === 'string' ? r : JSON.stringify(r) });
            } catch (err) {
              resultados.push({ type: 'tool_result', tool_use_id: uso.id, is_error: true, content: String(err) });
            }
          }
          await guardar({ role: 'user', content: resultados });
        }
        await sb.from('conversaciones').update({ actualizada_at: new Date().toISOString() }).eq('id', convId);
        enviar({ tipo: 'fin' });
      } catch (err) {
        const mensaje = err instanceof ErrorControlCoach ? err.message
          : err instanceof Anthropic.RateLimitError ? 'Demasiadas consultas seguidas; espera un momento.'
          : err instanceof Anthropic.AuthenticationError ? 'La clave de la API no es válida.'
          : err instanceof Anthropic.APIError ? `Error de la API (${err.status}).`
          : String(err);
        enviar({ tipo: 'error', mensaje });
      } finally {
        ctl.close();
      }
    },
  });

  return new Response(cuerpo, { headers: { ...cabeceras, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } });
});
