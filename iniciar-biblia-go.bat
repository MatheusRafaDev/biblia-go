@echo off
chcp 65001 >nul
title Bíblia Sagrada Católica - Bíblia Go
cd /d "%~dp0"

echo ========================================================
echo    B Í B L I A   G O  -  S A G R A D A   E S C R I T U R A
echo ========================================================
echo.

:: Verificar se a porta 8081 já está ativa
netstat -ano | findstr :8081 | findstr LISTENING >nul
if %ERRORLEVEL% equ 0 (
    echo [✓] Servidor Bíblia Go já está ativo.
    goto open_app
)

echo [1/2] Iniciando o servidor Bíblia Go...
start "Bíblia Go Server" /min cmd /c "npm start"

echo [2/2] Aguardando conexão local...
:wait_loop
timeout /t 2 /nobreak >nul
netstat -ano | findstr :8081 | findstr LISTENING >nul
if %ERRORLEVEL% neq 0 (
    goto wait_loop
)

:open_app
echo [✓] Abrindo o aplicativo em janela dedicada...
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://localhost:8081
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=http://localhost:8081
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://localhost:8081
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=http://localhost:8081
) else (
    start http://localhost:8081
)

echo.
echo ========================================================
echo    Aplicativo aberto com sucesso!
echo    Esta janela se fechará em instantes...
echo ========================================================
timeout /t 2 >nul
exit
