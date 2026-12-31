# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
# Creates Desktop and Start Menu shortcuts for PATPRS Windows App
# Uses Microsoft-signed powershell.exe launching launch-patprs.ps1 so Windows Application Control allows it cleanly.
$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Launcher = Join-Path $WinDir 'launch-patprs.ps1'
$Icon = Join-Path $WinDir 'patprs.ico'
$PsExe = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'

if (-not (Test-Path $Launcher)) {
  throw "launch-patprs.ps1 not found."
}

$wsh = New-Object -ComObject WScript.Shell
$targets = @()
$desktop = [Environment]::GetFolderPath('Desktop')
if ($desktop) { $targets += (Join-Path $desktop 'PATPRS.lnk') }
$programs = [Environment]::GetFolderPath('Programs')
if ($programs) { $targets += (Join-Path $programs 'PATPRS.lnk') }

foreach ($lnkPath in $targets) {
  $sc = $wsh.CreateShortcut($lnkPath)
  $sc.TargetPath = $PsExe
  $sc.Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Launcher`""
  $sc.WorkingDirectory = $WinDir
  $sc.IconLocation = "$Icon,0"
  $sc.Description = 'PATPRS — Personal Activity Tracker'
  $sc.WindowStyle = 7
  $sc.Save()
  Write-Output "Created shortcut: $lnkPath"
}
