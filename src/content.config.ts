// Colecciones de contenido del sitio. Ver README.md para editar.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({
  label: z.string(),
  url: z.url(),
});

// Un evento = una carpeta src/content/events/<AAAA-MM-DD-slug>/ con index.mdx.
// Fotos (jpg/png/webp) y adjuntos (pdf, pptx, zip...) de esa carpeta se detectan solos: ver src/lib/events.ts.
const events = defineCollection({
  loader: glob({
    pattern: '*/index.{md,mdx}',
    base: './src/content/events',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) => {
    const person = z.object({
      name: z.string(),
      url: z.url().optional(),        // LinkedIn, GitHub, web personal
      org: z.string().optional(),
      photo: image().optional(),      // foto cuadrada en la carpeta del evento, ej. ./oradores/ana.jpg
    });
    return z.object({
      title: z.string(),
      date: z.coerce.date(),
      endDate: z.coerce.date().optional(),
      dateTbd: z.boolean().default(false),       // true = se muestra "Fecha a confirmar"
      kind: z.enum(['meetup', 'conferencia', 'taller', 'colaboracion', 'participacion']),
      summary: z.string(),
      venue: z
        .object({ name: z.string(), url: z.url().optional(), address: z.string().optional() })
        .optional(),
      online: z.boolean().default(false),
      links: z.array(link).default([]),
      talks: z
        .array(
          z.object({
            title: z.string(),
            group: z.string().optional(),      // agrupa charlas bajo un subtítulo, ej. "Trainings · miércoles 19"
            time: z.string().optional(),       // "09:00 - 13:00"; reemplaza el número de la charla
            abstract: z.string().optional(),   // resumen; una línea en blanco separa párrafos, "- " arma listas
            speakers: z.array(person).default([]),
            slides: z.url().optional(),
            video: z.url().optional(),
            links: z.array(link).default([]),
            note: z.string().optional(),
          }),
        )
        .default([]),
      attachments: z
        .array(z.object({ label: z.string(), file: z.string().optional(), url: z.url().optional() }))
        .default([]),
      people: z.array(z.string()).default([]),
      // Sponsors del evento, en orden. `tier` agrupa (ej. "Silver", "Sede"); `logo` va en la carpeta del evento.
      sponsors: z
        .array(z.object({ name: z.string(), url: z.url().optional(), logo: image().optional(), tier: z.string().optional() }))
        .default([]),
      cover: image().optional(),                 // si falta, se usa la primera foto
      album: z.url().optional(),                 // carpeta con todas las fotos (ej. Google Drive) si en fotos/ va una selección
      featured: z.boolean().default(false),      // evento grande: banda de "Próximo evento" y, después, destacado en la portada
      draft: z.boolean().default(false),
    });
  },
});

export const collections = { events };
