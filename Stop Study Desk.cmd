@echo off
cd /d "%~dp0" || exit /b 1
node scripts\windows.mjs stop || pause
