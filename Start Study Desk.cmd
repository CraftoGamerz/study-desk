@echo off
setlocal
cd /d "%~dp0" || goto failed
node -e "process.exit(parseInt(process.versions.node) >= 24 ? 0 : 1)" || goto failed
if not exist node_modules\.bin\vite.cmd (
 call npm ci || goto failed
)
python -c "import openpyxl,pypdf" || python -m pip install -r requirements.txt || goto failed
if /i "%~1"=="setup" exit /b 0
node scripts\windows.mjs open || goto failed
exit /b 0
:failed
echo Check Node.js 24, Python, internet access and .cache\startup.log.
pause
exit /b 1
