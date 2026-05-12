@echo off
echo ========================================================
echo       Dental Clinic Database Backup Utility
echo ========================================================
echo.

:: Create a Backups folder on the Desktop if it doesn't exist
set "backup_dir=%USERPROFILE%\Desktop\Clinic_Backups"
if not exist "%backup_dir%" mkdir "%backup_dir%"

:: Format the date for the filename (YYYYMMDD)
for /f "tokens=2-4 delims=/ " %%a in ('date /t') do (set mydate=%%c%%a%%b)
for /f "tokens=1-2 delims=/:" %%a in ('time /t') do (set mytime=%%a%%b)
set "backup_file=Database_Backup_%mydate%_%mytime%.sql"

echo Creating backup file: %backup_file%...

:: Set the password environment variable so it doesn't prompt
set PGPASSWORD=1234

:: Run pg_dump
:: Note: This assumes pg_dump is in your PATH. If not, you may need to provide the full path to PostgreSQL bin folder.
pg_dump -U postgres -h localhost -d dental_clinic > "%backup_dir%\%backup_file%"

if %ERRORLEVEL% equ 0 (
    echo.
    echo ✅ SUCCESS! Your database has been backed up.
    echo 📁 Saved to: %backup_dir%\%backup_file%
) else (
    echo.
    echo ❌ ERROR: Backup failed. Please check if PostgreSQL is running.
)

echo.
pause
