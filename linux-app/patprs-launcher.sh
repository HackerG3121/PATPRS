#!/usr/bin/env bash
# © 2026 HackerG · PATPRS v3.11.0 · https://github.com/HackerG3121/PATPRS
# PATPRS — Linux Desktop Launcher for Ubuntu, Kali Linux & Debian derivatives
# - First run only: asks "Sign in with Google" or "Use Local Data" (~/.config/patprs/config.json)
# - Every next run: opens straight into your chosen workspace (no repeat start page)
# - Switch anytime: patprs --switch  (or right-click the PATPRS app icon -> Switch Mode)

set -euo pipefail

APP_VERSION="3.11.0"
APP_HOME="${PATPRS_HOME:-/opt/patprs}"
if [[ ! -d "$APP_HOME/web-app/web" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  APP_HOME="$(cd "$SCRIPT_DIR/.." && pwd)"
fi

WEB_DIR="$APP_HOME/web-app/web"
LOCAL_SERVER_JS="$APP_HOME/dev/localServer.js"
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/patprs"
CONFIG_FILE="$CONFIG_DIR/config.json"
PID_FILE="$CONFIG_DIR/server.pid"
LOG_FILE="$CONFIG_DIR/server.log"
GOOGLE_URL="https://hackerg3121.github.io/PATPRS/"
LOCAL_PORT="${PATPRS_PORT:-3100}"
LOCAL_URL="http://127.0.0.1:${LOCAL_PORT}/"

mkdir -p "$CONFIG_DIR"

read_mode() {
  if [[ -f "$CONFIG_FILE" ]] && command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
try:
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        m = json.load(f).get("mode", "")
        if m in ("google", "local"):
            print(m)
except Exception:
    pass
' "$CONFIG_FILE"
  elif [[ -f "$CONFIG_FILE" ]]; then
    grep -oE '"mode"[[:space:]]*:[[:space:]]*"(google|local)"' "$CONFIG_FILE" | head -n1 | sed -E 's/.*"(google|local)"/\1/' || true
  fi
}

save_mode() {
  local mode="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import datetime, json, sys
path, mode = sys.argv[1], sys.argv[2]
with open(path, "w", encoding="utf-8") as f:
    json.dump({"mode": mode, "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}, f, indent=2)
' "$CONFIG_FILE" "$mode"
  else
    printf '{"mode":"%s"}\n' "$mode" > "$CONFIG_FILE"
  fi
}

choose_mode() {
  local choice=""

  # 1. GTK dialog (default on Ubuntu GNOME & Kali XFCE when zenity is installed)
  if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]] && command -v zenity >/dev/null 2>&1; then
    choice="$(zenity --list \
      --title="PATPRS ${APP_VERSION} — First-Time Setup" \
      --text="Choose once how you want to store your data.\nYou can switch anytime using: patprs --switch" \
      --radiolist \
      --width=460 --height=240 \
      --column="" --column="Mode" --column="Description" \
      TRUE "google" "Sign in with Google (Drive, Calendar & Gmail sync)" \
      FALSE "local" "Use Local Data (this device only, offline)" \
      --print-column=2 2>/dev/null || true)"
  # 2. KDE dialog (Kali/Kubuntu KDE)
  elif [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]] && command -v kdialog >/dev/null 2>&1; then
    choice="$(kdialog --title "PATPRS ${APP_VERSION} — First-Time Setup" \
      --radiolist "Choose once how you want to store your data:" \
      google "Sign in with Google (Drive, Calendar & Gmail sync)" on \
      local "Use Local Data (this device only, offline)" off 2>/dev/null || true)"
  # 3. Python Tkinter fallback
  elif [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]] && command -v python3 >/dev/null 2>&1 && python3 -c "import tkinter" >/dev/null 2>&1; then
    choice="$(python3 -c '
import tkinter as tk
res = {"val": ""}
root = tk.Tk()
root.title("PATPRS — First-Time Setup")
root.configure(bg="#090d14")
root.resizable(False, False)
root.geometry("420x250")
tk.Label(root, text="PATPRS", font=("Monospace", 20, "bold"), fg="#f1f5f9", bg="#090d14").pack(pady=(22, 4))
tk.Label(root, text="Choose once how you want to store your data.\nSwitch anytime via: patprs --switch", fg="#94a3b8", bg="#090d14").pack(pady=(0, 16))
def pick(v):
    res["val"] = v
    root.destroy()
tk.Button(root, text="Sign in with Google", width=30, height=2, bg="#ffffff", fg="#0f172a", bd=0, command=lambda: pick("google")).pack(pady=5)
tk.Button(root, text="Use Local Data", width=30, height=2, bg="#10b981", fg="#052e16", bd=0, command=lambda: pick("local")).pack(pady=5)
root.mainloop()
print(res["val"])
' 2>/dev/null || true)"
  # 4. Headless / terminal fallback
  elif [[ -t 0 ]]; then
    echo "PATPRS v${APP_VERSION} — First-Time Setup"
    echo "  1) Sign in with Google (Drive, Calendar & Gmail sync)"
    echo "  2) Use Local Data (this device only, offline)"
    read -r -p "Choose [1/2]: " ans
    case "$ans" in
      1) choice="google" ;;
      2) choice="local" ;;
      *) choice="" ;;
    esac
  else
    # Non-interactive fallback: default cleanly to google
    choice="google"
  fi

  if [[ "$choice" == "google" || "$choice" == "local" ]]; then
    save_mode "$choice"
    echo "$choice"
  fi
}

port_open() {
  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import socket, sys
s = socket.socket()
s.settimeout(0.3)
try:
    s.connect(("127.0.0.1", int(sys.argv[1])))
    sys.exit(0)
except Exception:
    sys.exit(1)
finally:
    s.close()
' "$LOCAL_PORT"
  else
    return 1
  fi
}

start_local_server() {
  if port_open; then
    return 0
  fi
  if command -v node >/dev/null 2>&1 && [[ -f "$LOCAL_SERVER_JS" ]]; then
    PORT="$LOCAL_PORT" nohup node "$LOCAL_SERVER_JS" >"$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
  elif command -v python3 >/dev/null 2>&1; then
    nohup python3 -m http.server "$LOCAL_PORT" --bind 127.0.0.1 --directory "$WEB_DIR" >"$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
  else
    echo "Error: Neither node nor python3 is available to run the local PATPRS server." >&2
    exit 1
  fi

  for _ in $(seq 1 20); do
    if port_open; then return 0; fi
    sleep 0.15
  done
}

find_app_browser() {
  for bin in chromium chromium-browser google-chrome google-chrome-stable brave-browser microsoft-edge; do
    if command -v "$bin" >/dev/null 2>&1; then
      echo "$bin"
      return 0
    fi
  done
  return 1
}

open_window() {
  local url="$1"
  local browser=""
  if browser="$(find_app_browser)"; then
    nohup "$browser" --app="$url" --window-size=1280,820 --class=PATPRS >/dev/null 2>&1 &
  elif command -v xdg-open >/dev/null 2>&1; then
    nohup xdg-open "$url" >/dev/null 2>&1 &
  else
    echo "Open PATPRS in your browser: $url"
  fi
}

show_help() {
  cat <<EOF
PATPRS v${APP_VERSION} — Personal Activity Tracker (Built by HackerG)

Usage:
  patprs               Open PATPRS (asks mode only on first launch)
  patprs --switch      Choose between Google Account and Local Data mode
  patprs --google      Save & open Google mode (Drive, Calendar & Gmail sync)
  patprs --local       Save & open Local Data mode (offline, this device only)
  patprs --stop        Stop local background server (if running)
  patprs --version     Show PATPRS version
  patprs --help        Show this help
EOF
}

MODE=""
FORCE_CHOOSE=0

case "${1:-}" in
  --help|-h)
    show_help
    exit 0
    ;;
  --version|-v)
    echo "PATPRS v${APP_VERSION} (HackerG)"
    exit 0
    ;;
  --switch|--choose)
    FORCE_CHOOSE=1
    ;;
  --google)
    save_mode "google"
    MODE="google"
    ;;
  --local)
    save_mode "local"
    MODE="local"
    ;;
  --stop)
    if [[ -f "$PID_FILE" ]]; then
      kill "$(cat "$PID_FILE")" 2>/dev/null || true
      rm -f "$PID_FILE"
      echo "Stopped PATPRS local server."
    else
      echo "PATPRS local server is not running."
    fi
    exit 0
    ;;
  "")
    ;;
  *)
    echo "Unknown option: $1" >&2
    show_help >&2
    exit 1
    ;;
esac

if [[ -z "$MODE" ]]; then
  if [[ "$FORCE_CHOOSE" -eq 1 ]]; then
    MODE="$(choose_mode)"
  else
    MODE="$(read_mode)"
    if [[ -z "$MODE" ]]; then
      MODE="$(choose_mode)"
    fi
  fi
fi

if [[ -z "$MODE" ]]; then
  exit 0
fi

if [[ "$MODE" == "local" ]]; then
  start_local_server
  open_window "$LOCAL_URL"
else
  open_window "$GOOGLE_URL"
fi
