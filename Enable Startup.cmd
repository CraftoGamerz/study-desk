@echo off
cd /d "%~dp0" || exit /b 1
call "Start Study Desk.cmd" setup || exit /b 1
cscript //nologo "Run Study Desk.vbs" enable
if errorlevel 1 echo Check .cache\startup.log for startup errors.
pause
