import { randomIndex } from './prize-roulette.mjs';

export const PRIZE_COUNT = 2;
export interface Participant { id: string; name: string }
export interface Selection extends Participant { status: 'selected' | 'won' | 'skipped' }
export interface DrawState { pool: Participant[]; history: Selection[]; imported: boolean }

// Derive progress from saved history so existing draws survive the update.
export function prizeProgress(state: DrawState) {
  const winners = state.history.filter(person => person.status === 'won').slice(0, PRIZE_COUNT);
  const complete = winners.length === PRIZE_COUNT;
  const last = state.history.at(-1);
  return {
    winners,
    complete,
    prize: complete ? null : winners.length + 1,
    pending: !complete && last?.status === 'selected' ? last : null,
  };
}

export function selectForPrize(state: DrawState) {
  const progress = prizeProgress(state);
  if (!state.imported || progress.complete || progress.pending || !state.pool.length) return null;
  const index = randomIndex(state.pool.length);
  const [person] = state.pool.splice(index, 1);
  const selected: Selection = { ...person, status: 'selected' };
  state.history.push(selected);
  return selected;
}

export function resolveSelection(state: DrawState, present: boolean) {
  const selected = prizeProgress(state).pending;
  if (!selected) return false;
  selected.status = present ? 'won' : 'skipped';
  return true;
}
