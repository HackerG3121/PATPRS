@echo off
title PATPRS Repair
start "" powershell.exe -STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0repair.ps1"
