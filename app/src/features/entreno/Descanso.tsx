import { useEffect, useState } from 'react';

// Cronómetro de descanso desde la última serie, fijo sobre la barra de navegación.
export default function Descanso({ series, terminar }: { series: number; terminar: () => void }) {
  const [desde, setDesde] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { setDesde(Date.now()); }, [series]);
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((ahora - desde) / 1000));
  return (
    <div className="descanso">
      <span>{series ? <>Descanso <b>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</b></> : 'Sin series aún'}</span>
      <button className="boton primario" onClick={terminar} disabled={!series}>Terminar</button>
    </div>
  );
}
