export interface Tagline {
  id: string;
  stop: string;
  start: string;
  feature: string;
  icon: string;
}

export const TAGLINES: Tagline[] = [
  {
    id: 'tracking',
    stop: 'Stop Tracking.',
    start: 'Start Growing.',
    feature: 'Smart budgeting that adapts to you',
    icon: 'trending-up',
  },
  {
    id: 'predicting',
    stop: 'Stop Guessing.',
    start: 'Start Predicting.',
    feature: 'Cashflow Prophet turns uncertainty into foresight',
    icon: 'crystal-ball',
  },
  {
    id: 'saving',
    stop: 'Stop Worrying.',
    start: 'Start Saving.',
    feature: 'Automated savings and tax vault security',
    icon: 'piggy-bank',
  },
  {
    id: 'planning',
    stop: 'Stop Scrambling.',
    start: 'Start Planning.',
    feature: 'Runway dashboard for long-term stability',
    icon: 'map',
  },
  {
    id: 'investing',
    stop: 'Stop Overspending.',
    start: 'Start Investing.',
    feature: 'Budget control meets micro-investing Round-Ups',
    icon: 'bar-chart',
  },
  {
    id: 'collaborating',
    stop: 'Stop Isolating.',
    start: 'Start Collaborating.',
    feature: 'Shared budgets and chore management for families',
    icon: 'users',
  },
  {
    id: 'automating',
    stop: 'Stop Reacting.',
    start: 'Start Automating.',
    feature: 'AI that works in the background for you',
    icon: 'cpu',
  },
];

export const SPANISH_TAGLINES: Record<string, { stop: string; start: string; feature: string }> = {
  tracking: { stop: 'Deja de Rastrear.', start: 'Empieza a Crecer.', feature: 'Presupuesto inteligente que se adapta a ti' },
  predicting: { stop: 'Deja de Adivinar.', start: 'Empieza a Predecir.', feature: 'Cashflow Prophet convierte la incertidumbre en previsión' },
  saving: { stop: 'Deja de Preocuparte.', start: 'Empieza a Ahorrar.', feature: 'Ahorro automático y seguridad de bóveda fiscal' },
  planning: { stop: 'Deja de Apurar.', start: 'Empieza a Planificar.', feature: 'Panel de pista para estabilidad a largo plazo' },
  investing: { stop: 'Deja de Gastar de Más.', start: 'Empieza a Invertir.', feature: 'Control de presupuesto con micro-inversiones Round-Ups' },
  collaborating: { stop: 'Deja de Aislarte.', start: 'Empieza a Colaborar.', feature: 'Presupuestos compartidos y gestión familiar' },
  automating: { stop: 'Deja de Reaccionar.', start: 'Empieza a Automatizar.', feature: 'IA que trabaja en segundo plano para ti' },
};

export function getRandomTagline(excludeId?: string): Tagline {
  const available = excludeId ? TAGLINES.filter((t) => t.id !== excludeId) : TAGLINES;
  return available[Math.floor(Math.random() * available.length)];
}

export function getTaglineByIndex(index: number): Tagline {
  return TAGLINES[index % TAGLINES.length];
}
