@echo off
title Stop IronLog
echo Stopping IronLog...
taskkill /FI "WINDOWTITLE eq IronLog API*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq IronLog Web*" /T /F >nul 2>nul
powershell -NoProfile -Command "Get-Process mongod -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*mongodb-binaries*' } | Stop-Process -Force" >nul 2>nul
echo IronLog stopped.
timeout /t 2 >nul
