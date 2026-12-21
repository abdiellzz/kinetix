import { useDocumento } from '../../datos/documentos';
import { isoLocal } from '../../dominio/progresion';
import { fmtFechaCorta } from '../../shared/lib/formato';
import { Cargando, Fallo, Tarjeta } from '../../shared/ui/ui';

export default function Metas() {
  const bloque = useDocumento('bloque');
  if (bloque.error) return <Fallo error={bloque.error} />;
  if (!bloque.data) return <Cargando />;
  const b = bloque.data.contenido;
  const hoy = isoLocal();
  const proximo = b.hitos.find(h => h.fecha >= hoy);

  return (
    <>
      {b.reanudacion && <p className="intro">{b.reanudacion.horizonte} Gimnasio {b.reanudacion.gimnasio.split(';')[0]} desde el {fmtFechaCorta(b.reanudacion.fecha)}.</p>}

      <h2 className="seccion">Fases</h2>
      {b.fases.map(f => {
        const actual = f.desde <= hoy && hoy <= f.hasta;
        return (
          <Tarjeta key={f.n} className={`relleno fase ${actual ? 'actual' : f.hasta < hoy ? 'pasada' : ''}`}>
            <p className="fase-cab"><b>Fase {f.n} · {f.nombre}</b><span>{fmtFechaCorta(f.desde)} – {fmtFechaCorta(f.hasta)}{actual ? ' · ahora' : ''}</span></p>
            <ul className="metas">{f.metas.map(m => <li key={m}>{m}</li>)}</ul>
          </Tarjeta>
        );
      })}

      <h2 className="seccion">Hitos</h2>
      <Tarjeta>
        <ul className="lista">
          {b.hitos.map(h => (
            <li key={h.fecha + h.que} className={`fila hito ${h.fecha < hoy ? 'pasado' : ''} ${h === proximo ? 'proximo' : ''}`}>
              <div><b>{fmtFechaCorta(h.fecha)}</b><span className="sub">{h.que}</span></div>
              {h === proximo && <span className="pastilla progreso">próximo</span>}
            </li>
          ))}
        </ul>
      </Tarjeta>
      {b.fiestas && <p className="aviso">{b.fiestas}</p>}

      <h2 className="seccion">Pendientes</h2>
      <Tarjeta>
        <ul className="lista">
          {b.pendientes.map(p => <li key={p.que} className="fila"><div><b>{p.que}</b><span className="sub">{p.estado}{p.por_que ? ` · ${p.por_que}` : ''}</span></div></li>)}
        </ul>
      </Tarjeta>
    </>
  );
}
