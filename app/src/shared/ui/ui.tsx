// Piezas de interfaz compartidas por todas las pantallas.
import type { ReactNode } from 'react';
import type { Evaluacion } from '../../dominio/progresion';
import './ui.css';

export function Pantalla({ titulo, sobre, accion, children }: { titulo: string; sobre?: ReactNode; accion?: ReactNode; children: ReactNode }) {
  return (
    <main className="pantalla">
      <header className="pantalla-cab">
        <div>
          {sobre && <p className="sobre">{sobre}</p>}
          <h1>{titulo}</h1>
        </div>
        {accion}
      </header>
      {children}
    </main>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <p className="vacio">{texto}</p>;
}

export function Fallo({ error, reintentar }: { error: unknown; reintentar?: () => void }) {
  return (
    <div className="fallo">
      <p>{error instanceof Error ? error.message : String(error)}</p>
      {reintentar && <button className="boton" onClick={reintentar}>Reintentar</button>}
    </div>
  );
}

export function Paso(p: { etiqueta: string; valor: number; menos: () => void; mas: () => void }) {
  return (
    <div className="paso">
      <button onClick={p.menos} aria-label={`menos ${p.etiqueta}`}>−</button>
      <span><b>{p.valor}</b><small>{p.etiqueta}</small></span>
      <button onClick={p.mas} aria-label={`más ${p.etiqueta}`}>+</button>
    </div>
  );
}

const TXT = { sube: 'sube', baja: 'baja', progreso: 'en progreso', nuevo: 'nuevo' } as const;
export function Pastilla({ ev }: { ev: Pick<Evaluacion, 'estado'> }) {
  return <span className={`pastilla ${ev.estado}`}>{TXT[ev.estado]}</span>;
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`tarjeta ${className}`}>{children}</section>;
}
