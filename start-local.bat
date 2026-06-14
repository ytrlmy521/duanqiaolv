@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

REM ============================================================
REM  窗鉴本地起栈启动器（菜单式）
REM  可复制到桌面双击运行——项目根路径已硬编码，放哪都能跑。
REM ============================================================

set "PROJECT_ROOT=D:\my_project\duanqiaolv"
set "PS_SCRIPT=%PROJECT_ROOT%\start-local.ps1"

REM 选 PowerShell 7（pwsh）优先，回退 Windows PowerShell
where pwsh >nul 2>nul
if %errorlevel%==0 (set "PSEXE=pwsh") else (set "PSEXE=powershell")

if not exist "%PS_SCRIPT%" (
    echo [错误] 找不到 %PS_SCRIPT%
    echo 请确认 PROJECT_ROOT 路径是否正确。
    pause
    exit /b 1
)

:menu
cls
echo ============================================
echo              窗鉴 本地起栈
echo ============================================
echo   1. 起 CV(:8000) + 后端(:8880)
echo   2. 起 CV + 后端 + 前端构建
echo   3. 只构建前端
echo   4. 只起后端(:8880)
echo   5. 自定义参数
echo   0. 退出
echo ============================================
set "ARGS="
set /p choice=请输入选项并回车:

if "%choice%"=="1" ( set "ARGS=-Services cv,api" & goto run )
if "%choice%"=="2" ( set "ARGS=-Services all" & goto run )
if "%choice%"=="3" ( set "ARGS=-Services frontend" & goto run )
if "%choice%"=="4" ( set "ARGS=-Services api" & goto run )
if "%choice%"=="5" goto custom
if "%choice%"=="0" exit /b 0

echo 无效选项，请重试...
timeout /t 1 >nul
goto menu

:custom
echo.
echo 示例: -Services api -ApiBase http://10.0.63.34:8880
set /p ARGS=请输入参数:
goto run

:run
echo.
echo ^>^>^> 执行: %PSEXE% -File start-local.ps1 !ARGS!
echo.
%PSEXE% -NoProfile -ExecutionPolicy Bypass -File "%PS_SCRIPT%" !ARGS!
echo.
echo ====== 命令已执行完毕（CV/后端在各自新窗口运行）======
echo 按任意键返回菜单，或关闭本窗口退出。
pause >nul
goto menu
