@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Bot Policia Emergency Hamburg - Discord
echo.
echo ======================================================
echo   BOT POLICIA EMERGENCY HAMBURG - INICIO RAPIDO
echo ======================================================
echo.
where node >nul 2>&1
if errorlevel 1 goto NO_NODE
if not exist ".env" goto SETUP_ENV
goto CHECK_DEPS

:NO_NODE
echo [!] Necesitas Node.js para encender el bot.
echo Abriendo https://nodejs.org/es en tu navegador...
start "" "https://nodejs.org/es"
echo Instala la version LTS (boton verde) y vuelve a abrir este archivo.
pause
exit /b 1

:SETUP_ENV
echo Configuracion inicial (solo se pide una vez):
set /p DISCORD_BOT_TOKEN="Pega tu DISCORD_BOT_TOKEN y presiona Enter: "
set /p DISCORD_CLIENT_ID="Pega tu DISCORD_CLIENT_ID y presiona Enter: "
(
  echo DISCORD_BOT_TOKEN=%DISCORD_BOT_TOKEN%
  echo DISCORD_CLIENT_ID=%DISCORD_CLIENT_ID%
  echo DISCORD_GUILD_ID=1559877704797392946
  echo PORT=3000
) > ".env"
echo Archivo .env guardado.

:CHECK_DEPS
if not exist "node_modules" (
  echo.
  echo Instalando librerias del bot...
  call npm install --omit=dev
)
echo.
echo Registrando comandos slash en Discord...
call node deploy-commands.mjs
echo.
echo Iniciando bot... No cierres esta ventana mientras quieras usarlo.
call node bot.mjs
pause