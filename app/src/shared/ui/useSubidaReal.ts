import { useEffect, useState } from 'react';

const DURACION_MS = 520;
const PREFIJO = 'kx-ascenso:';

function leerReferencia(claveStore: string): number | null {
  try {
    const texto = sessionStorage.getItem(claveStore);
    if (texto == null || texto.trim() === '') return null;
    const n = Number(texto);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function guardarReferencia(claveStore: string, valor: number) {
  try { sessionStorage.setItem(claveStore, String(valor)); } catch { /* almacenamiento no disponible */ }
}

function movimientoReducido(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Detecta subidas reales de un valor del usuario durante la sesión del navegador.
// - Nunca anima en la primera carga inicial: si la sesión no tenía referencia previa, la guarda.
// - sessionStorage conserva la referencia entre rutas de la SPA: al volver tras entrenar y subir
//   de nivel/puntos en la misma sesión sí detecta la subida, pero no al recargar ni re-montar sin subida.
// - Con prefers-reduced-motion actualiza la referencia sin animar.
export function useSubidaReal(clave: string, valor: number | undefined): boolean {
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    let temporizador: number | undefined;
    if (valor != null && Number.isFinite(valor)) {
      const claveStore = PREFIJO + clave;
      const previo = leerReferencia(claveStore);

      if (previo === null) {
        guardarReferencia(claveStore, valor);
      } else if (valor > previo) {
        guardarReferencia(claveStore, valor);
        if (!movimientoReducido()) {
          // oxlint-disable-next-line react/set-state-in-effect -- sincroniza el indicador visual con una subida real ya persistida.
          setSubiendo(true);
          temporizador = window.setTimeout(() => setSubiendo(false), DURACION_MS);
        }
      }
    }
    return () => { if (temporizador !== undefined) window.clearTimeout(temporizador); };
  }, [clave, valor]);

  return subiendo;
}
