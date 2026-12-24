#!/usr/bin/env node
// Sirve la ruleta en tu computadora. Ver README.md en esta carpeta.
//
//   npm run sorteo -- herramientas/sorteo/eventos/<evento>/config.json
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');   // la raíz del repo, para usar las fuentes y logos de src/assets/brand/
const config = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(config) || !config.startsWith(here + sep)) {
  console.error('Uso: npm run sorteo -- herramientas/sorteo/eventos/<evento>/config.json');
  process.exit(1);
}
// Puerto fijo: el progreso del sorteo se guarda en el navegador por dirección, y así sobrevive a reiniciar esto.
const PORT = Number(process.env.PORT ?? 4322);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
createServer((req, res) => {
  let file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(PORT, '127.0.0.1', () => {
  const q = encodeURI(relative(here, config).split(sep).join('/'));
  console.log(`Sorteo en http://127.0.0.1:${PORT}/herramientas/sorteo/?config=${q}\nCtrl+C para cerrar.`);
});
