
from flask import send_from_directory
import os
import secrets
from pathlib import Path
from flask import Flask, render_template, request, redirect, url_for, session, jsonify, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
import click
if __package__:
    from . import database
else:
    import database
    

    FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

# Flask serves ordinary HTML, CSS and JavaScript from the frontend folder.
FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app = Flask(__name__, template_folder=str(FRONTEND), static_folder=None)
app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
app.config.update(
    SECRET_KEY=os.getenv("SECRET_KEY") or secrets.token_hex(32),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.getenv("APP_ENV") == "production",
)
if os.getenv("APP_ENV") == "production" and not os.getenv("SECRET_KEY"):
    raise RuntimeError("Set a private SECRET_KEY before deployment.")


@app.get("/style.css")
def stylesheet():
    return send_from_directory(FRONTEND, "style.css")


@app.get("/script.js")
def javascript():
    return send_from_directory(FRONTEND, "script.js")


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
        return jsonify(status="error", message="Check your database configuration."), 503


@app.get("/")
@app.route("/login", methods=["GET", "POST"])
def login():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(32)
    error = None
    if request.method == "POST":
        if not secrets.compare_digest(session["csrf_token"], request.form.get("csrf_token", "")):
            return "Invalid form token. Reload the login page.", 400
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not email or not password or len(email) > 255 or len(password) > 256:
            error = "Enter a valid email and password."
        else:
            try:
                # SQL placeholders keep user input separate from the query.
                with database.get_db_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute("""
                            SELECT id, full_name, password_hash, role, is_active
                            FROM public.users WHERE email = %s
                        """, (email,))
                        user = cur.fetchone()
                # Only customers can sign into this first version of the website.
                if (user and user["is_active"] and user["role"] == "customer"
                        and check_password_hash(user["password_hash"], password)):
                    session.clear()
                    session["user_id"] = user["id"]
                    session["full_name"] = user["full_name"]
                    session["csrf_token"] = secrets.token_hex(32)
                    return redirect(url_for("home"))
                error = "Invalid email or password."
            except Exception:
                app.logger.warning("Login database operation failed")
                error = "Login is unavailable. Ask the backend team to check the database."
    return render_template("login.html", error=error, csrf_token=session["csrf_token"])


@app.get("/home")
def home():
    if "user_id" not in session:
        return redirect(url_for("login"))
    return render_template("home.html", name=session["full_name"], csrf_token=session["csrf_token"])


@app.post("/logout")
def logout():
    if not secrets.compare_digest(session.get("csrf_token", "!"), request.form.get("csrf_token", "")):
        return "Invalid form token.", 400
    session.clear()
    return redirect(url_for("login"))


# Run this once to insert a real test account. Password input is hidden.
@app.cli.command("create-customer")
@click.option("--email", prompt=True)
@click.option("--name", prompt=True)
@click.password_option()
def create_customer(email, name, password):
    email = email.strip().lower()
    name = name.strip()
    if not email or "@" not in email or len(email) > 255 or not name or len(name) > 150 or not 8 <= len(password) <= 256:
        raise click.ClickException("Enter a valid name/email and a password of 8–256 characters.")
    with database.get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO public.users (email, full_name, password_hash, role)
                VALUES (%s, %s, %s, 'customer')
                ON CONFLICT (email) DO NOTHING
                RETURNING id
            """, (email, name, generate_password_hash(password)))
            if not cur.fetchone():
                raise click.ClickException("Email already exists. Choose another test email.")
    click.echo("Test customer created successfully.")

@app.route("/register")
@app.route("/register.html")
def register():
    return send_from_directory(FRONTEND_DIR, "register.html")

@app.route("/home.html")
def customer_page():
    return send_from_directory(FRONTEND_DIR, "home.html")


@app.route("/admin.html")
def admin_page():
    return send_from_directory(FRONTEND_DIR, "admin.html")

@app.route("/login.html")
def login_page():
    return redirect("/")

if __name__ == "__main__":
    app.run(port=5000, debug=True)
