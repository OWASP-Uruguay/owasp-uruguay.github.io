import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prizeProgress, selectForPrize, resolveSelection, type DrawState } from '../../src/lib/prize-draw.ts';

const makeState = (): DrawState => ({ imported: true, pool: Array.from({length: 6}, (_, i) => ({id: String(i), name: `Persona ${i}`})), history: [] });

test('ambos premios requieren presencia; omitir conserva el premio y excluye al seleccionado', () => {
  const state = makeState();
  assert.equal(prizeProgress(state).prize, 1);
  const absent = selectForPrize(state)!;
  assert.equal(selectForPrize(state), null, 'no se sortea de nuevo sin resolver la selección');
  assert.equal(prizeProgress(state).winners.length, 0, 'seleccionado no equivale a presente');
  assert.ok(!state.pool.some(p => p.id === absent.id));
  resolveSelection(state, false);
  assert.equal(prizeProgress(state).prize, 1);
  const first = selectForPrize(state)!;
  assert.notEqual(first.id, absent.id);
  resolveSelection(state, true);
  assert.equal(prizeProgress(state).prize, 2);
  const absentSecond = selectForPrize(state)!;
  assert.notEqual(absentSecond.id, first.id);
  resolveSelection(state, false);
  assert.equal(prizeProgress(state).prize, 2);
  assert.equal(prizeProgress(state).winners[0].id, first.id);
  const second = selectForPrize(state)!;
  assert.notEqual(second.id, first.id);
  resolveSelection(state, true);
  assert.equal(prizeProgress(state).complete, true);
  assert.equal(prizeProgress(state).winners.length, 2);
  assert.equal(selectForPrize(state), null, 'no se permite un tercer premio');
  assert.equal(resolveSelection(state, true), false);
});

test('recargar conserva un ganador confirmado y una selección pendiente del segundo premio', () => {
  const state = makeState();
  selectForPrize(state);
  resolveSelection(state, true);
  const pending = selectForPrize(state)!;
  const restored: DrawState = JSON.parse(JSON.stringify(state));
  assert.equal(prizeProgress(restored).winners.length, 1);
  assert.equal(prizeProgress(restored).pending?.id, pending.id);
  assert.equal(prizeProgress(restored).prize, 2);
  resolveSelection(restored, false);
  assert.equal(prizeProgress(restored).prize, 2);
});

test('sin participantes se conserva el premio pendiente para un CSV actualizado', () => {
  const state = makeState();
  state.pool = [];
  assert.equal(selectForPrize(state), null);
  assert.equal(prizeProgress(state).complete, false);
  assert.equal(prizeProgress(state).prize, 1);
});
