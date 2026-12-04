@echo off
setlocal
cd /d "%~dp0"
title Pi Web

where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)
where pi >nul 2>nul
if errorlevel 1 (
  echo Khong tim thay lenh "pi". Hay cai Pi truoc, mo lai cua so nay va thu lai.
  pause
  exit /b 1
)
if not exist ".pi" (
  echo Khong thay thu muc .pi o day. Hay dat file start.bat va thu muc web canh thu muc .pi.
  pause
  exit /b 1
)

echo Dang khoi dong Pi Web. De cua so nay mo trong luc hoc. Dong cua so = tat Pi Web.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3210"
node web\server.js
echo.
echo Pi Web da dung.
pause
