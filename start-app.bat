@echo off
setlocal EnableExtensions EnableDelayedExpansion
title IronLog - Gym Workout Record System
cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo   ==============================================================
echo     IronLog  -  Gym Workout Record System
echo     One-click installer and launcher
echo   ==============================================================
echo.

rem ------------------------------------------------------------------
rem  1. Node.js (installs the LTS version with winget if missing)
rem ------------------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
    echo [1/6] Node.js was not found - installing Node.js LTS...
    where winget >nul 2>nul
    if errorlevel 1 (
        echo.
        echo   winget is not available on this PC.
        echo   Please install Node.js 20 or newer from https://nodejs.org
        echo   then double-click start-app.bat again.
        start "" "https://nodejs.org/en/download"
        pause
        exit /b 1
    )
    winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    set "PATH=%PATH%;%ProgramFiles%\nodejs;%APPDATA%\npm"
    where node >nul 2>nul
    if errorlevel 1 (
        echo.
        echo   Node.js was installed. Please CLOSE this window and
        echo   double-click start-app.bat again to continue.
        pause
        exit /b 0
    )
)
for /f "tokens=1 delims=v." %%a in ('node -v') do set "NODE_MAJOR=%%a"
if !NODE_MAJOR! LSS 20 (
    echo   Your Node.js version is too old ^(found v!NODE_MAJOR!, need 20+^).
    echo   Please update from https://nodejs.org and run again.
    start "" "https://nodejs.org/en/download"
    pause
    exit /b 1
)
for /f %%v in ('node -v') do echo [1/6] Node.js %%v found.

rem ------------------------------------------------------------------
rem  2. Stop any previous run of the app
rem ------------------------------------------------------------------
echo [2/6] Stopping any previous IronLog windows...
taskkill /FI "WINDOWTITLE eq IronLog API*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq IronLog Web*" /T /F >nul 2>nul
powershell -NoProfile -Command "Get-Process mongod -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*mongodb-binaries*' } | Stop-Process -Force" >nul 2>nul

rem ------------------------------------------------------------------
rem  3. Install dependencies (only the first time)
rem ------------------------------------------------------------------
if not exist "%ROOT%server\node_modules" (
    echo [3/6] Installing API server packages - this can take a few minutes the first time...
    pushd "%ROOT%server"
    call npm install --no-audit --no-fund
    if errorlevel 1 ( popd & goto :fail )
    popd
) else (
    echo [3/6] API server packages already installed.
)
if not exist "%ROOT%client\node_modules" (
    echo        Installing web client packages...
    pushd "%ROOT%client"
    call npm install --no-audit --no-fund
    if errorlevel 1 ( popd & goto :fail )
    popd
) else (
    echo        Web client packages already installed.
)

rem ------------------------------------------------------------------
rem  4. Build the React frontend (first time, or when missing)
rem ------------------------------------------------------------------
if not exist "%ROOT%client\dist\index.html" (
    echo [4/6] Building the React frontend...
    pushd "%ROOT%client"
    call npm run build
    if errorlevel 1 ( popd & goto :fail )
    popd
) else (
    echo [4/6] Frontend already built. ^(Delete client\dist to force a rebuild.^)
)

rem ------------------------------------------------------------------
rem  5. Database: use a local MongoDB if one is running, else embedded
rem ------------------------------------------------------------------
if not exist "%ROOT%server\.env" (
    for /f "usebackq delims=" %%s in (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) do set "SECRET=%%s"
    > "%ROOT%server\.env" echo JWT_SECRET=!SECRET!
    >> "%ROOT%server\.env" echo CORS_ORIGIN=http://localhost:3000,http://localhost:5173
)

powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', 27017); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
    echo [5/6] No local MongoDB detected - using the built-in embedded MongoDB.
    echo        ^(The first start downloads MongoDB once - please be patient.^)
    set "MONGO_URI="
    set "EMBEDDED_MONGO=true"
    set "EMBEDDED_DB_PATH=%ROOT%server\data\db"
) else (
    echo [5/6] Local MongoDB found on port 27017 - using it.
    set "MONGO_URI=mongodb://127.0.0.1:27017/ironlog"
    set "EMBEDDED_MONGO=false"
)

rem ------------------------------------------------------------------
rem  6. Start the API (port 4000) and the web server (port 3000)
rem ------------------------------------------------------------------
echo [6/6] Starting servers...
set "NODE_ENV=production"
set "PORT=4000"
start "IronLog API" /MIN cmd /k "cd /d "%ROOT%server" && node src/server.js"

set "PORT=3000"
set "API_URL=http://localhost:4000"
start "IronLog Web" /MIN cmd /k "cd /d "%ROOT%client" && node server.js"

echo.
echo   Waiting for the app to come online (up to 5 minutes on first run)...
set /a TRIES=0
:waitloop
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:3000/api/health; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto :ready
if !TRIES! GEQ 150 goto :slow
<nul set /p "=."
timeout /t 2 /nobreak >nul
goto :waitloop

:ready
echo.
echo.
echo   ==============================================================
echo     IronLog is running!   Opening  http://localhost:3000
echo.
echo     - Register an account and start logging workouts.
echo     - Open a second browser (or incognito window) and log in as
echo       another member to see live WebSocket updates.
echo     - To stop the app run stop-app.bat (or close the two
echo       minimised "IronLog" windows).
echo   ==============================================================
start "" "http://localhost:3000"
echo.
pause
exit /b 0

:slow
echo.
echo   The app is taking longer than expected. Check the minimised
echo   "IronLog API" window for errors. Opening the browser anyway...
start "" "http://localhost:3000"
pause
exit /b 0

:fail
echo.
echo   Something went wrong while installing. Check your internet
echo   connection and try again. Details are shown above.
pause
exit /b 1
