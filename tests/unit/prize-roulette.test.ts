import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, detectColumns, importAttendees, didAttend, randomIndex } from '../../src/lib/prize-roulette.mjs';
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
