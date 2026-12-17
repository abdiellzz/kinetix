// Quita acentos y pasa a minúsculas, para buscar sin importar tildes.
export const sinAcentos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const fmtCarga = (c: number | null) => (c == null ? 'corporal' : `${c} lb`);

// "45 × 8·8·7" o "45·50 × 8·8" si cambió la carga entre series.
export function fmtSets(sets: { carga: number | null; reps: number }[]): string {
  const reps = sets.map(s => s.reps).join('·');
  const c = sets.map(s => s.carga);
  if (c.every(x => x == null)) return `× ${reps}`;
  return `${c.every(x => x === c[0]) ? c[0] : c.join('·')} × ${reps}`;
}

export const fmtFechaLarga = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'short' });

export const fmtFechaCorta = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });

export const num = (v: number | string | null | undefined): number | null => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
