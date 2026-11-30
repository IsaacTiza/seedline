@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto :nonode
for /f %%v in ('node -p "parseInt(process.versions.node)"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 goto :oldnode
if not exist .env copy .env.example .env >nul
call npm install
if errorlevel 1 goto :fail
call npm run setup -- %1
if errorlevel 1 goto :fail
echo.
echo Setup complete. Run start.bat
pause
exit /b 0
:nonode
echo Node.js was not found. Install Node 20 or newer from https://nodejs.org
goto :fail
:oldnode
echo Node.js version %NODEMAJOR% found, but version 20 or newer is required.
:fail
echo.
echo SETUP FAILED. Read the messages above.
pause
exit /b 1
