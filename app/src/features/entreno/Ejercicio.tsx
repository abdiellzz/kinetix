import { useState } from 'react';
import { cargaDeHoy, cargaDeTrabajo, ejercicioEn, evaluar, objetivo, type Plan, type Registro } from '../../dominio/progresion';
import { fmtCarga, fmtSets } from '../../shared/lib/formato';
import { Pastilla, Paso } from '../../shared/ui/ui';
import { visualEjercicio } from './catalogoVisual';
import type { SerieGuardada } from './api';

export type Menu = { subir?: () => void; bajar?: () => void; reemplazar?: () => void; quitar?: () => void };

type Props = {
  id: string; plan: Plan; sesionId: string | null; nombre: string; hist: Registro[]; hechas: SerieGuardada[];
  abierto: boolean; alternar: () => void; registrar: (carga: number | null, reps: number) => Promise<void>; borrar: (serieId: string) => void;
  menu: Menu; nota: string; anotar: (texto: string) => void;
};

export default function Ejercicio(p: Props) {
  const ej = ejercicioEn(p.plan, p.sesionId, p.id);
  const ev = evaluar(p.plan, p.id, p.hist, p.sesionId);
  const meta = cargaDeHoy(p.plan, p.id, ev);
  const ultima = p.hist[p.hist.length - 1];
  const completo = p.hechas.length >= ej.series;

  // sugerencia: lo último de hoy; si no, lo de la última vez a esa carga; si no, el piso del rango
  const previa = p.hechas[p.hechas.length - 1];
  const repsUltima = ultima && meta === cargaDeTrabajo(ultima.sets) ? ultima.sets.find(s => s.carga === meta)?.reps : undefined;
  // Sugerencia que debe mostrarse salvo que el usuario haya tocado los pasos a mano.
  const sugeridaCarga = previa?.carga ?? meta;
  const repBase = ej.reps[0];
  const sugeridaReps = previa?.reps ?? repsUltima ?? repBase;
  const [carga, setCarga] = useState<number | null>(sugeridaCarga);
  const [reps, setReps] = useState(sugeridaReps);
  const [tocoCarga, setTocoCarga] = useState(false);
  const [tocoReps, setTocoReps] = useState(false);
  // Ajuste durante el render (patrón de React para "props que cambian"): si cambia la
  // sugerencia y el usuario no la editó a mano, se actualiza sin efecto intermedio.
  const [cargaPrevia, setCargaPrevia] = useState(sugeridaCarga);
  if (cargaPrevia !== sugeridaCarga) {
    setCargaPrevia(sugeridaCarga);
    if (!tocoCarga) setCarga(sugeridaCarga);
  }
  const [repsPrevias, setRepsPrevias] = useState(sugeridaReps);
  if (repsPrevias !== sugeridaReps) {
    setRepsPrevias(sugeridaReps);
    if (!tocoReps) setReps(sugeridaReps);
  }
  const [guardando, setGuardando] = useState(false);
  const [opciones, setOpciones] = useState(false);
  const [editandoNota, setEditandoNota] = useState(false);
  const [borrador, setBorrador] = useState(p.nota);
  const notaAnterior = ultima?.nota;
  const guardarNota = () => { setEditandoNota(false); if (borrador.trim() !== p.nota) p.anotar(borrador); };
  const accion = (f?: () => void) => () => { setOpciones(false); f?.(); };
  const paso = ej.paso ?? 5;
  const visual = visualEjercicio(p.id);

  async function confirmar() {
    setGuardando(true);
    try {
      await p.registrar(carga, reps);
      // registró: la sugerencia vuelve a seguir el plan/la última serie
      setTocoCarga(false);
      setTocoReps(false);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className={`ejercicio ${completo ? 'completo' : ''} ${p.abierto ? 'abierto' : ''}`}>
      <div className="ejercicio-fila">
        <button className={`ejercicio-cab ${visual ? 'con-miniatura' : ''}`} onClick={p.alternar} aria-expanded={p.abierto}>
          {visual && <img className="ejercicio-miniatura" src={visual.src} alt="" aria-hidden="true" />}
          <span className="nombre">{p.nombre}</span>
          <span className="carga">{fmtCarga(meta)}</span>
          <span className="sub">
            {ej.series} × {ej.reps[0]}–{ej.reps[1]} · <Pastilla ev={ev} />
            {ultima && <> · última {fmtSets(ultima.sets)}</>}
          </span>
        </button>
        <button className="ejercicio-mas" onClick={() => setOpciones(!opciones)} aria-expanded={opciones} aria-label={`Opciones de ${p.nombre}`}>⋯</button>
      </div>
      {p.abierto && visual && <figure className="ejercicio-demo"><img src={visual.src} alt={visual.alt} /><figcaption>{visual.grupo} · “{visual.titulo}” · {visual.autor}{visual.fuente && <> · <a href={visual.fuente} target="_blank" rel="noreferrer">fuente</a></>}{visual.licenciaUrl ? <> · <a href={visual.licenciaUrl} target="_blank" rel="noreferrer">{visual.licencia}</a></> : ` · ${visual.licencia}`}</figcaption></figure>}
      {opciones && (
        <div className="ejercicio-menu">
          <button onClick={accion(p.menu.subir)} disabled={!p.menu.subir}>↑ Subir</button>
          <button onClick={accion(p.menu.bajar)} disabled={!p.menu.bajar}>↓ Bajar</button>
          <button onClick={accion(() => { setBorrador(p.nota); setEditandoNota(true); })}>{p.nota ? 'Editar nota' : 'Nota'}</button>
          <button onClick={accion(p.menu.reemplazar)} disabled={!p.menu.reemplazar}>Reemplazar</button>
          <button className="peligro" onClick={accion(p.menu.quitar)} disabled={!p.menu.quitar}>Quitar</button>
          {p.hechas.length > 0 && <small>Con series registradas no se puede reemplazar ni quitar: bórralas primero.</small>}
        </div>
      )}

      {editandoNota ? (
        <div className="nota-edicion">
          <textarea
            autoFocus rows={2} value={borrador} placeholder="Drop set en la última, agarre cerrado, molestia en el hombro…"
            onChange={e => setBorrador(e.target.value)} aria-label={`Nota de ${p.nombre}`}
          />
          <div>
            <button className="enlace" onClick={() => { setBorrador(p.nota); setEditandoNota(false); }}>Cancelar</button>
            <button className="boton primario" onClick={guardarNota}>Guardar nota</button>
          </div>
        </div>
      ) : p.nota ? (
        <button className="nota-hoy" onClick={() => { setBorrador(p.nota); setEditandoNota(true); }} aria-label="Editar nota">✎ {p.nota}</button>
      ) : null}

      <div className="hechas">
        {Array.from({ length: Math.max(ej.series, p.hechas.length) }, (_, i) => {
          const s = p.hechas[i];
          if (!s) return <span key={i} className="serie" />;
          return (
            <button key={s.id} className="serie hecha" disabled={!p.abierto} onClick={() => p.borrar(s.id)} aria-label={p.abierto ? `Borrar serie ${s.carga == null ? '' : `${s.carga}×`}${s.reps}` : undefined}>
              {s.carga == null ? '' : `${s.carga}×`}{s.reps}{p.abierto && <i> ✕</i>}
            </button>
          );
        })}
      </div>

      {p.abierto && (
        <div className={`entrada ${ej.carga == null ? 'sin-carga' : ''}`}>
          {ej.carga != null && (
            <Paso etiqueta="lb" valor={carga ?? 0} menos={() => { setTocoCarga(true); setCarga(Math.max(0, (carga ?? 0) - paso)); }} mas={() => { setTocoCarga(true); setCarga((carga ?? 0) + paso); }} />
          )}
          <Paso etiqueta="reps" valor={reps} menos={() => { setTocoReps(true); setReps(Math.max(0, reps - 1)); }} mas={() => { setTocoReps(true); setReps(reps + 1); }} />
          <button className="confirmar" onClick={confirmar} disabled={guardando} aria-label="Registrar serie">{guardando ? '…' : '✓'}</button>
          {p.plan.ejercicios[p.id]?.nota && <p className="nota">{p.plan.ejercicios[p.id]?.nota}</p>}
          {notaAnterior && <p className="nota">La vez pasada: “{notaAnterior}”</p>}
          <p className="nota">Meta: {objetivo(ej.series, ej.reps[1])} · {ev.detalle}</p>
        </div>
      )}
    </section>
  );
}
