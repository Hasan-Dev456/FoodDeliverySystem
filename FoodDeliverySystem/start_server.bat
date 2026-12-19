@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   CampusBites - CMPE344 Food Delivery System (Supabase Live)
echo ============================================================

set "PY_CMD="
if exist ".venv\Scripts\python.exe" (
    set "PY_CMD=%~dp0.venv\Scripts\python.exe"
) else (
    where py >nul 2>nul
    if %errorlevel%==0 (
        set "PY_CMD=py"
    ) else (
        set "PY_CMD=python"
    )
)

"%PY_CMD%" -c "import django, psycopg, dotenv, whitenoise" >nul 2>nul
if not %errorlevel%==0 (
    echo Installing required Python packages...
    "%PY_CMD%" -m pip install -r requirements.txt
)

echo.
echo Server running at: http://127.0.0.1:8000/login/
echo Press Ctrl+C in this window when you want to stop the server.
echo.
start "" "http://127.0.0.1:8000/login/"
"%PY_CMD%" "fds\manage.py" runserver 127.0.0.1:8000
pause
