# Certificados de asistencia

Genera un PDF por persona (A4 apaisado) a partir de una lista de nombres y correos, y deja una lista con la ruta de cada PDF para mandarlos por mail. El envío no es parte de esta herramienta.

Todo corre en tu computadora: los CSV, los correos y las firmas no se suben a ningún lado. No subas al repo los CSV ni los PDF, porque tienen datos personales. La carpeta `certificados/` de la raíz está en `.gitignore`.

## Qué hay acá

| Archivo | Qué es |
|---|---|
| `verificar.mjs` | Cruza las solicitudes del formulario con el check-in de Eventbrite |
| `generar.mjs` | Genera los PDF y `lista.csv` |
| `plantilla/` | La hoja del certificado (HTML, CSS y el sello). Usa las fuentes y la avispa de `src/assets/brand/` |
| `eventos/<AAAA-MM-DD-slug>/config.json` | Textos, tema y firmas de cada evento |

La primera vez: `npm install` y `npx playwright install chromium`.

## 1. Verificar quién pidió el certificado y asistió

```sh
npm run certificados:verificar -- solicitudes.csv checkins.csv --salida certificados
```

- `solicitudes.csv`: las respuestas del formulario exportadas de Google Sheets. Necesita una columna con "nombre" y otra con "correo" o "email" en el encabezado.
- `checkins.csv`: el reporte de check-in de Eventbrite (*Attendee first name*, *Attendee last name*, *Attendee email*, *Check-in status*).

Cruza por correo y deja dos archivos:

- `aprobados.csv`: quienes tienen check-in ("Checked In" o "Checked Out") y cuyo nombre coincide en su mayoría con el de Eventbrite. Va con el nombre tal como lo escribieron en el formulario, sin títulos como "Mag." o "Dr.". Es la entrada de `generar.mjs`.
- `revisar.csv`: los demás, para mirar a mano. Los estados son `sin-check-in`, `correo-no-encontrado` (la persona usó otro correo en el formulario) y `nombre-distinto`. Cuando hay alguien con el mismo nombre registrado con otro correo, aparece en la última columna.

Si después de revisar aprobás a alguien, agregá su fila al final de `aprobados.csv`.

## 2. Generar los certificados

```sh
npm run certificados -- herramientas/certificados/eventos/2026-11-30-owasp-meetup-plus-2026/config.json certificados/aprobados.csv
```

- Deja en `certificados/` (o en `--salida <carpeta>`) un PDF por persona, por ejemplo `OMU26-001-ana-perez.pdf`.
- Deja también `lista.csv` con correo, nombre, código y ruta completa de cada PDF, para el envío.
- La lista de personas necesita las columnas `nombre` y `correo`. Una columna `codigo` opcional fija el número de cada certificado. Si no está, se numera por orden de fila, así que las personas nuevas van al final para no cambiar los números ya entregados.
- Los nombres escritos todo en mayúsculas o todo en minúsculas se pasan a mayúscula inicial ("ANA PÉREZ" → "Ana Pérez").
- `--solo <texto o correo>` genera solo a esa persona, para probar o para sumar a alguien aprobado después. `lista.csv` queda solo con lo generado en esa corrida.

## Un evento nuevo

Copiá la carpeta de un evento anterior en `eventos/` y cambiá `config.json`:

```json
{
  "codigo": "OMU26",
  "tema": "claro",
  "encabezado": "Capítulo OWASP Uruguay",
  "titulo": "Certificado de",
  "destacado": "asistencia",
  "intro": "Se certifica que",
  "texto": "asistió al <strong>OWASP Meetup+ Uruguay 2026</strong>, una jornada abierta y gratuita ...",
  "datos": ["Montevideo", "30.11.2026", "09:00 a 18:00"],
  "firmas": [{ "imagen": "firma.png", "nombre": "", "rol": "OWASP Uruguay" }],
  "estilo": { "--name": "#2F6FB0" }
}
```

- `codigo`: prefijo de la numeración. Si va vacío, los certificados salen sin número.
- `tema`: `claro` (fondo blanco, para imprimir o mandar por mail) u `oscuro` (fondo negro).
- `texto`: el párrafo debajo del nombre. Acepta `<strong>`.
- `datos`: la línea de lugar, fecha y horario, separada con puntos.
- `firmas`: hasta dos, una al lado de la otra. Cada una tiene `imagen` (PNG, JPG o WEBP, relativa a la carpeta del evento; el fondo claro se quita solo), `nombre` (en negrita) y `rol` (debajo). Para firmar en nombre del capítulo y no de una persona, usá la firma institucional con solo `rol`, como en el Meetup+ 2026.
- `estilo` (opcional): cambia los colores de la plantilla con sus variables CSS: `--bg` (fondo), `--fg` (texto), `--name` (nombre), `--accent` ("asistencia" y datos), `--sun` (círculo), `--quarter` (cuarto de círculo), `--dot` (puntos), `--bar` (barra), `--muted` y `--rule` (línea de firma).

Las imágenes de las firmas no se suben al repo (`eventos/*/firma*` está en `.gitignore`). Pedíselas a quien lidera el capítulo y guardalas en la carpeta del evento.

Para un cambio de diseño mayor (otro arte, otro sello) se edita `plantilla/`. Los certificados ya entregados no cambian, porque son PDF.
