# © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS
# Builds standalone native Windows executable PATPRS.exe using built-in .NET csc.exe
$ErrorActionPreference = 'Stop'
$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$IconScript = Join-Path $WinDir 'generate-icon.ps1'
$IconFile = Join-Path $WinDir 'patprs.ico'
$Source = Join-Path $WinDir 'PatprsApp.cs'
$Output = Join-Path $WinDir 'PATPRS.exe'
$Csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $Csc)) {
  throw ".NET Framework C# compiler not found at $Csc"
}

& $IconScript -OutPath $IconFile

& $Csc /nologo /target:winexe /optimize+ /platform:anycpu `
  "/win32icon:$IconFile" `
  "/out:$Output" `
  /r:System.dll `
  /r:System.Drawing.dll `
  /r:System.Windows.Forms.dll `
  "$Source"

if ($LASTEXITCODE -ne 0) {
  throw "csc.exe failed with exit code $LASTEXITCODE"
}

$item = Get-Item $Output
Write-Output "BUILD SUCCESS: $($item.FullName) ($($item.Length) bytes)"
