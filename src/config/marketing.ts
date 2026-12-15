export interface Tagline {
  id: string;
  stop: string;
  start: string;
  feature: string;
  icon: string;
}

// Only things Mango does today.
export const TAGLINES: Tagline[] = [
  { id: 'scan', stop: 'Stop Typing.', start: 'Start Scanning.', feature: 'Snap a receipt or upload a statement and Mango fills it in', icon: 'camera' },
  { id: 'budget', stop: 'Stop Guessing.', start: 'Start Knowing.', feature: 'See what is left in your budget this month', icon: 'pie-chart' },
  { id: 'currencies', stop: 'Stop Mixing.', start: 'Start Separating.', feature: 'Dollars and pesos kept apart, in English or Spanish', icon: 'globe' },
];

export const SPANISH_TAGLINES: Record<string, { stop: string; start: string; feature: string }> = {
  scan: { stop: 'Deja de Escribir.', start: 'Empieza a Escanear.', feature: 'Toma foto a un recibo o sube un estado de cuenta y Mango lo llena' },
  budget: { stop: 'Deja de Adivinar.', start: 'Empieza a Saber.', feature: 'Mira cuánto te queda del presupuesto este mes' },
  currencies: { stop: 'Deja de Mezclar.', start: 'Empieza a Separar.', feature: 'Dólares y pesos por separado, en inglés o español' },
};

export function getRandomTagline(excludeId?: string): Tagline {
  const available = excludeId ? TAGLINES.filter((t) => t.id !== excludeId) : TAGLINES;
  return available[Math.floor(Math.random() * available.length)];
}

export function getTaglineByIndex(index: number): Tagline {
  return TAGLINES[index % TAGLINES.length];
}
