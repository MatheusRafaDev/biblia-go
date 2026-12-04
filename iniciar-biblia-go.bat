@echo off
chcp 65001 >nul
set ELECTRON_RUN_AS_NODE=
title Bíblia Go — Edição Sagrada
cd /d "%~dp0"

if exist "release\win-unpacked\Bíblia Go.exe" (
    start "" "release\win-unpacked\Bíblia Go.exe"
    exit
)

echo [✓] Iniciando Bíblia Go no Electron...
npx electron electron/main.js
exit
