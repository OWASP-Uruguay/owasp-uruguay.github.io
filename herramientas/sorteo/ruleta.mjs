// Estado del sorteo: lugares de igual importancia que se confirman solo si la persona está presente.
import { randomIndex } from './asistentes.mjs';

/** state: { pool: [{ id, name }], history: [{ id, name, status: 'selected' | 'won' | 'skipped' }], imported } */
export function prizeProgress(state, total) {
  const winners = state.history.filter((person) => person.status === 'won').slice(0, total);
  const complete = winners.length === total;
  const last = state.history.at(-1);
  return {
    winners,
    complete,
    prize: complete ? null : winners.length + 1,
    pending: !complete && last?.status === 'selected' ? last : null,
  };
}

export function selectForPrize(state, total) {
  const progress = prizeProgress(state, total);
  if (!state.imported || progress.complete || progress.pending || !state.pool.length) return null;
  const [person] = state.pool.splice(randomIndex(state.pool.length), 1);
  const selected = { ...person, status: 'selected' };
  state.history.push(selected);
  return selected;
}

export function resolveSelection(state, total, present) {
  const selected = prizeProgress(state, total).pending;
  if (!selected) return false;
  selected.status = present ? 'won' : 'skipped';
  return true;
}
