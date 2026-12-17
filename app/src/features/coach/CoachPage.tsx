import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePlan } from '../../datos/plan';
import { isoLocal } from '../../dominio/progresion';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { CoachApagado, enviar, marcarDecision, useConversaciones, useMensajes, useRefrescarChat, type Bloque, type Evento, type Mensaje } from './api';
import { aplicar, consultasAfectadas, describir } from './propuestas';
import './coach.css';

const PROPUESTAS = new Set(['proponer_cambio_ejercicio', 'proponer_peso', 'proponer_cambio_documento', 'proponer_memoria', 'proponer_olvidar']);
const CONSULTAS: Record<string, string> = { leer_plan: 'Revisando tu plan', leer_historial: 'Revisando tu historial', leer_cuerpo: 'Revisando peso y medidas', leer_documento: 'Leyendo tu protocolo' };
const SUGERENCIAS = ['¿Qué cargas me tocan hoy?', '¿Cómo voy de peso para la meta?', '¿Qué me falta para las dominadas 3 × 8?', 'Revisa mi última sesión'];

type EnCurso = { texto: string; consultando: string | null; propuestas: { id: string; nombre: string; entrada: Record<string, unknown> }[] };

export default function CoachPage() {
  const conversaciones = useConversaciones();
  const [convId, setConvId] = useState<string | null | undefined>(undefined);
  const actual = convId === undefined ? conversaciones.data?.[0]?.id ?? null : convId;
  const mensajes = useMensajes(actual);
  const refrescar = useRefrescarChat();
  const plan = usePlan();
  const qc = useQueryClient();

  const [texto, setTexto] = useState('');
  const [enCurso, setEnCurso] = useState<EnCurso | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [apagado, setApagado] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const cajaTexto = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [mensajes.data, enCurso?.texto, enCurso?.propuestas.length]);
  // El textarea crece con el texto (hasta 5 líneas) en vez de cortarlo.
  useEffect(() => {
    const el = cajaTexto.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [texto]);

  const nombreEj = (id: string) => plan.data?.plan.ejercicios[id]?.nombre ?? id;

  async function mandar(t: string) {
    const limpio = t.trim();
    if (!limpio || enCurso) return;
    // lo que el usuario decidió sobre propuestas anteriores viaja con su mensaje
    const cuerpo = avisos.length ? `[La app: ${avisos.join('; ')}]\n\n${limpio}` : limpio;
    setTexto('');
    setError(null);
    setEnCurso({ texto: '', consultando: null, propuestas: [] });
    let id = actual;
    try {
      await enviar(cuerpo, actual, isoLocal(), (e: Evento) => {
        if (e.tipo === 'conversacion') { id = e.id; if (!actual) setConvId(e.id); }
        else if (e.tipo === 'texto') setEnCurso(c => c && { ...c, texto: c.texto + e.delta, consultando: null });
        else if (e.tipo === 'consultando') setEnCurso(c => c && { ...c, consultando: CONSULTAS[e.nombre] ?? 'Consultando' });
        else if (e.tipo === 'propuesta') setEnCurso(c => c && { ...c, propuestas: [...c.propuestas, e] });
        else if (e.tipo === 'error') setError(e.mensaje);
      });
      setAvisos([]);
    } catch (err) {
      if (err instanceof CoachApagado) setApagado(err.message);
      else setError((err as Error).message);
      setTexto(limpio);
    } finally {
      refrescar(id);
      await qc.refetchQueries({ queryKey: ['mensajes', id] });
      setEnCurso(null);
    }
  }

  async function decidir(m: Mensaje, b: Extract<Bloque, { type: 'tool_use' }>, si: boolean) {
    try {
      if (si) {
        await aplicar(b.name, b.input);
        for (const k of consultasAfectadas(b.name, b.input)) qc.invalidateQueries({ queryKey: k });
      }
      await marcarDecision(m, b.id, si ? 'aplicada' : 'descartada');
      setAvisos(a => [...a, `${si ? 'aplicó' : 'descartó'} "${describir(b.name, b.input, nombreEj)}"`]);
      qc.invalidateQueries({ queryKey: ['mensajes', actual] });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const nueva = <button className="enlace" onClick={() => { setConvId(null); setAvisos([]); }} disabled={!!enCurso}>Nueva</button>;

  return (
    <Pantalla titulo="Coach" accion={nueva}>
      {conversaciones.data && conversaciones.data.length > 1 && (
        <select className="hilos" aria-label="Conversación" value={actual ?? ''} onChange={e => setConvId(e.target.value || null)}>
          <option value="">Conversación nueva</option>
          {conversaciones.data.map(c => <option key={c.id} value={c.id}>{c.titulo ?? 'Sin título'}</option>)}
        </select>
      )}

      {apagado && <p className="apagado">{apagado} Cuando cargues créditos en console.anthropic.com, la clave se guarda como secreto en Supabase y esto se enciende solo.</p>}

      <div className="chat" aria-live="polite">
        {conversaciones.isPending && <Cargando />}
        {conversaciones.error && <Fallo error={conversaciones.error} />}
        {!actual && !enCurso && (
          <div className="bienvenida">
            <p>Pregúntame por tus cargas, tu peso, tu comida o tus metas. Leo tus datos de la app antes de responder, y si algo conviene cambiarlo te lo propongo para que tú decidas.</p>
            <div className="sugerencias">{SUGERENCIAS.map(s => <button key={s} className="chip" onClick={() => mandar(s)}>{s}</button>)}</div>
          </div>
        )}

        {mensajes.data?.map(m => <Burbujas key={m.id} m={m} nombreEj={nombreEj} decidir={decidir} enCurso={!!enCurso} />)}

        {enCurso && (
          <>
            {enCurso.texto && <div className="burbuja coach"><Texto t={enCurso.texto} /></div>}
            {enCurso.propuestas.map(p => <div key={p.id} className="propuesta pendiente"><b>Propuesta</b><span>{describir(p.nombre, p.entrada, nombreEj)}</span></div>)}
            {(!enCurso.texto || enCurso.consultando) && <p className="pensando">{enCurso.consultando ?? 'Pensando'}…</p>}
          </>
        )}
        {error && <p className="error">{error}</p>}
        <div ref={fin} />
      </div>

      <form className="redactar" onSubmit={e => { e.preventDefault(); mandar(texto); }}>
        {avisos.length > 0 && <p className="avisos">Le aviso al coach: {avisos.join(' · ')}</p>}
        <textarea
          rows={1} value={texto} placeholder="Escribe al coach…" aria-label="Mensaje"
          ref={cajaTexto}
          onChange={e => setTexto(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); mandar(texto); } }}
        />
        <button className="boton primario" disabled={!texto.trim() || !!enCurso} aria-label="Enviar">↑</button>
      </form>
    </Pantalla>
  );
}

function Burbujas({ m, nombreEj, decidir, enCurso }: {
  m: Mensaje; nombreEj: (id: string) => string; enCurso: boolean;
  decidir: (m: Mensaje, b: Extract<Bloque, { type: 'tool_use' }>, si: boolean) => void;
}) {
  const bloques = Array.isArray(m.contenido) ? m.contenido : [];
  if (m.rol === 'user') {
    // el bloque de contexto (fecha y memoria) lo agrega la función: no se muestra
    const esContexto = (t: string) => t.startsWith('(Hoy es ');
    const texto = bloques
      .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && !esContexto(String(b.text)))
      .map(b => b.text).join('\n');
    if (!texto) return null; // resultados de herramientas: no se muestran
    const limpio = texto.startsWith('(Hoy es ') ? texto.replace(/^\(Hoy es [^)]*\)\n\n/, '') : texto;
    const aviso = limpio.match(/^\[La app: (.*?)\]\n\n/);
    return (
      <>
        {aviso && <p className="aviso-app">{aviso[1]}</p>}
        <div className="burbuja yo">{aviso ? limpio.slice(aviso[0].length) : limpio}</div>
      </>
    );
  }
  return (
    <>
      {bloques.map((b, i) => {
        if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) return <div key={i} className="burbuja coach"><Texto t={b.text} /></div>;
        if (b.type === 'tool_use' && PROPUESTAS.has(String(b.name))) {
          const uso = b as Extract<Bloque, { type: 'tool_use' }>;
          const decision = m.decisiones?.[uso.id];
          return (
            <div key={i} className={`propuesta ${decision ?? 'pendiente'}`}>
              <b>{decision === 'aplicada' ? 'Aplicada' : decision === 'descartada' ? 'Descartada' : 'Propuesta'}</b>
              <span>{describir(uso.name, uso.input, nombreEj)}</span>
              {typeof uso.input.motivo === 'string' && <small>{uso.input.motivo}</small>}
              {!decision && (
                <div className="acciones">
                  <button className="boton" disabled={enCurso} onClick={() => decidir(m, uso, false)}>Descartar</button>
                  <button className="boton ok" disabled={enCurso} onClick={() => decidir(m, uso, true)}>Aplicar</button>
                </div>
              )}
            </div>
          );
        }
        return null;
      })}
    </>
  );
}

// Markdown mínimo: párrafos, listas con "-", **negrita**. Sin HTML crudo.
function Texto({ t }: { t: string }) {
  const negrita = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
  const lineas = t.split('\n');
  const out: ReactNode[] = [];
  let lista: ReactNode[] = [];
  const cerrar = () => { if (lista.length) { out.push(<ul key={`l${out.length}`}>{lista}</ul>); lista = []; } };
  lineas.forEach((l, i) => {
    const m = l.match(/^\s*[-•*]\s+(.*)/);
    if (m?.[1] != null) { lista.push(<li key={i}>{negrita(m[1])}</li>); return; }
    cerrar();
    if (l.trim()) out.push(<p key={i}>{negrita(l.replace(/^#+\s*/, ''))}</p>);
  });
  cerrar();
  return <>{out}</>;
}
