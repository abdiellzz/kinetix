import { useEffect, useState } from 'react';
import { sinEntreno, useCrearEjercicio, useEditarEjercicio, useGuardarRutina, useHistorial, usePlan } from '../../datos/plan';
import { ejercicioEn, isoLocal, type Plan } from '../../dominio/progresion';
import { fmtFechaLarga } from '../../shared/lib/formato';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { useAccionesEntreno, useEntrenoHoy, type EntrenoHoy } from './api';
import Ejercicio from './Ejercicio';
import Resumen from './Resumen';
import Descanso from './Descanso';
import Rutinas from './Rutinas';
import Selector from './Selector';
import './entreno.css';

const deRutina = (plan: Plan, sid: string | null) => (sid ? plan.sesiones[sid]?.ejercicios.map(r => (typeof r === 'string' ? r : r.id)) ?? [] : []);

// Ejercicios del entreno: su propia lista (o la de la rutina), más cualquiera que ya tenga series.
function listaDe(plan: Plan, e: NonNullable<EntrenoHoy>) {
  const base = e.entreno.ejercicios ?? deRutina(plan, e.entreno.sesion_id);
  // (un id que todavía no llega al catálogo, como uno recién creado, se omite hasta que llegue)
  return [...new Set([...base, ...e.series.map(s => s.ejercicio_id)])].filter(id => plan.ejercicios[id]);
}

export default function HoyPage() {
  const hoy = isoLocal();
  const plan = usePlan();
  const historial = useHistorial();
  const entrenoHoy = useEntrenoHoy(hoy);
  const acciones = useAccionesEntreno(hoy);
  const editar = useEditarEjercicio();
  const crear = useCrearEjercicio();
  const guardarRutina = useGuardarRutina();
  const [activo, setActivo] = useState<string | null>(null);
  const [selector, setSelector] = useState<{ modo: 'agregar' } | { modo: 'reemplazar'; id: string } | null>(null);
  const [eligiendo, setEligiendo] = useState(false); // ver rutinas aunque ya haya un entreno terminado hoy
  const [descartando, setDescartando] = useState(false);

  const error = plan.error ?? historial.error ?? entrenoHoy.error;
  if (error) return <Pantalla titulo="Hoy"><Fallo error={error} reintentar={() => { void plan.refetch(); void historial.refetch(); void entrenoHoy.refetch(); }} /></Pantalla>;
  if (!plan.data || !historial.data || entrenoHoy.isPending) return <Pantalla titulo="Hoy"><Cargando /></Pantalla>;

  const { plan: p, catalogo } = plan.data;
  const abierto = entrenoHoy.data ?? null;
  const fallo = acciones.empezar.error ?? acciones.registrar.error ?? acciones.fijarEjercicios.error ?? acciones.anotar.error ?? acciones.descartar.error ?? acciones.cerrar.error;

  // 1. Sin entreno empezado: elegir rutina
  if (!abierto || (eligiendo && abierto.entreno.terminado_at)) {
    return (
      <Pantalla titulo="Hoy" sobre={fmtFechaLarga(hoy)}>
        {fallo && <Fallo error={fallo} />}
        <Rutinas
          plan={p} hoy={hoy} hist={historial.data.porEjercicio} entrenos={historial.data.entrenos} ocupado={acciones.empezar.isPending}
          empezar={async sid => {
            await acciones.empezar.mutateAsync({ sesionId: sid, titulo: sid ? p.sesiones[sid]?.nombre ?? 'Rutina' : 'Entreno libre', ejercicios: deRutina(p, sid) });
            setEligiendo(false); setActivo(null);
          }}
        />
      </Pantalla>
    );
  }

  const { entreno, series } = abierto;
  const sesionId = entreno.sesion_id;
  const lista = listaDe(p, abierto);
  const anterior = sinEntreno(historial.data.porEjercicio, entreno.id);
  // Agrupa una vez por render (antes filtraba todas las series por cada ejercicio).
  const porEjercicio = new Map<string, typeof series>();
  for (const s of series) {
    const l = porEjercicio.get(s.ejercicio_id);
    if (l) l.push(s); else porEjercicio.set(s.ejercicio_id, [s]);
  }
  const hechasDe = (id: string) => porEjercicio.get(id) ?? [];
  const pendiente = (id: string) => hechasDe(id).length < ejercicioEn(p, sesionId, id).series;
  const enFoco = activo ?? lista.find(pendiente) ?? null;

  // 2. Entreno terminado: resumen y propuestas
  if (entreno.terminado_at) {
    const rutina = deRutina(p, sesionId);
    const cambio = !!sesionId && (rutina.length !== lista.length || rutina.some((id, i) => id !== lista[i]));
    return (
      <Pantalla titulo={entreno.titulo} sobre={fmtFechaLarga(hoy)}>
        <Resumen
          plan={p} anterior={anterior} series={series} sesionId={sesionId} lista={lista} notas={entreno.notas}
          fijar={(id, carga) => editar.mutate({ id, cambio: { carga } })}
          reabrir={() => acciones.cerrar.mutate(false)}
          otro={() => setEligiendo(true)}
          guardarRutina={sesionId && (cambio || guardarRutina.isSuccess) ? {
            nombre: p.sesiones[sesionId]?.nombre.split('·')[0]?.trim() ?? 'Rutina',
            hacer: () => guardarRutina.mutate({ sesionId, ejercicios: lista, plan: p }),
            ocupado: guardarRutina.isPending, hecho: guardarRutina.isSuccess,
          } : undefined}
        />
        {guardarRutina.error && <Fallo error={guardarRutina.error} />}
      </Pantalla>
    );
  }

  // 3. Entreno en curso
  const fijar = (nueva: string[]) => acciones.fijarEjercicios.mutate(nueva);
  const mover = (i: number, d: -1 | 1) => {
    const n = [...lista]; const a = n[i]; const b = n[i + d];
    if (a === undefined || b === undefined) return;
    n[i] = b; n[i + d] = a; fijar(n);
  };

  async function registrar(ejercicioId: string, carga: number | null, reps: number) {
    await acciones.registrar.mutateAsync({ ejercicioId, serie: { carga, reps } });
    // al completar un ejercicio, el foco pasa al siguiente pendiente
    if (hechasDe(ejercicioId).length + 1 >= ejercicioEn(p, sesionId, ejercicioId).series) setActivo(null);
  }

  function elegir(id: string) {
    if (selector?.modo === 'reemplazar') fijar(lista.map(x => (x === selector.id ? id : x)));
    else fijar([...lista, id]);
    setActivo(id);
    setSelector(null);
  }

  return (
    <Pantalla titulo={entreno.titulo} sobre={<Transcurrido desde={entreno.iniciado_at} />}>
      {fallo && <Fallo error={fallo} />}
      {!lista.length && <p className="vacio">Entreno vacío. Agrega el primer ejercicio.</p>}

      {lista.map((id, i) => {
        const libre = hechasDe(id).length === 0;
        return (
          <Ejercicio
            key={id} id={id} plan={p} sesionId={sesionId} nombre={catalogo[id]?.nombre ?? id}
            hist={anterior[id] ?? []} hechas={hechasDe(id)} abierto={enFoco === id}
            alternar={() => setActivo(enFoco === id ? null : id)}
            registrar={(c, r) => registrar(id, c, r)}
            borrar={sid => acciones.borrar.mutate(sid)}
            nota={entreno.notas[id] ?? ''}
            anotar={texto => acciones.anotar.mutate({ ejercicioId: id, texto })}
            menu={{
              subir: i > 0 ? () => mover(i, -1) : undefined,
              bajar: i < lista.length - 1 ? () => mover(i, 1) : undefined,
              reemplazar: libre ? () => setSelector({ modo: 'reemplazar', id }) : undefined,
              quitar: libre ? () => fijar(lista.filter(x => x !== id)) : undefined,
            }}
          />
        );
      })}

      <button className="boton ancho" onClick={() => setSelector({ modo: 'agregar' })}>+ Agregar ejercicio</button>

      <div className="descartar">
        {descartando ? (
          <>
            <span>¿Borrar este entreno{series.length ? ` y sus ${series.length} series` : ''}?</span>
            <button className="boton" onClick={() => setDescartando(false)}>No</button>
            <button className="boton peligro" disabled={acciones.descartar.isPending} onClick={() => acciones.descartar.mutate(undefined, { onSettled: () => setDescartando(false) })}>Borrar</button>
          </>
        ) : (
          <button className="enlace" onClick={() => setDescartando(true)}>Descartar entreno</button>
        )}
      </div>

      <Descanso series={series.length} terminar={() => acciones.cerrar.mutate(true)} />

      {selector && (
        <Selector
          titulo={selector.modo === 'agregar' ? 'Agregar ejercicio' : `Reemplazar ${catalogo[selector.id]?.nombre ?? ''}`}
          plan={p} catalogo={catalogo} excluir={lista}
          elegir={elegir}
          crear={async (nombre, conPeso) => elegir(await crear.mutateAsync({ nombre, conPeso, existentes: Object.keys(catalogo) }))}
          cerrar={() => setSelector(null)}
        />
      )}
    </Pantalla>
  );
}

// "En curso · 42 min", se actualiza cada medio minuto.
function Transcurrido({ desde }: { desde: string }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30000); return () => clearInterval(t); }, []);
  const min = Math.max(0, Math.round((ahora - Date.parse(desde)) / 60000));
  return <>En curso · {min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`}</>;
}
