import { CAJA, FIGURA, type Vista } from './figura';
import { MUSCULOS, type AsociacionMuscular, type MusculoId } from './musculos';

type Props = {
  vista: Vista;
  niveles: Record<MusculoId, number>;
  seleccionado: MusculoId | null;
  // Con un ejercicio activo el mapa resalta qué trabaja ese ejercicio.
  ejercicio: AsociacionMuscular | null;
  alTocar: (id: MusculoId) => void;
};

// Anchos de halo táctil en unidades del viewBox (364 de ancho). Los grupos estrechos
// reciben un halo mayor; va detrás de los músculos dibujados para no tapar al vecino.
const ANCHO_TOQUE_BASE = 20;
const ANCHO_TOQUE_PEQUENO: Partial<Record<MusculoId, number>> = {
  triceps: 40,
  tibiales: 40,
  oblicuos: 34,
  aductores: 36,
  lumbares: 34,
  gemelos: 30,
  antebrazos: 28,
  biceps: 26,
  trapecios: 26,
};

const NOMBRE = Object.fromEntries(MUSCULOS.map(m => [m.id, m.nombre])) as Record<MusculoId, string>;

export default function MapaMuscular({ vista, niveles, seleccionado, ejercicio, alTocar }: Props) {
  const clase = (id: MusculoId) => {
    if (ejercicio) {
      if (ejercicio.principales.includes(id)) return 'pf-m principal';
      if (ejercicio.secundarios.includes(id)) return 'pf-m secundario';
      return 'pf-m fuera';
    }
    const nivel = `pf-m n${niveles[id] ?? 0}`;
    return id === seleccionado ? `${nivel} sel` : seleccionado ? `${nivel} atenuado` : nivel;
  };

  // Halos ordenados de menor a mayor grosor: en la piel libre alrededor del cuerpo,
  // los músculos pequeños tienen prioridad sobre los grupos grandes.
  const halos = FIGURA[vista]
    .map((t, i) => (t.k === 'm' ? { i, m: t.m, d: t.d, t: t.t, ancho: ANCHO_TOQUE_PEQUENO[t.m] ?? ANCHO_TOQUE_BASE } : null))
    .filter((h): h is NonNullable<typeof h> => h !== null)
    .sort((a, b) => a.ancho - b.ancho || a.i - b.i);

  // Un solo punto de entrada por teclado por grupo visible (sin tabulación por cada mitad).
  const conControlTeclado = new Set<MusculoId>();

  return (
    <svg className="pf-svg" viewBox={CAJA} role="group" aria-label={`Mapa muscular, vista de ${vista}. Toca un músculo del cuerpo.`}>
      <g className="pf-areas-toque" aria-hidden="true">
        {halos.map(h => (
          <path
            key={`area-${h.i}`}
            className="pf-area-toque"
            d={h.d}
            transform={h.t}
            fill="transparent"
            stroke="transparent"
            strokeWidth={h.ancho}
            strokeLinecap="round"
            strokeLinejoin="round"
            data-musculo={h.m}
            onClick={() => alTocar(h.m)}
          />
        ))}
      </g>
      {FIGURA[vista].map((t, i) => {
        if (t.k !== 'm') return <path key={i} className={`pf-t pf-t-${t.k}`} d={t.d} transform={t.t} />;
        const conTeclado = !conControlTeclado.has(t.m);
        conControlTeclado.add(t.m);
        return (
          <path
            key={i}
            className={clase(t.m)}
            d={t.d}
            transform={t.t}
            data-musculo={t.m}
            onClick={() => alTocar(t.m)}
            role={conTeclado ? 'button' : undefined}
            tabIndex={conTeclado ? 0 : undefined}
            aria-label={conTeclado ? NOMBRE[t.m] : undefined}
            aria-pressed={conTeclado ? t.m === seleccionado : undefined}
            aria-hidden={conTeclado ? undefined : true}
            onKeyDown={conTeclado ? event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                alTocar(t.m);
              }
            } : undefined}
          />
        );
      })}
    </svg>
  );
}
