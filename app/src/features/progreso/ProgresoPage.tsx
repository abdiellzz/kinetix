import { Link } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { cargaDeTrabajo, evaluar } from '../../dominio/progresion';
import { fmtCarga, fmtSets } from '../../shared/lib/formato';
import { Cargando, Fallo, Pantalla, Pastilla, Tarjeta } from '../../shared/ui/ui';
import './progreso.css';

// Un ejercicio por fila, agrupados por sesión, con su última marca y hacia dónde va.
export default function ProgresoPage() {
  const plan = usePlan();
  const hist = useHistorial();
  if (plan.error || hist.error) return <Pantalla titulo="Progreso"><Fallo error={plan.error ?? hist.error} /></Pantalla>;
  if (!plan.data || !hist.data) return <Pantalla titulo="Progreso"><Cargando /></Pantalla>;

  const { plan: p } = plan.data;
  const h = hist.data.porEjercicio;
  const vistos = new Set<string>();

  return (
    <Pantalla titulo="Progreso" sobre={`${hist.data.entrenos.length} entrenos desde el ${new Date(p.inicio + 'T12:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'short' })}`}>
      {p.ciclo.map(sid => {
        const s = p.sesiones[sid];
        const ids = (s?.ejercicios ?? []).map(r => (typeof r === 'string' ? r : r.id)).filter(id => !vistos.has(id));
        ids.forEach(id => vistos.add(id));
        if (!ids.length) return null;
        return (
          <div key={sid}>
            <h2 className="seccion">{s?.nombre ?? sid}</h2>
            <Tarjeta>
              <ul className="lista">
                {ids.map(id => {
                  const regs = h[id] ?? [];
                  const u = regs[regs.length - 1];
                  const primero = regs.find(r => cargaDeTrabajo(r.sets) != null);
                  const delta = u && primero ? (cargaDeTrabajo(u.sets) ?? 0) - (cargaDeTrabajo(primero.sets) ?? 0) : 0;
                  return (
                    <li key={id}>
                      <Link to={`/progreso/${id}`} className="fila">
                        <div>
                          <b>{p.ejercicios[id]?.nombre ?? id}</b>
                          <span className="sub">
                            {u ? <>{fmtSets(u.sets)} · <Pastilla ev={evaluar(p, id, regs, sid)} /></> : 'sin registros en este bloque'}
                          </span>
                        </div>
                        <span className="valor">
                          {fmtCarga(p.ejercicios[id]?.carga ?? null)}
                          {delta !== 0 && <small className={delta > 0 ? 'delta sube' : 'delta baja'}>{delta > 0 ? '+' : ''}{delta}</small>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Tarjeta>
          </div>
        );
      })}
    </Pantalla>
  );
}
