// Variable de entorno de prueba (NOW). Producción no la define.
import { parseNow } from './when';

export const NOW = parseNow(import.meta.env.NOW ?? process.env.NOW);
