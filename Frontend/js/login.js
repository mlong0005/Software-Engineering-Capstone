
import { PublicClientApplication } from "@azure/msal-browser";

const msalConfig = {
    auth: {
        clientId: "ac17e925-deb0-4c7b-bf8b-d5365b500c55",
        authority: "https://login.microsoftonline.com/common",
        redirectUri: "http://localhost:3000/auth.html"
    },
    cache: {
        cacheLocation: "sessionStorage"
    }
};

export const msalInstance = new PublicClientApplication(msalConfig);

await msalInstance.initialize();

const loginButton = document.getElementById("microsoftLogin");
const loginStatus = document.getElementById("loginStatus");


let loginInProgress = false;

loginButton?.addEventListener("click", async () => {
    if (loginInProgress) return;

    loginInProgress = true;
    loginButton.disabled = true;
    loginStatus.textContent = "Connecting to Microsoft...";

    
    try {
        const result = await msalInstance.loginPopup({
            scopes: ["openid", "profile", "email"],
            prompt: "select_account"
        });

        const account = result.account;
        msalInstance.setActiveAccount(account);

        sessionStorage.setItem("orebitUser", JSON.stringify({
            name: account.name,
            email: account.username
        }));

        window.location.href = "/home.html";

    } catch (error) {
        console.error("Microsoft login failed:", error);
        loginStatus.textContent = error.errorCode || error.message;
    } finally {
        loginInProgress = false;
        loginButton.disabled = false;
    }

});

