@echo off
title ResQRoute Backend
echo Starting ResQRoute Backend on http://127.0.0.1:8000 ...
cd /d "%~dp0backend"
venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
pause

