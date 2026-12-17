export type VisualEjercicio = {
  src: string;
  alt: string;
  grupo: string;
  titulo: string;
  autor: string;
  licencia: 'CC BY-SA 3.0' | 'CC BY-SA 4.0';
  licenciaUrl: string;
  fuente: string;
};

// Recursos locales y sus datos de atribución. Conservamos autor, página fuente y licencia.
export const visualesEjercicios: Record<string, VisualEjercicio> = {
  'press-banca': {
    src: '/ejercicios/press-banca.png',
    alt: 'Ilustración del press de banca con barra',
    titulo: 'Bench-press-1.png',
    grupo: 'Pecho · tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Bench-press-1.png',
  },
  'sentadilla-unilateral-barra': {
    src: '/ejercicios/sentadilla-unilateral-barra.jpg',
    alt: 'Referencia visual de sentadilla unilateral con barra',
    titulo: 'Unilateral barbell back squat squatting',
    grupo: 'Piernas · glúteos', autor: 'RickyBennison', licencia: 'CC BY-SA 4.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Unilateral_barbell_back_squat_squatting.jpg',
  },
  'peso-muerto-convencional': {
    src: '/ejercicios/peso-muerto.png',
    alt: 'Ilustración del peso muerto con barra',
    titulo: 'Dead-lifts-1.png',
    grupo: 'Espalda · glúteos · piernas', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Dead-lifts-1.png',
  },
  'remo-sentado-polea': {
    src: '/ejercicios/remo-sentado.png',
    alt: 'Ilustración del remo sentado en polea',
    titulo: 'Cable-seated-rows-1.png',
    grupo: 'Espalda · bíceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Cable-seated-rows-1.png',
  },
  'jalon-al-pecho': {
    src: '/ejercicios/jalon-al-pecho.gif',
    alt: 'Ilustración del jalón al pecho con agarre ancho',
    titulo: 'Wide-grip-lat-pull-down-1.gif',
    grupo: 'Espalda · bíceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Wide-grip-lat-pull-down-1.gif',
  },
  'dominada-supina': {
    src: '/ejercicios/dominada-supina.png',
    alt: 'Ilustración de una dominada con agarre supino',
    titulo: 'Climbers-chin-up-1.png',
    grupo: 'Espalda · bíceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Climbers-chin-up-1.png',
  },
  'elevacion-lateral-mancuernas': {
    src: '/ejercicios/elevacion-lateral.png',
    alt: 'Ilustración de elevación lateral con mancuernas',
    titulo: 'Dumbbell-lateral-raises-1.png',
    grupo: 'Hombros', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Dumbbell-lateral-raises-1.png',
  },
  'elevacion-gemelos': {
    src: '/ejercicios/elevacion-gemelos.png',
    alt: 'Ilustración de elevación de talones para gemelos',
    titulo: 'Calf-raises-1.png',
    grupo: 'Pantorrillas', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Calf-raises-1.png',
  },
  'flexion-triceps-cerrada': {
    src: '/ejercicios/flexion-triceps.png',
    alt: 'Ilustración de flexión con manos juntas para tríceps',
    titulo: 'Close-triceps-pushup-1.png',
    grupo: 'Pecho · tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Close-triceps-pushup-1.png',
  },
};

export const visualEjercicio = (id: string) => visualesEjercicios[id];
