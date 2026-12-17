import { useDocumento } from '../../datos/documentos';
import { sb } from '../../shared/api/supabase';
import { Cargando, Fallo, Tarjeta } from '../../shared/ui/ui';

export default function Perfil() {
  const perfil = useDocumento('perfil');
  if (perfil.error) return <Fallo error={perfil.error} />;
  if (!perfil.data) return <Cargando />;
  const p = perfil.data.contenido;
  const l = p.limites;
  const filas: [string, string][] = [
    ['Edad', `${p.edad} años`],
    ['Estatura', `${p.estatura_cm} cm`],
    ['Grasa estimada', `${p.grasa_estimada_pct} %`],
    ['Muñeca · tobillo', `${p.estructura.muneca_cm} · ${p.estructura.tobillo_cm} cm`],
  ];

  return (
    <>
      <Tarjeta>
        <ul className="lista">{filas.map(([k, v]) => <li key={k} className="fila"><b>{k}</b><span>{v}</span></li>)}</ul>
      </Tarjeta>

      <h2 className="seccion">Límites (FFMI y Casey Butt)</h2>
      <Tarjeta>
        <ul className="lista">
          <li className="fila"><b>FFMI hoy</b><span className="valor">{l.ffmi_hoy}</span></li>
          <li className="fila"><b>Techo realista</b><span className="valor">{l.ffmi_techo_realista.join('–')}</span></li>
          <li className="fila"><b>Límite natural</b><span className="valor">{l.ffmi_limite_natural}</span></li>
          <li className="fila"><b>Peso techo realista</b><span className="valor">{l.peso_techo_realista_lb.join('–')} lb</span></li>
          {Object.entries(l.casey_butt_cm).map(([k, v]) => <li key={k} className="fila"><b style={{ textTransform: 'capitalize' }}>Máx. {k}</b><span className="valor">{v} cm</span></li>)}
        </ul>
      </Tarjeta>
      <p className="pie-grafica sangria">{l.nota}</p>

      {p.restricciones.length > 0 && (
        <>
          <h2 className="seccion">Restricciones</h2>
          <Tarjeta><ul className="lista">{p.restricciones.map(r => <li key={r} className="fila"><span>{r}</span></li>)}</ul></Tarjeta>
        </>
      )}

      <button className="enlace" onClick={() => sb.auth.signOut()}>Cerrar sesión</button>
    </>
  );
}
