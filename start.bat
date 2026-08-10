@echo off
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if not errorlevel 1 (
  py -3 start.py %*
  exit /b %errorlevel%
)

where python >nul 2>nul
if not errorlevel 1 (
  python start.py %*
  exit /b %errorlevel%
)

echo Python 3 is required. / 需要安装 Python 3。
pause
exit /b 1
