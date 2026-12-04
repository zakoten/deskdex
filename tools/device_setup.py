"""Set up an Android phone as an always-on desk screen, over adb (USB debugging on).

Usage:
  python tools/device_setup.py                      install DeskDex.apk and change the display settings below
  python tools/device_setup.py --landscape          also lock the phone's rotation to landscape (some ROMs undo it
                                                    on reboot: DeskDex's own Settings > Screen always holds)
  python tools/device_setup.py --no-lock            remove the lock screen (only if there is no PIN)
  python tools/device_setup.py --debloat device/eos-debloat.txt
                                                    uninstall for user 0 (the main user) the apps listed in the file;
                                                    they stay on the system and --restore brings them back
  python tools/device_setup.py --restore foundation.e.camera ...
                                                    bring back apps removed with --debloat

Display settings changed on every run (except with --restore): screen always on while charging,
off after 30 minutes on battery, automatic brightness, system animations at half length.

Works with any Android 7+ phone, stock ROM included. To use DeskDex as the Home screen, press Home
after installing and pick DeskDex as the default; otherwise use the phone's "App pinning" /
"Screen pinning" feature.
"""
import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = re.compile(r"^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$")   # adb shell runs a command line: names only


def package(name):
    if not PACKAGE.match(name):
        sys.exit(f"Not a package name: {name!r}")
    return name


def adb(*args, check=True):
    r = subprocess.run(["adb", *args], capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    if check and r.returncode:
        sys.exit(f"adb {' '.join(args)}: {out}")
    return out


def main():
    p = argparse.ArgumentParser(description="Set up an Android phone for DeskDex.")
    p.add_argument("--landscape", action="store_true", help="lock rotation to landscape")
    p.add_argument("--no-lock", action="store_true", help="turn off the lock screen (only without a PIN)")
    p.add_argument("--debloat", metavar="FILE", help="file listing the packages to uninstall for user 0")
    p.add_argument("--restore", nargs="+", metavar="PACKAGE", help="bring back apps removed with --debloat")
    p.add_argument("--skip-install", action="store_true", help="do not install DeskDex.apk")
    a = p.parse_args()

    if not shutil.which("adb"):
        sys.exit("adb not found: install the Android platform-tools and add them to the PATH.")
    devices = [l for l in adb("devices").splitlines()[1:] if l.strip().endswith("device")]
    if len(devices) != 1:
        sys.exit("Connect exactly one phone with USB debugging on and authorise this computer.")

    if a.restore:
        for pkg in map(package, a.restore):
            print(f"{pkg:45} {adb('shell', 'cmd', 'package', 'install-existing', '--user', '0', pkg, check=False)}")
        return

    if not a.skip_install:
        apk = ROOT / "DeskDex.apk"
        if not apk.exists():
            sys.exit("DeskDex.apk is missing: run  python tools/build_apk.py  first")
        print("Installing DeskDex:", adb("install", "-r", str(apk)))

    if a.debloat:
        for line in Path(a.debloat).read_text(encoding="utf-8").splitlines():
            pkg = line.split("#")[0].strip()
            if pkg:
                package(pkg)
                print(f"{pkg:45} {adb('shell', 'pm', 'uninstall', '--user', '0', pkg, check=False)}")

    # Screen always on while charging (AC + USB + wireless = 7); off charge it turns off after 30 minutes.
    adb("shell", "settings", "put", "global", "stay_on_while_plugged_in", "7")
    adb("shell", "settings", "put", "system", "screen_off_timeout", "1800000")
    adb("shell", "settings", "put", "system", "screen_brightness_mode", "1")
    # Faster system animations.
    for k in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
        adb("shell", "settings", "put", "global", k, "0.5")

    if a.landscape:
        adb("shell", "settings", "put", "system", "accelerometer_rotation", "0")
        adb("shell", "settings", "put", "system", "user_rotation", "1")
        # Older versions forced every app to the user rotation; that would override DeskDex's own setting.
        adb("shell", "cmd", "window", "fixed-to-user-rotation", "default", check=False)
        print("Rotation locked to landscape. To keep DeskDex in landscape even after a reboot, "
              "choose Settings > Screen > Landscape in the app.")
    if a.no_lock:
        print("Lock screen:", adb("shell", "locksettings", "set-disabled", "true", check=False) or "disabled")

    adb("shell", "am", "start", "-n", "app.deskdex/.MainActivity", check=False)
    print("Done. DeskDex is open on the phone.")


if __name__ == "__main__":
    main()
