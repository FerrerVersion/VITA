export const JOURNAL_TEMPLATES: { key: string; label: string; title?: string; text: string }[] = [
  { key: 'free', label: 'Diario libre', text: '' },
  { key: 'day', label: 'Resumen del día', title: 'Resumen del día', text: '¿Qué ha pasado hoy?\n\n\n¿Qué ha ido bien?\n\n\n¿Qué cambiaría?\n' },
  { key: 'reflection', label: 'Reflexiones', title: 'Reflexión', text: '¿En qué estoy pensando?\n\n\n¿Qué he aprendido?\n' },
  { key: 'gratitude', label: 'Gratitud', title: 'Gratitud', text: 'Hoy agradezco…\n1. \n2. \n3. \n' },
  { key: 'highlights', label: 'Momentos destacados', title: 'Momentos destacados', text: 'Lo mejor de hoy:\n\n\nUna persona que me ha alegrado el día:\n' },
  { key: 'goals', label: 'Objetivos del día', title: 'Objetivos del día', text: 'Mis tres prioridades:\n1. \n2. \n3. \n\nAl final del día:\n' },
  { key: 'travel', label: 'Diario de viaje', title: 'Diario de viaje', text: 'Dónde estoy:\n\nLo que hemos hecho:\n\nLugares visitados:\n\nLo que más me ha gustado:\n\nValoración del día (1-5):\n' },
  { key: 'weekly', label: 'Reflexión semanal', title: 'Reflexión semanal', text: 'Lo mejor de la semana:\n\nLo que no salió como esperaba:\n\nPara la próxima semana:\n' },
];
