// Arma la hoja del certificado. generar.mjs llama a window.certificado desde un navegador sin interfaz.
(() => {
  const cert = document.querySelector('.cert');
  const field = (name) => cert.querySelector(`[data-field="${name}"]`);

  function signBlock({ imagen, nombre = '', rol = '' }) {
    const div = document.createElement('div');
    div.className = 'cert__sign';
    if (imagen) {
      const img = document.createElement('img');
      img.className = 'cert__sign-img';
      img.src = imagen;
      img.alt = nombre ? `Firma de ${nombre}` : 'Firma';
      div.append(img);
    }
    const line = document.createElement('span');
    line.className = 'cert__sign-line';
    const n = document.createElement('strong');
    n.textContent = nombre;
    const r = document.createElement('span');
    r.className = 'cert__sign-role';
    r.textContent = rol;
    div.append(line, n, r);
    return div;
  }

  // El nombre va en una línea: si no entra, se achica.
  function fitName() {
    const el = field('nombre'), box = el.parentElement;
    box.style.setProperty('--fit', '1');
    const ratio = box.clientWidth / el.scrollWidth;
    if (ratio < 1) box.style.setProperty('--fit', String(Math.max(ratio * 0.98, 0.45)));
  }

  /** cfg: config.json del evento (firmas con la imagen ya como data URL). persona: { nombre, codigo }. */
  function render(cfg, persona) {
    cert.classList.toggle('cert--claro', cfg.tema === 'claro');
    for (const [k, v] of Object.entries(cfg.estilo ?? {})) cert.style.setProperty(k, v);
    for (const k of ['encabezado', 'titulo', 'destacado', 'intro']) if (cfg[k] != null) field(k).textContent = cfg[k];
    field('texto').innerHTML = cfg.texto;   // HTML del config.json del evento (texto propio, no datos de terceros)
    field('datos').replaceChildren(...(cfg.datos ?? []).map((d) => Object.assign(document.createElement('span'), { textContent: d })));
    field('firmas').replaceChildren(...(cfg.firmas ?? []).map(signBlock));
    field('nombre').textContent = persona.nombre;
    field('codigo').textContent = persona.codigo ? `Certificado N.º ${persona.codigo}` : '';
    fitName();
    return Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
  }

  /** Quita el fondo claro de una firma escaneada o fotografiada y la recorta. Devuelve un PNG (data URL). */
  async function cleanSignature(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 1600 / img.naturalWidth);
    const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h), px = data.data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let i = 0; i < px.length; i += 4) {
      // Lo claro (papel) se vuelve transparente; el trazo conserva su color con opacidad según lo oscuro.
      const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      const alpha = Math.round(px[i + 3] * Math.min(1, Math.max(0, (225 - lum) / 120)));
      px[i + 3] = alpha;
      if (alpha > 24) {
        const p = i / 4, x = p % w, y = (p - x) / w;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    if (maxX < 0) throw new Error('La imagen de la firma está vacía o es demasiado clara.');
    ctx.putImageData(data, 0, 0);
    const pad = 8, cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
    const cw = Math.min(w, maxX + pad + 1) - cx, ch = Math.min(h, maxY + pad + 1) - cy;
    const out = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    out.getContext('2d').drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  }

  window.certificado = { render, cleanSignature };
  document.fonts.ready.then(fitName);
})();
