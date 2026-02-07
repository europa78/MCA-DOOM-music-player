@echo off
title MCA DOOM
cd /d "%~dp0"
echo.
echo   =============================
echo     MCA DOOM - Starting Up...
echo   =============================
echo.

:: Check if node_modules exists
if not exist "node_modules" (
    echo   First run detected. Installing dependencies...
    echo.
    npm install
    if errorlevel 1 (
        echo.
        echo   ERROR: npm install failed. Make sure Node.js is installed.
        echo   Download from: https://nodejs.org
        pause
        exit /b 1
    )
    echo.
    echo   Dependencies installed.
    echo.
)

echo   Launching MCA DOOM...
npx electron .
