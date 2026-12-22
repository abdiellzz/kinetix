import { useSearchParams } from 'react-router';
import { Icono } from '../../shared/ui/Icono';
import { Pantalla } from '../../shared/ui/ui';
import Entreno from './Entreno';
import Nutricion from './Nutricion';
import Metas from './Metas';
import Perfil from './Perfil';
import Memoria from './Memoria';
import './plan.css';

// El protocolo completo. La sección va en la URL (?s=nutricion) para poder volver a ella.
const SECCIONES = [
  { id: 'entreno', txt: 'Entreno', C: Entreno },
  { id: 'nutricion', txt: 'Nutrición', C: Nutricion },
  { id: 'metas', txt: 'Metas', C: Metas },
  { id: 'memoria', txt: 'Memoria', C: Memoria },
  { id: 'perfil', txt: 'Perfil', C: Perfil },
] as const;

export default function PlanPage() {
  const [params, setParams] = useSearchParams();
  const actual = SECCIONES.find(s => s.id === params.get('s')) ?? SECCIONES[0];
  return (
    <Pantalla titulo="Plan">
      <nav className="chips" aria-label="Sección del plan">
        {SECCIONES.map(s => (
          <button
            key={s.id}
            className={`${s.id === actual.id ? 'chip sel' : 'chip'}${s.id === 'metas' ? ' chip-con-icono icono-btn' : ''}`}
            onClick={() => setParams({ s: s.id }, { replace: true })}
          >
            {s.id === 'metas' && <Icono nombre="misiones" tamano="secundario" tono={s.id === actual.id ? 'heredar' : 'inactivo'} />}
            {s.txt}
          </button>
        ))}
      </nav>
      <actual.C />
    </Pantalla>
  );
}
