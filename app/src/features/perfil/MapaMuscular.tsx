import { CAJA, FIGURA, type Vista } from './figura';
import type { AsociacionMuscular, MusculoId } from './musculos';

type Props = {
  vista: Vista;
  niveles: Record<MusculoId, number>;
  seleccionado: MusculoId | null;
  // Con un ejercicio activo el mapa deja el nivel y muestra qué trabaja ese ejercicio.
  ejercicio: AsociacionMuscular | null;
  alTocar: (id: MusculoId) => void;
};

export default function MapaMuscular({ vista, niveles, seleccionado, ejercicio, alTocar }: Props) {
  const clase = (id: MusculoId) => {
    if (ejercicio) return ejercicio.principales.includes(id) ? 'pf-m principal' : ejercicio.secundarios.includes(id) ? 'pf-m secundario' : 'pf-m fuera';
    const nivel = `pf-m n${niveles[id]}`;
    return id === seleccionado ? `${nivel} sel` : seleccionado ? `${nivel} atenuado` : nivel;
  };

  return (
    <svg className="pf-svg" viewBox={CAJA} role="img" aria-label={`Mapa muscular, vista de ${vista}. Toca un músculo o usa la lista de zonas.`}>
      {FIGURA[vista].map((t, i) => (t.k === 'm'
        ? <path key={i} className={clase(t.m)} d={t.d} transform={t.t} onClick={() => alTocar(t.m)} />
        : <path key={i} className={`pf-t pf-t-${t.k}`} d={t.d} transform={t.t} />))}
    </svg>
  );
}
