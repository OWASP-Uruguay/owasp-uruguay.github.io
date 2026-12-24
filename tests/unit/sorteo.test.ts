import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, detectColumns, importAttendees, didAttend, randomIndex } from '../../herramientas/sorteo/asistentes.mjs';
import { prizeProgress, selectForPrize, resolveSelection } from '../../herramientas/sorteo/ruleta.mjs';
test('BOM, quoted commas and embedded newlines parse', () => { const d = parseCSV('\uFEFFFirst Name,Last Name,Email,Attended\r\n"Ana, M.","Pérez\nSuárez",ana@example.test,Yes'); assert.equal(d.rows[0][0], 'Ana, M.'); assert.equal(d.rows[0][1], 'Pérez\nSuárez'); });
test('Only attended, deduplicated by normalized attendee email; never display an email as a name', () => { const d = parseCSV('First Name,Last Name,Email,Attended\nAna,Pérez,ANA@example.test,Yes\nAna,Pérez,ana@example.test,1\nLuis,Ruiz,luis@example.test,No\nemail@example.test,,test@example.test,Yes\nMaría,Silva,maria@example.test,Checked in'); const r = importAttendees(d, detectColumns(d.headers)); assert.equal(r.attendees.length, 2); assert.equal(r.duplicates, 1); assert.equal(r.absent, 1); assert.equal(r.invalid, 1); });
test('Spanish semicolon export', () => { const d = parseCSV('Nombre;Apellido;Correo electrónico;Asistió\nMaría;Silva;maria@example.test;Sí'); assert.equal(importAttendees(d, detectColumns(d.headers)).attendees.length, 1); });
test('fail closed without attendance; confirmed order is not attendance', () => { assert.throws(() => importAttendees(parseCSV('Name,Email\nAna,a@example.test'), { first: 0, last: -1, email: 1, attendance: -1 })); assert.equal(didAttend('Confirmed', 'Status'), false); assert.equal(didAttend('Not checked in', 'Checked in'), false); assert.equal(didAttend('2026-11-30 19:00', 'Check-in date'), true); });
test('malformed quotes rejected', () => assert.throws(() => parseCSV('First,Last\n"broken,test')));
test('unbiased sampling rejects out-of-range values', () => { let n = 0; const source = { getRandomValues(a: Uint32Array) { a[0] = n++ === 0 ? 4294967295 : 4; } }; assert.equal(randomIndex(3, source), 1); assert.equal(n, 2); assert.throws(() => randomIndex(0)); });

test('el CSV en español incluye Acreditado y excluye No acreditado', () => {
  const data = parseCSV('Nombre;Apellido;Correo electrónico;Asistencia\nAna;Pérez;ana@example.test;Acreditado\nLuis;Ruiz;luis@example.test;No acreditado\nMaría;Silva;maria@example.test; ACREDITADO ');
  const result = importAttendees(data, detectColumns(data.headers));
  assert.deepEqual(result.attendees.map(person => person.name), ['Ana Pérez', 'María Silva']);
  assert.equal(result.absent, 1);
});


const makeState = () => ({ imported: true, pool: Array.from({length: 8}, (_, i) => ({id: String(i), name: `Persona ${i}`})), history: [] });

test('los cuatro ganadores requieren presencia; omitir conserva el premio y excluye al seleccionado', () => {
  const state = makeState();
  assert.equal(prizeProgress(state, 4).prize, 1);
  const absent = selectForPrize(state, 4)!;
  assert.equal(selectForPrize(state, 4), null, 'no se sortea de nuevo sin resolver la selección');
  assert.equal(prizeProgress(state, 4).winners.length, 0, 'seleccionado no equivale a presente');
  assert.ok(!state.pool.some(p => p.id === absent.id));
  resolveSelection(state, 4, false);
  assert.equal(prizeProgress(state, 4).prize, 1);
  const first = selectForPrize(state, 4)!;
  assert.notEqual(first.id, absent.id);
  resolveSelection(state, 4, true);
  assert.equal(prizeProgress(state, 4).prize, 2);
  const absentSecond = selectForPrize(state, 4)!;
  assert.notEqual(absentSecond.id, first.id);
  resolveSelection(state, 4, false);
  assert.equal(prizeProgress(state, 4).prize, 2);
  assert.equal(prizeProgress(state, 4).winners[0].id, first.id);
  const second = selectForPrize(state, 4)!;
  assert.notEqual(second.id, first.id);
  resolveSelection(state, 4, true);
  assert.equal(prizeProgress(state, 4).complete, false, 'dos ganadores todavía permiten sortear los otros dos');
  assert.equal(prizeProgress(state, 4).prize, 3);
  for (let position = 3; position <= 4; position++) {
    const winner = selectForPrize(state, 4)!;
    assert.ok(winner);
    assert.ok(!prizeProgress(state, 4).winners.some((person: { id: string }) => person.id === winner.id));
    resolveSelection(state, 4, true);
    assert.equal(prizeProgress(state, 4).winners.length, position);
  }
  assert.equal(prizeProgress(state, 4).complete, true);
  assert.equal(prizeProgress(state, 4).winners.length, 4);
  assert.ok(state.pool.length > 0, 'la finalización no depende de agotar la lista');
  assert.equal(selectForPrize(state, 4), null, 'no se permite un quinto ganador');
  assert.equal(resolveSelection(state, 4, true), false);
});

test('recargar conserva un ganador confirmado y una selección pendiente del segundo premio', () => {
  const state = makeState();
  selectForPrize(state, 4);
  resolveSelection(state, 4, true);
  const pending = selectForPrize(state, 4)!;
  const restored = JSON.parse(JSON.stringify(state));
  assert.equal(prizeProgress(restored).winners.length, 1);
  assert.equal(prizeProgress(restored).pending?.id, pending.id);
  assert.equal(prizeProgress(restored).prize, 2);
  resolveSelection(restored, false);
  assert.equal(prizeProgress(restored).prize, 2);
});

test('sin participantes se conserva el premio pendiente para un CSV actualizado', () => {
  const state = makeState();
  state.pool = [];
  assert.equal(selectForPrize(state, 4), null);
  assert.equal(prizeProgress(state, 4).complete, false);
  assert.equal(prizeProgress(state, 4).prize, 1);
});

test('un sorteo guardado con dos ganadores continúa por el tercer lugar', () => {
  const state = makeState();
  for (let i = 0; i < 2; i++) {
    selectForPrize(state, 4);
    resolveSelection(state, 4, true);
  }
  const restored = JSON.parse(JSON.stringify(state));
  assert.deepEqual(prizeProgress(restored).winners, state.history);
  assert.equal(prizeProgress(restored).prize, 3);
  assert.equal(prizeProgress(restored).complete, false);
  assert.ok(selectForPrize(restored));
});
