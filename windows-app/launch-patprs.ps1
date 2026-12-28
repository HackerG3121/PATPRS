# PATPRS v3 — Native Windows Desktop App Launcher (System Tray + Dedicated App Window)
# Runs under Microsoft-signed powershell.exe (no unsigned .exe blocked by App Control).

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BaseDir = Split-Path -Parent $WinDir
$WebDir = Join-Path $BaseDir 'web-app\web'
$MonitorDir = Join-Path $WinDir 'desktop-monitor'
$MonitorScript = Join-Path $MonitorDir 'monitor.ps1'
$IconPath = Join-Path $WinDir 'patprs.ico'
$CloudUrl = 'https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ%2Fexec'
$LocalUrl = 'http://localhost:3100/'

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, 'PATPRS_v3_Windows_Launcher', [ref]$createdNew)
if (-not $createdNew) {
  [System.Windows.Forms.MessageBox]::Show('PATPRS is already running in your system tray.', 'PATPRS', 'OK', 'Information') | Out-Null
  return
}

[System.Windows.Forms.Application]::EnableVisualStyles()

$script:monitorProc = $null
$script:localServerProc = $null
$script:forceExit = $false

function Find-BrowserExe {
  foreach ($c in @(
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
  )) {
    if (Test-Path $c) { return $c }
  }
  return $null
}

function Open-AppWindow([string]$Url) {
  $browser = Find-BrowserExe
  if ($browser) {
    Start-Process -FilePath $browser -ArgumentList "--app=`"$Url`" --window-size=1280,820"
  } else {
    Start-Process -FilePath $Url
  }
}

function Ensure-LocalServer {
  $listening = Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
  if ($listening) { return }
  $srv = Join-Path $BaseDir 'dev\localServer.js'
  if (Test-Path $srv) {
    $script:localServerProc = Start-Process -FilePath 'node' -ArgumentList "`"$srv`"" -WindowStyle Hidden -PassThru
    Start-Sleep -Milliseconds 600
  }
}

# Colors
$bgCanvas = [System.Drawing.Color]::FromArgb(255, 9, 13, 20)
$bgCard   = [System.Drawing.Color]::FromArgb(255, 15, 22, 35)
$bgBtn    = [System.Drawing.Color]::FromArgb(255, 22, 32, 50)
$border   = [System.Drawing.Color]::FromArgb(255, 42, 56, 78)
$green    = [System.Drawing.Color]::FromArgb(255, 16, 185, 129)
$cyan     = [System.Drawing.Color]::FromArgb(255, 6, 182, 212)
$txtMain  = [System.Drawing.Color]::FromArgb(255, 241, 245, 249)
$txtSub   = [System.Drawing.Color]::FromArgb(255, 148, 163, 184)

$form = New-Object System.Windows.Forms.Form
$form.Text = 'PATPRS'
$form.Size = New-Object System.Drawing.Size 440, 505
$form.FormBorderStyle = 'FixedSingle'
$form.MaximizeBox = $false
$form.StartPosition = 'CenterScreen'
$form.BackColor = $bgCanvas
$form.ForeColor = $txtMain
$form.Font = New-Object System.Drawing.Font 'Segoe UI', 9.5
if (Test-Path $IconPath) { $form.Icon = New-Object System.Drawing.Icon $IconPath }

$card = New-Object System.Windows.Forms.Panel
$card.BackColor = $bgCard
$card.Location = New-Object System.Drawing.Point 24, 22
$card.Size = New-Object System.Drawing.Size 376, 420
$card.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen $border, 1
  $e.Graphics.DrawRectangle($pen, 0, 0, $card.Width - 1, $card.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($card)

$logoBox = New-Object System.Windows.Forms.PictureBox
$logoBox.Size = New-Object System.Drawing.Size 64, 64
$logoBox.Location = New-Object System.Drawing.Point 156, 22
$logoBox.SizeMode = 'Zoom'
if ($form.Icon) { $logoBox.Image = $form.Icon.ToBitmap() }
$card.Controls.Add($logoBox)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'PATPRS'
$lblTitle.Font = New-Object System.Drawing.Font 'Consolas', 20, ([System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = $txtMain
$lblTitle.TextAlign = 'MiddleCenter'
$lblTitle.Location = New-Object System.Drawing.Point 20, 96
$lblTitle.Size = New-Object System.Drawing.Size 336, 34
$card.Controls.Add($lblTitle)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = "Personal Activity Tracker for Windows`nSynced privately to your own Google account."
$lblSub.ForeColor = $txtSub
$lblSub.TextAlign = 'MiddleCenter'
$lblSub.Location = New-Object System.Drawing.Point 20, 132
$lblSub.Size = New-Object System.Drawing.Size 336, 40
$card.Controls.Add($lblSub)

function New-StyledBtn([string]$Text, $Bg, $Fg, [int]$Top, [int]$Height, [bool]$Bold) {
  $b = New-Object System.Windows.Forms.Button
  $b.Text = $Text
  $b.BackColor = $Bg
  $b.ForeColor = $Fg
  $b.FlatStyle = 'Flat'
  $b.FlatAppearance.BorderSize = 0
  $style = if ($Bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  $b.Font = New-Object System.Drawing.Font 'Segoe UI', 10, $style
  $b.Location = New-Object System.Drawing.Point 28, $Top
  $b.Size = New-Object System.Drawing.Size 320, $Height
  $b.Cursor = [System.Windows.Forms.Cursors]::Hand
  return $b
}

$btnGoogle = New-StyledBtn 'Sign in with Google' ([System.Drawing.Color]::White) ([System.Drawing.Color]::FromArgb(255, 15, 23, 42)) 190 46 $true
$btnGoogle.Add_Click({ Open-AppWindow $CloudUrl })
$card.Controls.Add($btnGoogle)

$btnOffline = New-StyledBtn 'Open Offline Workspace' $green ([System.Drawing.Color]::FromArgb(255, 5, 46, 22)) 246 44 $true
$btnOffline.Add_Click({ Ensure-LocalServer; Open-AppWindow $LocalUrl })
$card.Controls.Add($btnOffline)

$sep = New-Object System.Windows.Forms.Label
$sep.BackColor = $border
$sep.Location = New-Object System.Drawing.Point 28, 306
$sep.Size = New-Object System.Drawing.Size 320, 1
$card.Controls.Add($sep)

$btnMon = New-StyledBtn 'Start Desktop Monitor' $bgBtn $txtMain 320 40 $false
$btnMon.FlatAppearance.BorderColor = $cyan
$btnMon.FlatAppearance.BorderSize = 1
$card.Controls.Add($btnMon)

$lblStatus = New-Object System.Windows.Forms.Label
$lblStatus.Text = 'Desktop Monitor: Stopped'
$lblStatus.Font = New-Object System.Drawing.Font 'Consolas', 8.5
$lblStatus.ForeColor = $txtSub
$lblStatus.TextAlign = 'MiddleCenter'
$lblStatus.Location = New-Object System.Drawing.Point 20, 366
$lblStatus.Size = New-Object System.Drawing.Size 336, 20
$card.Controls.Add($lblStatus)

$lnkFolder = New-Object System.Windows.Forms.LinkLabel
$lnkFolder.Text = 'Open Desktop Monitor folder'
$lnkFolder.LinkColor = $cyan
$lnkFolder.ActiveLinkColor = $green
$lnkFolder.TextAlign = 'MiddleCenter'
$lnkFolder.Location = New-Object System.Drawing.Point 20, 390
$lnkFolder.Size = New-Object System.Drawing.Size 336, 20
$lnkFolder.Add_LinkClicked({ if (Test-Path $MonitorDir) { Start-Process explorer.exe "`"$MonitorDir`"" } })
$card.Controls.Add($lnkFolder)

# Tray icon
$menu = New-Object System.Windows.Forms.ContextMenuStrip
[void]$menu.Items.Add('Show Launcher', $null, { $form.Show(); $form.WindowState = 'Normal'; $form.Activate() })
[void]$menu.Items.Add('-')
[void]$menu.Items.Add('Sign in with Google', $null, { Open-AppWindow $CloudUrl })
[void]$menu.Items.Add('Open Offline Workspace', $null, { Ensure-LocalServer; Open-AppWindow $LocalUrl })
[void]$menu.Items.Add('-')
$trayMonItem = New-Object System.Windows.Forms.ToolStripMenuItem 'Start Desktop Monitor'
[void]$menu.Items.Add($trayMonItem)
[void]$menu.Items.Add('Open Monitor Folder', $null, { if (Test-Path $MonitorDir) { Start-Process explorer.exe "`"$MonitorDir`"" } })
[void]$menu.Items.Add('-')
[void]$menu.Items.Add('Exit PATPRS', $null, { $script:forceExit = $true; $form.Close() })

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Text = 'PATPRS — Personal Activity Tracker'
if ($form.Icon) { $tray.Icon = $form.Icon }
$tray.ContextMenuStrip = $menu
$tray.Visible = $true
$tray.Add_DoubleClick({ $form.Show(); $form.WindowState = 'Normal'; $form.Activate() })

function Update-MonUi {
  $running = ($null -ne $script:monitorProc) -and (-not $script:monitorProc.HasExited)
  $lblStatus.Text = if ($running) { 'Desktop Monitor: Active (saving locally)' } else { 'Desktop Monitor: Stopped' }
  $lblStatus.ForeColor = if ($running) { $green } else { $txtSub }
  $btnMon.Text = if ($running) { 'Stop Desktop Monitor' } else { 'Start Desktop Monitor' }
  $trayMonItem.Text = if ($running) { 'Stop Desktop Monitor' } else { 'Start Desktop Monitor' }
}

function Toggle-Monitor {
  if (($null -ne $script:monitorProc) -and (-not $script:monitorProc.HasExited)) {
    try { Stop-Process -Id $script:monitorProc.Id -Force } catch {}
    $script:monitorProc = $null
  } elseif (Test-Path $MonitorScript) {
    $script:monitorProc = Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$MonitorScript`"" -WorkingDirectory $MonitorDir -WindowStyle Hidden -PassThru
  }
  Update-MonUi
}

$btnMon.Add_Click({ Toggle-Monitor })
$trayMonItem.Add_Click({ Toggle-Monitor })

$form.Add_FormClosing({
  param($s, $e)
  if (-not $script:forceExit -and $e.CloseReason -eq [System.Windows.Forms.CloseReason]::UserClosing) {
    $e.Cancel = $true
    $form.Hide()
    $tray.ShowBalloonTip(1600, 'PATPRS', 'Still running in your system tray.', 'Info')
    return
  }
  if ($script:monitorProc -and -not $script:monitorProc.HasExited) {
    try { Stop-Process -Id $script:monitorProc.Id -Force } catch {}
  }
  if ($script:localServerProc -and -not $script:localServerProc.HasExited) {
    try { Stop-Process -Id $script:localServerProc.Id -Force } catch {}
  }
  $tray.Visible = $false
  $tray.Dispose()
  $mutex.ReleaseMutex() | Out-Null
})

Update-MonUi
[System.Windows.Forms.Application]::Run($form)
