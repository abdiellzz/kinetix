import { useState } from 'react';
import { cargaDeHoy, ejercicioEn, evaluar, sesionDelDia, type Plan, type Registro } from '../../dominio/progresion';
import { fmtCarga, fmtFechaCorta } from '../../shared/lib/formato';
import { Tarjeta } from '../../shared/ui/ui';

type Props = {
  plan: Plan; hoy: string; hist: Record<string, Registro[]>; entrenos: { fecha: string; sesion_id: string | null }[];
  empezar: (sesionId: string | null) => void; ocupado: boolean;
};

const ids = (plan: Plan, sid: string) => (plan.sesiones[sid]?.ejercicios ?? []).map(r => (typeof r === 'string' ? r : r.id));

function haceCuanto(hoy: string, fecha: string) {
  const d = Math.round((Date.parse(hoy) - Date.parse(fecha)) / 86400000);
  return d === 0 ? 'hoy' : d === 1 ? 'ayer' : d < 7 ? `hace ${d} días` : fmtFechaCorta(fecha);
}

// Lista de rutinas para elegir qué entrenar hoy. La del día va marcada, pero la elección es tuya.
export default function Rutinas({ plan, hoy, hist, entrenos, empezar, ocupado }: Props) {
  const sugerida = sesionDelDia(plan, hoy, false);
  const [abierta, setAbierta] = useState<string | null>(sugerida?.fecha === hoy ? sugerida.id : null);

  return (
    <>
      <h2 className="seccion">Rutinas</h2>
      {plan.ciclo.map(sid => {
        const s = plan.sesiones[sid];
        if (!s) return null;
        const lista = ids(plan, sid);
        const ultima = entrenos.filter(e => e.sesion_id === sid).at(-1);
        const deHoy = sugerida?.id === sid && sugerida.fecha === hoy;
        const abierto = abierta === sid;
        return (
          <Tarjeta key={sid} className={`rutina ${abierto ? 'abierta' : ''}`}>
            <button className="rutina-cab" onClick={() => setAbierta(abierto ? null : sid)} aria-expanded={abierto}>
              <span className="nombre">{s.nombre}</span>
              {deHoy && <span className="pastilla progreso">toca hoy</span>}
              <span className="sub">
                {s.dia || 'Sin día'} · {lista.length} ejercicios{ultima && <> · última {haceCuanto(hoy, ultima.fecha)}</>}
              </span>
              {!abierto && <span className="resumen-ej">{lista.map(id => plan.ejercicios[id]?.nombre ?? id).join(', ')}</span>}
            </button>
            {abierto && (
              <>
                <ul className="lista">
                  {lista.map(id => {
                    const ej = ejercicioEn(plan, sid, id);
                    const carga = cargaDeHoy(plan, id, evaluar(plan, id, hist[id] ?? [], sid));
                    return (
                      <li key={id} className="fila">
                        <div><b>{ej.nombre}</b><span className="sub">{ej.series} × {ej.reps[0]}–{ej.reps[1]}</span></div>
                        <span className="valor">{fmtCarga(carga)}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="rutina-pie">
                  <button className="boton primario ancho" disabled={ocupado} onClick={() => empezar(sid)}>Empezar {s.nombre.split('·')[0]?.trim()}</button>
                </div>
              </>
            )}
          </Tarjeta>
        );
      })}
      <button className="boton ancho vacio-btn" disabled={ocupado} onClick={() => empezar(null)}>+ Empezar entreno vacío</button>
    </>
  );
}
