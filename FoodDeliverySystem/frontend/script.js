// This is the only JavaScript needed for the login page.
const password = document.getElementById("password");
const toggle = document.getElementById("toggle-password");

toggle.addEventListener("click", function () {
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    toggle.textContent = show ? "Hide" : "Show";
    toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
    toggle.setAttribute("aria-pressed", String(show));
});
