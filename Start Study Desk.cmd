@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
 call npm ci || goto failed
)
python -c "import openpyxl,pypdf" || python -m pip install -r requirements.txt || goto failed
set "STUDY_PYTHON=python"
call npm start
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check Node.js 24 and Python installation and network.
pause
exit /b 1
