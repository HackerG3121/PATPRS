#!/usr/bin/env python3
# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
"""
Cross-platform Debian (.deb) + Portable (.tar.gz) builder for Ubuntu & Kali Linux.
Produces valid Unix `ar` `.deb` packages (Architecture: all) with pure Python stdlib —
works cleanly on Windows, Ubuntu, Kali Linux, and macOS without requiring dpkg-deb.
"""

from __future__ import annotations

import io
import os
import sys
import tarfile
import time
from pathlib import Path

VERSION = sys.argv[1] if len(sys.argv) > 1 else "3.12.0"
LINUX_DIR = Path(__file__).resolve().parent
REPO_ROOT = LINUX_DIR.parent
OUT_DIR = REPO_ROOT / "releases" / f"v{VERSION}" / "linux"
TEXT_EXTS = {".sh", ".js", ".html", ".css", ".json", ".svg", ".md", ".desktop", ".txt"}


def read_normalized(path: Path) -> bytes:
    data = path.read_bytes()
    if path.suffix.lower() in TEXT_EXTS or path.name in {"control", "postinst", "prerm", "postrm"}:
        data = data.replace(b"\r\n", b"\n").replace(b"\r", b"\n")
    return data


def add_bytes(tf: tarfile.TarFile, arcname: str, data: bytes, mode: int = 0o644) -> None:
    ti = tarfile.TarInfo(name=arcname)
    ti.size = len(data)
    ti.mode = mode
    ti.uid = 0
    ti.gid = 0
    ti.uname = "root"
    ti.gname = "root"
    ti.mtime = int(time.time())
    tf.addfile(ti, io.BytesIO(data))


def add_dir(tf: tarfile.TarFile, arcname: str, mode: int = 0o755) -> None:
    ti = tarfile.TarInfo(name=arcname)
    ti.type = tarfile.DIRTYPE
    ti.mode = mode
    ti.uid = 0
    ti.gid = 0
    ti.uname = "root"
    ti.gname = "root"
    ti.mtime = int(time.time())
    tf.addfile(ti)


def write_ar(out_path: Path, members: list[tuple[str, bytes]]) -> None:
    now = int(time.time())
    with out_path.open("wb") as f:
        f.write(b"!<arch>\n")
        for name, content in members:
            header = f"{name:<16}{now:<12}{0:<6}{0:<6}{0o100644:<8o}{len(content):<10}`\n".encode("ascii")
            assert len(header) == 60, f"Bad ar header length: {len(header)}"
            f.write(header)
            f.write(content)
            if len(content) % 2 == 1:
                f.write(b"\n")


def build_control_targz() -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", format=tarfile.GNU_FORMAT) as tf:
        control = (
            f"Package: patprs\n"
            f"Version: {VERSION}\n"
            f"Section: utils\n"
            f"Priority: optional\n"
            f"Architecture: all\n"
            f"Maintainer: HackerG <179386293+HackerG3121@users.noreply.github.com>\n"
            f"Depends: bash, python3\n"
            f"Recommends: zenity, xdg-utils\n"
            f"Suggests: chromium | google-chrome-stable | nodejs\n"
            f"Homepage: https://github.com/HackerG3121/PATPRS\n"
            f"Description: PATPRS - Personal Activity Tracking & Progress Reporting System\n"
            f" Self-hosted personal workspace for Ubuntu, Kali Linux & Debian derivatives.\n"
            f" Includes Google Drive, two-way Google Calendar, Gmail reports, adaptive\n"
            f" GitHub-style heatmap, offline local mode, and dedicated app-window launch.\n"
        ).encode("utf-8")

        postinst = (
            "#!/bin/sh\n"
            "set -e\n"
            "if command -v update-desktop-database >/dev/null 2>&1; then\n"
            "  update-desktop-database /usr/share/applications >/dev/null 2>&1 || true\n"
            "fi\n"
            "if command -v gtk-update-icon-cache >/dev/null 2>&1; then\n"
            "  gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true\n"
            "fi\n"
            "exit 0\n"
        ).encode("utf-8")

        prerm = (
            "#!/bin/sh\n"
            "set -e\n"
            "pkill -f '/opt/patprs/dev/localServer.js' >/dev/null 2>&1 || true\n"
            "exit 0\n"
        ).encode("utf-8")

        postrm = (
            "#!/bin/sh\n"
            "set -e\n"
            "if command -v update-desktop-database >/dev/null 2>&1; then\n"
            "  update-desktop-database /usr/share/applications >/dev/null 2>&1 || true\n"
            "fi\n"
            "if command -v gtk-update-icon-cache >/dev/null 2>&1; then\n"
            "  gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true\n"
            "fi\n"
            "exit 0\n"
        ).encode("utf-8")

        add_bytes(tf, "./control", control, 0o644)
        add_bytes(tf, "./postinst", postinst, 0o755)
        add_bytes(tf, "./prerm", prerm, 0o755)
        add_bytes(tf, "./postrm", postrm, 0o755)
    return buf.getvalue()


def build_data_targz() -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", format=tarfile.GNU_FORMAT) as tf:
        dirs = [
            "./opt",
            "./opt/patprs",
            "./opt/patprs/dev",
            "./opt/patprs/web-app",
            "./opt/patprs/web-app/web",
            "./opt/patprs/linux-app",
            "./usr",
            "./usr/bin",
            "./usr/share",
            "./usr/share/applications",
            "./usr/share/icons",
            "./usr/share/icons/hicolor",
            "./usr/share/icons/hicolor/128x128",
            "./usr/share/icons/hicolor/128x128/apps",
            "./usr/share/icons/hicolor/256x256",
            "./usr/share/icons/hicolor/256x256/apps",
            "./usr/share/icons/hicolor/512x512",
            "./usr/share/icons/hicolor/512x512/apps",
        ]
        for d in dirs:
            add_dir(tf, d)

        # Web app files
        web_root = REPO_ROOT / "web-app" / "web"
        seen_dirs: set[str] = set()
        for f in sorted(web_root.rglob("*")):
            rel = f.relative_to(web_root).as_posix()
            arc = f"./opt/patprs/web-app/web/{rel}"
            if f.is_dir():
                if arc not in seen_dirs:
                    seen_dirs.add(arc)
                    add_dir(tf, arc)
            else:
                parent_rel = f.parent.relative_to(web_root).as_posix()
                if parent_rel != ".":
                    parc = f"./opt/patprs/web-app/web/{parent_rel}"
                    if parc not in seen_dirs:
                        seen_dirs.add(parc)
                        add_dir(tf, parc)
                add_bytes(tf, arc, read_normalized(f), 0o644)

        # Local server
        add_bytes(tf, "./opt/patprs/dev/localServer.js", read_normalized(REPO_ROOT / "dev" / "localServer.js"), 0o644)

        # Launcher & desktop integration
        launcher_data = read_normalized(LINUX_DIR / "patprs-launcher.sh")
        add_bytes(tf, "./usr/bin/patprs", launcher_data, 0o755)
        add_bytes(tf, "./opt/patprs/linux-app/patprs-launcher.sh", launcher_data, 0o755)
        add_bytes(tf, "./opt/patprs/linux-app/uninstall.sh", read_normalized(LINUX_DIR / "uninstall.sh"), 0o755)
        add_bytes(tf, "./opt/patprs/linux-app/README.md", read_normalized(LINUX_DIR / "README.md"), 0o644)
        add_bytes(tf, "./usr/share/applications/patprs.desktop", read_normalized(LINUX_DIR / "patprs.desktop"), 0o644)

        # Icons
        icon_map = [
            (REPO_ROOT / "assets" / "patprs-logo-120x120.png", "./usr/share/icons/hicolor/128x128/apps/patprs.png"),
            (REPO_ROOT / "assets" / "patprs-logo-256x256.png", "./usr/share/icons/hicolor/256x256/apps/patprs.png"),
            (REPO_ROOT / "assets" / "patprs-logo-512x512.png", "./usr/share/icons/hicolor/512x512/apps/patprs.png"),
        ]
        for src, dst in icon_map:
            if src.exists():
                add_bytes(tf, dst, src.read_bytes(), 0o644)
    return buf.getvalue()


def build_portable_targz(out_path: Path) -> None:
    prefix = f"PATPRS-v{VERSION}-linux"
    with tarfile.open(out_path, mode="w:gz", format=tarfile.GNU_FORMAT) as tf:
        for base in [prefix, f"{prefix}/dev", f"{prefix}/web-app", f"{prefix}/web-app/web", f"{prefix}/linux-app", f"{prefix}/assets"]:
            add_dir(tf, base)

        web_root = REPO_ROOT / "web-app" / "web"
        seen_dirs: set[str] = set()
        for f in sorted(web_root.rglob("*")):
            rel = f.relative_to(web_root).as_posix()
            arc = f"{prefix}/web-app/web/{rel}"
            if f.is_dir():
                if arc not in seen_dirs:
                    seen_dirs.add(arc)
                    add_dir(tf, arc)
            else:
                parent_rel = f.parent.relative_to(web_root).as_posix()
                if parent_rel != ".":
                    parc = f"{prefix}/web-app/web/{parent_rel}"
                    if parc not in seen_dirs:
                        seen_dirs.add(parc)
                        add_dir(tf, parc)
                add_bytes(tf, arc, read_normalized(f), 0o644)

        add_bytes(tf, f"{prefix}/dev/localServer.js", read_normalized(REPO_ROOT / "dev" / "localServer.js"), 0o644)
        for name, mode in [
            ("patprs-launcher.sh", 0o755),
            ("install.sh", 0o755),
            ("uninstall.sh", 0o755),
            ("patprs.desktop", 0o644),
            ("README.md", 0o644),
        ]:
            add_bytes(tf, f"{prefix}/linux-app/{name}", read_normalized(LINUX_DIR / name), mode)

        for img in ["patprs-logo-120x120.png", "patprs-logo-256x256.png", "patprs-logo-512x512.png"]:
            p = REPO_ROOT / "assets" / img
            if p.exists():
                add_bytes(tf, f"{prefix}/assets/{img}", p.read_bytes(), 0o644)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    deb_path = OUT_DIR / f"PATPRS-v{VERSION}-linux-all.deb"
    tar_path = OUT_DIR / f"PATPRS-v{VERSION}-linux.tar.gz"

    control_tgz = build_control_targz()
    data_tgz = build_data_targz()
    write_ar(deb_path, [
        ("debian-binary", b"2.0\n"),
        ("control.tar.gz", control_tgz),
        ("data.tar.gz", data_tgz),
    ])
    build_portable_targz(tar_path)

    print(f"BUILT: {deb_path} ({deb_path.stat().st_size} bytes)")
    print(f"BUILT: {tar_path} ({tar_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
