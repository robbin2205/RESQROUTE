@echo off
title ResQRoute Launcher
echo ========================================================
echo         ResQRoute Emergency Navigation Launcher
echo ========================================================
echo.
echo [1/2] Launching Backend Server on port 8000...
start "ResQRoute Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 2 >nul

echo [2/2] Launching Frontend Server on port 5173...
start "ResQRoute Frontend" cmd /k "cd /d %~dp0frontend && npm.cmd run dev"

echo.
echo ========================================================
echo   Both services are starting!
echo   Opening: http://localhost:5173
echo ========================================================
timeout /t 3 >nul
start http://localhost:5173

