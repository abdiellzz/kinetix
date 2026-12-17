import { useMemo, useState } from 'react';
import { useHistorial, usePlan } from '../../datos/plan';
import { usePerfil } from '../social/api';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { actividadPorMusculo, colorPorRecencia, MUSCULOS, rangoMuscular, type MusculoId } from './musculos';
import './perfil.css';

const zonas: { id: MusculoId; d: string }[] = [
  { id: 'hombros', d: 'M37 77 Q47 70 58 77 L62 90 Q51 97 41 91Z' },
  { id: 'hombros', d: 'M63 77 Q74 70 83 77 L79 91 Q69 97 59 90Z' },
  { id: 'pecho', d: 'M42 94 Q51 91 60 94 L59 111 Q51 116 43 110Z' },
  { id: 'pecho', d: 'M61 94 Q70 91 79 94 L78 110 Q70 116 62 111Z' },
  { id: 'brazos', d: 'M34 94 Q39 91 43 96 L40 128 Q37 133 33 128Z' },
  { id: 'brazos', d: 'M78 96 Q83 91 88 94 L89 128 Q85 133 82 128Z' },
  { id: 'abdomen', d: 'M45 114 Q60 111 76 114 L73 151 Q60 156 48 151Z' },
  { id: 'cuadriceps', d: 'M46 157 Q54 154 60 157 L59 207 Q53 212 45 207Z' },
  { id: 'cuadriceps', d: 'M62 157 Q69 154 76 157 L77 207 Q68 212 62 207Z' },
  { id: 'pantorrillas', d: 'M47 259 Q53 256 59 259 L57 300 Q51 304 46 300Z' },
  { id: 'pantorrillas', d: 'M63 259 Q69 256 75 259 L76 300 Q70 304 64 300Z' },
  { id: 'espalda', d: 'M40 84 Q60 75 81 84 L77 122 Q60 133 44 122Z' },
  { id: 'espalda', d: 'M43 124 Q60 130 78 124 L76 151 Q60 158 46 151Z' },
  { id: 'brazos', d: 'M34 94 Q39 91 43 96 L40 128 Q37 133 33 128Z' },
  { id: 'brazos', d: 'M78 96 Q83 91 88 94 L89 128 Q85 133 82 128Z' },
  { id: 'gluteos', d: 'M45 154 Q60 149 77 154 L76 178 Q60 187 46 178Z' },
  { id: 'isquios', d: 'M46 180 Q53 181 60 179 L59 219 Q53 224 45 218Z' },
  { id: 'isquios', d: 'M62 179 Q69 181 76 180 L77 218 Q69 224 62 219Z' },
  { id: 'pantorrillas', d: 'M47 259 Q53 256 59 259 L57 300 Q51 304 46 300Z' },
  { id: 'pantorrillas', d: 'M63 259 Q69 256 75 259 L76 300 Q70 304 64 300Z' },
];

function Figura({ lado, seleccionado, seleccionar, estados }: { lado: 'frente' | 'espalda'; seleccionado: MusculoId; seleccionar: (id: MusculoId) => void; estados: Record<MusculoId, string> }) {
  const zonasVista = lado === 'frente' ? zonas.slice(0, 11) : zonas.slice(11);
  const base = lado === 'frente'
    ? 'M60 24a16 16 0 1 0 0.1 0M54 42h12l3 26 14 8 8 49-7 5-7-39-5 54 8 15-3 67-8 9 8 48-7 57h-9l-5-50-5-35-4 35-5 50h-9l-7-57 8-48-8-9-3-67 8-15-5-54-7 39-7-5 8-49 14-8 3-26Z'
    : 'M60 24a16 16 0 1 0 0.1 0M54 42h12l3 26 14 8 8 49-7 5-7-39-5 54 8 15-3 67-8 9 8 48-7 57h-9l-5-50-5-35-4 35-5 50h-9l-7-57 8-48-8-9-3-67 8-15-5-54-7 39-7-5 8-49 14-8 3-26Z';
  return (
    <div className="pf-figura-col">
      <svg className="pf-figura" viewBox="0 0 120 330" role="img" aria-label={`Figura de cuerpo vista de ${lado}`}>
        <path className="pf-silueta" d={base} />
        {zonasVista.map((z, i) => (
          <path key={`${z.id}-${i}`} d={z.d} className={`pf-zona ${estados[z.id]} ${seleccionado === z.id ? 'elegida' : ''}`}
            role="button" tabIndex={0} aria-label={`${MUSCULOS.find(m => m.id === z.id)?.nombre ?? z.id}, ver rango`}
            onClick={() => seleccionar(z.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seleccionar(z.id); } }} />
        ))}
        <path className="pf-lineas" d="M60 42v111M44 111h32M46 154h29M60 157v57M50 230h20" />
      </svg>
      <span>{lado === 'frente' ? 'Frente' : 'Espalda'}</span>
    </div>
  );
}

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  const [seleccionado, setSeleccionado] = useState<MusculoId>('pecho');
  const datos = useMemo(() => actividadPorMusculo(historial.data?.porEjercicio ?? {}, Object.fromEntries(Object.entries(plan.data?.plan.ejercicios ?? {}).map(([id, e]) => [id, e.nombre]))), [historial.data, plan.data]);
  const niveles = useMemo(() => Object.fromEntries(MUSCULOS.map(m => [m.id, rangoMuscular(datos[m.id].series30)])) as Record<MusculoId, ReturnType<typeof rangoMuscular>>, [datos]);
  const estados = useMemo(() => Object.fromEntries(MUSCULOS.map(m => [m.id, colorPorRecencia(datos[m.id].ultima)])) as Record<MusculoId, string>, [datos]);
  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;
  const activo = MUSCULOS.find(m => m.id === seleccionado)!;
  const ultimo = datos[seleccionado].ultima;
  const fechaUltima = ultimo ? new Date(`${ultimo}T12:00:00`).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' }) : 'Sin entrenar';
  const nombre = perfil.data?.nombre || 'Atleta';
  const inicial = nombre.slice(0, 1).toUpperCase();

  return (
    <Pantalla titulo="Mi perfil" sobre="TU CUERPO · TU PROGRESO">
      <div className="pf-portada">
        <div className="pf-portada-orbe" aria-hidden="true" />
        <div className="pf-identidad">
          <div className="pf-avatar">{inicial}</div>
          <div><span className="pf-eyebrow">PERFIL DE ENTRENAMIENTO</span><h2>{nombre}</h2><p>@{perfil.data?.usuario ?? 'atleta'} · {historial.data.entrenos.length} entrenos</p></div>
          <span className="pf-nivel-global">NIVEL<br /><b>{historial.data.entrenos.length ? 'EN MARCHA' : 'INICIO'}</b></span>
        </div>
        <div className="pf-resumen"><span><b>{Object.values(datos).filter(d => d.series30 > 0).length}</b><small>zonas activas</small></span><span><b>{Object.values(datos).reduce((n, d) => n + d.series30, 0)}</b><small>series · 30 días</small></span><span><b>{historial.data.entrenos.length}</b><small>entrenos</small></span></div>
      </div>

      <section className="pf-panel">
        <div className="pf-panel-cab"><div><span className="pf-eyebrow">MAPA MUSCULAR</span><h2>Tu cuerpo, en movimiento</h2></div><span className="pf-dot">● EN VIVO</span></div>
        <div className="pf-mapa">
          <Figura lado="frente" seleccionado={seleccionado} seleccionar={setSeleccionado} estados={estados} />
          <div className="pf-mapa-centro"><span>TOCA<br />UNA ZONA</span><i>↓</i></div>
          <Figura lado="espalda" seleccionado={seleccionado} seleccionar={setSeleccionado} estados={estados} />
        </div>
        <div className="pf-leyenda"><span><i className="reciente" />Últimos 7 días</span><span><i className="activo" />Últimos 30 días</span><span><i className="antiguo" />Más de 30 días</span><span><i className="sin-datos" />Sin registros</span></div>
      </section>

      <section className="pf-rango" aria-live="polite">
        <div className="pf-rango-icono">{activo.nombre.slice(0, 1)}</div>
        <div className="pf-rango-info"><span className="pf-eyebrow">RANGO MUSCULAR · {activo.grupo.toUpperCase()}</span><h2>{activo.nombre} <b>{niveles[seleccionado].nombre}</b></h2><p>{datos[seleccionado].series30} series este mes · última sesión: {fechaUltima}</p><div className="pf-segmentos" aria-label={`Nivel ${niveles[seleccionado].nivel} de 4`}>{[1, 2, 3, 4].map(n => <i key={n} className={n <= niveles[seleccionado].nivel ? 'lleno' : ''} />)}</div><small>{niveles[seleccionado].detalle}</small></div>
      </section>

      <section className="pf-lista"><div className="pf-panel-cab"><div><span className="pf-eyebrow">TODAS LAS ZONAS</span><h2>Rangos por músculo</h2></div></div>
        <div className="pf-musculos">{MUSCULOS.map(m => <button key={m.id} className={seleccionado === m.id ? 'pf-musculo seleccionado' : 'pf-musculo'} onClick={() => setSeleccionado(m.id)}><span className={`pf-mini ${estados[m.id]}`} /><span><b>{m.nombre}</b><small>{datos[m.id].series30} series · {niveles[m.id].nombre}</small></span><span className="pf-barra"><i style={{ width: `${niveles[m.id].nivel * 25}%` }} /></span><strong>{niveles[m.id].nivel}/4</strong></button>)}</div>
      </section>
      <p className="pf-nota">Los rangos reflejan volumen de entrenamiento de los últimos 30 días, no una evaluación médica ni una medida directa de fuerza.</p>
    </Pantalla>
  );
}
