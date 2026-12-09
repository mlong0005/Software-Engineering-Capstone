import {api, element, showMode} from './portal.js';

showMode();
const $ = id => document.getElementById(id);
const load = $('loadRooms'), room = $('room'), check = $('check');
const reserve = $('reserve'), status = $('roomStatus'), result = $('bookingResult');
let verified = null, busy = false;

function localValue(date) {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const next = new Date(Math.ceil((Date.now() + 60000) / 900000) * 900000);
$('start').value = localValue(next);
$('end').value = localValue(new Date(+next + 1800000));
$('start').min = localValue(new Date());

function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
}
function update() {
    load.disabled = busy;
    check.disabled = busy || !room.value;
    reserve.disabled = busy || !verified;
}
function invalidate() {
    verified = null;
    message('Check availability for the selected room and time.');
    result.textContent = '';
    update();
}
for (const id of ['room', 'start', 'end']) $(id).addEventListener('input', invalidate);

function bookingData() {
    const start = new Date($('start').value), end = new Date($('end').value);
    if (!room.value || !Number.isFinite(+start) || !Number.isFinite(+end) || start <= new Date() || end <= start) {
        throw new Error('Choose a room and valid future times.');
    }
    return {room: room.value, start: start.toISOString(), end: end.toISOString()};
}
load.addEventListener('click', async () => {
    busy = true; verified = null; result.textContent = ''; update();
    try {
        const data = await api('/api/rooms');
        room.replaceChildren(element('option', 'Choose a room'));
        room.firstChild.value = '';
        for (const r of data.value) {
            const option = element('option', `${r.displayName} (${r.capacity} seats)`);
            option.value = r.id;
            room.append(option);
        }
        room.disabled = data.value.length === 0;
        message('Rooms loaded successfully.');
    } catch (e) { message(e.message, true); }
    finally { busy = false; update(); }
});
$('roomForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    busy = true; verified = null; result.textContent = ''; update();
    try {
        const data = bookingData();
        const response = await api('/api/availability', {body: data});
        if (!response.available) message('Room is already reserved during this time.', true);
        else if (JSON.stringify(data) === JSON.stringify(bookingData())) {
            verified = data;
            message('Room is available in the local system.');
        } else message('Selection changed. Check availability again.');
    } catch (e) { message(e.message, true); }
    finally { busy = false; update(); }
});
reserve.addEventListener('click', async () => {
    if (busy || !verified) return;
    busy = true; update();
    try {
        const data = bookingData();
        if (JSON.stringify(data) !== JSON.stringify(verified)) throw new Error('Check availability again.');
        data.title = $('title').value.trim();
        if (!data.title) throw new Error('Enter a meeting title.');
        const response = await api('/api/reservations', {body: data});
        message('Local reservation saved successfully.');
        result.textContent = `Reservation ID: ${response.id}. No actual university room was booked.`;
    } catch (e) { message(e.message, true); }
    finally { busy = false; verified = null; update(); }
});
update();
