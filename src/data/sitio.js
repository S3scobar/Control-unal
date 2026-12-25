// Única fuente de contactos, enlaces propios y datos del programa
const instagram = (cuenta) => ({ cuenta: `@${cuenta}`, url: `https://www.instagram.com/${cuenta}` });

export const SITIO = {
  nombre: 'Control Medellín',
  autor: { nombre: 'Santiago Escobar Arias', instagram: instagram('s_escobar__'), github: 'https://github.com/S3scobar', correo: 'saescobara@unal.edu.co' },
  // Semilleros de investigación asociados al programa (folleto de acreditación y Vicedecanatura de Investigación)
  grupos: [
    { id: 'sincro', nombre: 'SInCRo', que: 'Instrumentación, control y robótica', buscar: 'sincro|instrumentacion y|robotica',
      texto: 'Proyectos formativos de investigación, cursos, charlas y concursos. Trabaja el análisis y procesamiento de señales.' },
    { id: 'colipri', nombre: 'COLIPRÍ T&T', que: 'Robótica industrial y supervisión', buscar: 'colipri',
      texto: 'Ciencia, tecnología e innovación en robótica industrial, automatización de procesos y sistemas de supervisión.' },
    { id: 'uav', nombre: 'Semillero UAV', que: 'Vehículos aéreos no tripulados', buscar: 'uav|drone|dron',
      texto: 'Para quienes quieren hacer volar lo que modelan: vehículos aéreos no tripulados y su control.' },
    { id: 'diabetechmed', nombre: 'DiabeTechMed', que: 'Control para diabetes tipo 1', buscar: 'diabet',
      texto: 'Aplica el control automático a la salud: estrategias para el manejo de la diabetes tipo 1.' },
    { id: 'kalman', nombre: 'Semillero KALMAN', que: 'Procesos dinámicos', buscar: 'kalman|procesos dinamicos',
      texto: 'El semillero del grupo de investigación en Procesos Dinámicos KALMAN: modelar, simular y controlar procesos.' },
    { id: 'algoritmos', nombre: 'Algoritmos matemáticos', que: 'Sistemas eléctricos, control y electrónica', buscar: 'algoritmo',
      texto: 'Algoritmos matemáticos para resolver problemas de sistemas eléctricos, de control y de electrónica.' },
  ],
  semilleros: 'https://old-minas.medellin.unal.edu.co/vicedecanaturadeinvestigacion/index.php/investigacion-fm/semilleros/22-semilleros/170-semilleros-energia-electrica-y-automatica',
  programa: {
    nombre: 'Ingeniería de Control', titulo: 'Ingeniero(a) de Control', creditos: 171, semestres: 10, codigoSia: '3531', snies: '16922', creacion: 1997,
    contacto: { estudiantes: 'asesorestu_med@unal.edu.co' },
    enlaces: {
      pagina: 'https://old-minas.medellin.unal.edu.co/formacion/pregrado/ingenieriadecontrol',
      malla: 'https://old-minas.medellin.unal.edu.co/images/Mallas-Actualizadas/Programa_curricular_Ingenieria_de_Control.pdf',
      pep: 'https://old-minas.medellin.unal.edu.co/descargas/PEP/PEPIngenieriadeControl.pdf',
      tutorias: 'https://sites.google.com/unal.edu.co/gea-unal-sede-medellin/tutorías',
    },
  },
};
