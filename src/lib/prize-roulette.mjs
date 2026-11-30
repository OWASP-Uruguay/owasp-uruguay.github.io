export const normalize = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
export function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    if (text.length > 15000000)
        throw Error('Usá un CSV de menos de 15 MB.');
    const firstLine = text.split(/\r?\n/, 1)[0];
    const delimiter = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
            if (quoted && text[i + 1] === '"') {
                cell += '"';
                i++;
            }
            else if (quoted) {
                quoted = false;
            }
            else if (cell === '') {
                quoted = true;
            }
            else {
                throw Error('El CSV tiene comillas inválidas. Volvé a exportarlo.');
            }
        }
        else if (ch === delimiter && !quoted) {
            row.push(cell);
            cell = '';
        }
        else if ((ch === '\n' || ch === '\r') && !quoted) {
            if (ch === '\r' && text[i + 1] === '\n')
                i++;
            row.push(cell);
            if (row.some(v => v.trim()))
                rows.push(row);
            row = [];
            cell = '';
        }
        else {
            cell += ch;
        }
    }
    if (quoted)
        throw Error('El CSV tiene un valor con comillas sin cerrar.');
    row.push(cell);
    if (row.some(v => v.trim()))
        rows.push(row);
    if (rows.length < 2)
        throw Error('El CSV debe tener encabezados y al menos un asistente.');
    return { headers: rows[0].map(h => h.trim()), rows: rows.slice(1) };
}
export function detectColumns(headers) {
    const hs = headers.map(normalize);
    const find = list => hs.findIndex(h => list.includes(h));
    return { first: find(['attendee first name', 'first name', 'nombre', 'nombre del asistente', 'attendee name', 'full name', 'nombre completo']), last: find(['attendee last name', 'last name', 'apellidos', 'apellido', 'apellido del asistente']), email: find(['attendee email', 'attendee email address', 'email', 'email address', 'correo electronico', 'correo electronico del asistente']), attendance: find(['attended', 'checked in', 'check in', 'check in status', 'check in date', 'check in time', 'check in date time', 'fecha de registro de entrada', 'asistio', 'asistencia', 'estado de asistencia']) };
}
export function didAttend(value, header) {
    const s = normalize(value);
    if (['yes', 'y', 'true', '1', 'attended', 'checked in', 'check in', 'si', 'asistio', 'presente', 'acreditado'].includes(s))
        return true;
    if (/check in (date|time)|fecha de registro de entrada/.test(normalize(header))) {
        return /^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T].*)?$/.test(value.trim()) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:[ T,].*)?$/.test(value.trim());
    }
    return false;
}
export function importAttendees(data, map) {
    if ([map.first, map.email, map.attendance].some(i => i < 0))
        throw Error('Elegí las columnas de nombre, correo del asistente y asistencia.');
    const indices = [map.first, map.email, map.attendance, ...(map.last >= 0 ? [map.last] : [])];
    if (new Set(indices).size !== indices.length)
        throw Error('Cada campo debe usar una columna distinta.');
    const unique = new Map();
    let absent = 0, duplicates = 0, invalid = 0;
    for (const row of data.rows) {
        if (!didAttend(row[map.attendance] ?? '', data.headers[map.attendance])) {
            absent++;
            continue;
        }
        const email = (row[map.email] ?? '').trim().toLowerCase();
        const name = [row[map.first], map.last >= 0 ? row[map.last] : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        // Reject email-like display names too: CSV content must never put emails on screen.
        if (!name || name.includes('@') || name.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            invalid++;
            continue;
        }
        if (unique.has(email)) {
            duplicates++;
            continue;
        }
        unique.set(email, { name, email });
    }
    return { attendees: [...unique.values()], absent, duplicates, invalid };
}
/**
 * @param {number} length
 * @param {{getRandomValues: (values: Uint32Array) => unknown}} cryptoSource
 */
export function randomIndex(length, cryptoSource = globalThis.crypto) { if (!Number.isInteger(length) || length < 1)
    throw Error('No quedan participantes.'); const cap = 2 ** 32 - (2 ** 32 % length); const a = new Uint32Array(1); do {
    cryptoSource.getRandomValues(a);
} while (a[0] >= cap); return a[0] % length; }
