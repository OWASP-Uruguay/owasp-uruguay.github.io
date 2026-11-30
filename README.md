# Eventos de OWASP Uruguay

Sitio comunitario de eventos del capítulo OWASP Uruguay: el OWASP Meetup+ 2026 y el archivo de meetups, conferencias y talleres desde 2010, con charlas, materiales y fotos. No es el sitio oficial del capítulo, que está en https://owasp.org/chapters/uruguay.

Hecho con [Astro](https://astro.build/), publicado en GitHub Pages en https://owasp-uruguay.github.io/.

## Trabajar en tu computadora

Requisitos: Node.js 22.12 o más nuevo (recomendado 24, ver `.nvmrc`) y Git.

```sh
npm install
npm run dev          # http://localhost:4321/, se actualiza al guardar
npm run dev:all      # igual, mostrando también las secciones ocultas
npm run verify       # tests, chequeo de tipos, build y tests sobre dist/ (lo mismo que CI)
npm run preview      # sirve dist/ como en producción
```

`npm run verify` deja la salida completa en `.logs/verify.log`.

Para ver cómo se verá el sitio otro día: `NOW=2026-12-01 npm run dev`. Sirve para revisar el cierre del call for speakers o la portada después del evento.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Datos del OWASP Meetup+ 2026 (fecha, horario, CFS, registro, textos) | `src/content/owasp-day-2026/event.yaml` |
| Agenda, charlas con sus oradores, sponsors y FAQ del evento | `src/content/owasp-day-2026/*.yaml` (`agenda.yaml`, `talks.yaml`, ...) |
| Eventos pasados y futuros | `src/content/events/<AAAA-MM-DD-slug>/index.mdx`, con `fotos/` y `adjuntos/` |
| Enlaces, redes, aviso de sitio no oficial, favicon | `src/data/site.ts` |
| Logos | `src/assets/brand/` y `public/favicons/` |

## El OWASP Meetup+ 2026

La portada muestra la página del evento hasta el final del 30 de noviembre (hora de Montevideo). Desde el día siguiente pasa a mostrar el archivo de eventos. La página sigue en `/owasp-meetup-plus-2026/`; la ruta anterior, `/owasp-day-2026/`, redirige ahí.

Lo que cambia solo, según la fecha: el botón "Postulá tu charla" desaparece después del 19 de octubre y la tarjeta del CFS pasa a "Convocatoria cerrada". El sitio se vuelve a publicar todos los días a las 06:00 para que esos cambios entren.

Lo que se cambia en `event.yaml`:

- `registration.url`: el link de Eventbrite. Vacío, el botón de registro se ve deshabilitado con "próximamente".
- `time`: el horario, por ejemplo `"09:00 a 17:30"`. Vacío, se lee "Horario a confirmar".
- `sections`: call for speakers (`cfs`), agenda, charlas, oradores, sponsors y FAQ. En `false` no se publican: no quedan ni en el HTML. Para verlas en local sin tocar el archivo, `npm run dev:all` (aparecen con un borde rojo punteado).

### Sorteo de premios

La ruleta está en `/owasp-meetup-plus-2026/sorteo/`, accesible por su URL directa. Usa el tema y las fuentes locales del sitio y tiene modo de pantalla completa para proyectar.

Cargá un CSV de Eventbrite con las columnas de nombre, apellido (opcional), correo del asistente y asistencia/check-in. Revisá la selección de columnas al importar: solo entran las personas presentes; los correos repetidos cuentan una sola vez. La inscripción o una orden confirmada no cuentan como asistencia. Se reconocen encabezados habituales en español e inglés y se pueden elegir manualmente.

Hay cuatro lugares visibles para ganadores de igual importancia. La lista de premios se muestra por separado: 2 entradas para LLM Day, 1 suscripción de OWASP y 1 badge de OWASP, sin asociarlos a una posición. Al girar, cada participante tiene la misma probabilidad. La persona seleccionada sale de la ruleta automáticamente: **Está presente · confirmar ganador** confirma el lugar y habilita el siguiente, mientras **Omitir participante · no está** permite volver a girar por el mismo lugar sin devolverla al grupo. Los ganadores confirmados quedan visibles mientras se sortean los siguientes. El sorteo termina al confirmar los cuatro ganadores y el progreso se conserva al recargar. Podés volver a cargar un CSV actualizado; las personas ya seleccionadas siguen excluidas. **Reiniciar sorteo** borra los datos locales después de confirmar.

El CSV se procesa en el navegador: los correos no aparecen en pantalla ni se envían a un servidor. Se guardan solo nombres y hashes de los correos para reconocer duplicados y conservar el sorteo al recargar. El progreso es propio de ese navegador y origen; usá una sola pestaña para operar. Si otra pestaña cambia el sorteo, los controles se bloquean hasta recargar. El archivo real del evento debe incluir información de check-in; los valores desconocidos de asistencia se excluyen.

### Certificado de asistencia

La plantilla está en `/owasp-meetup-plus-2026/certificado/`, accesible por su URL directa (no se indexa). Toma el nombre, la fecha, el horario y la sede de `event.yaml`.

Escribí los nombres, uno por línea, y las firmas (nombre y rol, hasta dos). **Imprimir o guardar PDF** saca una hoja A4 apaisada por persona: en el diálogo elegí «Guardar como PDF», márgenes «Ninguno» y gráficos de fondo activados. Hay una opción de fondo claro para imprimir en papel y un prefijo opcional para numerar los certificados (`OMU26-001`, `OMU26-002`...).

Los datos se procesan en el navegador y no se guardan. Se pueden pasar por la URL para mandar un link por persona: `?nombre=Ana%20Pérez&firma1=...&rol1=...&firma2=...&rol2=...&codigo=OMU26&tema=claro`.

### Agenda y charlas

La agenda (`agenda.yaml`) se publica con texto genérico: "Charla 1 ... Charla 6" con "TBD" y el panel sin panelistas. Los datos reales de cada charla están cargados en `talks.yaml` y se publican de a una:

- Para anunciar una charla, poné `published: true` en su entrada de `talks.yaml`. En su lugar de la agenda pasa a verse el título, los oradores y el resumen desplegable (con una marca "EN" si es en inglés), y sus oradores entran a la grilla de "Oradores". La grilla aparece sola con el primer orador publicado.
- Lo que no está publicado no llega al HTML ni al build (tampoco sus fotos); un test de `dist/` lo verifica. Para revisar todo en local: `npm run dev:all` o `SHOW_HIDDEN=talks npm run dev`. Para publicar todo de golpe: `sections.talks: true` en `event.yaml`.
- Cada sesión de `agenda.yaml` con charla lleva `talk: "N"`, que apunta al `id` de `talks.yaml`: el `id` tiene que coincidir con el lugar de la charla en la agenda.
- Una charla puede tener uno o varios oradores (`speakers`). Cada uno lleva su `linkedin`; la foto se baja de ese perfil, se guarda cuadrada en `src/content/owasp-day-2026/speakers/` (JPG, hasta ~800 px, sin metadatos) y se enlaza con `photo: ./speakers/nombre-apellido.jpg`. Sin foto se ve una silueta. Las fotos se sirven desde `/owasp-meetup-plus-2026/oradores/`.
- El panel está en `talks.yaml` con el id `panel` y se anuncia de a una persona: dejá la charla en `published: false` (la agenda sigue diciendo "Panel de ciberdelito") y agregá cada panelista en `speakers` con `published: true` cuando se confirme. Los publicados aparecen en el slot del panel y en la grilla. Al completarse, `published: true` en el panel muestra también su resumen.

## Agregar un evento

1. Creá `src/content/events/AAAA-MM-DD-slug/index.mdx`, por ejemplo `2026-03-12-meetup-marzo`. Minúsculas, números y guiones. El nombre de la carpeta es la dirección: `/eventos/2026-03-12-meetup-marzo/`.
2. Fotos en `fotos/` (`01.jpg`, `02.jpg`...), adjuntos en `adjuntos/`. Se detectan solos.
3. Usá `index.mdx`, no `index.md`.

```mdx
---
title: Meetup de marzo 2026
date: 2026-03-12
kind: meetup            # meetup, conferencia, taller, colaboracion o participacion
summary: Dos charlas sobre seguridad en APIs y cadena de suministro.
venue:
  name: Universidad Ejemplo
  address: Av. 18 de Julio 1234, Montevideo
links:
  - label: Página en Meetup
    url: https://www.meetup.com/owasp-uruguay-chapter/events/123/
talks:
  - title: "API Security Top 10 en la práctica"
    speakers:
      - name: Ana Pérez
        url: https://www.linkedin.com/in/anaperez
    slides: https://docs.google.com/presentation/d/xxxx
---

Texto libre del evento, en Markdown.
```

Otros campos: `endDate`, `dateTbd`, `online`, `attachments`, `people`, `cover`, `page`, `featured`, `draft`. Están descriptos en `src/content.config.ts`.

## Fotos

JPG horizontal, 1600 px de ancho como máximo, menos de 400 KB, sin metadatos (EXIF puede traer la ubicación). Publicá solo fotos donde la gente aceptó salir.

```sh
magick mogrify -resize '1600x1600>' -quality 75 -strip *.jpg
```

## Publicación

`.github/workflows/pr.yml` valida cada pull request con tests unitarios, chequeo de tipos, build de producción y tests del sitio generado. El check se llama **Build y tests** y cancela la ejecución anterior si llega otro commit al mismo PR.

`.github/workflows/site.yml` corre los mismos controles y publica en cada push a `main`, una vez por día o al ejecutarlo manualmente. La primera vez hay que poner **Settings → Pages → Source** en "GitHub Actions".

## Licencias

El código del sitio es MIT (ver `LICENSE`) y los textos de `src/content/` son CC BY-SA 4.0. Las fotos, presentaciones y logos no entran en esas licencias. Las fuentes Montserrat y Oswald son SIL OFL 1.1 (`src/assets/brand/fonts/OFL.txt`). OWASP y el logo de OWASP son marcas registradas de la OWASP Foundation, Inc.

Las dependencias de npm se usan para compilar y no se suben al repo ni al sitio publicado, así que sus licencias (MIT, Apache 2.0, MPL 2.0 y LGPL de libvips en `sharp`) no condicionan las de arriba.
