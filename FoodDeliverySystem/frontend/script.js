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
//

//Register page js//
const registerForm = document.getElementById("register-form");

if (registerForm) {

    registerForm.addEventListener("submit", function(event) {

        event.preventDefault();

        const password = document.getElementById("password").value;

        const confirmPassword =
            document.getElementById("confirm_password").value;

        const message =
            document.getElementById("register-message");

        if (password !== confirmPassword) {

            message.textContent = "Passwords do not match.";
            message.style.color = "red";

        } else {

            message.textContent =
                "Form is valid. Database registration is not connected yet.";

            message.style.color = "green";
        }

    });
}
//

//Dark  mode//


/* Modern theme switch with circular reveal */

const themeToggle = document.getElementById("theme-toggle");
const themeThumbIcon = document.querySelector(".theme-thumb-icon");

let themeAnimating = false;

function applyTheme(isDark) {
    document.body.classList.toggle("dark-mode", isDark);

    localStorage.setItem("theme", isDark ? "dark" : "light");

    if (themeToggle) {
        themeToggle.setAttribute("aria-pressed", String(isDark));
    }

    if (themeThumbIcon) {
        themeThumbIcon.textContent = isDark ? "☾" : "☀";
    }
}

/* Load saved theme */

applyTheme(localStorage.getItem("theme") === "dark");

/* Switch theme */

if (themeToggle) {

    themeToggle.addEventListener("click", async function () {

        if (themeAnimating) return;

        const isDark =
            !document.body.classList.contains("dark-mode");

        // Fallback for unsupported browsers
        // and users who prefer reduced motion

        if (
            !document.startViewTransition ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            applyTheme(isDark);
            return;
        }

        themeAnimating = true;

        // Find the exact position of the switch

        const rect = themeToggle.getBoundingClientRect();

        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;

        // Calculate the radius needed to cover the screen

        const radius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        document.documentElement.classList.add("theme-changing");

        try {

            // Capture the old and new themes

            const transition = document.startViewTransition(() => {
                applyTheme(isDark);
            });

            await transition.ready;

            // Reveal the new theme as an expanding circle

            document.documentElement.animate(
                {
                    clipPath: [
                        `circle(0px at ${x}px ${y}px)`,
                        `circle(${radius}px at ${x}px ${y}px)`
                    ]
                },
                {
                    duration: 650,
                    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                    pseudoElement: "::view-transition-new(root)"
                }
            );

            await transition.finished;

        } finally {

            document.documentElement.classList.remove("theme-changing");
            themeAnimating = false;

        }

    });

}


/* Load saved theme on page open */
const savedTheme = localStorage.getItem("theme");
applyTheme(savedTheme === "dark");

if (themeToggle && themeWave) {
    themeToggle.addEventListener("click", function () {
        if (themeAnimating) return;

        themeAnimating = true;

        const targetDark = !document.body.classList.contains("dark-mode");

        const rect = themeToggle.getBoundingClientRect();
        const waveX = rect.left + rect.width / 2;
        const waveY = rect.top + rect.height / 2;

        themeWave.style.setProperty("--wave-x", `${waveX}px`);
        themeWave.style.setProperty("--wave-y", `${waveY}px`);
        themeWave.style.background = targetDark ? "#111217" : "#f8f7f4";

        themeWave.classList.remove("expand");
        themeWave.classList.add("active");

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                themeWave.classList.add("expand");
            });
        });

        /* Change the actual page theme in the middle of the wave */
        setTimeout(() => {
            applyTheme(targetDark);
        }, 260);

        /* Fade the wave away after it covers the page */
        setTimeout(() => {
            themeWave.style.opacity = "0";
        }, 620);

        /* Reset for next click */
        setTimeout(() => {
            themeWave.classList.remove("active", "expand");
            themeWave.style.opacity = "";
            themeAnimating = false;
        }, 980);
    });
}

const loginForm = document.getElementById("login-form");

if (loginForm) {

    loginForm.addEventListener("submit", function(event) {

        event.preventDefault();

        const username = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (username === "admin" && password === "admin") {

            window.location.href = "./admin.html";

        } else if (username === "customer" && password === "customer") {

            window.location.href = "./home.html";

        } else {

            alert("Incorrect username or password.");

        }

    });

}