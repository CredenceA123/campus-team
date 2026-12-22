@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node "platform\server.cjs"
) else (
  set "NODE_BIN=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  if exist "%NODE_BIN%" (
    "%NODE_BIN%" "platform\server.cjs"
  ) else (
    echo 未找到 Node.js。请安装 Node.js 18+，或在本机 DSH 环境中运行：
    echo node platform\server.cjs
  )
)
pause
