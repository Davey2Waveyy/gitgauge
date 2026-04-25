@echo off
echo.
echo  GitGauge - Generating icons...
echo.
powershell -ExecutionPolicy Bypass -File "%~dp0icons\generate_icons.ps1"
echo.
echo  Done! Now load GitGauge v1\ in Chrome:
echo  chrome://extensions  -^>  Load unpacked  -^>  select the GitGauge v1 folder
echo.
pause
