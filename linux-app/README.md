<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Linux Desktop App (Ubuntu & Kali Linux, `v3.15.0`)

*Built by **HackerG***

Universal Debian package (**`Architecture: all`**) + portable tarball supporting **Ubuntu**, **Kali Linux**, **Debian**, **Pop!_OS**, **Linux Mint**, and **Parrot OS** (`amd64` & `arm64`).

## Option 1: Install `.deb` Package (Recommended for Ubuntu & Kali)
```bash
sudo apt install ./PATPRS-v3.15.0-linux-all.deb
```
*(Or: `sudo dpkg -i PATPRS-v3.15.0-linux-all.deb`)*

Launch **PATPRS** from the **Ubuntu Activities / Kali Applications** menu — or type `patprs` in terminal.

### Uninstall `.deb`
```bash
sudo apt remove patprs
# Optional: also delete saved mode & local server logs
rm -rf ~/.config/patprs
```

---

## Option 2: Portable `.tar.gz` (No Root / Any Linux Distro)
```bash
tar -xzf PATPRS-v3.15.0-linux.tar.gz
cd PATPRS-v3.15.0-linux
bash linux-app/install.sh
```
Remove anytime with:
```bash
bash linux-app/uninstall.sh          # or add --purge to remove ~/.config/patprs
```

---

## Features & Commands
- **First-run-only mode choice:** Asks once (**Sign in with Google** or **Use Local Data**) via `zenity` / `kdialog` / Tkinter / terminal, saved in `~/.config/patprs/config.json`. Every next launch opens straight into your chosen workspace.
- **Zero extra dependencies:** Local offline server automatically uses **Node.js** if installed, or built-in **Python 3** (`127.0.0.1:3100`).
- **Dedicated app window:** Uses **Chromium / Google Chrome / Brave / Edge** `--app` mode when available (falls back cleanly to `xdg-open`).
- **All-in-one Google Sign-In:** Connects **Drive**, **two-way Calendar** (excluding Birthdays & Holidays), and **Gmail Send** in a single prompt.
- **CLI shortcuts:**
  ```bash
  patprs            # Open your saved workspace
  patprs --switch   # Switch between Google and Local Data mode
  patprs --google   # Switch & open Google mode
  patprs --local    # Switch & open Local Data mode
  patprs --stop     # Stop the local background server
  ```
- **Rebuild locally on any OS:** `python3 linux-app/build-deb.py 3.15.0`
