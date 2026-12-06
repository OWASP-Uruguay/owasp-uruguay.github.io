// Fechas y estados que dependen del día. Sin imports: se prueba con `node --test`.
// Uruguay no tiene horario de verano desde 2015, así que Montevideo es siempre UTC-3.

const OFFSET = '-03:00';

/** Instante en que termina un día de Montevideo ("2026-11-30" → 30/11 23:59:59.999 UTC-3). */
export function endOfDay(day: string): Date {
  return new Date(`${day}T23:59:59.999${OFFSET}`);
}

/** "Hoy" del build. `raw` sale de la variable NOW (solo para probar): "2026-12-01" o ISO con hora. */
export function parseNow(raw?: string): Date {
  if (!raw) return new Date();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00${OFFSET}`) : new Date(raw);
  if (Number.isNaN(d.valueOf())) throw new Error(`NOW inválido: ${raw}`);
  return d;
}

/** El día ya terminó en Montevideo. */
export const isOver = (day: string, now: Date) => endOfDay(day) < now;

/** Día del calendario de una fecha del frontmatter (Astro las lee como UTC 00:00). */
export const dayOf = (d: Date) => d.toISOString().slice(0, 10);
