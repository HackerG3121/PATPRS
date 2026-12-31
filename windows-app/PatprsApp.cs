/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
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
        private const string CLOUD_URL = "https://hackerg3121.github.io/PATPRS/";
        private const int LOCAL_PORT = 3100;

        private readonly string _baseDir;
        private readonly string _webDir;

        private HttpListener _listener;
        private Thread _serverThread;
        private volatile bool _serverRunning;
        private bool _forceExit;

        private NotifyIcon _trayIcon;

        private static readonly Color BgCanvas = Color.FromArgb(9, 13, 20);
        private static readonly Color BgCard = Color.FromArgb(15, 22, 35);
        private static readonly Color BorderSubtle = Color.FromArgb(42, 56, 78);
        private static readonly Color AccentGreen = Color.FromArgb(16, 185, 129);
        private static readonly Color TextPrimary = Color.FromArgb(241, 245, 249);
        private static readonly Color TextSecondary = Color.FromArgb(148, 163, 184);

        public MainForm()
        {
            _baseDir = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."));
            _webDir = Path.Combine(_baseDir, "web-app", "web");

            InitializeUi();
            InitializeTray();
        }

        private void InitializeUi()
        {
            Text = "PATPRS";
            Size = new Size(440, 405);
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
                Size = new Size(376, 320),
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

            var mark = new Label
            {
                Text = "PATPRS v3.10.1 · Built by HackerG",
                Font = new Font("Consolas", 8f, FontStyle.Regular),
                ForeColor = TextSecondary,
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(20, 296),
                Size = new Size(336, 18)
            };
            card.Controls.Add(mark);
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
            if (_trayIcon != null) { _trayIcon.Visible = false; _trayIcon.Dispose(); }
            base.OnFormClosing(e);
        }
    }
}
