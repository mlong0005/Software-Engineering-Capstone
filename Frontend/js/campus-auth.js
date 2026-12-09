import { PublicClientApplication } from '@azure/msal-browser';

export const msalInstance = new PublicClientApplication({
    auth: {
        clientId: import.meta.env.VITE_MICROSOFT_CLIENT_ID || 'ac17e925-deb0-4c7b-bf8b-d5365b500c55',
        authority: import.meta.env.VITE_MICROSOFT_AUTHORITY || 'https://login.microsoftonline.com/common',
        redirectUri: window.location.origin + '/auth.html'
    },
    cache: { cacheLocation: 'sessionStorage' }
});
export const ready = msalInstance.initialize();
export const isCampusEmail = email => /@(mst\.edu|umsystem\.edu)$/i.test(email || '');
export const demoAllowed = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export const isDemo = () => demoAllowed && sessionStorage.getItem('orebitDemo') === '1';
export function currentUser() {
    try { return JSON.parse(sessionStorage.getItem('orebitUser')); } catch { return null; }
}
export async function graphToken(write = false) {
    if (isDemo()) throw new Error('Demo mode cannot access Outlook.');
    await ready;
    const user = currentUser();
    const account = msalInstance.getAllAccounts().find(a => a.username.toLowerCase() === user?.email?.toLowerCase());
    if (!account || !isCampusEmail(account.username)) throw new Error('Sign in with your S&T account first.');
    const scopes = ['User.Read', 'Place.Read.All', write ? 'Calendars.ReadWrite' : 'Calendars.ReadBasic'];
    try { return (await msalInstance.acquireTokenSilent({ account, scopes })).accessToken; }
    catch (error) {
        if (!['interaction_required', 'consent_required', 'login_required'].includes(error.errorCode)) throw error;
        return (await msalInstance.acquireTokenPopup({ account, scopes })).accessToken;
    }
}
