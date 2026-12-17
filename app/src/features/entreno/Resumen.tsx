import { evaluar, isoLocal, type Plan, type Registro } from '../../dominio/progresion';
import { fmtSets } from '../../shared/lib/formato';
import { Pastilla, Tarjeta } from '../../shared/ui/ui';
import type { SerieGuardada } from './api';

type Props = {
  plan: Plan; anterior: Record<string, Registro[]>; series: SerieGuardada[]; sesionId: string | null; lista: string[]; notas: Record<string, string>;
  fijar: (id: string, carga: number) => void; reabrir: () => void; otro: () => void;
  guardarRutina?: { nombre: string; hacer: () => void; ocupado: boolean; hecho: boolean };
};

export default function Resumen(p: Props) {
  const filas = p.lista.flatMap(id => {
    const sets = p.series.filter(s => s.ejercicio_id === id).map(s => ({ carga: s.carga, reps: s.reps }));
    if (!sets.length) return [];
    const hoy: Registro = { fecha: isoLocal(), sesion: p.sesionId, sets };
    return [{ id, sets, ev: evaluar(p.plan, id, [...(p.anterior[id] ?? []), hoy], p.sesionId) }];
  });

  return (
    <>
      <p className="resumen-intro">Entreno terminado · {p.series.length} series. Esto propone la regla para la próxima vez:</p>
      <Tarjeta>
        <ul className="lista">
          {filas.map(f => {
            const prop = f.ev.propuesta;
            const pendiente = prop != null && !f.ev.aplicada && p.plan.ejercicios[f.id]?.carga !== prop;
            return (
              <li key={f.id} className="fila">
                <div>
                  <b>{p.plan.ejercicios[f.id]?.nombre ?? f.id}</b>
                  <span className="sub">{fmtSets(f.sets)} · <Pastilla ev={f.ev} /> {f.ev.detalle}</span>
                  {p.notas[f.id] && <span className="sub">“{p.notas[f.id]}”</span>}
                </div>
                {pendiente && <button className="boton primario" onClick={() => p.fijar(f.id, prop)}>Fijar {prop}</button>}
              </li>
            );
          })}
        </ul>
      </Tarjeta>
      {p.guardarRutina && (
        <Tarjeta className="relleno">
          {p.guardarRutina.hecho ? <p>Rutina {p.guardarRutina.nombre} actualizada.</p> : (
            <>
              <p>Cambiaste los ejercicios respecto a la rutina {p.guardarRutina.nombre}. ¿La actualizo con los de hoy?</p>
              <button className="boton primario" disabled={p.guardarRutina.ocupado} onClick={p.guardarRutina.hacer}>Actualizar rutina</button>
            </>
          )}
        </Tarjeta>
      )}
      <div className="resumen-pie">
        <button className="enlace" onClick={p.reabrir}>Reabrir el entreno</button>
        <button className="enlace" onClick={p.otro}>Empezar otro</button>
      </div>
    </>
  );
}
