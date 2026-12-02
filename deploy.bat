@echo off
setlocal

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"

echo ==========================================
echo   Starting HRMS Backend and Frontend
echo ==========================================

if not exist "%BACKEND_DIR%\manage.py" (
    echo [ERROR] Backend not found at "%BACKEND_DIR%"
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend not found at "%FRONTEND_DIR%"
    pause
    exit /b 1
)

if exist "%BACKEND_DIR%\venv\Scripts\python.exe" (
    set "PYTHON_EXE=%BACKEND_DIR%\venv\Scripts\python.exe"
) else (
    set "PYTHON_EXE=python"
)

echo [1/2] Starting Django backend on http://127.0.0.1:8000 ...
start "HRMS Backend" cmd /k "cd /d "%BACKEND_DIR%" && "%PYTHON_EXE%" manage.py runserver 127.0.0.1:8000"

echo [2/2] Starting Vite frontend on http://localhost:5173 ...
if not exist "%FRONTEND_DIR%\node_modules" (
    start "HRMS Frontend" cmd /k "cd /d "%FRONTEND_DIR%" && npm install && npm run dev"
) else (
    start "HRMS Frontend" cmd /k "cd /d "%FRONTEND_DIR%" && npm run dev"
)

echo.
echo Both servers are starting in separate windows:
echo   - Backend:  http://127.0.0.1:8000
echo   - Frontend: http://localhost:5173
echo.
endlocal
