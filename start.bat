@echo off
echo Starting Finance Tracker...
echo.
echo [1/2] Starting backend on http://localhost:3001
start "Finance Tracker - Backend" cmd /k "cd /d %~dp0backend && node src/index.js"
timeout /t 2 /nobreak > nul
echo [2/2] Starting frontend on http://localhost:5173
start "Finance Tracker - Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
echo.
echo App is starting. Open http://localhost:5173 in your browser.
pause
