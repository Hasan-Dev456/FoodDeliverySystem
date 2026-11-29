
import os
import secrets
from pathlib import Path

from flask import (
    Flask,
    render_template,
    request,
    redirect,
    url_for,
    session,
    jsonify,
    send_from_directory
)

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

import click

if __package__:
    from . import database
else:
    import database


# ==========================================
# FLASK CONFIGURATION
# ==========================================

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"

app = Flask(
    __name__,
    template_folder=str(FRONTEND),
    static_folder=None
)

PRODUCTION = os.getenv("APP_ENV") == "production"

app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0

app.config.update(
    SECRET_KEY=os.getenv("SECRET_KEY") or secrets.token_hex(32),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=PRODUCTION
)

if PRODUCTION and not os.getenv("SECRET_KEY"):
    raise RuntimeError("Set a private SECRET_KEY before deployment.")


# ==========================================
# CSS AND JAVASCRIPT FILES
# ==========================================

@app.get("/style.css")
def stylesheet():
    return send_from_directory(FRONTEND, "style.css")


@app.get("/script.js")
def javascript():
    return send_from_directory(FRONTEND, "script.js")


@app.get("/home.css")
def home_css():
    return send_from_directory(FRONTEND, "home.css")


@app.get("/home.js")
def home_js():
    return send_from_directory(FRONTEND, "home.js")


@app.get("/admin.css")
def admin_css():
    return send_from_directory(FRONTEND, "admin.css")


@app.get("/admin.js")
def admin_js():
    return send_from_directory(FRONTEND, "admin.js")


# ==========================================
# DATABASE CONNECTION TEST
# ==========================================

@app.get("/api/health")
def health():
    return jsonify(status="healthy")


@app.get("/api/database-test")
def database_test():

    try:

        with database.get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("SELECT 1")
                cur.fetchone()

        return jsonify(status="connected")

    except Exception:

        app.logger.warning("Database connection test failed")

        return jsonify(
            status="error",
            message="Check your database configuration."
        ), 503


# ==========================================
# LOGIN PAGE
# ==========================================

@app.route("/", methods=["GET", "POST"])
@app.route("/login", methods=["GET", "POST"])
@app.route("/", methods=["GET", "POST"])
@app.route("/login", methods=["GET", "POST"])
def login():

    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(32)

    error = None

    if request.method == "POST":

        # Verify security token
        if not secrets.compare_digest(
            session["csrf_token"],
            request.form.get("csrf_token", "")
        ):
            return "Invalid form token. Reload the login page.", 400

        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        # ==========================================
        # TEMPORARY LOGIN FOR TESTING
        # Remove after database integration
        # ==========================================

        demo_accounts = {
            "admin": {
                "password": os.getenv("DEMO_ADMIN_PASSWORD"),
                "role": "admin",
                "name": "Administrator",
                "id": -1
            },
            "test": {
                "password": os.getenv("DEMO_CUSTOMER_PASSWORD"),
                "role": "customer",
                "name": "Test Customer",
                "id": -2
            }
        }

        account = demo_accounts.get(email)

        if (
            account
            and account["password"]
            and secrets.compare_digest(
                account["password"].encode(),
                password.encode()
            )
        ):

            session.clear()

            session["user_id"] = account["id"]
            session["full_name"] = account["name"]
            session["role"] = account["role"]
            session["csrf_token"] = secrets.token_hex(32)

            if account["role"] == "admin":
                return redirect(url_for("admin_page"))

            return redirect(url_for("home"))

        # ==========================================
        # REAL DATABASE AUTHENTICATION
        # ==========================================

        if email in demo_accounts:

            error = "Invalid test account password."

        elif (
            not email
            or not password
            or len(email) > 255
            or len(password) > 256
        ):

            error = "Enter a valid email and password."

        else:

            try:

                with database.get_db_connection() as conn:
                    with conn.cursor() as cur:

                        cur.execute("""
                            SELECT id,
                                   full_name,
                                   password_hash,
                                   role,
                                   is_active
                            FROM public.users
                            WHERE email = %s
                        """, (email,))

                        user = cur.fetchone()

                if (
                    user
                    and user["is_active"]
                    and user["role"] in ["admin", "customer"]
                    and check_password_hash(
                        user["password_hash"],
                        password
                    )
                ):

                    session.clear()

                    session["user_id"] = user["id"]
                    session["full_name"] = user["full_name"]
                    session["role"] = user["role"]
                    session["csrf_token"] = secrets.token_hex(32)

                    if user["role"] == "admin":
                        return redirect(url_for("admin_page"))

                    return redirect(url_for("home"))

                error = "Invalid email or password."

            except Exception:

                app.logger.warning(
                    "Login database operation failed"
                )

                error = (
                    "Login is unavailable. "
                    "Ask the backend team to check the database."
                )

    return render_template(
        "login.html",
        error=error,
        csrf_token=session["csrf_token"]
    )

# ==========================================
# LOGIN PAGE ALTERNATIVE URL
# ==========================================

@app.get("/login.html")
def login_page():
    return redirect(url_for("login"))


# ==========================================
# REGISTRATION PAGE
# ==========================================

@app.get("/register")
@app.get("/register.html")
def register():

    return send_from_directory(
        FRONTEND,
        "register.html"
    )


# ==========================================
# CUSTOMER HOMEPAGE
# ==========================================

@app.get("/home")
@app.get("/home.html")
def home():

    # Allow frontend previews during local development

    if not PRODUCTION and app.debug:
        return send_from_directory(
            FRONTEND,
            "home.html"
        )

    # Check authentication

    if "user_id" not in session:
        return redirect(url_for("login"))

    if session.get("role") != "customer":
        return "Access denied.", 403

    return render_template(
        "home.html",
        name=session["full_name"],
        csrf_token=session["csrf_token"]
    )


# ==========================================
# ADMIN DASHBOARD
# ==========================================

@app.get("/admin")
@app.get("/admin.html")
def admin_page():

    # Allow frontend previews during local development

    if not PRODUCTION and app.debug:
        return send_from_directory(
            FRONTEND,
            "admin.html"
        )

    # Check authentication

    if "user_id" not in session:
        return redirect(url_for("login"))

    # Only administrators can access this page

    if session.get("role") != "admin":
        return "Administrator access required.", 403

    return render_template(
        "admin.html",
        name=session["full_name"],
        csrf_token=session["csrf_token"]
    )


# ==========================================
# LOGOUT
# ==========================================

@app.post("/logout")
def logout():

    if not secrets.compare_digest(
        session.get("csrf_token", "!"),
        request.form.get("csrf_token", "")
    ):
        return "Invalid form token.", 400

    session.clear()

    return redirect(url_for("login"))


# ==========================================
# CREATE REAL CUSTOMER TEST ACCOUNT
# ==========================================

@app.cli.command("create-customer")
@click.option("--email", prompt=True)
@click.option("--name", prompt=True)
@click.password_option()
def create_customer(email, name, password):

    email = email.strip().lower()
    name = name.strip()

    if (
        not email
        or "@" not in email
        or len(email) > 255
        or not name
        or len(name) > 150
        or not 8 <= len(password) <= 256
    ):

        raise click.ClickException(
            "Enter a valid name, email and password."
        )

    with database.get_db_connection() as conn:
        with conn.cursor() as cur:

            cur.execute("""
                INSERT INTO public.users
                (email, full_name, password_hash, role)

                VALUES (%s, %s, %s, 'customer')

                ON CONFLICT (email) DO NOTHING

                RETURNING id

            """, (
                email,
                name,
                generate_password_hash(password)
            ))

            if not cur.fetchone():

                raise click.ClickException(
                    "Email already exists."
                )

    click.echo("Test customer created successfully.")


# ==========================================
# START FLASK
# ==========================================

if __name__ == "__main__":

    app.run(
        port=5000,
        debug=not PRODUCTION
    )
