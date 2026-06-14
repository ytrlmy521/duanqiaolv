@echo off
setlocal

set "PROJECT_ROOT=D:\my_project\duanqiaolv"
set "PS_SCRIPT=%PROJECT_ROOT%\start-local.ps1"

where pwsh >nul 2>nul
if %errorlevel%==0 (set "PSEXE=pwsh") else (set "PSEXE=powershell")

if not exist "%PS_SCRIPT%" (
    echo [ERROR] Cannot find %PS_SCRIPT%
    pause
    exit /b 1
)

:menu
cls
echo ============================================
echo           Chuangjian Local Launcher
echo ============================================
echo   1. CV(:8000) + API(:8880)
echo   2. CV + API + Frontend build
echo   3. Frontend build only
echo   4. API only(:8880)
echo   5. Custom args
echo   0. Exit
echo ============================================
set "ARGS="
set /p choice=Select option and press Enter:

if "%choice%"=="0" exit /b 0
if "%choice%"=="1" set "ARGS=-Services cv,api"
if "%choice%"=="2" set "ARGS=-Services all"
if "%choice%"=="3" set "ARGS=-Services frontend"
if "%choice%"=="4" set "ARGS=-Services api"
if "%choice%"=="5" goto custom

if not defined ARGS (
    echo Invalid option, retry...
    timeout /t 1 >nul
    goto menu
)
goto run

:custom
echo.
echo Example: -Services api -ApiBase http://10.0.63.34:8880
set /p ARGS=Enter args:
goto run

:run
echo.
echo Running: %PSEXE% start-local.ps1 %ARGS%
echo.
%PSEXE% -NoProfile -ExecutionPolicy Bypass -File "%PS_SCRIPT%" %ARGS%
echo.
echo ====== Done (CV/API running in separate windows) ======
echo Press any key to return to menu, or close this window to exit.
pause >nul
goto menu
