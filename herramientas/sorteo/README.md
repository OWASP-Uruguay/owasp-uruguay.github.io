# Sorteo de premios

Ruleta para sortear premios entre las personas que hicieron check-in en el evento, con modo de pantalla completa para proyectar. Corre en tu computadora: el CSV se lee en el navegador y no se sube a ningún lado.

## Usarla

```sh
npm run sorteo -- herramientas/sorteo/eventos/2026-11-30-owasp-meetup-plus-2026/config.json
```

Abrí la dirección que muestra (`http://127.0.0.1:4322/herramientas/sorteo/?config=...`) y usá **Pantalla completa** para proyectar. Para cerrar, Ctrl+C.

1. **Cargar CSV de Eventbrite**: el reporte con nombre, apellido (opcional), correo y estado del check-in. Revisá las columnas que elige al importar: se reconocen los encabezados habituales en español e inglés y se pueden cambiar a mano.
2. Solo entran las personas presentes: "Checked In", "Attended", "Sí", "Asistió", "Acreditado" o una fecha de check-in. La inscripción o la orden confirmada no cuentan. Los correos repetidos cuentan una vez.
3. **Girar la ruleta**: todas las personas tienen la misma chance y la elegida sale de la ruleta.
   - **Está presente · confirmar ganador** confirma el lugar y pasa al siguiente.
   - **Omitir participante · no está** vuelve a girar por el mismo lugar, sin devolverla a la ruleta.
4. El sorteo termina al confirmar todos los lugares. Los lugares son de igual importancia: los premios se muestran aparte y no se asignan por orden.

El progreso se guarda en ese navegador y sobrevive a recargar la página o reiniciar el comando, porque el puerto es fijo (4322; se cambia con `PORT=...`). Podés cargar un CSV actualizado durante el evento y las personas ya elegidas siguen afuera. **Reiniciar sorteo** borra todo después de confirmar. Usá una sola pestaña: si otra cambia el sorteo, los controles se bloquean hasta recargar.

En pantalla solo aparecen nombres. Del correo se guarda un hash, para reconocer repetidos y conservar el sorteo al recargar.

## Un evento nuevo

Copiá la carpeta de un evento anterior en `eventos/` y cambiá `config.json`:

| Campo | Qué es |
|---|---|
| `marca` | Nombre y año arriba a la izquierda, por ejemplo `["OWASP Meetup+", "2026"]` |
| `lema` | La línea chica sobre el título |
| `titulo` | Las dos líneas del título; la segunda va en azul |
| `subtitulo` | El texto al lado del título |
| `ganadores` | Cuántos lugares se sortean |
| `lugares` | El título de la sección de lugares, por ejemplo "Cuatro ganadores. La misma oportunidad." |
| `premios` | La lista de premios: `{ "cantidad": 2, "texto": "entradas para LLM Day" }` |
| `centro` | El centro de la ruleta: texto, signo destacado y línea chica, por ejemplo `["MEETUP", "+", "URUGUAY 2026"]` |
| `ruleta` | Las palabras de la ruleta antes de cargar el CSV |
| `pie` | El texto al lado de "Capítulo OWASP Uruguay" abajo |

Cada config tiene su propio sorteo guardado, así que probar con un evento no pisa el de otro.

Los colores y fuentes salen de `src/assets/brand/tokens.css`. Para otro estilo se edita `sorteo.css`.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html`, `sorteo.css`, `sorteo.js` | La página |
| `asistentes.mjs` | Lectura del CSV, detección de columnas y filtro de check-in |
| `ruleta.mjs` | Estado del sorteo: lugares, confirmar u omitir |
| `servir.mjs` | El servidor local de `npm run sorteo` |

Los tests están en `tests/unit/sorteo.test.ts` y corren con `npm run verify`.
