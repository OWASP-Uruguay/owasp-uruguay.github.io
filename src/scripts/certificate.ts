// Certificado de asistencia: arma las hojas a partir de la plantilla de la página.
// Lo usan el formulario de /owasp-meetup-plus-2026/certificado/ y scripts/certificados.mjs
// (que llama a window.certificate desde un navegador sin interfaz para sacar un PDF por persona).

export interface Person { name: string; code?: string }
export interface Signer { name: string; role?: string; image?: string }   // image: data URL ya limpia
export interface Options { people: Person[]; signers: Signer[]; light?: boolean }

const PLACEHOLDER = 'Nombre Apellido';
const DEFAULT_ROLE = 'Chapter Leader, OWASP Uruguay';

function signBlock({ name, role, image }: Signer) {
  const div = document.createElement('div');
  div.className = 'cert__sign';
  if (image) {
    const img = document.createElement('img');
    img.className = 'cert__sign-img';
    img.src = image;
    img.alt = name ? `Firma de ${name}` : 'Firma';
    div.append(img);
  }
  const line = document.createElement('span');
  line.className = 'cert__sign-line';
  const n = document.createElement('strong');
  n.textContent = name;
  const r = document.createElement('span');
  r.className = 'cert__sign-role';
  r.textContent = role || DEFAULT_ROLE;
  div.append(line, n, r);
  return div;
}

// El nombre va en una línea: si no entra, se achica. La escala es relativa al ancho de la hoja,
// así que vale igual en la vista previa y en papel.
export function fitNames(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('.cert [data-field="name"]').forEach((el) => {
    const box = el.parentElement!;
    box.style.setProperty('--fit', '1');
    const ratio = box.clientWidth / el.scrollWidth;
    if (ratio < 1) box.style.setProperty('--fit', String(Math.max(ratio * 0.98, 0.45)));
  });
}

/** Reemplaza las hojas de la página. Sin personas, muestra una de ejemplo. Devuelve cuántas hay. */
export function renderCertificates({ people, signers, light = false }: Options) {
  const list = document.querySelector<HTMLElement>('#certificado')!;
  const tpl = document.querySelector<HTMLTemplateElement>('#cert-template')!;
  const shown = people.length ? people : [{ name: PLACEHOLDER }];
  list.querySelectorAll('.cert-frame').forEach((el) => el.remove());
  for (const person of shown) {
    const node = tpl.content.cloneNode(true) as DocumentFragment;
    const cert = node.querySelector<HTMLElement>('.cert')!;
    cert.classList.toggle('cert--light', light);
    cert.querySelector<HTMLElement>('[data-field="name"]')!.textContent = person.name;
    cert.querySelector<HTMLElement>('[data-field="code"]')!.textContent = person.code ? `Certificado N.º ${person.code}` : '';
    const signs = cert.querySelector<HTMLElement>('[data-field="signs"]')!;
    if (signers.length) signers.forEach((s) => signs.append(signBlock(s)));
    else signs.append(signBlock({ name: '', role: 'Capítulo OWASP Uruguay' }));
    list.append(node);
  }
  fitNames(list);
  return shown.length;
}

/** Quita el fondo claro de una firma escaneada o fotografiada y la recorta. Devuelve un PNG (data URL). */
export async function cleanSignature(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const scale = Math.min(1, 1600 / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let i = 0; i < px.length; i += 4) {
    // Lo claro (papel) se vuelve transparente; el trazo conserva su color con opacidad según lo oscuro.
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const alpha = Math.round(px[i + 3] * Math.min(1, Math.max(0, (225 - lum) / 120)));
    px[i + 3] = alpha;
    if (alpha > 24) {
      const p = i / 4, x = p % w, y = (p - x) / w;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) throw new Error('La imagen de la firma está vacía o es demasiado clara.');
  ctx.putImageData(data, 0, 0);
  const pad = 8;
  const cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
  const cw = Math.min(w, maxX + pad + 1) - cx, ch = Math.min(h, maxY + pad + 1) - cy;
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d')!.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
  return out.toDataURL('image/png');
}

export function signatureFromFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => cleanSignature(String(reader.result)).then(resolve, reject);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

declare global { interface Window { certificate: { render: typeof renderCertificates; cleanSignature: typeof cleanSignature } } }
window.certificate = { render: renderCertificates, cleanSignature };
window.addEventListener('beforeprint', () => fitNames());
window.addEventListener('resize', () => fitNames());
document.fonts?.ready.then(() => fitNames());
