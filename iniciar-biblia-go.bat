@echo off
chcp 65001 >nul
title Bíblia Sagrada Católica - Bíblia Go Desktop
cd /d "%~dp0"

echo ========================================================
echo    B Í B L I A   G O  -  A P L I C A T I V O   D E S K T O P
echo ========================================================
echo.
echo [✓] Iniciando Bíblia Go no Electron...

npx electron electron/main.js
exit
