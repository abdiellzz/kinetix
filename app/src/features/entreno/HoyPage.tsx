import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { usePlan } from '../../datos/plan';
import { isoLocal } from '../../dominio/progresion';
import { itemsDesdeRutina, rutinasSugeridasPara, textoDias } from '../../dominio/rutinas';
import { fmtFechaCorta, fmtFechaLarga } from '../../shared/lib/formato';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { useEntrenoAbierto, useIniciarEntreno } from './api';
import { infoEjercicioDe } from './formatoSeries';
import './entreno.css';

export default function HoyPage() {
  const plan = usePlan();
  const abierto = useEntrenoAbierto();
  const iniciar = useIniciarEntreno();
  const navigate = useNavigate();

  const [iniciandoId, setIniciandoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const hoyIso = isoLocal();
  const rutinas = (plan.data?.rutinas ?? []).filter(r => !r.archivada);
  const sugeridas = rutinasSugeridasPara(rutinas, hoyIso);
  const activasSugerencia = rutinas.slice(0, 3);

  const empezarRutina = async (rId: string) => {
    const r = rutinas.find(x => x.id === rId);
    if (!r) return;
    setAviso(null);
    if (abierto.data) {
      navigate(`/entrenar/sesion/${abierto.data.id}`);
      return;
    }
    setIniciandoId(r.id);
    try {
      const id = await iniciar.mutateAsync({ sesionId: r.id, titulo: r.nombre, items: itemsDesdeRutina(r) });
      navigate(`/entrenar/sesion/${id}`);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo empezar la rutina.');
    } finally {
      setIniciandoId(null);
    }
  };

  return (
    <Pantalla titulo="Hoy" sobre={fmtFechaLarga(hoyIso)} accion={<Link to="/perfil" className="enlace">Mi perfil</Link>}>
      {abierto.data && (
        <section className="tarjeta relleno reanudar-card">
          <div className="reanudar-info">
            <span className="punto-vivo" aria-hidden="true" />
            <div>
              <b>Tu entreno sigue abierto</b>
              <p className="sub-rutina">{abierto.data.titulo} · {abierto.data.seriesCount} series guardadas</p>
            </div>
          </div>
          <Link to={`/entrenar/sesion/${abierto.data.id}`} className="boton primario ancho">Reanudar ahora</Link>
        </section>
      )}

      <section className="tarjeta relleno hoy-hero-entrenar">
        <div className="libre-top">
          <span className="libre-ico"><Icono nombre="entrenar" tamano="principal" /></span>
          <div>
            <h2 className="h2-tarjeta">Tu espacio para entrenar</h2>
            <p className="sub-rutina">Rutinas tuyas personalizadas, ejercicios propios, calentamientos que no suman de más y notas solo para ti.</p>
          </div>
        </div>
        <Link to="/entrenar" className="boton primario ancho hoy-btn-hub">Ir a Entrenar y mis rutinas</Link>
      </section>

      {aviso && <div className="fallo" role="alert">{aviso}</div>}

      <div className="hub-seccion-cab">
        <h2 className="seccion hub-titulo-seccion">{sugeridas.length ? 'Lo que toca hoy' : 'Tus rutinas listas para usar'}</h2>
        <Link to="/entrenar/nueva" className="enlace">+ Crear rutina</Link>
      </div>

      {plan.isPending && <Cargando texto="Cargando tus rutinas…" />}
      {plan.error && <Fallo error={plan.error} reintentar={() => void plan.refetch()} />}

      {plan.data && !rutinas.length && (
        <div className="tarjeta relleno">
          <p className="sub-rutina">Todavía no tienes rutinas creadas aquí. En menos de un minuto creas la tuya o partes de una plantilla.</p>
          <Link to="/entrenar/nueva" className="boton primario ancho">Crear mi primera rutina</Link>
        </div>
      )}

      {(sugeridas.length ? sugeridas : activasSugerencia).map(r => (
        <section key={r.id} className="tarjeta relleno hoy-rutina-card">
          <div className="hoy-rutina-cab">
            <div>
              <b className="hoy-rutina-nombre">{r.nombre}</b>
              <p className="sub-rutina">{r.ejercicios.length} ejercicios · {textoDias(r)}</p>
            </div>
            <span className="tag-mini">{sugeridas.length ? 'Hoy' : textoDias(r)}</span>
          </div>
          <p className="sub-rutina hoy-rutina-preview">
            {r.ejercicios.slice(0, 4).map(l => infoEjercicioDe(plan.data, l.ejercicioId).nombre).join(' · ')}
            {r.ejercicios.length > 4 ? ` y ${r.ejercicios.length - 4} más` : ''}
          </p>
          <button type="button" className="boton primario ancho" disabled={iniciandoId === r.id} onClick={() => void empezarRutina(r.id)}>
            {iniciandoId === r.id ? 'Abriendo…' : abierto.data ? 'Ir a tu entreno abierto' : 'Empezar esta rutina'}
          </button>
        </section>
      ))}

      {plan.data && !sugeridas.length && rutinas.length > 3 && (
        <p className="ayuda-mini hoy-mas-info">Hay {rutinas.length - 3} rutinas más esperándote en Entrenar.</p>
      )}

      <h2 className="seccion">Tus herramientas</h2>
      <div className="hoy-atajos-grid">
        <Link to="/progreso" className="tarjeta relleno atajo-tile">
          <Icono nombre="ascenso" tamano="nav" />
          <b>Progreso</b>
        </Link>
        <Link to="/plan" className="tarjeta relleno atajo-tile">
          <Icono nombre="misiones" tamano="nav" />
          <b>Plan y nutrición</b>
        </Link>
        <Link to="/coach" className="tarjeta relleno atajo-tile">
          <Icono nombre="fuerza" tamano="nav" />
          <b>Coach</b>
        </Link>
      </div>

      <p className="ayuda-mini hoy-pie-fecha">
        Tus entrenos terminados se guardan en tu bitácora (última revisión {fmtFechaCorta(hoyIso)}).
      </p>
    </Pantalla>
  );
}
