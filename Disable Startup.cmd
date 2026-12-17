@echo off
cd /d "%~dp0" || exit /b 1
cscript //nologo "Run Study Desk.vbs" disable
pause
