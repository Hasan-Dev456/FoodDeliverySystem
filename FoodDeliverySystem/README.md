# CampusBites — simple starter
Plain HTML, CSS and JavaScript + Python Flask + Supabase PostgreSQL. No React, Node, npm or Vite.

## Start on Windows
Open this folder in VS Code. Open Terminal → New Terminal. Run these commands from the project root:

```powershell
py -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

Copy your OLD project’s `backend/.env` into this project's `backend/` folder **locally only**, after rotating the uploaded database password and updating the URL. Alternatively copy `.env.example` to `.env` and fill in the real values. Generate a secret with `py -c "import secrets; print(secrets.token_hex(32))"`. Never publish `.env`.

Then run:

```powershell
.\backend\.venv\Scripts\python.exe backend/app.py
```

Open http://127.0.0.1:5000/ in your browser. Do not open login.html directly: Flask renders the form.
Database test: http://127.0.0.1:5000/api/database-test. The page can load before the database is configured.

## Linux
```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
backend/.venv/bin/python backend/app.py
```
Create backend/.env as described above.

## Backend teammate: enable actual login
1. Check whether `public.users` already exists in Supabase SQL Editor. Review database/DDL.sql. It contains eight draft tables and no automatic DROP TABLE. Only run initial DDL on a fresh schema; do not run blindly against existing data. The script enables RLS on the tables because this app connects from Python, not via the public Supabase API. Review privileges for existing schemas; use a restricted application role with appropriate grants/policies. Do not grant anonymous access to users or password hashes.
2. The login queries `public.users` using the existing schema columns id, email, full_name, password_hash, role, is_active. Use lowercase emails. Keep this contract or coordinate changes.
3. Create a test account using this command (the password is prompted, not stored in source):
```powershell
.\backend\.venv\Scripts\python.exe -m flask --app backend/app.py create-customer
```
For Linux use `backend/.venv/bin/python` in place of the Windows executable. The test account is inserted directly into Supabase using a Werkzeug password hash. Choose a new test email. The old DML seed hashes are placeholders, not usable passwords. Don't run DML on a populated database without review.
4. Visit the login page and use the test customer credentials. A successful login opens /home. Invalid credentials show an error. Logout removes the session.
5. The rest of the app is not implemented yet. Review SQL files, including procedures with internal COMMIT statements and trigger edge cases, before running or using them. Confirm instructor accepts PL/pgSQL.

## What each file does
- frontend/login.html: the customer form. `name=email` and `name=password` match Python's request.form keys. `{% ... %}` and `{{ ... }}` are Flask/Jinja template syntax, not React.
- frontend/home.html: small protected landing page to prove login works; replace with the real home later.
- frontend/style.css: colors/layout for both pages.
- frontend/script.js: show/hide password only.
- backend/app.py: page routes, login SQL, session, logout and test-account creation.
- backend/database.py: reads private .env and opens PostgreSQL connection.
- database/: original draft SQL scripts, with DROP TABLE removed and safety notes added. No SQL executed by this ZIP.
- documentation/: original ERD and relational model drafts plus honest requirements checklist.

## Collaboration
Keep original repository intact. Agree with the team before replacing its contents or creating a new private repo. One person publishes this clean starter via GitHub Desktop; other members accept the invitation and clone the SAME repo. Each uses their own private database credentials. Commit code and SQL scripts, not passwords, .env, or virtual environments. SQL must be executed separately on Supabase; GitHub does not run it. If someone changes Python code, pull the commit and restart Flask.

## Before deploying publicly
Use a restricted DB role, stable random SECRET_KEY, HTTPS and APP_ENV=production. Install gunicorn on Linux and use backend as working directory (or configure the hosting start command to change into it), then `gunicorn app:app`. Frontend folder must be included in deployment. Add login rate limiting, role checks, authorization on every data operation and tests before public use; remove the development database-test route. Never expose private user data. Hosting is not configured by this ZIP.
