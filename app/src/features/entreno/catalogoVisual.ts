export type VisualEjercicio = {
  src: string;
  alt: string;
  grupo: string;
  titulo: string;
  autor: string;
  licencia: string;
  licenciaUrl?: string;
  fuente?: string;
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
    src: '/ejercicios/sentadilla-unilateral-barra.png',
    alt: 'Dibujo de una sentadilla unilateral con barra, aislado y sin fondo',
    titulo: 'Sentadilla unilateral con barra',
    grupo: 'Piernas · glúteos', autor: 'Ilustración generada para Kinetix', licencia: 'Creación propia con IA',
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
    src: '/ejercicios/jalon-al-pecho.png',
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
  'press-banca-mancuernas': {
    src: '/ejercicios/press-banca-mancuernas.png', alt: 'Press de banca con mancuernas en banco plano',
    titulo: 'Dumbbell-bench-press-1.png', grupo: 'Pecho · tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Dumbbell-bench-press-1.png',
  },
  'press-arnold': {
    src: '/ejercicios/press-arnold.png', alt: 'Press Arnold sentado con mancuernas',
    titulo: 'Arnold-press-1.png', grupo: 'Hombros · tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Arnold-press-1.png',
  },
  'cruce-poleas': {
    src: '/ejercicios/cruce-poleas.png', alt: 'Cruce de poleas para pecho',
    titulo: 'Cable-crossover-1.png', grupo: 'Pecho', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Cable-crossover-1.png',
  },
  'curl-biceps-barra': {
    src: '/ejercicios/curl-biceps-barra.png', alt: 'Curl de bíceps de pie con barra',
    titulo: 'Standing-biceps-curl-1.gif', grupo: 'Bíceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Standing-biceps-curl-1.gif',
  },
  'curl-martillo-cruzado': {
    src: '/ejercicios/curl-martillo-cruzado.png', alt: 'Curl martillo cruzado con mancuerna',
    titulo: 'Cross-body-hammer-curl-1.png', grupo: 'Bíceps · antebrazos', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Cross-body-hammer-curl-1.png',
  },
  'elevacion-frontal-barra': {
    src: '/ejercicios/elevacion-frontal-barra.png', alt: 'Elevación frontal con barra hasta la altura de los hombros',
    titulo: 'Barbell-front-raises-1.png', grupo: 'Hombros', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Barbell-front-raises-1.png',
  },
  'apertura-posterior-banda': {
    src: '/ejercicios/apertura-posterior-banda.png', alt: 'Apertura posterior de hombros con banda elástica',
    titulo: 'Back-flyes-with-resistance-bands-1.png', grupo: 'Hombros · espalda alta', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Back-flyes-with-resistance-bands-1.png',
  },
  'crunch-abdominal': {
    src: '/ejercicios/crunch-abdominal.png', alt: 'Crunch abdominal en el suelo',
    titulo: 'Crunches-2.png', grupo: 'Abdomen', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Crunches-2.png',
  },
  'extension-lumbar': {
    src: '/ejercicios/extension-lumbar.png', alt: 'Extensión lumbar con el torso apoyado sobre pelota de estabilidad',
    titulo: 'Back-extension-on-stability-ball-1.png', grupo: 'Espalda baja · glúteos', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Back-extension-on-stability-ball-1.png',
  },
  'prensa-piernas': {
    src: '/ejercicios/prensa-piernas.png', alt: 'Prensa de piernas en máquina',
    titulo: 'Leg-press-1-1024x670.png', grupo: 'Cuádriceps · glúteos', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Leg-press-1-1024x670.png',
  },
  zancadas: {
    src: '/ejercicios/zancadas.png', alt: 'Zancada hacia delante con el peso corporal',
    titulo: 'Lunges-1.png', grupo: 'Piernas · glúteos', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Lunges-1.png',
  },
  'extension-triceps-polea': {
    src: '/ejercicios/extension-triceps-polea.png', alt: 'Extensión a una mano para tríceps en polea baja',
    titulo: 'Standing-one-arm-low-pulley-triceps-extension-1.gif', grupo: 'Tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Standing-one-arm-low-pulley-triceps-extension-1.gif',
  },
  'extension-triceps-declinado': {
    src: '/ejercicios/extension-triceps-declinado.png', alt: 'Extensión de tríceps tumbado en banco declinado',
    titulo: 'Decline-triceps-extension-1.png', grupo: 'Tríceps', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Decline-triceps-extension-1.png',
  },
  'crunch-invertido': {
    src: '/ejercicios/crunch-invertido.png', alt: 'Crunch invertido en el suelo con rodillas flexionadas',
    titulo: 'Bent-knee-hip-raise-1.png', grupo: 'Abdomen', autor: 'Everkinetic', licencia: 'CC BY-SA 3.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    fuente: 'https://commons.wikimedia.org/wiki/File:Bent-knee-hip-raise-1.png',
  },
};

export const visualEjercicio = (id: string) => visualesEjercicios[id];
