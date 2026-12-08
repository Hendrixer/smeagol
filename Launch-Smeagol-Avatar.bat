@echo off
title Smeagol Stream Avatar Server
cd /d "%~dp0"
echo Starting Smeagol Stream Avatar on http://127.0.0.1:8788 ...
echo Keep this window open while streaming, or add OBS Browser Source to:
echo   http://127.0.0.1:8788/?style=pixel^&hud=0
echo.
start "" "http://127.0.0.1:8788/"
node server.js
pause
