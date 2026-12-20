import { useCallback, useEffect, useRef } from 'react';

export type NivelesMusculares = Record<string, number>;
type GymAvatarApi = {
  setMuscles: (values: NivelesMusculares, options?: { replace?: boolean }) => NivelesMusculares;
};
type VentanaAvatar = Window & { GymAvatar?: GymAvatarApi };

type Props = { niveles: NivelesMusculares };

export default function AvatarGym({ niveles }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const aplicar = useCallback(() => {
    const api = frame.current?.contentWindow as VentanaAvatar | null | undefined;
    api?.GymAvatar?.setMuscles(niveles, { replace: true });
  }, [niveles]);

  // Sincroniza niveles al cargar el SVG y cada vez que el historial de Supabase cambia.
  useEffect(() => { aplicar(); }, [aplicar]);

  return (
    <iframe
      ref={frame}
      className="pf-avatar-gym"
      src="/avatar-gym.html"
      title="Mapa muscular, vista frontal y trasera"
      loading="eager"
      onLoad={aplicar}
    />
  );
}
