import { msalInstance } from './login.js';

const api = 'http://127.0.0.1:5000/api';
const get = id => document.getElementById(id);
const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';
if (demoMode) {
    const notice = document.createElement('p');
    notice.textContent = 'DEMO MODE — sample rooms only. No university bookings are made.';
    notice.style.fontWeight = 'bold';
    get('loadRooms').before(notice);
}
const user = JSON.parse(sessionStorage.getItem('orebitUser') || 'null');
if (user) get('welcomeMessage').textContent = 'Welcome, ' + user.name + '!';

async function accessToken() {
    const account = msalInstance.getActiveAccount() || msalInstance.getAllAccounts()[0];
    if (!account) throw new Error('Please sign in with your university account first.');
    const options = { account, scopes: ['User.Read', 'Place.Read.All', 'Calendars.ReadBasic'] };
    try {
        return (await msalInstance.acquireTokenSilent(options)).accessToken;
    } catch (error) {
        if (error.name !== 'InteractionRequiredAuthError') throw error;
        return (await msalInstance.acquireTokenPopup(options)).accessToken;
    }
}

async function request(path, data, protectedRoute = false) {
    const headers = {};
    if (protectedRoute && demoMode) path = '/demo' + path;
    else if (protectedRoute) headers.Authorization = 'Bearer ' + await accessToken();
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(api + path, {
        method: data === undefined ? 'GET' : 'POST', headers,
        body: data === undefined ? undefined : JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Request failed');
    return result;
}

function addLink(parent, label, url) {
    if (!url) return;
    const link = document.createElement('a');
    if (!url.startsWith('https://')) return;
    link.href = url;
    link.textContent = label;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    parent.append(document.createElement('br'), link);
}

get('chatForm').addEventListener('submit', async event => {
    event.preventDefault();
    const answer = get('answer');
    answer.textContent = 'Loading...';
    try {
        const result = await request('/chat', { question: get('question').value });
        answer.textContent = result.answer;
        addLink(answer, 'More information', result.link);
        addLink(answer, 'Source', result.source);
        for (const item of result.events || []) {
            addLink(answer, `${item.title} — ${item.date} ${item.time}`, item.url);
        }
    } catch (error) { answer.textContent = error.message; }
});

async function roomAction(action) {
    get('roomStatus').textContent = 'Loading...';
    try { get('roomStatus').textContent = await action(); }
    catch (error) { get('roomStatus').textContent = error.message; }
}

get('loadRooms').onclick = () => roomAction(async () => {
    const result = await request('/rooms', undefined, true);
    const select = get('room');
    select.replaceChildren(new Option('Select a room', ''));
    for (const room of result.value || []) {
        if (room.emailAddress) select.add(new Option(room.displayName || room.emailAddress, room.emailAddress));
    }
    return select.options.length > 1 ? 'Rooms loaded.' : 'No rooms returned.';
});

function roomData() {
    const room = get('room').value;
    const start = new Date(get('start').value);
    const end = new Date(get('end').value);
    if (!room || !Number.isFinite(+start) || !Number.isFinite(+end) || end <= start) {
        throw new Error('Select a room and valid start and end times.');
    }
    return { room, start: start.toISOString(), end: end.toISOString(), title: get('title').value };
}

get('checkRoom').onclick = () => roomAction(async () => {
    const result = await request('/availability', roomData(), true);
    const schedule = result.value?.[0];
    if (!schedule || schedule.error || !schedule.availabilityView) return 'Availability could not be verified.';
    return /^0+$/.test(schedule.availabilityView) ? (demoMode ? 'Demo room is available.' : 'Calendar shows available.') : 'Room is not available.';
});

get('roomForm').onsubmit = event => {
    event.preventDefault();
    roomAction(async () => {
        const result = await request('/reservations', roomData(), true);
        return 'Request #' + result.id + ': ' + result.status;
    });
};

get('myReservations').onclick = () => roomAction(async () => {
    const rows = await request('/reservations', undefined, true);
    const list = get('reservations');
    list.replaceChildren();
    for (const row of rows) {
        const item = document.createElement('p');
        item.textContent = `${row.title} — ${row.room} — ${new Date(row.start).toLocaleString()} — ${row.status} `;
        if (row.status === 'pending') {
            const button = document.createElement('button');
            button.textContent = 'Cancel';
            button.onclick = () => roomAction(async () => {
                await request('/reservations/' + row.id + '/cancel', {}, true);
                item.textContent = row.title + ' — cancelled';
                return 'Request cancelled.';
            });
            item.append(button);
        }
        list.append(item);
    }
    return rows.length ? 'Reservations loaded.' : 'No reservations found.';
});
