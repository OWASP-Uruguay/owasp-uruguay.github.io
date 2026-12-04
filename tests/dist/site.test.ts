// Revisa el sitio ya compilado (dist/). Correr después de `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const dist = 'dist';
const read = (p: string) => readFileSync(join(dist, p), 'utf8');
const pages = (readdirSync(dist, { recursive: true }) as string[]).filter((p) => p.endsWith('.html'));
const OFFICIAL = 'https://owasp.org/chapters/uruguay';

test('hay páginas compiladas', () => {
  assert.ok(pages.length > 50, `solo ${pages.length} páginas`);
});

test('todas las páginas tienen el aviso de sitio no oficial con link al capítulo', () => {
  for (const p of pages) {
    const html = read(p);
    if (html.includes('http-equiv="refresh"')) continue; // redirecciones: no se ven
    assert.match(html, /class="disclaimer"/, p);
    assert.ok(html.includes(`href="${OFFICIAL}"`), `${p} sin link a ${OFFICIAL}`);
  }
});

test('la imagen para redes por defecto lleva la versión de su contenido', () => {
  const v = createHash('sha256').update(readFileSync('public/og-image.jpg')).digest('hex').slice(0, 8);
  assert.match(read('index.html'), new RegExp(`<meta property="og:image" content="[^"]*/og-image\\.jpg\\?v=${v}">`));
});

test('las rutas que se compartieron del OWASP Meetup+ 2026 llevan a su página en el archivo', () => {
  const target = '/eventos/2026-11-30-owasp-meetup-plus-2026/';
  assert.ok(existsSync(join(dist, target, 'index.html')));
  for (const from of ['owasp-meetup-plus-2026', 'owasp-day-2026']) {
    assert.ok(read(`${from}/index.html`).includes(`http-equiv="refresh" content="0;url=${target}"`), from);
  }
});

test('la portada destaca el último evento grande con su página', () => {
  const home = read('index.html');
  assert.match(home, /id="ultimo-title">OWASP Meetup\+ Uruguay 2026</);
  assert.ok(home.includes('href="/eventos/2026-11-30-owasp-meetup-plus-2026/"'));
});

test('los enlaces internos apuntan a archivos que existen', () => {
  const missing = new Set<string>();
  for (const p of pages) {
    for (const [, ref] of read(p).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      if (ref.startsWith('//')) continue;
      const file = join(dist, decodeURI(ref));
      if (!existsSync(file) && !existsSync(join(file, 'index.html'))) missing.add(`${p} → ${ref}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('AppSec Days 2025 está con su fecha corregida', () => {
  assert.ok(existsSync(join(dist, 'eventos/2025-11-19-appsec-days-uruguay/index.html')));
  assert.ok(!existsSync(join(dist, 'eventos/2025-12-19-appsec-days-uruguay')));
});

test('ni tests ni configuración terminan publicados', () => {
  const all = readdirSync(dist, { recursive: true }) as string[];
  assert.deepEqual(all.filter((p) => /(^|\/)(tests?|scripts)(\/|$)|\.test\.|\.env/.test(p)), []);
});
