# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
# PATPRS Setup Wizard — Single All-in-One Windows Installer (Python Setup style)
# - First run (not installed): Install Now / Customize installation
# - Next runs (already installed): Modify Setup -> Modify / Repair / Uninstall

param(
  [ValidateSet('Auto', 'Install', 'Modify', 'Repair', 'Uninstall')]
  [string]$Mode = 'Auto'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$InstallRoot = Join-Path $env:LOCALAPPDATA 'PATPRS'
$InstalledMarker = Join-Path $InstallRoot 'windows-app\launch-patprs.ps1'
$IconSrc = Join-Path $ScriptDir 'patprs.ico'
$LogoPng = Join-Path $ScriptDir 'patprs-logo.png'
if (-not (Test-Path $LogoPng)) { $LogoPng = Join-Path $RepoRoot 'assets\patprs-logo-256x256.png' }
$PsExe = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
$AppVersion = '3.12.0'
$RegPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PATPRS'
$script:PendingRemoveRoot = $false

$IsInstalled = Test-Path $InstalledMarker
$InitialView = switch ($Mode) {
  'Repair'    { 'ProgressRepair' }
  'Uninstall' { 'ProgressUninstall' }
  'Modify'    { 'ModifyMenu' }
  'Install'   { 'Install' }
  default     { if ($IsInstalled) { 'ModifyMenu' } else { 'Install' } }
}

# Colors (classic clean white wizard + dark shield-pulse brand sidebar)
$clrWhite     = [System.Drawing.Color]::White
$clrSideTop   = [System.Drawing.Color]::FromArgb(255, 244, 247, 250)
$clrSideBot   = [System.Drawing.Color]::FromArgb(255, 232, 240, 245)
$clrSideLine  = [System.Drawing.Color]::FromArgb(255, 214, 224, 235)
$clrAccent    = [System.Drawing.Color]::FromArgb(255, 8, 127, 178)
$clrAccentHov = [System.Drawing.Color]::FromArgb(255, 242, 248, 253)
$clrAccentBdr = [System.Drawing.Color]::FromArgb(255, 190, 218, 240)
$clrText      = [System.Drawing.Color]::FromArgb(255, 24, 24, 27)
$clrMuted     = [System.Drawing.Color]::FromArgb(255, 96, 112, 128)
$clrGreen     = [System.Drawing.Color]::FromArgb(255, 16, 185, 129)
$clrCyan      = [System.Drawing.Color]::FromArgb(255, 6, 182, 212)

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

function Stop-RunningPatprs {
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    ($_.CommandLine -like '*launch-patprs.ps1*') -or
    ($_.CommandLine -like '*PATPRS*localServer.js*')
  } | ForEach-Object {
    if ($_.ProcessId -ne $PID) {
      Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    }
  }
  Start-Sleep -Milliseconds 300
}

function Update-Shortcuts([bool]$Desktop, [bool]$StartMenu, [string]$DstWin) {
  $launcher = Join-Path $DstWin 'launch-patprs.ps1'
  $iconDst = Join-Path $DstWin 'patprs.ico'
  $wsh = New-Object -ComObject WScript.Shell
  $deskDir = [Environment]::GetFolderPath('Desktop')
  $progDir = [Environment]::GetFolderPath('Programs')
  $deskLnk = if ($deskDir) { Join-Path $deskDir 'PATPRS.lnk' } else { $null }
  $progLnk = if ($progDir) { Join-Path $progDir 'PATPRS.lnk' } else { $null }

  if ($deskLnk) {
    if ($Desktop) {
      $sc = $wsh.CreateShortcut($deskLnk)
      $sc.TargetPath = $PsExe
      $sc.Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
      $sc.WorkingDirectory = $DstWin
      $sc.IconLocation = "$iconDst,0"
      $sc.Description = 'PATPRS — Personal Activity Tracker (Built by HackerG)'
      $sc.WindowStyle = 7
      $sc.Save()
    } elseif (Test-Path $deskLnk) {
      Remove-Item -Force $deskLnk -ErrorAction SilentlyContinue
    }
  }

  if ($progLnk) {
    if ($StartMenu) {
      $sc = $wsh.CreateShortcut($progLnk)
      $sc.TargetPath = $PsExe
      $sc.Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
      $sc.WorkingDirectory = $DstWin
      $sc.IconLocation = "$iconDst,0"
      $sc.Description = 'PATPRS — Personal Activity Tracker (Built by HackerG)'
      $sc.WindowStyle = 7
      $sc.Save()
    } elseif (Test-Path $progLnk) {
      Remove-Item -Force $progLnk -ErrorAction SilentlyContinue
    }
  }
}

function Invoke-InstallOrRepair([bool]$CreateDesktop, [bool]$CreateStart, [bool]$LaunchAfter, [bool]$IsRepair) {
  Stop-RunningPatprs

  $dstWin = Join-Path $InstallRoot 'windows-app'
  $dstWeb = Join-Path $InstallRoot 'web-app\web'
  $dstDev = Join-Path $InstallRoot 'dev'
  New-Item -ItemType Directory -Force -Path $dstWin, $dstWeb, $dstDev | Out-Null

  if ((Resolve-Path $ScriptDir).Path -ne (Resolve-Path $dstWin).Path) {
    Copy-FolderSafe $ScriptDir $dstWin
  }
  $srcWeb = Join-Path $RepoRoot 'web-app\web'
  $srcSrv = Join-Path $RepoRoot 'dev\localServer.js'
  if ((Test-Path $srcWeb) -and ((Resolve-Path $srcWeb).Path -ne (Resolve-Path $dstWeb).Path)) {
    Copy-FolderSafe $srcWeb $dstWeb
  }
  if ((Test-Path $srcSrv) -and ((Resolve-Path $srcSrv).Path -ne (Join-Path $dstDev 'localServer.js'))) {
    Copy-Item -Force $srcSrv (Join-Path $dstDev 'localServer.js')
  }

  Update-Shortcuts -Desktop $CreateDesktop -StartMenu $CreateStart -DstWin $dstWin

  $iconDst = Join-Path $dstWin 'patprs.ico'
  $launcher = Join-Path $dstWin 'launch-patprs.ps1'
  $setupScript = Join-Path $dstWin 'install.ps1'

  New-Item -Path $RegPath -Force | Out-Null
  Set-ItemProperty -Path $RegPath -Name 'DisplayName' -Value 'PATPRS'
  Set-ItemProperty -Path $RegPath -Name 'DisplayVersion' -Value $AppVersion
  Set-ItemProperty -Path $RegPath -Name 'Publisher' -Value 'HackerG'
  Set-ItemProperty -Path $RegPath -Name 'InstallLocation' -Value $InstallRoot
  Set-ItemProperty -Path $RegPath -Name 'DisplayIcon' -Value "$iconDst,0"
  Set-ItemProperty -Path $RegPath -Name 'UninstallString' -Value "`"$PsExe`" -STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$setupScript`" -Mode Uninstall"
  Set-ItemProperty -Path $RegPath -Name 'ModifyPath' -Value "`"$PsExe`" -STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$setupScript`" -Mode Modify"
  Set-ItemProperty -Path $RegPath -Name 'NoModify' -Value 0 -Type DWord
  Set-ItemProperty -Path $RegPath -Name 'NoRepair' -Value 0 -Type DWord

  if ($LaunchAfter) {
    Start-Process -FilePath $PsExe -ArgumentList "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""
  }
}

function Invoke-Uninstall {
  Stop-RunningPatprs
  $deskDir = [Environment]::GetFolderPath('Desktop')
  $progDir = [Environment]::GetFolderPath('Programs')
  if ($deskDir) {
    $deskLnk = Join-Path $deskDir 'PATPRS.lnk'
    if (Test-Path $deskLnk) { Remove-Item -Force $deskLnk -ErrorAction SilentlyContinue }
  }
  if ($progDir) {
    $progLnk = Join-Path $progDir 'PATPRS.lnk'
    if (Test-Path $progLnk) { Remove-Item -Force $progLnk -ErrorAction SilentlyContinue }
  }
  if (Test-Path $RegPath) { Remove-Item -Path $RegPath -Recurse -Force -ErrorAction SilentlyContinue }
  if (Test-Path $InstallRoot) {
    $script:PendingRemoveRoot = $true
  }
}

# ---------- Main Wizard Form ----------
$form = New-Object System.Windows.Forms.Form
$form.Text = "PATPRS $AppVersion (Windows) Setup"
$form.ClientSize = New-Object System.Drawing.Size 626, 386
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $true
$form.StartPosition = 'CenterScreen'
$form.BackColor = $clrWhite
$form.Font = New-Object System.Drawing.Font 'Segoe UI', 9.5
if (Test-Path $IconSrc) { $form.Icon = New-Object System.Drawing.Icon $IconSrc }

# Left Brand Sidebar (matching classic Setup wizard layout)
$sidebar = New-Object System.Windows.Forms.Panel
$sidebar.Location = New-Object System.Drawing.Point 0, 0
$sidebar.Size = New-Object System.Drawing.Size 178, 386
$sidebar.Add_Paint({
  param($s, $e)
  $g = $e.Graphics
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $rect = New-Object System.Drawing.Rectangle 0, 0, $s.Width, $s.Height
  $lg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $clrSideTop, $clrSideBot, 90
  $g.FillRectangle($lg, $rect)
  $lg.Dispose()

  # Soft geometric accent blocks (top-left cyan, bottom-right emerald)
  $bCyan = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(75, 6, 182, 212))
  $bGreen = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(65, 16, 185, 129))
  $g.FillEllipse($bCyan, -60, -55, 150, 120)
  $g.FillEllipse($bGreen, 85, 290, 150, 130)
  $bCyan.Dispose()
  $bGreen.Dispose()

  # Vertical divider
  $pen = New-Object System.Drawing.Pen $clrSideLine, 1
  $g.DrawLine($pen, $s.Width - 1, 0, $s.Width - 1, $s.Height)
  $pen.Dispose()
})
$form.Controls.Add($sidebar)

$logoBox = New-Object System.Windows.Forms.PictureBox
$logoBox.Size = New-Object System.Drawing.Size 100, 100
$logoBox.Location = New-Object System.Drawing.Point 39, 102
$logoBox.SizeMode = 'Zoom'
$logoBox.BackColor = [System.Drawing.Color]::Transparent
if (Test-Path $LogoPng) {
  $bytes = [System.IO.File]::ReadAllBytes($LogoPng)
  $ms = New-Object System.IO.MemoryStream (,$bytes)
  $logoBox.Image = [System.Drawing.Image]::FromStream($ms)
} elseif (Test-Path $IconSrc) {
  try {
    $ico = New-Object System.Drawing.Icon $IconSrc, 96, 96
    $logoBox.Image = $ico.ToBitmap()
  } catch { }
}
$sidebar.Controls.Add($logoBox)

$lblBrandTop = New-Object System.Windows.Forms.Label
$lblBrandTop.Text = 'PATPRS'
$lblBrandTop.Font = New-Object System.Drawing.Font 'Segoe UI', 19, ([System.Drawing.FontStyle]::Bold)
$lblBrandTop.ForeColor = [System.Drawing.Color]::FromArgb(255, 15, 23, 42)
$lblBrandTop.BackColor = [System.Drawing.Color]::Transparent
$lblBrandTop.Location = New-Object System.Drawing.Point 14, 294
$lblBrandTop.Size = New-Object System.Drawing.Size 146, 30
$sidebar.Controls.Add($lblBrandTop)

$lblBrandMid = New-Object System.Windows.Forms.Label
$lblBrandMid.Text = 'for Windows'
$lblBrandMid.Font = New-Object System.Drawing.Font 'Segoe UI', 11.5
$lblBrandMid.ForeColor = $clrMuted
$lblBrandMid.BackColor = [System.Drawing.Color]::Transparent
$lblBrandMid.Location = New-Object System.Drawing.Point 16, 323
$lblBrandMid.Size = New-Object System.Drawing.Size 146, 22
$sidebar.Controls.Add($lblBrandMid)

$lblBrandFoot = New-Object System.Windows.Forms.Label
$lblBrandFoot.Text = "v$AppVersion · HackerG"
$lblBrandFoot.UseMnemonic = $false
$lblBrandFoot.Font = New-Object System.Drawing.Font 'Consolas', 8
$lblBrandFoot.ForeColor = $clrMuted
$lblBrandFoot.BackColor = [System.Drawing.Color]::Transparent
$lblBrandFoot.Location = New-Object System.Drawing.Point 16, 350
$lblBrandFoot.Size = New-Object System.Drawing.Size 146, 18
$sidebar.Controls.Add($lblBrandFoot)

# Right White Wizard Surface
$body = New-Object System.Windows.Forms.Panel
$body.Location = New-Object System.Drawing.Point 178, 0
$body.Size = New-Object System.Drawing.Size 448, 386
$body.BackColor = $clrWhite
$form.Controls.Add($body)

function New-ArrowOption([int]$Top, [string]$Title, [string]$Subtitle, [bool]$Highlighted, [scriptblock]$OnClick) {
  $p = New-Object System.Windows.Forms.Panel
  $p.Location = New-Object System.Drawing.Point 28, $Top
  $p.Size = New-Object System.Drawing.Size 392, 62
  $p.Cursor = [System.Windows.Forms.Cursors]::Hand
  $p.Tag = @{ Active = $Highlighted; Base = $Highlighted }
  $p.BackColor = if ($Highlighted) { $clrAccentHov } else { $clrWhite }

  $p.Add_Paint({
    param($s, $e)
    if ($s.Tag -and $s.Tag.Active) {
      $pen = New-Object System.Drawing.Pen $clrAccentBdr, 1
      $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
      $pen.Dispose()
    }
  })

  $arrow = New-Object System.Windows.Forms.Label
  $arrow.Text = [char]0x2192
  $arrow.UseMnemonic = $false
  $arrow.Font = New-Object System.Drawing.Font 'Segoe UI', 15.5
  $arrow.ForeColor = $clrAccent
  $arrow.Location = New-Object System.Drawing.Point 10, 7
  $arrow.Size = New-Object System.Drawing.Size 28, 30
  $arrow.BackColor = [System.Drawing.Color]::Transparent
  $arrow.Cursor = [System.Windows.Forms.Cursors]::Hand
  $p.Controls.Add($arrow)

  $lblT = New-Object System.Windows.Forms.Label
  $lblT.Text = $Title
  $lblT.UseMnemonic = $false
  $lblT.Font = New-Object System.Drawing.Font 'Segoe UI', 12.5
  $lblT.ForeColor = $clrAccent
  $lblT.Location = New-Object System.Drawing.Point 42, 9
  $lblT.Size = New-Object System.Drawing.Size 340, 26
  $lblT.BackColor = [System.Drawing.Color]::Transparent
  $lblT.Cursor = [System.Windows.Forms.Cursors]::Hand
  $p.Controls.Add($lblT)

  $lblS = New-Object System.Windows.Forms.Label
  $lblS.Text = $Subtitle
  $lblS.UseMnemonic = $false
  $lblS.Font = New-Object System.Drawing.Font 'Segoe UI', 8.5
  $lblS.ForeColor = [System.Drawing.Color]::FromArgb(255, 42, 118, 165)
  $lblS.Location = New-Object System.Drawing.Point 43, 35
  $lblS.Size = New-Object System.Drawing.Size 340, 22
  $lblS.BackColor = [System.Drawing.Color]::Transparent
  $lblS.Cursor = [System.Windows.Forms.Cursors]::Hand
  $p.Controls.Add($lblS)

  $enter = {
    param($s, $e)
    $target = if ($s -is [System.Windows.Forms.Panel]) { $s } else { $s.Parent }
    if ($null -eq $target) { return }
    $target.BackColor = $clrAccentHov
    $target.Tag.Active = $true
    $target.Invalidate()
  }
  $leave = {
    param($s, $e)
    $target = if ($s -is [System.Windows.Forms.Panel]) { $s } else { $s.Parent }
    if ($null -eq $target) { return }
    $pt = $target.PointToClient([System.Windows.Forms.Control]::MousePosition)
    if ($target.ClientRectangle.Contains($pt)) { return }
    $isBase = [bool]$target.Tag.Base
    $target.BackColor = if ($isBase) { $clrAccentHov } else { $clrWhite }
    $target.Tag.Active = $isBase
    $target.Invalidate()
  }
  foreach ($ctrl in @($p, $arrow, $lblT, $lblS)) {
    $ctrl.Add_MouseEnter($enter)
    $ctrl.Add_MouseLeave($leave)
    $ctrl.Add_Click($OnClick)
  }
  return $p
}

function Add-Heading([string]$Text) {
  $h = New-Object System.Windows.Forms.Label
  $h.Text = $Text
  $h.Font = New-Object System.Drawing.Font 'Segoe UI', 20
  $h.ForeColor = $clrText
  $h.Location = New-Object System.Drawing.Point 26, 26
  $h.Size = New-Object System.Drawing.Size 398, 40
  $body.Controls.Add($h)
}

function Add-BottomButton([string]$Text, [int]$Left, [int]$Width, [scriptblock]$OnClick) {
  $b = New-Object System.Windows.Forms.Button
  $b.Text = $Text
  $b.FlatStyle = 'System'
  $b.Location = New-Object System.Drawing.Point $Left, 338
  $b.Size = New-Object System.Drawing.Size $Width, 28
  $b.Cursor = [System.Windows.Forms.Cursors]::Hand
  $b.Add_Click($OnClick)
  $body.Controls.Add($b)
  return $b
}

function Show-InstallMenu {
  $body.Controls.Clear()
  Add-Heading "Install PATPRS $AppVersion"

  $body.Controls.Add((New-ArrowOption 98 'Install Now' 'Web App, System Tray Launcher & Google Calendar sync.' $true {
    Show-Progress -Action 'Install' -Desktop $true -StartMenu $true -Launch $true
  }))
  $body.Controls.Add((New-ArrowOption 174 'Customize installation' 'Choose Desktop & Start Menu shortcuts and launch option.' $false {
    Show-Customize -IsModify $false
  }))

  $lblLoc = New-Object System.Windows.Forms.Label
  $lblLoc.Text = "Install location: $InstallRoot"
  $lblLoc.UseMnemonic = $false
  $lblLoc.Font = New-Object System.Drawing.Font 'Segoe UI', 8.2
  $lblLoc.ForeColor = $clrMuted
  $lblLoc.Location = New-Object System.Drawing.Point 30, 266
  $lblLoc.Size = New-Object System.Drawing.Size 390, 32
  $body.Controls.Add($lblLoc)

  Add-BottomButton 'Cancel' 332 88 { $form.Close() } | Out-Null
}

function Show-ModifyMenu {
  $body.Controls.Clear()
  Add-Heading 'Modify Setup'

  $body.Controls.Add((New-ArrowOption 94 'Modify' 'Add or remove Desktop & Start Menu shortcuts.' $true {
    Show-Customize -IsModify $true
  }))
  $body.Controls.Add((New-ArrowOption 166 'Repair' 'Ensure all current PATPRS files & shortcuts are correctly installed.' $false {
    Show-Progress -Action 'Repair' -Desktop $true -StartMenu $true -Launch $true
  }))
  $body.Controls.Add((New-ArrowOption 238 'Uninstall' "Remove the entire PATPRS $AppVersion installation." $false {
    Show-Progress -Action 'Uninstall' -Desktop $false -StartMenu $false -Launch $false
  }))

  Add-BottomButton 'Cancel' 332 88 { $form.Close() } | Out-Null
}

function Show-Customize([bool]$IsModify) {
  $body.Controls.Clear()
  Add-Heading $(if ($IsModify) { 'Modify Features' } else { 'Optional Features' })

  $deskDir = [Environment]::GetFolderPath('Desktop')
  $progDir = [Environment]::GetFolderPath('Programs')
  $deskExists = if ($deskDir) { Test-Path (Join-Path $deskDir 'PATPRS.lnk') } else { $false }
  $progExists = if ($progDir) { Test-Path (Join-Path $progDir 'PATPRS.lnk') } else { $false }

  $chkDesk = New-Object System.Windows.Forms.CheckBox
  $chkDesk.Text = 'Create Desktop shortcut (PATPRS)'
  $chkDesk.Checked = if ($IsModify) { $deskExists } else { $true }
  $chkDesk.Location = New-Object System.Drawing.Point 34, 96
  $chkDesk.Size = New-Object System.Drawing.Size 380, 28
  $body.Controls.Add($chkDesk)

  $chkProg = New-Object System.Windows.Forms.CheckBox
  $chkProg.Text = 'Create Start Menu shortcut (PATPRS)'
  $chkProg.Checked = if ($IsModify) { $progExists } else { $true }
  $chkProg.Location = New-Object System.Drawing.Point 34, 130
  $chkProg.Size = New-Object System.Drawing.Size 380, 28
  $body.Controls.Add($chkProg)

  $chkLaunch = New-Object System.Windows.Forms.CheckBox
  $chkLaunch.Text = 'Launch PATPRS after completion'
  $chkLaunch.Checked = $true
  $chkLaunch.Location = New-Object System.Drawing.Point 34, 164
  $chkLaunch.Size = New-Object System.Drawing.Size 380, 28
  $body.Controls.Add($chkLaunch)

  $lblPath = New-Object System.Windows.Forms.Label
  $lblPath.Text = "Location: $InstallRoot`nNo administrator rights required."
  $lblPath.UseMnemonic = $false
  $lblPath.Font = New-Object System.Drawing.Font 'Segoe UI', 8.5
  $lblPath.ForeColor = $clrMuted
  $lblPath.Location = New-Object System.Drawing.Point 34, 212
  $lblPath.Size = New-Object System.Drawing.Size 380, 42
  $body.Controls.Add($lblPath)

  $script:CustomizeState = @{
    IsModify = $IsModify
    Desk     = $chkDesk
    Prog     = $chkProg
    Launch   = $chkLaunch
  }

  Add-BottomButton 'Back' 140 88 {
    if ($script:CustomizeState.IsModify) { Show-ModifyMenu } else { Show-InstallMenu }
  } | Out-Null
  Add-BottomButton $(if ($IsModify) { 'Apply' } else { 'Install' }) 236 88 {
    $st = $script:CustomizeState
    $act = if ($st.IsModify) { 'Repair' } else { 'Install' }
    Show-Progress -Action $act -Desktop $st.Desk.Checked -StartMenu $st.Prog.Checked -Launch $st.Launch.Checked
  } | Out-Null
  Add-BottomButton 'Cancel' 332 88 { $form.Close() } | Out-Null
}

function Show-Progress([string]$Action, [bool]$Desktop, [bool]$StartMenu, [bool]$Launch) {
  $body.Controls.Clear()
  Add-Heading $(if ($Action -eq 'Uninstall') { 'Uninstall Progress' } elseif ($Action -eq 'Repair') { 'Repair Progress' } else { 'Setup Progress' })

  $lblStep = New-Object System.Windows.Forms.Label
  $lblStep.Text = if ($Action -eq 'Uninstall') { 'Removing PATPRS files & shortcuts...' } elseif ($Action -eq 'Repair') { 'Restoring PATPRS files & shortcuts...' } else { 'Installing PATPRS files & shortcuts...' }
  $lblStep.UseMnemonic = $false
  $lblStep.ForeColor = $clrMuted
  $lblStep.Location = New-Object System.Drawing.Point 30, 108
  $lblStep.Size = New-Object System.Drawing.Size 388, 24
  $body.Controls.Add($lblStep)

  $bar = New-Object System.Windows.Forms.ProgressBar
  $bar.Location = New-Object System.Drawing.Point 30, 138
  $bar.Size = New-Object System.Drawing.Size 388, 22
  $bar.Style = 'Continuous'
  $bar.Value = 25
  $body.Controls.Add($bar)
  $form.Refresh()

  try {
    if ($Action -eq 'Uninstall') {
      $bar.Value = 65; $form.Refresh()
      Invoke-Uninstall
    } else {
      $bar.Value = 65; $form.Refresh()
      Invoke-InstallOrRepair -CreateDesktop $Desktop -CreateStart $StartMenu -LaunchAfter $Launch -IsRepair ($Action -eq 'Repair')
    }
    $bar.Value = 100
    $body.Controls.Clear()
    Add-Heading $(if ($Action -eq 'Uninstall') { 'Uninstall was successful' } elseif ($Action -eq 'Repair') { 'Repair was successful' } else { 'Setup was successful' })

    $lblDone = New-Object System.Windows.Forms.Label
    $lblDone.UseMnemonic = $false
    $lblDone.Text = if ($Action -eq 'Uninstall') {
      "PATPRS $AppVersion has been removed cleanly from your computer.`n`nThank you for using PATPRS — Built by HackerG."
    } elseif ($Action -eq 'Repair') {
      "All current PATPRS $AppVersion files and shortcuts have been verified and restored.`n`nRun PATPRS-Setup.exe anytime to Modify, Repair, or Uninstall."
    } else {
      "PATPRS $AppVersion is ready to use from your Desktop or Start Menu.`n`nNext time you run PATPRS-Setup.exe, you'll see Modify, Repair, and Uninstall options."
    }
    $lblDone.ForeColor = $clrMuted
    $lblDone.Location = New-Object System.Drawing.Point 30, 104
    $lblDone.Size = New-Object System.Drawing.Size 388, 120
    $body.Controls.Add($lblDone)

    Add-BottomButton 'Close' 332 88 { $form.Close() } | Out-Null
  } catch {
    $lblStep.Text = 'Error: ' + $_.Exception.Message
    $lblStep.ForeColor = [System.Drawing.Color]::FromArgb(255, 220, 38, 38)
    Add-BottomButton 'Close' 332 88 { $form.Close() } | Out-Null
  }
}

$form.Add_FormClosed({
  if ($logoBox.Image) { $logoBox.Image.Dispose(); $logoBox.Image = $null }
  if ($form.Icon) { $form.Icon.Dispose(); $form.Icon = $null }
  if ($script:PendingRemoveRoot -and (Test-Path $InstallRoot)) {
    $cmd = "timeout /t 1 /nobreak >nul & rmdir /s /q `"$InstallRoot`""
    Start-Process -FilePath 'cmd.exe' -ArgumentList "/c $cmd" -WindowStyle Hidden
  }
})

if ($InitialView -eq 'ModifyMenu') {
  Show-ModifyMenu
} elseif ($InitialView -eq 'ProgressRepair') {
  $form.Add_Shown({ Show-Progress -Action 'Repair' -Desktop $true -StartMenu $true -Launch $true })
} elseif ($InitialView -eq 'ProgressUninstall') {
  $form.Add_Shown({ Show-Progress -Action 'Uninstall' -Desktop $false -StartMenu $false -Launch $false })
} else {
  Show-InstallMenu
}

[System.Windows.Forms.Application]::Run($form)
