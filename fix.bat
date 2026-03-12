@echo off
setlocal
cd /d "%~dp0"
echo Killing node processes...
taskkill /F /IM node.exe /T
echo Cleaning up...
if exist .next rmdir /s /q .next
if exist node_modules rmdir /s /q node_modules
if exist package-lock.json del /f /q package-lock.json
echo Installing dependencies...
call npm install
echo Dependencies installed.
endlocal
