# Eventos de OWASP Uruguay

Sitio comunitario de eventos del capítulo OWASP Uruguay: el archivo de meetups, conferencias y talleres desde 2010, con charlas, materiales y fotos. No es el sitio oficial del capítulo, que está en https://owasp.org/chapters/uruguay.

Hecho con [Astro](https://astro.build/), publicado en GitHub Pages en https://owasp-uruguay.github.io/.

## Trabajar en tu computadora

Requisitos: Node.js 22.12 o más nuevo (recomendado 24, ver `.nvmrc`) y Git.

```sh
npm install
npm run dev          # http://localhost:4321/, se actualiza al guardar
npm run verify       # tests, chequeo de tipos, build y tests sobre dist/ (lo mismo que CI)
npm run preview      # sirve dist/ como en producción
```

`npm run verify` deja la salida completa en `.logs/verify.log`.

Para ver cómo se verá el sitio otro día: `NOW=2027-01-15 npm run dev`. Sirve para revisar la portada antes y después de un evento.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Eventos pasados y futuros | `src/content/events/<AAAA-MM-DD-slug>/index.mdx`, con `fotos/`, `oradores/`, `sponsors/` y `adjuntos/` |
| Enlaces, redes, aviso de sitio no oficial, favicon | `src/data/site.ts` |
| Logos | `src/assets/brand/` y `public/favicons/` |
| Herramientas para eventos (no son parte del sitio) | `herramientas/`, ver [Herramientas extra](#herramientas-extra) |

## La portada

Se arma sola con los eventos de `src/content/events/`: al agregar un evento o cuando uno termina no hay que tocarla. El sitio se vuelve a publicar todos los días a las 06:00 (hora de Montevideo) para que los eventos pasen de "próximos" a "pasados".

- **Próximo evento**: los próximos con `featured: true`, en la banda amarilla. Si no hay ninguno, el próximo más cercano.
- **Último evento**: el último con `featured: true` que ya pasó (si no hay, el último evento), con su portada, la cantidad de charlas y fotos y su primer enlace (por ejemplo, las presentaciones). Así el último evento grande queda destacado todo el año, hasta que pase el siguiente.
- **Eventos recientes**: los seis eventos pasados que siguen.
- **El capítulo**: texto fijo y números (años, eventos y charlas) que salen del archivo.
- **Videos**: los tres últimos del [canal de YouTube](https://www.youtube.com/@owasp_uy), leídos de su feed al compilar (`src/lib/youtube.ts`). Las miniaturas se bajan y se sirven desde el sitio. Si YouTube no responde, la sección no aparece y el build sigue.
- **Código de conducta** y **Sumate**.

El OWASP Meetup+ 2026 está en `/eventos/2026-11-30-owasp-meetup-plus-2026/`. Las rutas que se compartieron antes del evento (`/owasp-meetup-plus-2026/` y `/owasp-day-2026/`) redirigen ahí.

## Agregar un evento

1. Creá `src/content/events/AAAA-MM-DD-slug/index.mdx`, por ejemplo `2026-03-12-meetup-marzo`. Minúsculas, números y guiones. El nombre de la carpeta es la dirección: `/eventos/2026-03-12-meetup-marzo/`.
2. Fotos en `fotos/` (`01.jpg`, `02.jpg`...), adjuntos en `adjuntos/`. Se detectan solos. La primera foto es la portada del evento (o la que indique `cover`).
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
        org: AppSec Lead · Empresa       # opcional
        photo: ./oradores/ana-perez.jpg  # opcional, cuadrada
    time: "19:00 - 19:40"                # opcional; reemplaza el número de la charla
    slides: https://docs.google.com/presentation/d/xxxx
---

Texto libre del evento, en Markdown.
```

Otros campos: `endDate`, `dateTbd`, `online`, `attachments`, `people`, `sponsors`, `cover`, `album` (carpeta con todas las fotos cuando en `fotos/` va solo una selección), `featured` (evento grande: ver [La portada](#la-portada)), `draft`. Están descriptos en `src/content.config.ts`. El OWASP Meetup+ 2026 y el AppSec Days 2025 sirven de ejemplo completo.

## Fotos

JPG horizontal, 1600 px de ancho como máximo, menos de 400 KB, sin metadatos (EXIF puede traer la ubicación). Publicá solo fotos donde la gente aceptó salir.

```sh
magick mogrify -resize '1600x1600>' -quality 75 -strip *.jpg
```

## Herramientas extra

Herramientas que usamos en los eventos y que no se publican en el sitio. Cada una tiene su README con el detalle y sirve para la próxima edición cambiando su configuración.

- [Certificados de asistencia](herramientas/certificados/README.md): cruza las solicitudes del formulario con el check-in de Eventbrite y genera un PDF por persona, con la lista para mandarlos por mail.
- [Sorteo de premios](herramientas/sorteo/README.md): ruleta para sortear premios entre quienes hicieron check-in, a partir del CSV de Eventbrite, con pantalla completa para proyectar.

## Publicación

`.github/workflows/pr.yml` valida cada pull request con tests unitarios, chequeo de tipos, build de producción y tests del sitio generado. El check se llama **Build y tests** y cancela la ejecución anterior si llega otro commit al mismo PR.

`.github/workflows/site.yml` corre los mismos controles y publica en cada push a `main`, una vez por día o al ejecutarlo manualmente. La primera vez hay que poner **Settings → Pages → Source** en "GitHub Actions".

## Licencias

El código del sitio es MIT (ver `LICENSE`) y los textos de `src/content/` son CC BY-SA 4.0. Las fotos, presentaciones y logos no entran en esas licencias. Las fuentes Montserrat y Oswald son SIL OFL 1.1 (`src/assets/brand/fonts/OFL.txt`). OWASP y el logo de OWASP son marcas registradas de la OWASP Foundation, Inc.

Las dependencias de npm se usan para compilar y no se suben al repo ni al sitio publicado, así que sus licencias (MIT, Apache 2.0, MPL 2.0 y LGPL de libvips en `sharp`) no condicionan las de arriba.
