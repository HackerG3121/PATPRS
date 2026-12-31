# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
# PATPRS — Uninstall Launcher (delegates cleanly to unified install.ps1 -Mode Uninstall)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
& (Join-Path $ScriptDir 'install.ps1') -Mode Uninstall
