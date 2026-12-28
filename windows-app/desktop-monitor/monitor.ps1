<#
  PATPRS v3 — Windows Desktop Activity Monitor (Opt-In, Privacy-First)
  Tracks active foreground window title + app name every 5 seconds while running.
  - Zero keystrokes captured
  - Zero screenshots captured
  - Zero external uploads (writes strictly to local sessions.json)
  - Press Ctrl+C anytime to stop cleanly.
#>
param(
  [int]$IntervalSec = 5,
  [string]$ExcludeKeywords = 'password,bitwarden,1password,incognito,inprivate,bank'
)

$ErrorActionPreference = 'SilentlyContinue'
$OutDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$JsonFile = Join-Path $OutDir 'sessions.json'

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class PatprsWin32 {
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
}
"@

function Get-ActiveWindowInfo {
  $hwnd = [PatprsWin32]::GetForegroundWindow()
  if ($hwnd -eq [IntPtr]::Zero) { return $null }
  $sb = New-Object System.Text.StringBuilder 512
  [void][PatprsWin32]::GetWindowText($hwnd, $sb, 512)
  $title = $sb.ToString().Trim()
  $procId = 0
  [void][PatprsWin32]::GetWindowThreadProcessId($hwnd, [ref]$procId)
  $appName = 'Unknown'
  if ($procId -gt 0) {
    $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName) { $appName = $p.ProcessName }
  }
  if (-not $title) { $title = $appName }
  return [pscustomobject]@{ app = $appName; title = $title }
}

$excludeList = $ExcludeKeywords -split ',' | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ }
$sessions = @()
if (Test-Path $JsonFile) {
  try {
    $prev = Get-Content $JsonFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($prev -and $prev.sessions) { $sessions = @($prev.sessions) }
  } catch {}
}

$current = $null
$lastSave = Get-Date

function Save-Snapshot {
  param($cur)
  $all = @($sessions)
  if ($cur -and $cur.duration_sec -ge 10) {
    $all += $cur
  }
  $payload = [ordered]@{
    version = '3.0.0'
    host = $env:COMPUTERNAME
    updated_at = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss+05:30')
    active = if ($cur) { @{ app = $cur.app; title = $cur.title; started_at = $cur.started_at } } else { $null }
    sessions = $all
  }
  $payload | ConvertTo-Json -Depth 5 | Set-Content -Path $JsonFile -Encoding UTF8
}

Write-Host '============================================' -ForegroundColor Cyan
Write-Host '  PATPRS Desktop Monitor (Privacy-First)' -ForegroundColor Green
Write-Host '  Saving locally to: sessions.json' -ForegroundColor Gray
Write-Host '  Press Ctrl+C to stop tracking.' -ForegroundColor Yellow
Write-Host '============================================' -ForegroundColor Cyan

try {
  while ($true) {
    $info = Get-ActiveWindowInfo
    $now = Get-Date
    $dateStr = $now.ToString('yyyy-MM-dd')
    $isoStr = $now.ToString('yyyy-MM-ddTHH:mm:ss+05:30')

    $isExcluded = $false
    if ($info) {
      $hay = ($info.app + ' ' + $info.title).ToLower()
      foreach ($kw in $excludeList) {
        if ($hay.Contains($kw)) { $isExcluded = $true; break }
      }
    }

    if ($info -and -not $isExcluded) {
      if ($current -and $current.app -eq $info.app -and $current.date -eq $dateStr) {
        $current.duration_sec += $IntervalSec
        $current.title = $info.title
        $current.ended_at = $isoStr
      } else {
        if ($current -and $current.duration_sec -ge 10) {
          $sessions += $current
        }
        $idHash = ('desk_' + $dateStr + '_' + $info.app + '_' + $now.ToString('HHmmss')).Replace(' ', '_')
        $current = [pscustomobject]@{
          id = $idHash
          app = $info.app
          title = $info.title
          date = $dateStr
          started_at = $isoStr
          ended_at = $isoStr
          duration_sec = $IntervalSec
        }
      }
      Write-Host ("[{0}] {1} — {2}" -f $now.ToString('HH:mm:ss'), $info.app, ($info.title.Substring(0, [Math]::Min(60, $info.title.Length)))) -ForegroundColor DarkGray
    }

    if (($now - $lastSave).TotalSeconds -ge 15) {
      Save-Snapshot -cur $current
      $lastSave = $now
    }
    Start-Sleep -Seconds $IntervalSec
  }
} finally {
  Save-Snapshot -cur $current
  Write-Host "`nStopped. Final sessions saved to $JsonFile" -ForegroundColor Green
}
