import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prizeProgress, selectForPrize, resolveSelection, type DrawState } from '../../src/lib/prize-draw.ts';

const makeState = (): DrawState => ({ imported: true, pool: Array.from({length: 8}, (_, i) => ({id: String(i), name: `Persona ${i}`})), history: [] });

test('los cuatro ganadores requieren presencia; omitir conserva el premio y excluye al seleccionado', () => {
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
  assert.equal(prizeProgress(state).complete, false, 'dos ganadores todavía permiten sortear los otros dos');
  assert.equal(prizeProgress(state).prize, 3);
  for (let position = 3; position <= 4; position++) {
    const winner = selectForPrize(state)!;
    assert.ok(winner);
    assert.ok(!prizeProgress(state).winners.some(person => person.id === winner.id));
    resolveSelection(state, true);
    assert.equal(prizeProgress(state).winners.length, position);
  }
  assert.equal(prizeProgress(state).complete, true);
  assert.equal(prizeProgress(state).winners.length, 4);
  assert.ok(state.pool.length > 0, 'la finalización no depende de agotar la lista');
  assert.equal(selectForPrize(state), null, 'no se permite un quinto ganador');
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

test('un sorteo guardado con dos ganadores continúa por el tercer lugar', () => {
  const state = makeState();
  for (let i = 0; i < 2; i++) {
    selectForPrize(state);
    resolveSelection(state, true);
  }
  const restored: DrawState = JSON.parse(JSON.stringify(state));
  assert.deepEqual(prizeProgress(restored).winners, state.history);
  assert.equal(prizeProgress(restored).prize, 3);
  assert.equal(prizeProgress(restored).complete, false);
  assert.ok(selectForPrize(restored));
});
