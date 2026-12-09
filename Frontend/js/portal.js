export const demo = import.meta.env.DEV && ['localhost','127.0.0.1','[::1]'].includes(location.hostname) && sessionStorage.getItem('orebitDemo') === '1';
export const apiBase = (import.meta.env.VITE_API_BASE || 'http://127.0.0.1:5000').replace(/\/$/, '');
export function user() {
    try { return JSON.parse(sessionStorage.getItem('orebitUser')); } catch { return null; }
}
export async function api(path, {body, token, method = body ? 'POST' : 'GET'} = {}) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try { response = await fetch(apiBase + path, {method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(90000)}); }
    catch { throw new Error('Cannot reach the backend. Start python Backend/server.py and try again.'); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error((data.error || `Request failed (${response.status})`) + (data.graphStatus ? ` (Microsoft Graph ${data.graphStatus})` : ''));
    return data;
}
export function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
}
export function externalLink(url, label) {
    const link = element('a', label);
    try { const u = new URL(url); if (u.protocol !== 'https:') return element('span', label); link.href = u.href; }
    catch { return element('span', label); }
    link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
}
export function showMode() {
    const node = document.getElementById('mode');
    if (node) node.textContent = demo ? 'Local testing mode — no Microsoft account or real booking access.' : user()?.email ? `Signed in as ${user().email}` : 'Browsing public resources. Sign in to use Outlook.';
}
