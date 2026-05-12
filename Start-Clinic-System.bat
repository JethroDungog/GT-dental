@echo off
title Dental Clinic System Launcher
color 0A

echo.
echo  ============================================================
echo   DENTAL CLINIC MANAGEMENT SYSTEM
echo  ============================================================
echo.

:: Start Backend silently in background
echo  [1/2] Starting Backend (Database)...
start "Dental Clinic - Backend" /min cmd /k "cd /d %~dp0 && npm run dev"

:: Wait 3 seconds for backend to be ready
timeout /t 3 /nobreak >nul

:: Start Frontend silently in background
echo  [2/2] Starting Frontend (Web Interface)...
start "Dental Clinic - Frontend" /min cmd /k "cd /d %~dp0frontend && npm run dev"

:: Wait for Vite to be ready
timeout /t 4 /nobreak >nul

:: Get the real current IP address dynamically
FOR /F "tokens=*" %%g IN ('powershell -command "(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias Wi-Fi, Ethernet -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -like '192.168.*' -or $_.IPAddress -like '172.*' -or $_.IPAddress -like '10.*' } | Select-Object -First 1).IPAddress"') do (SET MY_IP=%%g)

if "%MY_IP%"=="" SET MY_IP=YOUR_WIFI_IP_ADDRESS

echo.
echo  ============================================================
echo   SYSTEM IS NOW RUNNING!
echo  ============================================================
echo.
echo   Open on THIS laptop:
echo   ------------------------------------------
echo   http://localhost:5173
echo.
echo   Open on PHONES and TABLETS (Wi-Fi):
echo   ------------------------------------------
echo   http://%MY_IP%:5173
echo.
echo   Share this address with the dentist and staff.
echo   (If the router changes your IP, this script will show the new one!)
echo.
echo  ============================================================
echo   IMPORTANT: Keep this window open while clinic is running.
echo   To STOP the system, close all black windows.
echo  ============================================================
echo.

:: Open the browser automatically on this laptop
timeout /t 2 /nobreak >nul
start http://localhost:5173

pause
