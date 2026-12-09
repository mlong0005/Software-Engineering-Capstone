import {api, element, externalLink, showMode} from './portal.js';
showMode();
const log = document.getElementById('chatLog');
const input = document.getElementById('question');
const send = document.getElementById('send');
const major = document.getElementById('major');
let busy = false;
function append(text, kind) {
    const message = element('div', text, `message ${kind}`); log.append(message); log.scrollTop = log.scrollHeight; return message;
}
async function ask(question) {
    if (busy || !question.trim()) return;
    busy = true; send.disabled = true; input.value = '';
    append(question, 'student');
    const reply = append('Looking for S&T information…', 'assistant');
    try {
        const data = await api('/api/chat', {body:{question, major:major.value}});
        reply.textContent = data.answer;
        if (data.source) reply.append(externalLink(data.source, 'Official source'));
        if (data.link && data.link !== data.source) reply.append(externalLink(data.link, 'Open resource'));
        if (Array.isArray(data.events)) {
            if (!data.events.length) reply.append(element('p','No upcoming events in the current snapshot. Check MinerLink for live information.'));
            for (const e of data.events) {
                reply.append(externalLink(e.url, `${e.date} • ${e.title}`));
            }
        }
        if (data.reviewed) reply.append(element('p', `Knowledge reviewed: ${data.reviewed}`, 'small'));
    } catch (error) { reply.textContent = error.message; }
    finally { busy = false; send.disabled = false; log.scrollTop = log.scrollHeight; input.focus(); }
}
document.getElementById('chatForm').addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
for (const b of document.querySelectorAll('#suggestions button')) b.addEventListener('click', () => ask(b.textContent));
