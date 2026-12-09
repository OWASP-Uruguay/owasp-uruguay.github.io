#!/usr/bin/env node
// Genera un PDF de certificado de asistencia por persona a partir del CSV de Eventbrite.
//
//   npm run certificados -- asistentes.csv --firma1 firma.png --nombre1 "Nombre Apellido" --rol1 "Chapter Leader"
//
// Usa la página /owasp-meetup-plus-2026/certificado/ del sitio compilado (dist/) como plantilla
// y la imprime con Chromium (Playwright). Todo corre en tu computadora: el CSV, los correos y las
// firmas no se suben a ningún lado. Ver la sección "Certificado de asistencia" del README.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { extname, join, resolve, normalize as normalizePath } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { parseCSV, detectColumns, importAttendees, normalize } from '../src/lib/prize-roulette.mjs';

const HELP = `Uso: npm run certificados -- <asistentes.csv> [opciones]

  --firma1 <imagen>    imagen de la primera firma (PNG o JPG; el fondo blanco se quita solo)
  --nombre1 <texto>    nombre de quien firma
  --rol1 <texto>       rol (por defecto "Chapter Leader, OWASP Uruguay")
  --firma2, --nombre2, --rol2   segunda firma (opcional)
  --codigo <prefijo>   numera los certificados: OMU26-001, OMU26-002...
  --tema claro         fondo claro en vez de negro
  --salida <carpeta>   dónde guardar los PDF (por defecto: certificados/)
  --todos              no filtrar por check-in: un certificado por cada persona del CSV
  --solo <texto>       solo las personas cuyo nombre contiene el texto (para probar)`;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    firma1: { type: 'string' }, nombre1: { type: 'string' }, rol1: { type: 'string' },
    firma2: { type: 'string' }, nombre2: { type: 'string' }, rol2: { type: 'string' },
    codigo: { type: 'string' }, tema: { type: 'string' }, salida: { type: 'string', default: 'certificados' },
    todos: { type: 'boolean', default: false }, solo: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  },
});
const fail = (msg) => { console.error(`\n✗ ${msg}\n`); process.exit(1); };
if (opt.help || positionals.length !== 1) { console.log(HELP); process.exit(opt.help ? 0 : 1); }
if (opt.tema && opt.tema !== 'claro') fail('--tema solo acepta "claro".');

// ---------- Asistentes ----------
const csvPath = positionals[0];
if (!existsSync(csvPath)) fail(`No encuentro el CSV: ${csvPath}`);
let people;
try {
  const data = parseCSV(readFileSync(csvPath, 'utf8'));
  const map = detectColumns(data.headers);
  if (map.first < 0) fail(`No encuentro la columna del nombre. Encabezados: ${data.headers.join(', ')}`);
  if (opt.todos) {
    const seen = new Set();
    people = [];
    for (const row of data.rows) {
      const name = [row[map.first], map.last >= 0 ? row[map.last] : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      const email = map.email >= 0 ? (row[map.email] ?? '').trim().toLowerCase() : '';
      const key = email || normalize(name);
      if (!name || name.includes('@') || seen.has(key)) continue;
      seen.add(key);
      people.push({ name, email });
    }
    console.log(`${people.length} personas en el CSV (sin filtrar por check-in).`);
  } else {
    if (map.attendance < 0) fail('No encuentro la columna de check-in/asistencia. Usá --todos para generar uno por cada persona del CSV.');
    if (map.email < 0) fail('No encuentro la columna del correo del asistente (se usa para no repetir personas).');
    const r = importAttendees(data, map);
    people = r.attendees;
    console.log(`${people.length} presentes · ${r.absent} sin check-in · ${r.duplicates} repetidos · ${r.invalid} filas sin nombre o correo válido.`);
  }
} catch (e) {
  fail(e.message);
}
// Mayúsculas iniciales para nombres cargados todo en minúsculas o mayúsculas ("ANA PÉREZ" → "Ana Pérez").
const tidy = (s) => (s === s.toUpperCase() || s === s.toLowerCase())
  ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Los|Las|Y)\b/g, (w) => w.toLowerCase())
  : s;
people = people.map((p, i) => ({
  ...p,
  name: tidy(p.name),
  code: opt.codigo ? `${opt.codigo}-${String(i + 1).padStart(3, '0')}` : '',
}));
if (opt.solo) people = people.filter((p) => normalize(p.name).includes(normalize(opt.solo)));
if (!people.length) fail('No hay personas para generar.');

// ---------- Firmas ----------
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const signers = [];
for (const i of ['1', '2']) {
  const file = opt[`firma${i}`], name = opt[`nombre${i}`] ?? '', role = opt[`rol${i}`] ?? '';
  if (!file && !name) continue;
  let image;
  if (file) {
    if (!existsSync(file)) fail(`No encuentro la imagen de la firma: ${file}`);
    const mime = MIME[extname(file).toLowerCase()];
    if (!mime) fail(`Formato de firma no soportado (${extname(file)}). Usá PNG, JPG o WEBP.`);
    image = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
  }
  signers.push({ name, role, image });
}
if (!signers.length) console.warn('Aviso: sin --nombre1/--firma1 el certificado sale sin firma ("Capítulo OWASP Uruguay").');

// ---------- Sitio compilado ----------
const dist = resolve('dist');
const page = 'owasp-meetup-plus-2026/certificado/index.html';
if (!existsSync(join(dist, page))) {
  console.log('Compilando el sitio (npm run build)...');
  const r = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0 || !existsSync(join(dist, page))) fail('No se pudo compilar el sitio.');
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = createServer((req, res) => {
  let p = normalizePath(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  let file = join(dist, p);
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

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
const slug = (s) => normalize(s).trim().replace(/\s+/g, '-').slice(0, 60) || 'certificado';

let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const tab = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await tab.goto(`${origin}/owasp-meetup-plus-2026/certificado/`);
  await tab.waitForFunction(() => window.certificate && document.fonts.status === 'loaded');
  for (const s of signers) if (s.image) s.image = await tab.evaluate((src) => window.certificate.cleanSignature(src), s.image);

  const rows = [['nombre', 'correo', 'codigo', 'archivo']];
  for (const [i, person] of people.entries()) {
    const file = `${person.code || String(i + 1).padStart(3, '0')}-${slug(person.name)}.pdf`;
    await tab.evaluate(async ({ person, signers, light }) => {
      window.certificate.render({ people: [{ name: person.name, code: person.code }], signers, light });
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
    }, { person, signers, light: opt.tema === 'claro' });
    await tab.pdf({ path: join(out, file), preferCSSPageSize: true, printBackground: true });
    rows.push([person.name, person.email ?? '', person.code, file]);
    process.stdout.write(`\r${i + 1}/${people.length} ${file}`.padEnd(90));
  }
  const csv = rows.map((r) => r.map((v) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\n');
  writeFileSync(join(out, 'lista.csv'), '﻿' + csv + '\n');
  console.log(`\n\n✓ ${people.length} certificados en ${out}`);
  console.log('  lista.csv tiene nombre, correo y archivo de cada uno, para mandarlos por mail.');
} catch (e) {
  fail(e.message);
} finally {
  await browser?.close();
  server.close();
}
