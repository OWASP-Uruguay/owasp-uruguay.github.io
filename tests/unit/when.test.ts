import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endOfDay, isOver, parseNow } from '../../src/lib/when.ts';

test('el día termina a las 23:59:59.999 de Montevideo (02:59 UTC del día siguiente)', () => {
  assert.equal(endOfDay('2026-11-30').toISOString(), '2026-12-01T02:59:59.999Z');
});

test('un evento sigue vigente hasta la medianoche de Montevideo, no la de UTC', () => {
  assert.equal(isOver('2026-11-30', new Date('2026-12-01T02:00:00Z')), false); // 23:00 en Montevideo
  assert.equal(isOver('2026-11-30', new Date('2026-12-01T03:00:00Z')), true);  // 00:00 del 1/12
});

test('NOW con solo fecha se toma al mediodía de Montevideo', () => {
  assert.equal(parseNow('2026-12-01').toISOString(), '2026-12-01T15:00:00.000Z');
  assert.throws(() => parseNow('mañana'));
});
