# © 2026 HackerG · PATPRS v3.11.0 · https://github.com/HackerG3121/PATPRS
# PATPRS — Repair Launcher (delegates cleanly to install.ps1 -Mode Repair)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
& (Join-Path $ScriptDir 'install.ps1') -Mode Repair
