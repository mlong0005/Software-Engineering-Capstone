
import { msalInstance, ready, isCampusEmail } from './campus-auth.js';

const loginButton = document.getElementById("microsoftLogin");
const loginStatus = document.getElementById("loginStatus");


let loginInProgress = false;

loginButton.addEventListener("click", async () => {
    if (loginInProgress) return;

    loginInProgress = true;
    loginButton.disabled = true;
    loginStatus.textContent = "Connecting to Microsoft...";

    
    try {
        await ready;
        const result = await msalInstance.loginPopup({
            scopes: ["openid", "profile", "email"],
            prompt: "select_account"
        });

        const account = result.account;
        if (!isCampusEmail(account?.username)) {
            throw new Error('Please use an @mst.edu or @umsystem.edu account.');
        }
        sessionStorage.removeItem('orebitDemo');
        msalInstance.setActiveAccount(account);

        sessionStorage.setItem("orebitUser", JSON.stringify({
            name: account.name,
            email: account.username
        }));

        window.location.href = "home.html";

    } catch (error) {
        console.error("Microsoft login failed:", error);
        loginStatus.textContent = error.errorCode || error.message;
    } finally {
        loginInProgress = false;
        loginButton.disabled = false;
    }

});

