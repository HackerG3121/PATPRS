@echo off
title PATPRS Desktop Monitor
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0monitor.ps1"
pause
