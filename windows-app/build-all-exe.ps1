# © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS
# Compiles PATPRS.exe, PATPRS-Setup.exe, and PATPRS-Uninstall.exe
# using built-in .NET Framework csc.exe (zero external dependencies).
$ErrorActionPreference = 'Stop'
$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$IconFile = Join-Path $WinDir 'patprs.ico'
$Csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $Csc)) { throw "csc.exe not found at $Csc" }
if (-not (Test-Path $IconFile)) { & (Join-Path $WinDir 'generate-icon.ps1') -OutPath $IconFile }

# 1. PATPRS.exe (native desktop launcher)
& $Csc /nologo /target:winexe /optimize+ /platform:anycpu `
  "/win32icon:$IconFile" `
  "/out:$(Join-Path $WinDir 'PATPRS.exe')" `
  /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll `
  "$(Join-Path $WinDir 'PatprsApp.cs')"
if ($LASTEXITCODE -ne 0) { throw 'Failed building PATPRS.exe' }

# Helper wrapper generator for Setup/Uninstall EXEs
function Build-PsLauncherExe([string]$OutName, [string]$TargetScript) {
  $csTmp = Join-Path $env:TEMP ($OutName + '.cs')
  $cs = @"
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

static class Entry {
    [STAThread]
    static void Main() {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string script = Path.Combine(dir, "$TargetScript");
        if (!File.Exists(script)) {
            string alt = Path.Combine(dir, "windows-app", "$TargetScript");
            if (File.Exists(alt)) script = alt;
        }
        if (!File.Exists(script)) {
            MessageBox.Show("Missing script: " + "$TargetScript", "PATPRS", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        Process.Start(new ProcessStartInfo {
            FileName = @"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe",
            Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\"",
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = Path.GetDirectoryName(script)
        });
    }
}
"@
  Set-Content -Path $csTmp -Value $cs -Encoding UTF8
  & $Csc /nologo /target:winexe /optimize+ /platform:anycpu `
    "/win32icon:$IconFile" `
    "/out:$(Join-Path $WinDir $OutName)" `
    /r:System.dll /r:System.Windows.Forms.dll `
    "$csTmp"
  Remove-Item -Force -ErrorAction SilentlyContinue $csTmp
  if ($LASTEXITCODE -ne 0) { throw "Failed building $OutName" }
}

Build-PsLauncherExe -OutName 'PATPRS-Setup.exe' -TargetScript 'install.ps1'
Build-PsLauncherExe -OutName 'PATPRS-Uninstall.exe' -TargetScript 'uninstall.ps1'

Get-Item (Join-Path $WinDir 'PATPRS.exe'), (Join-Path $WinDir 'PATPRS-Setup.exe'), (Join-Path $WinDir 'PATPRS-Uninstall.exe') |
  Select-Object Name, Length
