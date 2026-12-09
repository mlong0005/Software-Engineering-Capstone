import {demo, user, showMode} from './portal.js';
showMode();
const name = demo ? 'Test Miner' : user()?.name;
if (name) document.getElementById('welcome').textContent = `Welcome, ${name}!`;
