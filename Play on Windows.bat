@echo off
rem Double-click this file to play London Simulator on Windows.
title London Simulator
pushd "%~dp0"

if not exist "server.js" goto :zip
where node >nul 2>nul
if errorlevel 1 set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if errorlevel 1 goto :install

node server.js --open
if errorlevel 1 goto :failed
popd
exit /b 0

:zip
echo.
echo   The rest of the game is missing.
echo.
echo   If you opened this from inside a ZIP file: go back to the ZIP file, right-click it,
echo   choose "Extract All", and start the game from the new folder.
goto :stay

:install
echo.
echo   London Simulator runs on Node.js, and this computer does not have it yet. It is free.
echo.
echo   1. Go to https://nodejs.org, press "Get Node.js", then the button "Windows Installer (.msi)".
echo   2. Open the download and press Next until it is done.
echo   3. Double-click "Play on Windows" again.
goto :stay

:failed
echo.
echo   The game has stopped because something went wrong. The lines above say what.

:stay
echo.
pause
popd
exit /b 1
