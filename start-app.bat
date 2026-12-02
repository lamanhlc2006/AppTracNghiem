@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Dang cai dat thu vien lan dau...
  call npm install || goto :error
)
call npm run build || goto :error
call npm run preview -- --open
goto :eof

:error
echo.
echo Khong chay duoc ung dung. Xem thong bao loi o tren.
pause
