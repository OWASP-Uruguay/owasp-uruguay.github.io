// CSV mínimo para las herramientas de certificados: separador , ; o tab, comillas dobles y BOM.
import { readFileSync, writeFileSync } from 'node:fs';

export const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function readCSV(path) {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
      row = []; cell = '';
    } else cell += ch;
  }
  row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
  const headers = (rows.shift() ?? []).map((h) => h.trim());
  return rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}

/** Primer encabezado que contiene alguna de las palabras (sin tildes ni mayúsculas). */
export function column(rows, words, path) {
  const h = Object.keys(rows[0] ?? {}).find((k) => words.some((w) => normalize(k).includes(w)));
  if (!h) throw new Error(`${path}: no encuentro una columna de ${words.join('/')}. Encabezados: ${Object.keys(rows[0] ?? {}).join(', ')}`);
  return h;
}

export function writeCSV(path, rows) {
  const esc = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  writeFileSync(path, rows.map((r) => r.map(esc).join(',')).join('\n') + '\n');
}
