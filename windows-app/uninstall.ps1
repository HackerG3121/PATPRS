# PATPRS — One-Click Windows Uninstaller (Per-User, No Admin Required)
# Removes shortcuts, Windows Apps entry, and %LOCALAPPDATA%\PATPRS cleanly.

$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$InstallRoot = Join-Path $env:LOCALAPPDATA 'PATPRS'
$IconSrc = Join-Path $ScriptDir 'patprs.ico'
$RegPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PATPRS'

$bgCanvas = [System.Drawing.Color]::FromArgb(255, 9, 13, 20)
$bgCard   = [System.Drawing.Color]::FromArgb(255, 15, 22, 35)
$border   = [System.Drawing.Color]::FromArgb(255, 42, 56, 78)
$danger   = [System.Drawing.Color]::FromArgb(255, 239, 68, 68)
$txtMain  = [System.Drawing.Color]::FromArgb(255, 241, 245, 249)
$txtSub   = [System.Drawing.Color]::FromArgb(255, 148, 163, 184)

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Uninstall PATPRS'
$form.Size = New-Object System.Drawing.Size 430, 320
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
$card.Size = New-Object System.Drawing.Size 374, 244
$card.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen $border, 1
  $e.Graphics.DrawRectangle($pen, 0, 0, $card.Width - 1, $card.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($card)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'Uninstall PATPRS'
$lblTitle.Font = New-Object System.Drawing.Font 'Consolas', 16, ([System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = $txtMain
$lblTitle.Location = New-Object System.Drawing.Point 22, 20
$lblTitle.Size = New-Object System.Drawing.Size 330, 30
$card.Controls.Add($lblTitle)

$lblMsg = New-Object System.Windows.Forms.Label
$lblMsg.Text = "This will stop PATPRS, remove Desktop & Start Menu shortcuts, remove the Apps & Features entry, and delete:`n$InstallRoot"
$lblMsg.ForeColor = $txtSub
$lblMsg.Location = New-Object System.Drawing.Point 22, 58
$lblMsg.Size = New-Object System.Drawing.Size 330, 58
$card.Controls.Add($lblMsg)

$chkLogs = New-Object System.Windows.Forms.CheckBox
$chkLogs.Text = 'Also delete Desktop Monitor sessions.json logs'
$chkLogs.Checked = $false
$chkLogs.ForeColor = $txtMain
$chkLogs.Location = New-Object System.Drawing.Point 24, 126
$chkLogs.Size = New-Object System.Drawing.Size 326, 26
$card.Controls.Add($chkLogs)

$btnRemove = New-Object System.Windows.Forms.Button
$btnRemove.Text = 'Uninstall'
$btnRemove.BackColor = $danger
$btnRemove.ForeColor = [System.Drawing.Color]::White
$btnRemove.FlatStyle = 'Flat'
$btnRemove.FlatAppearance.BorderSize = 0
$btnRemove.Font = New-Object System.Drawing.Font 'Segoe UI', 10, ([System.Drawing.FontStyle]::Bold)
$btnRemove.Location = New-Object System.Drawing.Point 22, 174
$btnRemove.Size = New-Object System.Drawing.Size 210, 44
$btnRemove.Cursor = [System.Windows.Forms.Cursors]::Hand
$card.Controls.Add($btnRemove)

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancel'
$btnCancel.BackColor = [System.Drawing.Color]::FromArgb(255, 22, 32, 50)
$btnCancel.ForeColor = $txtMain
$btnCancel.FlatStyle = 'Flat'
$btnCancel.FlatAppearance.BorderSize = 0
$btnCancel.Location = New-Object System.Drawing.Point 242, 174
$btnCancel.Size = New-Object System.Drawing.Size 110, 44
$btnCancel.Cursor = [System.Windows.Forms.Cursors]::Hand
$btnCancel.Add_Click({ $form.Close() })
$card.Controls.Add($btnCancel)

$btnRemove.Add_Click({
  $btnRemove.Enabled = $false
  $btnCancel.Enabled = $false

  # 1. Stop running PATPRS launcher / monitor processes
  Get-CimInstance Win32_Process | Where-Object {
    ($_.CommandLine -like '*launch-patprs.ps1*') -or
    ($_.CommandLine -like '*monitor.ps1*') -or
    ($_.CommandLine -like '*PATPRS*localServer.js*')
  } | ForEach-Object {
    if ($_.ProcessId -ne $PID) {
      Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    }
  }

  # 2. Remove shortcuts
  $desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'PATPRS.lnk'
  $startLnk = Join-Path ([Environment]::GetFolderPath('Programs')) 'PATPRS.lnk'
  if (Test-Path $desktopLnk) { Remove-Item -Force $desktopLnk }
  if (Test-Path $startLnk) { Remove-Item -Force $startLnk }

  # 3. Remove Windows Settings -> Apps registry entry
  if (Test-Path $RegPath) { Remove-Item -Path $RegPath -Recurse -Force }

  # 4. Preserve sessions.json unless user explicitly checked deletion
  $savedSessions = $null
  $sessionsFile = Join-Path $InstallRoot 'windows-app\desktop-monitor\sessions.json'
  if (-not $chkLogs.Checked -and (Test-Path $sessionsFile)) {
    $savedSessions = Join-Path $env:TEMP ('patprs_sessions_backup_' + (Get-Date -Format 'yyyyMMddHHmmss') + '.json')
    Copy-Item -Force $sessionsFile $savedSessions
  }

  # 5. Schedule clean removal of install folder after this window closes
  if (Test-Path $InstallRoot) {
    $cmd = "timeout /t 2 /nobreak >nul & rmdir /s /q `"$InstallRoot`""
    Start-Process -FilePath 'cmd.exe' -ArgumentList "/c $cmd" -WindowStyle Hidden
  }

  $note = if ($savedSessions) { "`n`nYour Desktop Monitor logs were backed up to:`n$savedSessions" } else { '' }
  [System.Windows.Forms.MessageBox]::Show(
    "PATPRS has been uninstalled cleanly.$note",
    'PATPRS Uninstalled',
    'OK',
    'Information'
  ) | Out-Null
  $form.Close()
})

[System.Windows.Forms.Application]::Run($form)
