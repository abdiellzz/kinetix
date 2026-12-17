// Línea simple con puntos, dibujada al tamaño real del contenedor. Sirve para cargas, peso y medidas.
import { useEffect, useRef, useState } from 'react';
import { fmtFechaCorta } from '../lib/formato';

export type Punto = { fecha: string; valor: number };
type Props = { puntos: Punto[]; unidad: string; banda?: [number, number]; alto?: number };

export default function Grafica({ puntos, unidad, banda, alto = 180 }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(320);
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (puntos.length < 2) return <p className="vacio" style={{ padding: 20 }}>Hacen falta al menos dos registros para dibujar la tendencia.</p>;

  const m = { izq: 36, der: 12, arr: 14, aba: 24 };
  const vals = [...puntos.map(p => p.valor), ...(banda ?? [])];
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12;
  min -= pad; max += pad;
  const t0 = new Date(puntos[0].fecha).getTime(), t1 = new Date(puntos[puntos.length - 1].fecha).getTime() || t0 + 1;
  const x = (f: string) => m.izq + ((new Date(f).getTime() - t0) / (t1 - t0 || 1)) * (ancho - m.izq - m.der);
  const y = (v: number) => m.arr + (1 - (v - min) / (max - min)) * (alto - m.arr - m.aba);
  const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.valor).toFixed(1)}`).join('');
  const ticks = [min + pad, (min + max) / 2, max - pad].map(v => Math.round(v * 10) / 10);
  const ultimo = puntos[puntos.length - 1];

  return (
    <div ref={caja} className="grafica" style={{ height: alto }}>
      <svg width={ancho} height={alto} role="img" aria-label={`Tendencia: de ${puntos[0].valor} a ${ultimo.valor} ${unidad}`}>
        {banda && <rect x={m.izq} width={ancho - m.izq - m.der} y={y(banda[1])} height={Math.max(2, y(banda[0]) - y(banda[1]))} fill="var(--verde-l)" />}
        {ticks.map(v => (
          <g key={v}>
            <line x1={m.izq} x2={ancho - m.der} y1={y(v)} y2={y(v)} stroke="var(--linea)" strokeDasharray="2 4" />
            <text x={m.izq - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--tenue)">{v}</text>
          </g>
        ))}
        <path d={d} fill="none" stroke="var(--azul)" strokeWidth="2.5" strokeLinejoin="round" />
        {puntos.map(p => <circle key={p.fecha} cx={x(p.fecha)} cy={y(p.valor)} r="3.5" fill="var(--sup)" stroke="var(--azul)" strokeWidth="2" />)}
        <text x={m.izq} y={alto - 6} fontSize="11" fill="var(--tenue)">{fmtFechaCorta(puntos[0].fecha)}</text>
        <text x={ancho - m.der} y={alto - 6} fontSize="11" fill="var(--tenue)" textAnchor="end">{fmtFechaCorta(ultimo.fecha)}</text>
      </svg>
    </div>
  );
}
