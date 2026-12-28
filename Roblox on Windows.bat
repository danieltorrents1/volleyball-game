@echo off
rem Double-click this file: it writes the game as a file for Roblox Studio and opens it there.
title London Simulator for Roblox
pushd "%~dp0"

if not exist "server.js" goto :zip
where node >nul 2>nul
if errorlevel 1 set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if errorlevel 1 goto :install

node tools\roblox\evening.mjs %*
if errorlevel 1 goto :failed
echo.
echo   This window can be closed now.
goto :stay

:zip
echo.
echo   The rest of the game is missing.
echo.
echo   If you opened this from inside a ZIP file: go back to the ZIP file, right-click it,
echo   choose "Extract All", and start this from the new folder.
goto :stay

:install
echo.
echo   This runs on Node.js, and this computer does not have it yet. It is free.
echo.
echo   1. Go to https://nodejs.org, press "Get Node.js", then the button "Windows Installer (.msi)".
echo   2. Open the download and press Next until it is done.
echo   3. Double-click "Roblox on Windows" again.
goto :stay

:failed
echo.
echo   Something went wrong. The lines above say what: an AI can mend it if you show them to it.

:stay
echo.
pause
popd
