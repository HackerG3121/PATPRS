using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace PatprsDesktop
{
    static class Program
    {
        private static Mutex _singleInstance;

        [STAThread]
        static void Main()
        {
            bool createdNew;
            _singleInstance = new Mutex(true, "PATPRS_v3_Windows_App", out createdNew);
            if (!createdNew)
            {
                MessageBox.Show("PATPRS is already running in your system tray.", "PATPRS",
                    MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }

    public class MainForm : Form
    {
        private const string CLOUD_URL =
            "https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ%2Fexec";
        private const int LOCAL_PORT = 3100;

        private readonly string _baseDir;
        private readonly string _webDir;
        private readonly string _monitorDir;
        private readonly string _monitorScript;

        private Process _monitorProcess;
        private HttpListener _listener;
        private Thread _serverThread;
        private volatile bool _serverRunning;
        private bool _forceExit;

        private NotifyIcon _trayIcon;
        private Label _statusLabel;
        private Button _monitorBtn;
        private ToolStripMenuItem _trayMonitorItem;

        private static readonly Color BgCanvas = Color.FromArgb(9, 13, 20);
        private static readonly Color BgCard = Color.FromArgb(15, 22, 35);
        private static readonly Color BgButton = Color.FromArgb(22, 32, 50);
        private static readonly Color BorderSubtle = Color.FromArgb(42, 56, 78);
        private static readonly Color AccentGreen = Color.FromArgb(16, 185, 129);
        private static readonly Color AccentCyan = Color.FromArgb(6, 182, 212);
        private static readonly Color TextPrimary = Color.FromArgb(241, 245, 249);
        private static readonly Color TextSecondary = Color.FromArgb(148, 163, 184);

        public MainForm()
        {
            _baseDir = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."));
            _webDir = Path.Combine(_baseDir, "web-app", "web");
            _monitorDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "desktop-monitor");
            _monitorScript = Path.Combine(_monitorDir, "monitor.ps1");

            InitializeUi();
            InitializeTray();
            UpdateMonitorUi();
        }

        private void InitializeUi()
        {
            Text = "PATPRS";
            Size = new Size(440, 510);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = BgCanvas;
            ForeColor = TextPrimary;
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch { }

            var card = new Panel
            {
                BackColor = BgCard,
                Location = new Point(24, 22),
                Size = new Size(376, 424),
                Padding = new Padding(24)
            };
            card.Paint += (s, e) =>
            {
                using (var pen = new Pen(BorderSubtle, 1))
                    e.Graphics.DrawRectangle(pen, 0, 0, card.Width - 1, card.Height - 1);
            };
            Controls.Add(card);

            var logoBox = new PictureBox
            {
                Size = new Size(64, 64),
                Location = new Point((card.Width - 64) / 2, 24),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.Transparent
            };
            try
            {
                if (Icon != null) logoBox.Image = new Bitmap(Icon.ToBitmap(), new Size(64, 64));
            }
            catch { }
            card.Controls.Add(logoBox);

            var title = new Label
            {
                Text = "PATPRS",
                Font = new Font("Consolas", 20f, FontStyle.Bold),
                ForeColor = TextPrimary,
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(20, 98),
                Size = new Size(336, 34)
            };
            card.Controls.Add(title);

            var subtitle = new Label
            {
                Text = "Personal Activity Tracker for Windows\nSynced privately to your own Google account.",
                Font = new Font("Segoe UI", 9.2f, FontStyle.Regular),
                ForeColor = TextSecondary,
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(20, 134),
                Size = new Size(336, 40)
            };
            card.Controls.Add(subtitle);

            var googleBtn = MakeButton("Sign in with Google", Color.White, Color.FromArgb(15, 23, 42), 192, 46, true);
            googleBtn.Click += (s, e) => OpenAppWindow(CLOUD_URL);
            card.Controls.Add(googleBtn);

            var offlineBtn = MakeButton("Open Offline Workspace", AccentGreen, Color.FromArgb(5, 46, 22), 248, 44, true);
            offlineBtn.Click += (s, e) => OpenOfflineWorkspace();
            card.Controls.Add(offlineBtn);

            var sep = new Label
            {
                BackColor = BorderSubtle,
                Location = new Point(28, 308),
                Size = new Size(320, 1)
            };
            card.Controls.Add(sep);

            _monitorBtn = MakeButton("Start Desktop Monitor", BgButton, TextPrimary, 322, 40, false);
            _monitorBtn.FlatAppearance.BorderColor = AccentCyan;
            _monitorBtn.FlatAppearance.BorderSize = 1;
            _monitorBtn.Click += (s, e) => ToggleDesktopMonitor();
            card.Controls.Add(_monitorBtn);

            _statusLabel = new Label
            {
                Text = "Desktop Monitor: Stopped",
                Font = new Font("Consolas", 8.5f, FontStyle.Regular),
                ForeColor = TextSecondary,
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(20, 368),
                Size = new Size(336, 20)
            };
            card.Controls.Add(_statusLabel);

            var folderLink = new LinkLabel
            {
                Text = "Open Desktop Monitor folder",
                LinkColor = AccentCyan,
                ActiveLinkColor = AccentGreen,
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(20, 392),
                Size = new Size(336, 20)
            };
            folderLink.LinkClicked += (s, e) => OpenMonitorFolder();
            card.Controls.Add(folderLink);
        }

        private Button MakeButton(string text, Color bg, Color fg, int top, int height, bool bold)
        {
            var btn = new Button
            {
                Text = text,
                BackColor = bg,
                ForeColor = fg,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 10f, bold ? FontStyle.Bold : FontStyle.Regular),
                Location = new Point(28, top),
                Size = new Size(320, height),
                Cursor = Cursors.Hand
            };
            btn.FlatAppearance.BorderSize = 0;
            return btn;
        }

        private void InitializeTray()
        {
            var menu = new ContextMenuStrip();
            menu.Items.Add("Show Launcher", null, (s, e) => RestoreFromTray());
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Sign in with Google", null, (s, e) => OpenAppWindow(CLOUD_URL));
            menu.Items.Add("Open Offline Workspace", null, (s, e) => OpenOfflineWorkspace());
            menu.Items.Add(new ToolStripSeparator());
            _trayMonitorItem = new ToolStripMenuItem("Start Desktop Monitor", null, (s, e) => ToggleDesktopMonitor());
            menu.Items.Add(_trayMonitorItem);
            menu.Items.Add("Open Monitor Folder", null, (s, e) => OpenMonitorFolder());
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Exit PATPRS", null, (s, e) =>
            {
                _forceExit = true;
                Close();
            });

            _trayIcon = new NotifyIcon
            {
                Text = "PATPRS — Personal Activity Tracker",
                Icon = Icon ?? SystemIcons.Application,
                ContextMenuStrip = menu,
                Visible = true
            };
            _trayIcon.DoubleClick += (s, e) => RestoreFromTray();
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private string FindBrowserExe()
        {
            string[] candidates = new[]
            {
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
            };
            foreach (var c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private void OpenAppWindow(string url)
        {
            string browser = FindBrowserExe();
            try
            {
                if (!string.IsNullOrEmpty(browser))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = browser,
                        Arguments = "--app=\"" + url + "\" --window-size=1280,820",
                        UseShellExecute = true
                    });
                }
                else
                {
                    Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not open PATPRS window: " + ex.Message, "PATPRS",
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void OpenOfflineWorkspace()
        {
            if (!Directory.Exists(_webDir))
            {
                MessageBox.Show("Web assets folder not found:\n" + _webDir, "PATPRS",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }
            EnsureLocalServer();
            OpenAppWindow("http://localhost:" + LOCAL_PORT + "/");
        }

        private void EnsureLocalServer()
        {
            if (_serverRunning) return;
            try
            {
                _listener = new HttpListener();
                _listener.Prefixes.Add("http://127.0.0.1:" + LOCAL_PORT + "/");
                _listener.Prefixes.Add("http://localhost:" + LOCAL_PORT + "/");
                _listener.Start();
                _serverRunning = true;
                _serverThread = new Thread(ServerLoop) { IsBackground = true };
                _serverThread.Start();
            }
            catch
            {
                // Port 3100 is already served (e.g., localServer.js running) — reuse it cleanly.
                _listener = null;
                _serverRunning = false;
            }
        }

        private void ServerLoop()
        {
            var mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                { ".html", "text/html; charset=utf-8" },
                { ".js", "application/javascript; charset=utf-8" },
                { ".css", "text/css; charset=utf-8" },
                { ".json", "application/json; charset=utf-8" },
                { ".svg", "image/svg+xml" },
                { ".png", "image/png" },
                { ".ico", "image/x-icon" }
            };

            while (_serverRunning && _listener != null)
            {
                try
                {
                    var ctx = _listener.GetContext();
                    string reqPath = ctx.Request.Url.AbsolutePath;

                    if (reqPath.Equals("/api/desktop-sessions", StringComparison.OrdinalIgnoreCase))
                    {
                        string deskFile = Path.Combine(_monitorDir, "sessions.json");
                        byte[] payload = File.Exists(deskFile)
                            ? File.ReadAllBytes(deskFile)
                            : Encoding.UTF8.GetBytes("{\"active\":null,\"sessions\":[]}");
                        ctx.Response.ContentType = "application/json; charset=utf-8";
                        ctx.Response.ContentLength64 = payload.Length;
                        ctx.Response.OutputStream.Write(payload, 0, payload.Length);
                        ctx.Response.Close();
                        continue;
                    }

                    string rel = reqPath == "/" ? "index.html" : reqPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                    string full = Path.GetFullPath(Path.Combine(_webDir, rel));
                    if (!full.StartsWith(_webDir, StringComparison.OrdinalIgnoreCase))
                    {
                        ctx.Response.StatusCode = 403;
                        ctx.Response.Close();
                        continue;
                    }
                    if (!File.Exists(full)) full = Path.Combine(_webDir, "index.html");

                    string ext = Path.GetExtension(full);
                    string ct;
                    ctx.Response.ContentType = mime.TryGetValue(ext, out ct) ? ct : "application/octet-stream";
                    byte[] data = File.ReadAllBytes(full);
                    ctx.Response.ContentLength64 = data.Length;
                    ctx.Response.OutputStream.Write(data, 0, data.Length);
                    ctx.Response.Close();
                }
                catch
                {
                    if (!_serverRunning) break;
                }
            }
        }

        private void ToggleDesktopMonitor()
        {
            if (_monitorProcess != null && !_monitorProcess.HasExited)
            {
                try { _monitorProcess.Kill(); } catch { }
                _monitorProcess = null;
                UpdateMonitorUi();
                return;
            }
            if (!File.Exists(_monitorScript))
            {
                MessageBox.Show("Desktop Monitor script not found:\n" + _monitorScript, "PATPRS",
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            try
            {
                _monitorProcess = Process.Start(new ProcessStartInfo
                {
                    FileName = "powershell.exe",
                    Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + _monitorScript + "\"",
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WorkingDirectory = _monitorDir
                });
            }
            catch (Exception ex)
            {
                MessageBox.Show("Failed to start Desktop Monitor: " + ex.Message, "PATPRS",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            UpdateMonitorUi();
        }

        private void UpdateMonitorUi()
        {
            bool running = _monitorProcess != null && !_monitorProcess.HasExited;
            _statusLabel.Text = running ? "Desktop Monitor: Active (saving locally)" : "Desktop Monitor: Stopped";
            _statusLabel.ForeColor = running ? AccentGreen : TextSecondary;
            _monitorBtn.Text = running ? "Stop Desktop Monitor" : "Start Desktop Monitor";
            if (_trayMonitorItem != null)
                _trayMonitorItem.Text = running ? "Stop Desktop Monitor" : "Start Desktop Monitor";
        }

        private void OpenMonitorFolder()
        {
            if (Directory.Exists(_monitorDir))
            {
                Process.Start(new ProcessStartInfo { FileName = _monitorDir, UseShellExecute = true });
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!_forceExit && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                if (_trayIcon != null)
                    _trayIcon.ShowBalloonTip(1800, "PATPRS", "Still running in your system tray.", ToolTipIcon.Info);
                return;
            }

            _serverRunning = false;
            try { if (_listener != null) _listener.Stop(); } catch { }
            try { if (_monitorProcess != null && !_monitorProcess.HasExited) _monitorProcess.Kill(); } catch { }
            if (_trayIcon != null) { _trayIcon.Visible = false; _trayIcon.Dispose(); }
            base.OnFormClosing(e);
        }
    }
}
