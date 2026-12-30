# © 2026 HackerG · PATPRS v3.10.1 · https://github.com/HackerG3121/PATPRS
# Compiles PATPRS.exe, PATPRS-Repair.exe, PATPRS-Uninstall.exe, and the
# self-extracting smart PATPRS-Setup.exe (first run: Install; next run: Repair / Uninstall).
param(
  [string]$Version = '3.10.1',
  [string]$PayloadZip = ''
)

$ErrorActionPreference = 'Stop'
$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $WinDir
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

# Helper wrapper generator for Repair / Uninstall EXEs
function Build-PsLauncherExe([string]$OutName, [string]$TargetScript, [string]$ExtraArgs) {
  $csTmp = Join-Path $env:TEMP ($OutName + '.cs')
  $cs = @"
// © 2026 HackerG · PATPRS v$Version · https://github.com/HackerG3121/PATPRS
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
            string installed = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PATPRS", "windows-app", "$TargetScript");
            if (File.Exists(installed)) script = installed;
        }
        if (!File.Exists(script)) {
            MessageBox.Show("Missing script: " + "$TargetScript", "PATPRS", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        Process.Start(new ProcessStartInfo {
            FileName = @"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe",
            Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\" $ExtraArgs",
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

Build-PsLauncherExe -OutName 'PATPRS-Repair.exe' -TargetScript 'install.ps1' -ExtraArgs '-Mode Repair'
Build-PsLauncherExe -OutName 'PATPRS-Uninstall.exe' -TargetScript 'uninstall.ps1' -ExtraArgs ''

# 2. Build payload zip if not provided (used inside self-extracting PATPRS-Setup.exe)
$tmpPayload = $null
if (-not $PayloadZip -or -not (Test-Path $PayloadZip)) {
  $tmpStage = Join-Path $env:TEMP ('patprs_sfx_stage_' + [Guid]::NewGuid().ToString('N'))
  $tmpPayload = Join-Path $env:TEMP ('patprs_sfx_payload_' + [Guid]::NewGuid().ToString('N') + '.zip')
  New-Item -ItemType Directory -Force -Path "$tmpStage\PATPRS-Windows\dev", "$tmpStage\PATPRS-Windows\web-app", "$tmpStage\PATPRS-Windows\windows-app" | Out-Null
  Copy-Item (Join-Path $RepoRoot 'dev\localServer.js') "$tmpStage\PATPRS-Windows\dev\" -Force
  Copy-Item -Recurse (Join-Path $RepoRoot 'web-app\web') "$tmpStage\PATPRS-Windows\web-app\web" -Force
  Get-ChildItem -Path $WinDir -File | Where-Object { $_.Name -ne 'PATPRS-Setup.exe' } | ForEach-Object {
    Copy-Item $_.FullName "$tmpStage\PATPRS-Windows\windows-app\" -Force
  }
  $ProgressPreference = 'SilentlyContinue'
  Compress-Archive -Path "$tmpStage\PATPRS-Windows" -DestinationPath $tmpPayload -Force
  Remove-Item -Recurse -Force $tmpStage
  $PayloadZip = $tmpPayload
}

# 3. Compile standalone self-extracting smart PATPRS-Setup.exe
#    - Extracts embedded payload zip to %TEMP%\PATPRS-Setup-<ver>
#    - Runs install.ps1 -Mode Auto:
#        * First time (not installed): shows Install / Setup screen
#        * Next time (already installed): shows Repair and Uninstall screen
$sfxCs = Join-Path $env:TEMP 'PATPRS-Setup-SFX.cs'
$csSetup = @"
// © 2026 HackerG · PATPRS v$Version · https://github.com/HackerG3121/PATPRS
using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

static class SetupEntry {
    [STAThread]
    static void Main() {
        try {
            string extractRoot = Path.Combine(Path.GetTempPath(), "PATPRS-Setup-$Version");
            string installScript = Path.Combine(extractRoot, "PATPRS-Windows", "windows-app", "install.ps1");

            using (Stream res = Assembly.GetExecutingAssembly().GetManifestResourceStream("PATPRS.zip")) {
                if (res != null) {
                    string tmpZip = Path.Combine(Path.GetTempPath(), "PATPRS-payload-" + Guid.NewGuid().ToString("N") + ".zip");
                    using (FileStream fs = File.Create(tmpZip)) { res.CopyTo(fs); }
                    if (Directory.Exists(extractRoot)) {
                        try { Directory.Delete(extractRoot, true); } catch { }
                    }
                    Directory.CreateDirectory(extractRoot);
                    ZipFile.ExtractToDirectory(tmpZip, extractRoot);
                    try { File.Delete(tmpZip); } catch { }
                }
            }

            if (!File.Exists(installScript)) {
                string localDir = AppDomain.CurrentDomain.BaseDirectory;
                string alt1 = Path.Combine(localDir, "install.ps1");
                string alt2 = Path.Combine(localDir, "windows-app", "install.ps1");
                if (File.Exists(alt1)) installScript = alt1;
                else if (File.Exists(alt2)) installScript = alt2;
            }

            if (!File.Exists(installScript)) {
                MessageBox.Show("Installer files could not be extracted.", "PATPRS Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            Process.Start(new ProcessStartInfo {
                FileName = @"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe",
                Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + installScript + "\" -Mode Auto",
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = Path.GetDirectoryName(installScript)
            });
        } catch (Exception ex) {
            MessageBox.Show("Setup failed: " + ex.Message, "PATPRS Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
"@
Set-Content -Path $sfxCs -Value $csSetup -Encoding UTF8
& $Csc /nologo /target:winexe /optimize+ /platform:anycpu `
  "/win32icon:$IconFile" `
  "/resource:$PayloadZip,PATPRS.zip" `
  "/out:$(Join-Path $WinDir 'PATPRS-Setup.exe')" `
  /r:System.dll /r:System.Windows.Forms.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll `
  "$sfxCs"
$rc = $LASTEXITCODE
Remove-Item -Force -ErrorAction SilentlyContinue $sfxCs
if ($tmpPayload -and (Test-Path $tmpPayload)) { Remove-Item -Force -ErrorAction SilentlyContinue $tmpPayload }
if ($rc -ne 0) { throw 'Failed building PATPRS-Setup.exe' }

Get-Item (Join-Path $WinDir 'PATPRS.exe'), (Join-Path $WinDir 'PATPRS-Setup.exe'), (Join-Path $WinDir 'PATPRS-Repair.exe'), (Join-Path $WinDir 'PATPRS-Uninstall.exe') |
  Select-Object Name, Length
