// Separate from MSAL so the demo still works if Microsoft initialization fails.
const button = document.getElementById('demoLogin');
sessionStorage.removeItem('orebitUser');
sessionStorage.removeItem('orebitDemo');
if (import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    button.hidden = false;
    button.addEventListener('click', () => {
        sessionStorage.setItem('orebitDemo', '1');
        location.href = 'home.html';
    });
}
