@echo off
rem Double-click to start My-Brand-TV. Keep this window open while you use it.
cd /d "%~dp0"
echo Starting My-Brand-TV...
start "" http://localhost:4940
py server.py 2>nul || python server.py
pause
