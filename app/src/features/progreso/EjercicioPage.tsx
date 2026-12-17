import { Link, useParams } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { cargaDeTrabajo, evaluar } from '../../dominio/progresion';
import { fmtCarga, fmtFechaLarga, fmtSets } from '../../shared/lib/formato';
import Grafica from '../../shared/ui/Grafica';
import { Cargando, Fallo, Pantalla, Pastilla, Tarjeta } from '../../shared/ui/ui';
import './progreso.css';

export default function EjercicioPage() {
  const { ejercicioId = '' } = useParams();
  const plan = usePlan();
  const hist = useHistorial();
  const volver = <Link to="/progreso" className="enlace">← Progreso</Link>;
  if (plan.error || hist.error) return <Pantalla titulo="Ejercicio" accion={volver}><Fallo error={plan.error ?? hist.error} /></Pantalla>;
  if (!plan.data || !hist.data) return <Pantalla titulo="Ejercicio" accion={volver}><Cargando /></Pantalla>;

  const { plan: p, catalogo } = plan.data;
  const ej = p.ejercicios[ejercicioId];
  if (!ej) return <Pantalla titulo="No existe" accion={volver}><p className="vacio">Ese ejercicio no está en el catálogo.</p></Pantalla>;
  const regs = hist.data.porEjercicio[ejercicioId] ?? [];
  const ev = evaluar(p, ejercicioId, regs, regs[regs.length - 1]?.sesion ?? null);
  const puntos = regs.flatMap(r => { const c = cargaDeTrabajo(r.sets); return c == null ? [] : [{ fecha: r.fecha, valor: c }]; });
  const repsTotales = regs.map(r => r.sets.reduce((a, s) => a + s.reps, 0));

  return (
    <Pantalla titulo={catalogo[ejercicioId]?.nombre ?? ej.nombre} sobre={`${ej.series} × ${ej.reps[0]}–${ej.reps[1]} · ${fmtCarga(ej.carga)}`} accion={volver}>
      <Tarjeta className="relleno">
        <p className="estado"><Pastilla ev={ev} /> {ev.detalle}</p>
        {ej.carga == null
          ? <Grafica puntos={regs.flatMap((r, i) => { const v = repsTotales[i]; return v === undefined ? [] : [{ fecha: r.fecha, valor: v }]; })} unidad="reps totales" />
          : <Grafica puntos={puntos} unidad="lb" />}
        <p className="pie-grafica">{ej.carga == null ? 'Repeticiones totales por sesión' : 'Carga de trabajo por sesión (la que más series acumula)'}</p>
        {ej.nota && <p className="nota-ej">{ej.nota}</p>}
      </Tarjeta>

      <h2 className="seccion">Sesiones</h2>
      <Tarjeta>
        <ul className="lista">
          {[...regs].reverse().map((r, i) => (
            <li key={r.fecha + i} className="fila">
              <div>
                <b style={{ textTransform: 'capitalize' }}>{fmtFechaLarga(r.fecha)}</b>
                {r.nota && <span className="sub">“{r.nota}”</span>}
              </div>
              <span className="valor">{fmtSets(r.sets)}</span>
            </li>
          ))}
          {!regs.length && <li className="vacio">Sin registros en este bloque.</li>}
        </ul>
      </Tarjeta>
    </Pantalla>
  );
}
