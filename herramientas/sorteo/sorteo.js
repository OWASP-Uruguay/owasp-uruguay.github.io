import { parseCSV, detectColumns, importAttendees, randomIndex } from './asistentes.mjs';
import * as draw from './ruleta.mjs';
// Textos y premios de la edición: ?config=eventos/<evento>/config.json (lo arma servir.mjs).
const configPath = new URLSearchParams(location.search).get('config');
const cfg = await fetch(configPath).then(r => { if (!r.ok) throw Error(`No encuentro ${configPath}`); return r.json(); });
const PRIZE_COUNT = cfg.ganadores;
const prizeProgress = s => draw.prizeProgress(s, PRIZE_COUNT);
const selectForPrize = s => draw.selectForPrize(s, PRIZE_COUNT);
const resolveSelection = (s, present) => draw.resolveSelection(s, PRIZE_COUNT, present);
const root = document.querySelector('#ruleta');
const $ = id => root.querySelector('#' + id), KEY = `owasp-uy-sorteo:${configPath}`;
document.title = `Sorteo · ${cfg.marca.join(' ')}`;
for (const el of root.querySelectorAll('[data-cfg]')) el.textContent = el.dataset.cfg.split('.').reduce((v, k) => v?.[k], cfg) ?? '';
for (const { cantidad, texto } of cfg.premios) {
    const li = document.createElement('li');
    li.append(Object.assign(document.createElement('strong'), { textContent: cantidad }), Object.assign(document.createElement('span'), { textContent: texto }));
    $('prize-list').append(li);
}
for (let n = 1; n <= PRIZE_COUNT; n++) {
    const place = Object.assign(document.createElement('article'), { className: 'prize-place', id: `prize-${n}` });
    place.append(Object.assign(document.createElement('h3'), { textContent: `Ganador ${n}` }),
        Object.assign(document.createElement('p'), { className: 'prize-place__name', id: `prize-${n}-name`, textContent: 'Por sortear' }),
        Object.assign(document.createElement('p'), { className: 'prize-place__status', id: `prize-${n}-status`, textContent: 'Pendiente' }));
    $('prize-places').append(place);
}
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
function active() { return prizeProgress(state).pending; }
function render() {
    const progress = prizeProgress(state);
    const winner = progress.pending;
    renderPrizePlaces(progress);
    $('upload').hidden = state.imported;
    $('spin').hidden = !state.imported || !!winner || progress.complete;
    $('spin').disabled = busy || !state.pool.length;
    $('replace').hidden = !state.imported || progress.complete;
    $('replace').disabled = busy || !!winner;
    $('reset').hidden = !state.imported;
    $('reset').disabled = busy;
    $('winner-actions').hidden = !winner || busy;
    $('remaining').textContent = state.imported ? state.pool.length : '—';
    $('awarded').textContent = `${progress.winners.length} / ${PRIZE_COUNT}`;
    $('skipped').textContent = state.history.filter(h => h.status === 'skipped').length;
    $('stage-status').textContent = busy ? 'LA RULETA ESTÁ GIRANDO' : !state.imported ? 'ESPERANDO PARTICIPANTES' : progress.complete ? 'TODOS LOS GANADORES CONFIRMADOS' : !state.pool.length && !winner ? 'NO QUEDAN PARTICIPANTES' : `GANADOR ${progress.prize} · ${state.pool.length} PARTICIPANTES`;
    if (!busy) {
        $('winner-name').textContent = winner ? winner.name : progress.complete ? `¡${PRIZE_COUNT} ganadores confirmados!` : state.imported ? (state.pool.length ? '¿Probamos suerte?' : 'No quedan participantes') : '¿Quién será?';
        $('draw-kicker').textContent = progress.complete ? '¡GRACIAS POR COMPARTIR!' : `GANADOR ${progress.prize} · ${winner ? '¿ESTÁ PRESENTE?' : '¿QUIÉN SE LO LLEVA?'}`;
        $('draw-help').textContent = winner ? 'Confirmá que está presente para guardar su lugar. Si no está, omitila y volvé a girar por el mismo lugar.' : progress.complete ? 'Todos los ganadores están confirmados. ¡Gracias por ser parte de la comunidad!' : !state.imported ? 'Cargá la lista de asistentes presentes para empezar el sorteo.' : state.pool.length ? 'Un giro, un premio. Todas las personas en la ruleta tienen la misma chance.' : 'Quedan ganadores por confirmar. Podés cargar un CSV actualizado para sumar asistentes.';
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
    $('history-count').textContent = state.history.length ? `${progress.winners.length} de ${PRIZE_COUNT} ganadores confirmados` : 'El primer nombre puede ser el tuyo.';
    if (!busy)
        drawWheel();
}
function renderPrizePlaces(progress) {
    for (let index = 0; index < PRIZE_COUNT; index++) {
        const confirmed = progress.winners[index];
        const current = progress.prize === index + 1;
        const pending = current && !busy ? progress.pending : null;
        $(`prize-${index + 1}-name`).textContent = confirmed?.name ?? pending?.name ?? (current && busy ? 'Sorteando…' : 'Por sortear');
        $(`prize-${index + 1}-status`).textContent = confirmed ? 'Presente · lugar confirmado' : pending ? 'Esperando confirmar presencia' : current ? 'En juego' : 'Misma oportunidad';
        $(`prize-${index + 1}`).classList.toggle('is-confirmed', !!confirmed);
        $(`prize-${index + 1}`).classList.toggle('is-current', current);
    }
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
        let name = pool.length ? pool[i].name : cfg.ruleta[i % cfg.ruleta.length];
        if (name.length > 22)
            name = name.slice(0, 21) + '…';
        ctx.fillText(name, 448, 8);
        ctx.restore();
    }
} ctx.beginPath(); ctx.arc(0, 0, 493, 0, 2 * Math.PI); ctx.strokeStyle = '#c9ceba'; ctx.lineWidth = 8; ctx.stroke(); ctx.restore(); }
async function spin() {
    if (locked || busy || active() || prizeProgress(state).complete || !state.pool.length)
        return;
    const pool = [...state.pool];
    const winner = selectForPrize(state);
    if (!winner) return;
    const index = pool.findIndex(person => person.id === winner.id);
    busy = true;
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
$('next').onclick = () => {
    if (locked || busy || !resolveSelection(state, true)) return;
    save();
    render();
    toast(prizeProgress(state).complete ? '¡Todos los ganadores están presentes!' : 'Ganador confirmado. ¡Vamos con el siguiente!');
};
$('skip').onclick = () => {
    if (locked || busy || !resolveSelection(state, false)) return;
    save();
    render();
    toast(`Participante omitido. Volvé a girar para el lugar ${prizeProgress(state).prize}.`);
};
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
