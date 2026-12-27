@echo off
setlocal
set "ACTION=%~1"
if not defined ACTION set "ACTION=Start"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0tools\club.ps1" -Action "%ACTION%"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Jiye action failed. See the messages above.
exit /b %RESULT%
