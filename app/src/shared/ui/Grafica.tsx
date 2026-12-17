// Línea simple con puntos, dibujada al tamaño real del contenedor. Sirve para cargas, peso y medidas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtFechaCorta } from '../lib/formato';

// Las fechas son "AAAA-MM-DD" locales: se parsean al mediodía para que el timezone no mueva el día.
const ms = (f: string) => new Date(f + 'T12:00:00').getTime();

export type Punto = { fecha: string; valor: number };
type Props = { puntos: Punto[]; unidad: string; banda?: [number, number]; alto?: number };

export default function Grafica({ puntos, unidad, banda, alto = 180 }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(320);
  const m = { izq: 36, der: 12, arr: 14, aba: 24 };
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => { const e = entries[0]; if (e) setAncho(e.contentRect.width); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // El useMemo corre en todos los renders (los hooks no pueden quedar tras un return temprano).
  const { min, max, pad, d, x, y } = useMemo(() => {
    const vacio = { min: 0, max: 0, pad: 0, d: '', x: (_f: string) => 0, y: (_v: number) => 0 };
    const primero = puntos[0];
    const ultimo = puntos[puntos.length - 1];
    if (puntos.length < 2 || !primero || !ultimo) return vacio;
    const vals = [...puntos.map(p => p.valor), ...(banda ?? [])];
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mn === mx) { mn -= 1; mx += 1; }
    const pd = (mx - mn) * 0.12;
    mn -= pd; mx += pd;
    const t0 = ms(primero.fecha), t1 = ms(ultimo.fecha) || t0 + 1;
    const fx = (f: string) => m.izq + ((ms(f) - t0) / (t1 - t0 || 1)) * (ancho - m.izq - m.der);
    const fy = (v: number) => m.arr + (1 - (v - mn) / (mx - mn)) * (alto - m.arr - m.aba);
    const path = puntos.map((p, i) => `${i ? 'L' : 'M'}${fx(p.fecha).toFixed(1)},${fy(p.valor).toFixed(1)}`).join('');
    return { min: mn, max: mx, pad: pd, d: path, x: fx, y: fy };
  }, [puntos, banda, ancho, alto, m.izq, m.der, m.arr, m.aba]);

  if (puntos.length < 2) return <p className="vacio" style={{ padding: 20 }}>Hacen falta al menos dos registros para dibujar la tendencia.</p>;
  const primero = puntos[0]!;
  const ultimo = puntos[puntos.length - 1]!;
  const ticks = [min + pad, (min + max) / 2, max - pad].map(v => Math.round(v * 10) / 10);

  return (
    <div ref={caja} className="grafica" style={{ height: alto }}>
      <svg width={ancho} height={alto} role="img" aria-label={`Tendencia: de ${primero.valor} a ${ultimo.valor} ${unidad}`}>
        {banda && <rect x={m.izq} width={ancho - m.izq - m.der} y={y(banda[1])} height={Math.max(2, y(banda[0]) - y(banda[1]))} fill="var(--verde-l)" />}
        {ticks.map(v => (
          <g key={v}>
            <line x1={m.izq} x2={ancho - m.der} y1={y(v)} y2={y(v)} stroke="var(--linea)" strokeDasharray="2 4" />
            <text x={m.izq - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--tenue)">{v}</text>
          </g>
        ))}
        <path d={d} fill="none" stroke="var(--azul)" strokeWidth="2.5" strokeLinejoin="round" />
        {puntos.map(p => <circle key={p.fecha} cx={x(p.fecha)} cy={y(p.valor)} r="3.5" fill="var(--sup)" stroke="var(--azul)" strokeWidth="2" />)}
        <text x={m.izq} y={alto - 6} fontSize="11" fill="var(--tenue)">{fmtFechaCorta(primero.fecha)}</text>
        <text x={ancho - m.der} y={alto - 6} fontSize="11" fill="var(--tenue)" textAnchor="end">{fmtFechaCorta(ultimo.fecha)}</text>
      </svg>
    </div>
  );
}
