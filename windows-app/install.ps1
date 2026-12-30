# © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS
# PATPRS — One-Click Windows Installer (Per-User, No Admin Required)
# Installs to %LOCALAPPDATA%\PATPRS, creates Desktop/Start Menu shortcuts,
# and registers an uninstaller in Windows Settings -> Apps.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$InstallRoot = Join-Path $env:LOCALAPPDATA 'PATPRS'
$IconSrc = Join-Path $ScriptDir 'patprs.ico'
$PsExe = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
$AppVersion = '3.1.0'

$bgCanvas = [System.Drawing.Color]::FromArgb(255, 9, 13, 20)
$bgCard   = [System.Drawing.Color]::FromArgb(255, 15, 22, 35)
$border   = [System.Drawing.Color]::FromArgb(255, 42, 56, 78)
$green    = [System.Drawing.Color]::FromArgb(255, 16, 185, 129)
$cyan     = [System.Drawing.Color]::FromArgb(255, 6, 182, 212)
$txtMain  = [System.Drawing.Color]::FromArgb(255, 241, 245, 249)
$txtSub   = [System.Drawing.Color]::FromArgb(255, 148, 163, 184)

$form = New-Object System.Windows.Forms.Form
$form.Text = "PATPRS v$AppVersion Installer"
$form.Size = New-Object System.Drawing.Size 440, 390
$form.FormBorderStyle = 'FixedSingle'
$form.MaximizeBox = $false
$form.StartPosition = 'CenterScreen'
$form.BackColor = $bgCanvas
$form.ForeColor = $txtMain
$form.Font = New-Object System.Drawing.Font 'Segoe UI', 9.5
if (Test-Path $IconSrc) { $form.Icon = New-Object System.Drawing.Icon $IconSrc }

$card = New-Object System.Windows.Forms.Panel
$card.BackColor = $bgCard
$card.Location = New-Object System.Drawing.Point 20, 18
$card.Size = New-Object System.Drawing.Size 384, 314
$card.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen $border, 1
  $e.Graphics.DrawRectangle($pen, 0, 0, $card.Width - 1, $card.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($card)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = "Install PATPRS v$AppVersion"
$lblTitle.Font = New-Object System.Drawing.Font 'Consolas', 16, ([System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = $txtMain
$lblTitle.Location = New-Object System.Drawing.Point 22, 18
$lblTitle.Size = New-Object System.Drawing.Size 340, 30
$card.Controls.Add($lblTitle)

$lblPath = New-Object System.Windows.Forms.Label
$lblPath.Text = "Install folder: $InstallRoot"
$lblPath.Font = New-Object System.Drawing.Font 'Consolas', 8.2
$lblPath.ForeColor = $cyan
$lblPath.Location = New-Object System.Drawing.Point 22, 52
$lblPath.Size = New-Object System.Drawing.Size 340, 34
$card.Controls.Add($lblPath)

$chkDesktop = New-Object System.Windows.Forms.CheckBox
$chkDesktop.Text = 'Create Desktop shortcut (PATPRS)'
$chkDesktop.Checked = $true
$chkDesktop.ForeColor = $txtMain
$chkDesktop.Location = New-Object System.Drawing.Point 24, 96
$chkDesktop.Size = New-Object System.Drawing.Size 330, 26
$card.Controls.Add($chkDesktop)

$chkStart = New-Object System.Windows.Forms.CheckBox
$chkStart.Text = 'Create Start Menu shortcut (PATPRS)'
$chkStart.Checked = $true
$chkStart.ForeColor = $txtMain
$chkStart.Location = New-Object System.Drawing.Point 24, 126
$chkStart.Size = New-Object System.Drawing.Size 330, 26
$card.Controls.Add($chkStart)

$chkLaunch = New-Object System.Windows.Forms.CheckBox
$chkLaunch.Text = 'Launch PATPRS after installation'
$chkLaunch.Checked = $true
$chkLaunch.ForeColor = $txtMain
$chkLaunch.Location = New-Object System.Drawing.Point 24, 156
$chkLaunch.Size = New-Object System.Drawing.Size 330, 26
$card.Controls.Add($chkLaunch)

$lblStatus = New-Object System.Windows.Forms.Label
$lblStatus.Text = 'No administrator rights required.'
$lblStatus.ForeColor = $txtSub
$lblStatus.Location = New-Object System.Drawing.Point 22, 198
$lblStatus.Size = New-Object System.Drawing.Size 340, 38
$card.Controls.Add($lblStatus)

$btnInstall = New-Object System.Windows.Forms.Button
$btnInstall.Text = 'Install PATPRS'
$btnInstall.BackColor = $green
$btnInstall.ForeColor = [System.Drawing.Color]::FromArgb(255, 5, 46, 22)
$btnInstall.FlatStyle = 'Flat'
$btnInstall.FlatAppearance.BorderSize = 0
$btnInstall.Font = New-Object System.Drawing.Font 'Segoe UI', 10, ([System.Drawing.FontStyle]::Bold)
$btnInstall.Location = New-Object System.Drawing.Point 22, 248
$btnInstall.Size = New-Object System.Drawing.Size 220, 44
$btnInstall.Cursor = [System.Windows.Forms.Cursors]::Hand
$card.Controls.Add($btnInstall)

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancel'
$btnCancel.BackColor = [System.Drawing.Color]::FromArgb(255, 22, 32, 50)
$btnCancel.ForeColor = $txtMain
$btnCancel.FlatStyle = 'Flat'
$btnCancel.FlatAppearance.BorderSize = 0
$btnCancel.Location = New-Object System.Drawing.Point 252, 248
$btnCancel.Size = New-Object System.Drawing.Size 110, 44
$btnCancel.Cursor = [System.Windows.Forms.Cursors]::Hand
$btnCancel.Add_Click({ $form.Close() })
$card.Controls.Add($btnCancel)

function Copy-FolderSafe([string]$From, [string]$To) {
  if (-not (Test-Path $From)) { return }
  New-Item -ItemType Directory -Force -Path $To | Out-Null
  Get-ChildItem -Path $From -Force | ForEach-Object {
    $dest = Join-Path $To $_.Name
    if ($_.PSIsContainer) {
      Copy-FolderSafe $_.FullName $dest
    } else {
      Copy-Item -Force $_.FullName $dest
    }
  }
}

$btnInstall.Add_Click({
  $btnInstall.Enabled = $false
  $btnCancel.Enabled = $false
  $lblStatus.Text = 'Installing PATPRS files...'
  $lblStatus.ForeColor = $cyan
  $form.Refresh()

  try {
    $dstWin = Join-Path $InstallRoot 'windows-app'
    $dstWeb = Join-Path $InstallRoot 'web-app\web'
    $dstDev = Join-Path $InstallRoot 'dev'
    New-Item -ItemType Directory -Force -Path $dstWin, $dstWeb, $dstDev | Out-Null

    # Copy windows-app, web-app, and local server
    Copy-FolderSafe $ScriptDir $dstWin
    $srcWeb = Join-Path $RepoRoot 'web-app\web'
    $srcSrv = Join-Path $RepoRoot 'dev\localServer.js'
    if (Test-Path $srcWeb) { Copy-FolderSafe $srcWeb $dstWeb }
    if (Test-Path $srcSrv) { Copy-Item -Force $srcSrv (Join-Path $dstDev 'localServer.js') }

    $launcher = Join-Path $dstWin 'launch-patprs.ps1'
    $uninstaller = Join-Path $dstWin 'uninstall.ps1'
    $iconDst = Join-Path $dstWin 'patprs.ico'

    # Create Desktop & Start Menu shortcuts
    $wsh = New-Object -ComObject WScript.Shell
    if ($chkDesktop.Checked) {
      $desktop = [Environment]::GetFolderPath('Desktop')
      if ($desktop) {
        $sc = $wsh.CreateShortcut((Join-Path $desktop 'PATPRS.lnk'))
        $sc.TargetPath = $PsExe
        $sc.Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
        $sc.WorkingDirectory = $dstWin
        $sc.IconLocation = "$iconDst,0"
        $sc.Description = 'PATPRS — Personal Activity Tracker'
        $sc.WindowStyle = 7
        $sc.Save()
      }
    }
    if ($chkStart.Checked) {
      $programs = [Environment]::GetFolderPath('Programs')
      if ($programs) {
        $sc = $wsh.CreateShortcut((Join-Path $programs 'PATPRS.lnk'))
        $sc.TargetPath = $PsExe
        $sc.Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
        $sc.WorkingDirectory = $dstWin
        $sc.IconLocation = "$iconDst,0"
        $sc.Description = 'PATPRS — Personal Activity Tracker'
        $sc.WindowStyle = 7
        $sc.Save()
      }
    }

    # Register in Windows Settings -> Apps (per-user HKCU, zero admin needed)
    $regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PATPRS'
    New-Item -Path $regPath -Force | Out-Null
    Set-ItemProperty -Path $regPath -Name 'DisplayName' -Value 'PATPRS'
    Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value $AppVersion
    Set-ItemProperty -Path $regPath -Name 'Publisher' -Value 'PATPRS'
    Set-ItemProperty -Path $regPath -Name 'InstallLocation' -Value $InstallRoot
    Set-ItemProperty -Path $regPath -Name 'DisplayIcon' -Value "$iconDst,0"
    Set-ItemProperty -Path $regPath -Name 'UninstallString' -Value "`"$PsExe`" -STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$uninstaller`""
    Set-ItemProperty -Path $regPath -Name 'NoModify' -Value 1 -Type DWord
    Set-ItemProperty -Path $regPath -Name 'NoRepair' -Value 1 -Type DWord

    $lblStatus.Text = "PATPRS v$AppVersion installed successfully!"
    $lblStatus.ForeColor = $green
    $form.Refresh()

    if ($chkLaunch.Checked) {
      Start-Process -FilePath $PsExe -ArgumentList "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
    }
    [System.Windows.Forms.MessageBox]::Show(
      "PATPRS v$AppVersion is installed!`n`nYou can launch it anytime from your Desktop, Start Menu, or uninstall it from Windows Settings > Apps.",
      'PATPRS Installed',
      'OK',
      'Information'
    ) | Out-Null
    $form.Close()
  } catch {
    $lblStatus.Text = 'Install failed: ' + $_.Exception.Message
    $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(255, 248, 113, 113)
    $btnInstall.Enabled = $true
    $btnCancel.Enabled = $true
  }
})

[System.Windows.Forms.Application]::Run($form)
