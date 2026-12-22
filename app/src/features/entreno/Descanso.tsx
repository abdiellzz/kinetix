import { useCallback, useEffect, useState } from 'react';
import { Icono } from '../../shared/ui/Icono';
import { fmtReloj } from '../../dominio/rutinas';

import './entreno.css';
export type ActivacionDescanso = { clave: string; segundos: number } | null;

type Props = {
  // Nuevos parámetros explícitos (opcionales para compatibilidad con llamadas sencillas)
  activacion?: ActivacionDescanso;
  descansoObjetivoSeg?: number;
  siguienteEjercicio?: string;
  onCerrar?: () => void;
  // Compatibilidad histórica (Hoy antiguo podía pasar series/terminar)
  series?: number;
  terminar?: () => void;
};

// Barra de descanso fija justo por encima del dock (bottom 110px, z-index 30). Conserva icono `descanso`.
export default function Descanso({ activacion, descansoObjetivoSeg = 90, siguienteEjercicio, onCerrar }: Props) {
  const base = Math.max(15, Math.min(1800, descansoObjetivoSeg));
  const [visible, setVisible] = useState(false);
  const [finEn, setFinEn] = useState<number | null>(null);
  const [restante, setRestante] = useState(base);
  const [totalObjetivo, setTotalObjetivo] = useState(base);
  const [pausadoEn, setPausadoEn] = useState<number | null>(null);

  const arrancar = useCallback((seg: number) => {
    const s = Math.max(15, Math.min(1800, Math.round(seg)));
    setTotalObjetivo(s);
    setPausadoEn(null);
    setRestante(s);
    setFinEn(Date.now() + s * 1000);
    setVisible(true);
  }, []);

  useEffect(() => {
    if (activacion) arrancar(activacion.segundos);
  }, [activacion, arrancar]);

  useEffect(() => {
    if (finEn == null || pausadoEn != null) return;
    const tick = () => {
      const falta = Math.max(0, Math.ceil((finEn - Date.now()) / 1000));
      setRestante(falta);
      if (falta <= 0) {
        setFinEn(null);
        try { navigator.vibrate?.(120); } catch { /* sin vibración */ }
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [finEn, pausadoEn]);

  if (!visible) return null;

  const ajustar = (delta: number) => {
    if (finEn != null && pausadoEn == null) {
      const nFin = finEn + delta * 1000;
      setFinEn(nFin);
      setTotalObjetivo(t => Math.max(15, t + delta));
      setRestante(Math.max(0, Math.ceil((nFin - Date.now()) / 1000)));
    } else {
      const r = Math.max(0, restante + delta);
      setRestante(r);
      setPausadoEn(r);
    }
  };

  const pausarSeguir = () => {
    if (pausadoEn != null) {
      setPausadoEn(null);
      setFinEn(Date.now() + pausadoEn * 1000);
    } else if (finEn != null) {
      const falta = Math.max(0, Math.ceil((finEn - Date.now()) / 1000));
      setPausadoEn(falta);
      setFinEn(null);
      setRestante(falta);
    } else {
      arrancar(base);
    }
  };

  const cerrar = () => {
    setVisible(false);
    setFinEn(null);
    setPausadoEn(null);
    onCerrar?.();
  };

  const progreso = totalObjetivo > 0 ? Math.min(100, Math.max(0, (1 - restante / totalObjetivo) * 100)) : 0;
  const terminado = restante === 0;

  return (
    <div className={`descanso ${terminado ? 'descanso-fin' : ''}`} role="timer" aria-label="Temporizador de descanso">
      <div className="descanso-progreso" style={{ width: `${progreso}%` }} aria-hidden="true" />
      <div className="descanso-estado">
        <Icono nombre="descanso" tamano="secundario" />
        <div>
          <b>{fmtReloj(restante)}</b>
          <small className="descanso-sub">
            {terminado ? 'Descanso terminado · ¡a por la siguiente!' : pausadoEn != null ? 'Descanso en pausa' : siguienteEjercicio ? `Siguiente: ${siguienteEjercicio}` : `Objetivo: ${Math.floor(base / 60) ? `${Math.floor(base / 60)} min ` : ''}${base % 60 ? `${base % 60} s` : ''}`}
          </small>
        </div>
      </div>
      <div className="descanso-acciones">
        <button type="button" className="descanso-btn-mini" onClick={() => ajustar(-15)} aria-label="Quitar 15 segundos al descanso">−15s</button>
        <button type="button" className="descanso-btn-mini" onClick={() => ajustar(15)} aria-label="Añadir 15 segundos al descanso">+15s</button>
        <button type="button" className="descanso-btn-mini descanso-pausa" onClick={pausarSeguir}>{pausadoEn != null ? 'Seguir' : terminado ? 'Repetir' : 'Pausar'}</button>
        <button type="button" className="descanso-cerrar" onClick={cerrar} aria-label="Cerrar temporizador de descanso">×</button>
      </div>
    </div>
  );
}
