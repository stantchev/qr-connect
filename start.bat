@echo off
setlocal EnableExtensions EnableDelayedExpansion

title qr-connect // bootstrap

cd /d "%~dp0"


:: =========================================================
:: ANSI COLORS
:: =========================================================

for /f "delims=" %%A in ('powershell -NoProfile -Command "[char]27"') do set "ESC=%%A"

set "GREEN=%ESC%[92m"
set "CYAN=%ESC%[96m"
set "YELLOW=%ESC%[93m"
set "RED=%ESC%[91m"
set "DIM=%ESC%[90m"
set "WHITE=%ESC%[97m"
set "RESET=%ESC%[0m"


:: =========================================================
:: BOOT SCREEN
:: =========================================================

cls

echo.
echo %GREEN%+----------------------------------------------------------+%RESET%
echo %GREEN%^|                                                          ^|%RESET%
echo %GREEN%^|%RESET%   %WHITE%qr-connect%RESET% // bootstrap                                %GREEN%^|%RESET%
echo %GREEN%^|%RESET%   %DIM%local terminal transport%RESET%                               %GREEN%^|%RESET%
echo %GREEN%^|                                                          ^|%RESET%
echo %GREEN%+----------------------------------------------------------+%RESET%
echo.


:: =========================================================
:: NODE CHECK
:: =========================================================

where node >nul 2>&1

if errorlevel 1 (
    echo %RED%[FAIL]%RESET% Node.js not found.
    echo.
    echo %DIM%Install Node.js and run this file again.%RESET%
    echo %CYAN%https://nodejs.org%RESET%
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%V in ('node --version') do (
    set "NODE_VERSION=%%V"
)

echo %GREEN%[ OK ]%RESET% node !NODE_VERSION!


:: =========================================================
:: NPM CHECK
:: =========================================================

where npm >nul 2>&1

if errorlevel 1 (
    echo %RED%[FAIL]%RESET% npm not found.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%V in ('npm --version') do (
    set "NPM_VERSION=%%V"
)

echo %GREEN%[ OK ]%RESET% npm  !NPM_VERSION!


:: =========================================================
:: DEPENDENCIES
:: =========================================================

if not exist "node_modules\" (

    echo %YELLOW%[....]%RESET% dependencies missing
    echo %DIM%       initializing local environment...%RESET%
    echo.

    call npm install

    if errorlevel 1 (
        echo.
        echo %RED%[FAIL]%RESET% dependency installation failed.
        echo.
        echo %DIM%Check the output above for more information.%RESET%
        echo.
        pause
        exit /b 1
    )

    echo.
    echo %GREEN%[ OK ]%RESET% dependencies installed.

) else (

    echo %GREEN%[ OK ]%RESET% dependencies present.

)


:: =========================================================
:: START
:: =========================================================

echo.
echo %GREEN%+----------------------------------------------------------+%RESET%
echo %GREEN%^|                                                          ^|%RESET%
echo %GREEN%^|%RESET%   %CYAN%[BOOT]%RESET% starting local transport...                     %GREEN%^|%RESET%
echo %GREEN%^|                                                          ^|%RESET%
echo %GREEN%+----------------------------------------------------------+%RESET%
echo.

echo %DIM%^> npm start%RESET%
echo.


call npm start

set "EXIT_CODE=!ERRORLEVEL!"


:: =========================================================
:: SHUTDOWN
:: =========================================================

echo.

if not "!EXIT_CODE!"=="0" (

    echo %RED%[FAIL]%RESET% qr-connect terminated with exit code !EXIT_CODE!.

) else (

    echo %YELLOW%[STOP]%RESET% qr-connect terminated.

)

echo.

pause

exit /b !EXIT_CODE!