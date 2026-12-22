// Constantes y tipos del set de iconos Kinetix (sin JSX: seguro para tipos y pruebas).
export const NOMBRES_ICONO = [
  'entrenar', 'fuerza', 'cardio', 'descanso', 'portal', 'misiones',
  'energia', 'racha', 'insignia', 'ascenso', 'cristal', 'perfil',
] as const;

export type NombreIcono = (typeof NOMBRES_ICONO)[number];

// Tamaños centralizados: secundarios 18–20 px, navegación 22–24 px y principal 26–28 px.
export const TAMANOS_ICONO = {
  compacto: 18,   // indicadores inline junto a cifras (racha, puntos y avance de rango)
  secundario: 20, // iconos secundarios junto a títulos, chips y estado
  nav: 24,        // pestañas de navegación del dock
  principal: 28,  // botón principal de entrenamiento (.dock-go)
} as const;

export type TamanoPreset = keyof typeof TAMANOS_ICONO;
export type TamanoIcono = TamanoPreset | number;
export type TonoIcono = 'heredar' | 'inactivo' | 'activo';

export const TRAZO_ICONO = 1.8;
