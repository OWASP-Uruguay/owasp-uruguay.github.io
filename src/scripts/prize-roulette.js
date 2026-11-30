import { parseCSV, detectColumns, importAttendees, randomIndex } from '../lib/prize-roulette.mjs';
const root = document.querySelector('#ruleta');
const $ = id => root.querySelector('#' + id), KEY = 'owasp-uy-meetup-2026-raffle-v1';
let state = { pool: [], history: [], imported: false }, busy = false, locked = false, angle = 0, importData = null, toastTimer;
try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.pool) && Array.isArray(saved.history))
        state = saved;
}
catch { }
function save() { try {
    localStorage.setItem(KEY, JSON.stringify(state));
    $('saved-status').textContent = 'Sorteo guardado en este navegador';
}
catch {
    $('saved-status').textContent = 'No se pudo guardar el sorteo. Mantené esta pestaña abierta.';
} }
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 6500); }
function active() { return state.history.at(-1)?.status === 'selected' ? state.history.at(-1) : null; }
function render() {
    const winner = active();
    $('upload').hidden = state.imported;
    $('spin').hidden = !state.imported || !!winner;
    $('spin').disabled = busy || !state.pool.length;
    $('replace').hidden = !state.imported;
    $('replace').disabled = busy || !!winner;
    $('reset').hidden = !state.imported;
    $('reset').disabled = busy;
    $('winner-actions').hidden = !winner || busy;
    $('remaining').textContent = state.imported ? state.pool.length : '—';
    $('awarded').textContent = state.history.filter(h => h.status !== 'skipped').length;
    $('skipped').textContent = state.history.filter(h => h.status === 'skipped').length;
    $('stage-status').textContent = busy ? 'LA RULETA ESTÁ GIRANDO' : !state.imported ? 'ESPERANDO PARTICIPANTES' : !state.pool.length && !winner ? 'SORTEO COMPLETO' : `${state.pool.length} PARTICIPANTES EN LA RULETA`;
    if (!busy) {
        $('winner-name').textContent = winner ? winner.name : state.imported ? (state.pool.length ? '¿Probamos suerte?' : '¡Gracias por participar!') : '¿Quién será?';
        $('draw-kicker').textContent = winner ? '¡TENEMOS UN NOMBRE!' : 'EL PRÓXIMO PREMIO ES PARA…';
        $('draw-help').textContent = winner ? '¡Felicitaciones! Esta persona ya salió de la ruleta. Si no está, podés omitirla y volver a sortear.' : !state.imported ? 'Cargá la lista de asistentes presentes para empezar el sorteo.' : state.pool.length ? 'Un giro, un premio. Todas las personas en la ruleta tienen la misma chance.' : 'Ya salieron todas las personas de la ruleta. ¡Gracias por ser parte de la comunidad!';
    }
    $('history').replaceChildren();
    const visibleHistory = busy ? state.history.slice(0, -1) : state.history;
    if (!visibleHistory.length) {
        const el = document.createElement('div');
        el.className = 'empty-history';
        el.textContent = 'Una comunidad llena de posibilidades. Que empiece el sorteo.';
        $('history').append(el);
    }
    else {
        for (const [i, h] of [...visibleHistory.entries()].reverse()) {
            const card = document.createElement('div');
            card.className = 'winner-card' + (h.status === 'skipped' ? ' skipped' : '');
            const label = document.createElement('small');
            label.textContent = `SORTEO ${String(i + 1).padStart(2, '0')} · ${h.status === 'skipped' ? 'OMITIDO' : h.status === 'selected' ? 'SELECCIONADO' : 'GANADOR'}`;
            const name = document.createElement('b');
            name.textContent = h.name;
            card.append(label, name);
            $('history').append(card);
        }
    }
    $('history-count').textContent = state.history.length ? `${state.history.filter(h => h.status !== 'skipped').length} personas con premio` : 'El primer nombre puede ser el tuyo.';
    if (!busy)
        drawWheel();
}
const canvas = $('wheel'), ctx = canvas.getContext('2d');
function drawWheel(rotation = angle, pool = state.pool) { ctx.clearRect(0, 0, 1000, 1000); const count = pool.length || 12, step = 2 * Math.PI / count; const colors = ['#FFCC01', '#75AADC', '#FFFFFF', '#B8B8B8']; ctx.save(); ctx.translate(500, 500); ctx.rotate(rotation); for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 485, i * step, (i + 1) * step);
    ctx.closePath();
    ctx.fillStyle = colors[i % 4];
    ctx.fill();
    ctx.strokeStyle = '#181b1a';
    ctx.lineWidth = count > 100 ? 1 : 3;
    ctx.stroke();
    if (count <= 70) {
        ctx.save();
        ctx.rotate((i + .5) * step);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#181b1a';
        ctx.font = `600 ${count > 32 ? 15 : count > 20 ? 19 : 25}px Arial`;
        let name = pool.length ? pool[i].name : ['SUERTE', 'MEETUP+', 'OWASP UY'][i % 3];
        if (name.length > 22)
            name = name.slice(0, 21) + '…';
        ctx.fillText(name, 448, 8);
        ctx.restore();
    }
} ctx.beginPath(); ctx.arc(0, 0, 493, 0, 2 * Math.PI); ctx.strokeStyle = '#c9ceba'; ctx.lineWidth = 8; ctx.stroke(); ctx.restore(); }
async function spin() {
    if (locked || busy || active() || !state.pool.length)
        return;
    busy = true;
    const pool = [...state.pool], index = randomIndex(pool.length), winner = pool[index];
    state.pool.splice(index, 1);
    state.history.push({ ...winner, status: 'selected' });
    save();
    render();
    $('draw-kicker').textContent = 'UN POQUITO DE SUSPENSO…';
    $('draw-help').textContent = '¡Mucha suerte a toda la comunidad!';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 250 : 6200;
    const start = performance.now();
    const target = 2 * Math.PI - (index + .5) * 2 * Math.PI / pool.length;
    const delta = 10 * Math.PI + ((target - angle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const from = angle;
    let last = 0;
    await new Promise(resolve => { function frame(now) { if (locked) {
        resolve();
        return;
    } const t = Math.min((now - start) / duration, 1), eased = 1 - Math.pow(1 - t, 4); angle = from + delta * eased; drawWheel(angle, pool); if (now - last > 80 && t < .9) {
        $('winner-name').textContent = pool[randomIndex(pool.length)].name;
        last = now;
    } if (t < 1)
        requestAnimationFrame(frame);
    else
        resolve(); } requestAnimationFrame(frame); });
    if (locked)
        return;
    angle %= 2 * Math.PI;
    busy = false;
    render();
    drawWheel(angle, pool);
    $('winner-name').classList.add('celebrate');
    setTimeout(() => $('winner-name').classList.remove('celebrate'), 1500);
}
$('spin').onclick = spin;
$('next').onclick = () => { if (locked)
    return; const winner = active(); if (!winner)
    return; winner.status = 'won'; save(); render(); };
$('skip').onclick = () => { if (locked)
    return; const winner = active(); if (!winner)
    return; winner.status = 'skipped'; save(); render(); toast('Participante omitido. Queda fuera de la ruleta. ¡Vamos con otro giro!'); };
for (const id of ['upload', 'replace'])
    $(id).onclick = () => { if (!locked && !busy && !active())
        $('file').click(); };
$('file').onchange = async (e) => { const file = e.target.files[0]; e.target.value = ''; if (!file)
    return; try {
    if (file.size > 15000000)
        throw Error('Usá un CSV de menos de 15 MB.');
    importData = parseCSV(await file.text());
    const detected = detectColumns(importData.headers);
    for (const key of ['first', 'last', 'email', 'attendance']) {
        const select = $(key + '-map');
        select.replaceChildren();
        const none = document.createElement('option');
        none.value = '-1';
        none.textContent = key === 'last' ? 'No usar' : 'Elegí una columna';
        select.append(none);
        importData.headers.forEach((header, index) => { const opt = document.createElement('option'); opt.value = index; opt.textContent = header.includes('@') ? `Columna ${index + 1}` : header || `Columna ${index + 1}`; select.append(opt); });
        select.value = detected[key];
    }
    $('import-error').textContent = '';
    $('import-dialog').showModal();
}
catch (error) {
    toast(error.message);
} };
$('confirm-import').onclick = async () => {
    if (locked)
        return;
    const button = $('confirm-import');
    button.disabled = true;
    try {
        const map = Object.fromEntries(['first', 'last', 'email', 'attendance'].map(k => [k, Number($(k + '-map').value)]));
        const result = importAttendees(importData, map);
        if (!result.attendees.length)
            throw Error('No hay asistentes elegibles. Revisá la columna de asistencia y que el archivo incluya personas con check-in.');
        const excluded = new Set(state.history.map(h => h.id));
        const people = await Promise.all(result.attendees.map(async (p) => ({ name: p.name, id: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p.email)))).map(n => n.toString(16).padStart(2, '0')).join('') })));
        state.pool = people.filter(p => !excluded.has(p.id));
        state.imported = true;
        save();
        render();
        $('import-dialog').close();
        importData = null;
        toast(`${state.pool.length} participantes · ${result.duplicates} duplicados eliminados · ${result.absent} sin check-in · ${result.invalid} registros incompletos excluidos. Las personas ya seleccionadas siguen fuera de la ruleta.`);
    }
    catch (error) {
        $('import-error').textContent = error.message;
    }
    finally {
        button.disabled = false;
    }
};
$('import-dialog').addEventListener('close', () => { importData = null; });
$('fullscreen').onclick = async () => { try {
    if (document.fullscreenElement)
        await document.exitFullscreen();
    else
        await root.requestFullscreen();
}
catch {
    toast('Usá la opción de pantalla completa del navegador para proyectar.');
} };
$('reset').onclick = () => { if (!locked && !busy)
    $('clear-dialog').showModal(); };
$('cancel-clear').onclick = () => $('clear-dialog').close();
$('confirm-clear').onclick = () => { if (locked)
    return; state = { pool: [], history: [], imported: false }; angle = 0; save(); render(); $('clear-dialog').close(); };
window.addEventListener('beforeunload', e => { if (busy) {
    e.preventDefault();
} });
window.addEventListener('storage', e => { if (e.key === KEY) {
    locked = true;
    busy = true;
    $('confirm-import').disabled = true;
    $('confirm-clear').disabled = true;
    $('spin').disabled = true;
    $('replace').disabled = true;
    $('reset').disabled = true;
    $('next').disabled = true;
    $('skip').disabled = true;
    toast('El sorteo cambió en otra pestaña. Recargá esta página antes de continuar.');
} });
render();
