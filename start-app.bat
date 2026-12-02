@echo off
cd /d "%~dp0"
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:4173"
call npm start || pause
