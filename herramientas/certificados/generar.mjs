#!/usr/bin/env node
// Genera un PDF de certificado por persona. Ver README.md en esta carpeta.
//
//   npm run certificados -- <config.json> <personas.csv> [--salida certificados] [--solo texto]
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readCSV, column, writeCSV, normalize } from './csv.mjs';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: { salida: { type: 'string', default: 'certificados' }, solo: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
});
const fail = (msg) => { console.error(`\n✗ ${msg}\n`); process.exit(1); };
if (opt.help || positionals.length !== 2) {
  console.log('Uso: npm run certificados -- <config.json> <personas.csv> [--salida <carpeta>] [--solo <texto>]');
  process.exit(opt.help ? 0 : 1);
}
const [configPath, csvPath] = positionals.map((p) => resolve(p));
for (const p of [configPath, csvPath]) if (!existsSync(p)) fail(`No encuentro ${p}`);

// ---------- Evento ----------
const cfg = JSON.parse(readFileSync(configPath, 'utf8'));
if (!cfg.texto) fail(`${configPath}: falta "texto".`);
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
for (const f of cfg.firmas ?? []) {
  if (!f.imagen) continue;
  const file = resolve(dirname(configPath), f.imagen);
  if (!existsSync(file)) fail(`No encuentro la imagen de la firma: ${file}`);
  if (!MIME[extname(file).toLowerCase()]) fail(`Formato de firma no soportado: ${file}. Usá PNG, JPG o WEBP.`);
  f.imagen = `data:${MIME[extname(file).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;
}

// ---------- Personas ----------
// "ANA PÉREZ" o "ana pérez" → "Ana Pérez". Los nombres con mayúsculas y minúsculas quedan como están.
const tidy = (s) => (s === s.toUpperCase() || s === s.toLowerCase())
  ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Los|Las|Y)\b/g, (w) => w.toLowerCase())
  : s;
let people;
try {
  const rows = readCSV(csvPath);
  const [n, e] = [column(rows, ['nombre', 'name'], csvPath), column(rows, ['correo', 'email', 'mail'], csvPath)];
  const c = Object.keys(rows[0]).find((k) => ['codigo', 'code'].includes(normalize(k)));
  // Sin columna de código, se numera por orden de fila: para sumar personas después, agregalas al final.
  people = rows.map((r, i) => ({
    nombre: tidy(r[n].replace(/\s+/g, ' ')),
    correo: r[e].toLowerCase(),
    codigo: (c && r[c]) || (cfg.codigo ? `${cfg.codigo}-${String(i + 1).padStart(3, '0')}` : ''),
  })).filter((p) => p.nombre);
} catch (err) {
  fail(err.message);
}
if (opt.solo) people = people.filter((p) => normalize(p.nombre).includes(normalize(opt.solo)) || p.correo === opt.solo.toLowerCase());
if (!people.length) fail('No hay personas para generar.');

// ---------- Plantilla ----------
// Se sirve la raíz del repo para que la plantilla use las fuentes y logos de src/assets/brand/.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));

// ---------- PDF ----------
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  server.close();
  fail('Falta Playwright. Corré: npm install && npx playwright install chromium');
}
const out = resolve(opt.salida);
mkdirSync(out, { recursive: true });
const slug = (s) => normalize(s).replace(/\s+/g, '-').slice(0, 60) || 'certificado';
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const tab = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await tab.goto(`http://127.0.0.1:${server.address().port}/herramientas/certificados/plantilla/certificado.html`);
  await tab.waitForFunction(() => window.certificado && document.fonts.status === 'loaded');
  for (const f of cfg.firmas ?? []) if (f.imagen) f.imagen = await tab.evaluate((src) => window.certificado.cleanSignature(src), f.imagen);

  const rows = [['correo', 'nombre', 'codigo', 'archivo']];
  for (const [i, p] of people.entries()) {
    const file = join(out, `${p.codigo || String(i + 1).padStart(3, '0')}-${slug(p.nombre)}.pdf`);
    await tab.evaluate(({ cfg, p }) => window.certificado.render(cfg, p), { cfg, p });
    await tab.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    rows.push([p.correo, p.nombre, p.codigo, file]);
    process.stdout.write(`\r${i + 1}/${people.length} ${file.slice(out.length + 1)}`.padEnd(90));
  }
  writeCSV(join(out, 'lista.csv'), rows);
  console.log(`\n\n✓ ${people.length} certificados en ${out}\n  lista.csv: correo, nombre, código y ruta de cada PDF, para el envío.`);
} catch (e) {
  fail(e.message);
} finally {
  await browser?.close();
  server.close();
}
