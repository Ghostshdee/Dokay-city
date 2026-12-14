@echo off
chcp 65001 >nul
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" 2>nul
if errorlevel 1 (
  echo Node.js 24 буюу шинэ хувилбарыг https://nodejs.org/ сайтаас татаж суулгана уу.
  pause
  exit /b 1
)
if not exist node_modules\ (
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm start -- --open
if errorlevel 1 pause
