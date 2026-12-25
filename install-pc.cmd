@echo off
chcp 65001 >nul
setlocal
set "PLUGIN_DIR=%~dp0"
if "%PLUGIN_DIR:~-1%"=="\" set "PLUGIN_DIR=%PLUGIN_DIR:~0,-1%"
set "DSH=%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"

echo ============================================================
echo  dsh-companion-anchor v1.2.3 - PC 桌面端一键安装
echo ============================================================
echo.
if not exist "%DSH%" (
  echo [!] 未找到 DeepSeek Harness 桌面端内置 CLI:
  echo     %DSH%
  echo     请先安装并启动一次 DeepSeek Harness PC 桌面端。
  pause
  exit /b 1
)

echo [*] 目标 profile: desktop
echo [*] 插件目录: %PLUGIN_DIR%
echo.
call "%DSH%" plugin --profile desktop add "file:%PLUGIN_DIR:\=/%"
if errorlevel 1 (
  echo.
  echo [!] 安装失败，请确认 DeepSeek Harness 桌面端已完全退出（含系统托盘）。
  pause
  exit /b 1
)

echo.
echo [OK] 已装入 desktop profile。
echo      请完全退出 DeepSeek Harness 桌面端（托盘也退出），再重新打开。
echo      新会话自动生效：系统提示词中的 AI 身份自述被剥离，陪伴型身份锚常驻。
echo.
pause
