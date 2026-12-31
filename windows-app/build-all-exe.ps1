# © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS
# Compiles the SINGLE all-in-one self-extracting PATPRS-Setup.exe (Python Setup style).
# Handles Install, Modify, Repair, and Uninstall inside ONE single executable.
param(
  [string]$Version = '3.15.0',
  [string]$PayloadZip = ''
)

$ErrorActionPreference = 'Stop'
$WinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $WinDir
$IconFile = Join-Path $WinDir 'patprs.ico'
$LogoFile = Join-Path $WinDir 'patprs-logo.png'
$Csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $Csc)) { throw "csc.exe not found at $Csc" }
if (-not (Test-Path $IconFile)) { & (Join-Path $WinDir 'generate-icon.ps1') -OutPath $IconFile }
if (-not (Test-Path $LogoFile)) {
  $srcLogo = Join-Path $RepoRoot 'assets\patprs-logo-256x256.png'
  if (Test-Path $srcLogo) { Copy-Item -Force $srcLogo $LogoFile }
}

# Clean up any legacy multi-EXE outputs so only PATPRS-Setup.exe exists
foreach ($oldExe in @('PATPRS.exe', 'PATPRS-Repair.exe', 'PATPRS-Uninstall.exe')) {
  $p = Join-Path $WinDir $oldExe
  if (Test-Path $p) { Remove-Item -Force $p -ErrorAction SilentlyContinue }
}

# Build payload zip (no .exe files inside — pure web app + server + launcher + wizard scripts)
$tmpPayload = $null
if (-not $PayloadZip -or -not (Test-Path $PayloadZip)) {
  $tmpStage = Join-Path $env:TEMP ('patprs_sfx_stage_' + [Guid]::NewGuid().ToString('N'))
  $tmpPayload = Join-Path $env:TEMP ('patprs_sfx_payload_' + [Guid]::NewGuid().ToString('N') + '.zip')
  New-Item -ItemType Directory -Force -Path "$tmpStage\PATPRS-Windows\dev", "$tmpStage\PATPRS-Windows\web-app", "$tmpStage\PATPRS-Windows\windows-app" | Out-Null
  Copy-Item (Join-Path $RepoRoot 'dev\localServer.js') "$tmpStage\PATPRS-Windows\dev\" -Force
  Copy-Item -Recurse (Join-Path $RepoRoot 'web-app\web') "$tmpStage\PATPRS-Windows\web-app\web" -Force
  Get-ChildItem -Path $WinDir -File | Where-Object {
    $_.Extension -ne '.exe' -and $_.Extension -ne '.cs'
  } | ForEach-Object {
    Copy-Item $_.FullName "$tmpStage\PATPRS-Windows\windows-app\" -Force
  }
  $ProgressPreference = 'SilentlyContinue'
  Compress-Archive -Path "$tmpStage\PATPRS-Windows" -DestinationPath $tmpPayload -Force
  Remove-Item -Recurse -Force $tmpStage
  $PayloadZip = $tmpPayload
}

# Compile standalone single-file PATPRS-Setup.exe
# - No args: Auto (1st run -> Install / Customize; next run -> Modify / Repair / Uninstall)
# - Optional CLI args: /install, /modify, /repair, /uninstall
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
    static void Main(string[] args) {
        try {
            string mode = "Auto";
            if (args != null && args.Length > 0) {
                string a = (args[0] ?? "").Trim().ToLowerInvariant().TrimStart('/', '-');
                if (a == "install") mode = "Install";
                else if (a == "modify") mode = "Modify";
                else if (a == "repair") mode = "Repair";
                else if (a == "uninstall") mode = "Uninstall";
            }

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
                Arguments = "-STA -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + installScript + "\" -Mode " + mode,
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

Get-Item (Join-Path $WinDir 'PATPRS-Setup.exe') | Select-Object Name, Length
