# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
# PATPRS v3 — Native Windows Desktop App Launcher (System Tray + Dedicated App Window)
# - First time only: asks "Sign in with Google" or "Use Local Data" and remembers your choice.
# - Every next time: opens straight into your chosen PATPRS workspace (no repeat start page).
# - Right-click system tray icon -> "Switch Mode" anytime to change between Google and Local Data.

param(
  [switch]$Choose
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BaseDir = Split-Path -Parent $WinDir
$ConfigPath = Join-Path $BaseDir 'config.json'
$IconPath = Join-Path $WinDir 'patprs.ico'
$LogoPng = Join-Path $WinDir 'patprs-logo.png'
$ServerUrl = 'https://hackerg3121.github.io/PATPRS/'
$LocalUrl = 'http://localhost:3100/'

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($false, 'PATPRS_v3_Windows_Launcher', [ref]$createdNew)
$hasMutex = $false
try {
  $hasMutex = $mutex.WaitOne(0, $false)
} catch [System.Threading.AbandonedMutexException] {
  $hasMutex = $true
}

if (-not $hasMutex) {
  # Signal the running tray instance to open straight into PATPRS (no dead-end popup!)
  try {
    $ev = [System.Threading.EventWaitHandle]::OpenExisting('PATPRS_v3_ShowWindow')
    [void]$ev.Set()
    $ev.Dispose()
  } catch {
    [System.Windows.Forms.MessageBox]::Show('PATPRS is already running in your system tray.', 'PATPRS', 'OK', 'Information') | Out-Null
  }
  $mutex.Dispose()
  return
}

$evCreated = $false
$showEvent = New-Object System.Threading.EventWaitHandle($false, [System.Threading.EventResetMode]::AutoReset, 'PATPRS_v3_ShowWindow', [ref]$evCreated)

[System.Windows.Forms.Application]::EnableVisualStyles()

$script:localServerProc = $null
$script:forceExit = $false
$script:savedMode = $null

function Get-SavedMode {
  if (-not (Test-Path $ConfigPath)) { return $null }
  try {
    $cfg = Get-Content -Raw $ConfigPath -ErrorAction Stop | ConvertFrom-Json
    if ($cfg.mode -eq 'google' -or $cfg.mode -eq 'local') { return [string]$cfg.mode }
  } catch {}
  return $null
}

function Save-Mode([string]$Mode) {
  $script:savedMode = $Mode
  try {
    if (-not (Test-Path $BaseDir)) { New-Item -ItemType Directory -Force -Path $BaseDir | Out-Null }
    (@{ mode = $Mode; updated_at = (Get-Date).ToString('o') } | ConvertTo-Json) | Set-Content -Path $ConfigPath -Encoding UTF8
  } catch {}
}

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
    for ($i = 0; $i -lt 15; $i++) {
      Start-Sleep -Milliseconds 200
      if (Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue) { break }
    }
  }
}

function Launch-Mode([string]$Mode) {
  if ($Mode -eq 'local') {
    Ensure-LocalServer
    Open-AppWindow $LocalUrl
  } else {
    Open-AppWindow $ServerUrl
  }
}

# Colors (chooser shown on first run or via tray "Switch Mode")
$bgCanvas = [System.Drawing.Color]::FromArgb(255, 9, 13, 20)
$bgCard   = [System.Drawing.Color]::FromArgb(255, 15, 22, 35)
$border   = [System.Drawing.Color]::FromArgb(255, 42, 56, 78)
$green    = [System.Drawing.Color]::FromArgb(255, 16, 185, 129)
$txtMain  = [System.Drawing.Color]::FromArgb(255, 241, 245, 249)
$txtSub   = [System.Drawing.Color]::FromArgb(255, 148, 163, 184)

$form = New-Object System.Windows.Forms.Form
$form.Text = 'PATPRS — First-Time Setup'
$form.ClientSize = New-Object System.Drawing.Size 424, 364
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
$card.Size = New-Object System.Drawing.Size 376, 320
$card.Add_Paint({
  param($s, $e)
  $pen = New-Object System.Drawing.Pen $border, 1
  $e.Graphics.DrawRectangle($pen, 0, 0, $s.Width - 1, $s.Height - 1)
  $pen.Dispose()
})
$form.Controls.Add($card)

$logoBox = New-Object System.Windows.Forms.PictureBox
$logoBox.Size = New-Object System.Drawing.Size 64, 64
$logoBox.Location = New-Object System.Drawing.Point 156, 22
$logoBox.SizeMode = 'Zoom'
if (Test-Path $LogoPng) {
  $bytes = [System.IO.File]::ReadAllBytes($LogoPng)
  $ms = New-Object System.IO.MemoryStream (,$bytes)
  $logoBox.Image = [System.Drawing.Image]::FromStream($ms)
} elseif ($form.Icon) {
  try {
    $ico = New-Object System.Drawing.Icon $IconPath, 64, 64
    $logoBox.Image = $ico.ToBitmap()
  } catch {}
}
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
$lblSub.Text = "Choose once how you want to store your data.`nYou can switch anytime from the system tray."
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

function Show-Chooser {
  if ($form.InvokeRequired) {
    $form.BeginInvoke([action]{ Show-Chooser }) | Out-Null
    return
  }
  $form.Opacity = 1
  $form.ShowInTaskbar = $true
  if (-not $form.Visible) { $form.Show() }
  if ($form.WindowState -eq [System.Windows.Forms.FormWindowState]::Minimized) {
    $form.WindowState = [System.Windows.Forms.FormWindowState]::Normal
  }
  $form.BringToFront()
  $form.TopMost = $true
  $form.Activate()
  $form.TopMost = $false
}

function Handle-Activate {
  $mode = if ($script:savedMode) { $script:savedMode } else { Get-SavedMode }
  if ($mode) {
    Launch-Mode $mode
  } else {
    Show-Chooser
  }
}

$btnGoogle = New-StyledBtn 'Sign in with Google' ([System.Drawing.Color]::White) ([System.Drawing.Color]::FromArgb(255, 15, 23, 42)) 190 46 $true
$btnGoogle.Add_Click({
  Save-Mode 'google'
  $form.Hide()
  Launch-Mode 'google'
})
$card.Controls.Add($btnGoogle)

$btnOffline = New-StyledBtn 'Use Local Data' $green ([System.Drawing.Color]::FromArgb(255, 5, 46, 22)) 246 44 $true
$btnOffline.Add_Click({
  Save-Mode 'local'
  $form.Hide()
  Launch-Mode 'local'
})
$card.Controls.Add($btnOffline)

$lblMark = New-Object System.Windows.Forms.Label
$lblMark.Text = 'PATPRS v3.12.0 · Built by HackerG'
$lblMark.Font = New-Object System.Drawing.Font 'Consolas', 8
$lblMark.ForeColor = $txtSub
$lblMark.TextAlign = 'MiddleCenter'
$lblMark.Location = New-Object System.Drawing.Point 20, 296
$lblMark.Size = New-Object System.Drawing.Size 336, 18
$card.Controls.Add($lblMark)

# Tray icon
$menu = New-Object System.Windows.Forms.ContextMenuStrip
[void]$menu.Items.Add('Open PATPRS', $null, { Handle-Activate })
[void]$menu.Items.Add('-')
[void]$menu.Items.Add('Switch Mode (Google / Local)', $null, { Show-Chooser })
[void]$menu.Items.Add('Open Google Mode', $null, { Save-Mode 'google'; Launch-Mode 'google' })
[void]$menu.Items.Add('Open Local Mode', $null, { Save-Mode 'local'; Launch-Mode 'local' })
[void]$menu.Items.Add('-')
[void]$menu.Items.Add('Exit PATPRS', $null, { $script:forceExit = $true; $form.Close() })

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Text = 'PATPRS — Personal Activity Tracker'
if ($form.Icon) { $tray.Icon = $form.Icon }
$tray.ContextMenuStrip = $menu
$tray.Visible = $true
$tray.Add_DoubleClick({ Handle-Activate })

# Listen for subsequent launches -> jump straight into saved workspace
$ipcTimer = New-Object System.Windows.Forms.Timer
$ipcTimer.Interval = 200
$ipcTimer.Add_Tick({
  if ($showEvent.WaitOne(0)) { Handle-Activate }
})
$ipcTimer.Start()

$script:savedMode = Get-SavedMode

$form.Add_Shown({
  if (-not $Choose -and $script:savedMode) {
    # Returning user: skip start chooser completely and open saved workspace!
    $form.Hide()
    $form.Opacity = 1
    $form.ShowInTaskbar = $true
    Launch-Mode $script:savedMode
  } else {
    Show-Chooser
  }
})

# Keep form invisible on start when mode is already saved (zero flicker!)
if (-not $Choose -and $script:savedMode) {
  $form.Opacity = 0
  $form.ShowInTaskbar = $false
}

$form.Add_FormClosing({
  param($s, $e)
  if (-not $script:forceExit -and $e.CloseReason -eq [System.Windows.Forms.CloseReason]::UserClosing) {
    $e.Cancel = $true
    $form.Hide()
    $tray.ShowBalloonTip(1600, 'PATPRS', 'Still running in your system tray.', 'Info')
    return
  }
  $ipcTimer.Stop()
  $ipcTimer.Dispose()
  if ($script:localServerProc -and -not $script:localServerProc.HasExited) {
    try { Stop-Process -Id $script:localServerProc.Id -Force } catch {}
  }
  $tray.Visible = $false
  $tray.Dispose()
  if ($logoBox.Image) { $logoBox.Image.Dispose(); $logoBox.Image = $null }
  if ($showEvent) { $showEvent.Dispose() }
  try { $mutex.ReleaseMutex() } catch {}
  $mutex.Dispose()
})

[System.Windows.Forms.Application]::Run($form)
