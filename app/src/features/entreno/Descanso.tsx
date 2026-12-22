import { useEffect, useState } from 'react';
import { Icono } from '../../shared/ui/Icono';

// Cronómetro de descanso desde la última serie, fijo sobre la barra de navegación.
export default function Descanso({ series, terminar }: { series: number; terminar: () => void }) {
  const [desde, setDesde] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());
  // Date.now() es impuro en render: el reinicio del cronómetro vive en el efecto.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { setDesde(Date.now()); }, [series]);
  useEffect(() => {
    // Pausa el tick cuando la app está oculta (ahorra batería en el gimnasio).
    let t: ReturnType<typeof setInterval> | null = null;
    const arrancar = () => { if (t == null) t = setInterval(() => setAhora(Date.now()), 1000); };
    const parar = () => { if (t != null) { clearInterval(t); t = null; } };
    const alCambiar = () => { if (document.hidden) parar(); else { setAhora(Date.now()); arrancar(); } };
    arrancar();
    document.addEventListener('visibilitychange', alCambiar);
    return () => { parar(); document.removeEventListener('visibilitychange', alCambiar); };
  }, []);
  const s = Math.max(0, Math.floor((ahora - desde) / 1000));
  return (
    <div className="descanso">
      <span className="descanso-estado">
        <Icono nombre="descanso" tamano="secundario" tono="inactivo" />
        <span>{series ? <>Descanso <b>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</b></> : 'Sin series aún'}</span>
      </span>
      <button className="boton primario" onClick={terminar} disabled={!series}>Terminar</button>
    </div>
  );
}
