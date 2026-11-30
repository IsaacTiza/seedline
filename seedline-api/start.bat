@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto :nonode
for /f %%v in ('node -p "parseInt(process.versions.node)"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 goto :oldnode
if not exist node_modules goto :nosetup
call npm start
if errorlevel 1 goto :fail
exit /b 0
:nonode
echo Node.js was not found. Install Node 20 or newer from https://nodejs.org
goto :fail
:oldnode
echo Node.js version %NODEMAJOR% found, but version 20 or newer is required.
goto :fail
:nosetup
echo Not set up yet. Run setup.bat first.
:fail
echo.
echo SERVER STOPPED WITH AN ERROR. Read the messages above.
pause
exit /b 1
