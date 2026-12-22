import type { ReactNode } from 'react';
import { TAMANOS_ICONO, TRAZO_ICONO, type NombreIcono, type TamanoIcono, type TonoIcono } from './iconoConfig';
import './icono.css';

const TRAZOS: Record<NombreIcono, ReactNode> = {
  entrenar: (
    <path d="M2.72 12L21.28 12M7.2 6.08L7.2 17.92M16.8 6.08L16.8 17.92M4 7.76L4 16.24M20 7.76L20 16.24" />
  ),
  fuerza: (
    <path d="M7.8 8.25L16.2 8.25C16.2 4.95 16.2 3.75 13.95 3.75L10.05 3.75C7.8 3.75 7.8 4.95 7.8 8.25C7.8 8.93 5.25 9.98 5.25 13.88C5.25 17.55 8.1 20.02 12 20.02C15.9 20.02 18.75 17.55 18.75 13.88C18.75 9.98 16.2 8.93 16.2 8.25" />
  ),
  cardio: (
    <path d="M12 20.22C8.21 17.13 3.31 13.11 3.31 9C3.31 3.31 9.95 2.2 12 6C14.05 2.2 20.69 3.31 20.69 9C20.69 13.11 15.79 17.13 12 20.22Z" />
  ),
  descanso: (
    <>
      <circle cx="12" cy="12" r="7.36" />
      <path d="M9.71 1.86L14.29 1.86M12 1.86L12 4.38" />
      <path d="M12 7.78L12 12L14.81 14.52" />
    </>
  ),
  portal: (
    <path d="M5.25 20.02L5.25 10.27C5.25 5.85 7.88 3.97 12 3.97C16.13 3.97 18.75 5.85 18.75 10.27L18.75 20.02M9.23 20.02L14.77 20.02" />
  ),
  misiones: (
    <>
      <path d="M9.04 5.93L6.3 5.93C5.27 5.93 4.6 6.52 4.6 7.56L4.6 18.66Q4.6 20.14 6.08 20.14L17.92 20.14Q19.4 20.14 19.4 18.66L19.4 7.56C19.4 6.52 18.73 5.93 17.7 5.93L14.96 5.93" />
      <path d="M10.08 4.01L13.92 4.01Q14.81 4.01 14.81 4.9L14.81 6.67Q14.81 7.56 13.92 7.56L10.08 7.56Q9.19 7.56 9.19 6.67L9.19 4.9Q9.19 4.01 10.08 4.01Z" />
      <path d="M9.26 13.11L11.15 15.59L15.7 11.04" />
    </>
  ),
  energia: (
    <path d="M13.75 3.57L12.85 10.98L18.56 10.98L10.3 20.36L11.13 12.68L5.77 12.68Z" />
  ),
  racha: (
    <path d="M11.19 3.01C15.11 5.41 18.59 9.11 18.59 14.96C18.59 18.59 15.85 20.36 12.1 20.36C8.37 20.36 5.64 18.29 5.64 14.96C5.64 12.74 6.01 10.74 7.41 9.78C7.78 10 8.08 11.93 9.04 12C9.85 12.07 10.37 11.33 10.82 10.3C11.41 9.04 11.85 7.04 11.19 3.01Z" />
  ),
  insignia: (
    <>
      <path d="M12 3.34L19.5 7.67L19.5 16.33L12 20.66L4.5 16.33L4.5 7.67Z" />
      <path d="M12 9.79L14.02 12.04L12 14.29L9.98 12.04Z" fill="currentColor" stroke="none" />
    </>
  ),
  ascenso: (
    <path d="M5.44 11.75L12 5.85L18.56 11.75M5.44 18.31L12 12.41L18.56 18.31" />
  ),
  cristal: (
    <path d="M5.46 12L12 3.18L18.54 12L12 20.82L5.46 12L18.54 12" />
  ),
  perfil: (
    <>
      <circle cx="12" cy="7.67" r="3.8" />
      <path d="M4.4 20.28A7.6 6.46 0 0 1 19.6 20.28" />
    </>
  ),
};

export type PropsIcono = {
  nombre: NombreIcono;
  tamano?: TamanoIcono;
  tono?: TonoIcono;
  className?: string;
};

export function Icono({ nombre, tamano = 'secundario', tono = 'heredar', className = '' }: PropsIcono) {
  const px = typeof tamano === 'number' ? tamano : TAMANOS_ICONO[tamano];
  const clases = ['kx-icono'];
  if (tono === 'inactivo') clases.push('kx-ico-inactivo');
  else if (tono === 'activo') clases.push('kx-ico-activo');
  if (className) clases.push(className);
  return (
    <svg
      className={clases.join(' ')}
      viewBox="0 0 24 24"
      width={px}
      height={px}
      fill="none"
      stroke="currentColor"
      strokeWidth={TRAZO_ICONO}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TRAZOS[nombre]}
    </svg>
  );
}

// Los doce iconos también se exportan como componentes individuales.
type PropsSinNombre = Omit<PropsIcono, 'nombre'>;
export const IconoEntrenar = (p: PropsSinNombre) => <Icono {...p} nombre="entrenar" />;
export const IconoFuerza = (p: PropsSinNombre) => <Icono {...p} nombre="fuerza" />;
export const IconoCardio = (p: PropsSinNombre) => <Icono {...p} nombre="cardio" />;
export const IconoDescanso = (p: PropsSinNombre) => <Icono {...p} nombre="descanso" />;
export const IconoPortal = (p: PropsSinNombre) => <Icono {...p} nombre="portal" />;
export const IconoMisiones = (p: PropsSinNombre) => <Icono {...p} nombre="misiones" />;
export const IconoEnergia = (p: PropsSinNombre) => <Icono {...p} nombre="energia" />;
export const IconoRacha = (p: PropsSinNombre) => <Icono {...p} nombre="racha" />;
export const IconoInsignia = (p: PropsSinNombre) => <Icono {...p} nombre="insignia" />;
export const IconoAscenso = (p: PropsSinNombre) => <Icono {...p} nombre="ascenso" />;
export const IconoCristal = (p: PropsSinNombre) => <Icono {...p} nombre="cristal" />;
export const IconoPerfil = (p: PropsSinNombre) => <Icono {...p} nombre="perfil" />;
