
import { PublicClientApplication } from "@azure/msal-browser";

const msalConfig = {
    auth: {
        clientId: "ac17e925-deb0-4c7b-bf8b-d5365b500c55",
        authority: "https://login.microsoftonline.com/common",
        redirectUri: "http://localhost:3000/"
    },
    cache: {
        cacheLocation: "sessionStorage"
    }
};

const msalInstance = new PublicClientApplication(msalConfig);

await msalInstance.initialize();

const loginButton = document.getElementById("microsoftLogin");
const loginStatus = document.getElementById("loginStatus");

loginButton.addEventListener("click", async () => {
    try {
        loginButton.disabled = true;
        loginStatus.textContent = "Connecting to Microsoft...";

        const result = await msalInstance.loginPopup({
            scopes: ["openid", "profile", "email"]
        });

        const account = result.account;

        sessionStorage.setItem("orebitUser", JSON.stringify({
            name: account.name,
            email: account.username
        }));

        window.location.href = "home.html";

    } catch (error) {
        console.error("Microsoft login failed:", error);
        loginStatus.textContent = "Login failed. Please try again.";
        loginButton.disabled = false;
    }
});
