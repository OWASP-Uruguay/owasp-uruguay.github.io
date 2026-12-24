#!/usr/bin/env node
// Cruza las solicitudes de certificado (formulario) con el check-in de Eventbrite. Ver README.md.
//
//   npm run certificados:verificar -- <solicitudes.csv> <checkins.csv> [--salida certificados]
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readCSV, column, writeCSV, normalize } from './csv.mjs';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: { salida: { type: 'string', default: 'certificados' }, help: { type: 'boolean', short: 'h' } },
});
if (opt.help || positionals.length !== 2) {
  console.log('Uso: npm run certificados:verificar -- <solicitudes.csv> <checkins.csv> [--salida <carpeta>]');
  process.exit(opt.help ? 0 : 1);
}
const [formPath, checkinPath] = positionals.map((p) => resolve(p));
for (const p of [formPath, checkinPath]) if (!existsSync(p)) { console.error(`✗ No encuentro ${p}`); process.exit(1); }

const form = readCSV(formPath);
const checkins = readCSV(checkinPath);
const fName = column(form, ['nombre', 'name'], formPath), fMail = column(form, ['correo', 'email', 'mail'], formPath);
const cFirst = column(checkins, ['first name', 'nombre'], checkinPath);
const cLast = Object.keys(checkins[0]).find((k) => /last name|apellido/.test(normalize(k)));
const cMail = column(checkins, ['email', 'correo'], checkinPath);
const cStatus = column(checkins, ['check in status', 'checked in', 'asistencia', 'asistio'], checkinPath);
// Eventbrite: "Checked In" o "Checked Out" quiere decir que pasó por la recepción; "No Show", que no.
const attended = (r) => /^(checked (in|out)|si|yes|true|presente|asistio)$/.test(normalize(r[cStatus]));
const fullName = (r) => [r[cFirst], cLast ? r[cLast] : ''].join(' ').replace(/\s+/g, ' ').trim();

// Títulos que la gente agrega en el formulario y no van en el certificado.
const clean = (s) => s.replace(/^((mag|dr|dra|ing|lic|prof|cr|cra|arq|esc)\.?\s+)+/i, '').replace(/\s+/g, ' ').trim();

// Coincidencia de nombres: qué parte de las palabras del nombre más corto aparece (con errores de tipeo) en el otro.
const words = (s) => normalize(clean(s)).split(' ').filter(Boolean);
function similar(a, b) {
  const d = (x, y) => {   // distancia de edición
    const m = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
    for (let j = 1; j <= y.length; j++) m[0][j] = j;
    for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    return m[x.length][y.length];
  };
  let [s, l] = [words(a), words(b)];
  if (s.length > l.length) [s, l] = [l, s];
  if (!s.length) return 0;
  return s.filter((w) => l.some((v) => d(w, v) <= Math.floor(Math.max(w.length, v.length) / 5))).length / s.length;
}

const byMail = new Map();
for (const r of checkins) {
  const k = r[cMail].toLowerCase();
  byMail.set(k, [...(byMail.get(k) ?? []), r]);
}
const approved = [['nombre', 'correo']];
const review = [['estado', 'nombre_formulario', 'nombre_checkin', 'correo', 'otras_entradas_con_ese_nombre']];
const seen = new Set();
const count = {};
for (const r of form) {
  const name = clean(r[fName]), mail = r[fMail].toLowerCase();
  if (!name || !mail || seen.has(mail)) continue;   // respuestas repetidas: cuenta la primera
  seen.add(mail);
  const recs = byMail.get(mail) ?? [];
  const rec = recs.find(attended) ?? recs[0];
  let estado = !rec ? 'correo-no-encontrado' : !attended(rec) ? 'sin-check-in' : similar(name, fullName(rec)) >= 0.5 ? 'ok' : 'nombre-distinto';
  count[estado] = (count[estado] ?? 0) + 1;
  if (estado === 'ok') { approved.push([name, mail]); continue; }
  // Para revisar a mano: la misma persona registrada con otro correo.
  const others = checkins.filter((c) => c[cMail].toLowerCase() !== mail && similar(name, fullName(c)) === 1 && words(fullName(c)).length > 1)
    .map((c) => `${fullName(c)} <${c[cMail]}> ${attended(c) ? 'con check-in' : 'sin check-in'}`);
  review.push([estado, name, rec ? fullName(rec) : '', mail, others.join(' | ')]);
}

const out = resolve(opt.salida);
mkdirSync(out, { recursive: true });
writeCSV(join(out, 'aprobados.csv'), approved);
writeCSV(join(out, 'revisar.csv'), review);
console.log(Object.entries(count).map(([k, v]) => `${v} ${k}`).join(' · '));
console.log(`✓ ${approved.length - 1} en ${join(out, 'aprobados.csv')}\n  ${review.length - 1} para revisar en ${join(out, 'revisar.csv')}`);
