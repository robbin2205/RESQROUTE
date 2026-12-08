@echo off
title ResQRoute Frontend
echo Starting ResQRoute Frontend on http://localhost:5173 ...
cd /d "%~dp0frontend"
npm.cmd run dev
pause

