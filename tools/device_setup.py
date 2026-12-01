"""Prepara un telefono Android come schermo fisso da scrivania, via adb (debug USB attivo).

Uso:
  python tools/device_setup.py                      installa DeskDex.apk e tiene lo schermo acceso in carica
  python tools/device_setup.py --landscape          blocca anche la rotazione in orizzontale
  python tools/device_setup.py --no-lock            toglie il blocco schermo (solo se non c'è un PIN)
  python tools/device_setup.py --debloat device/eos-debloat.txt
                                                    rimuove per l'utente le app elencate nel file (reversibile)
  python tools/device_setup.py --restore foundation.e.camera ...
                                                    rimette app rimosse con --debloat

Funziona con qualsiasi telefono Android 7+, anche con la ROM originale. Per usare DeskDex come
schermata Home, dopo l'installazione premi Home e scegli DeskDex come predefinita; in alternativa
usa la funzione "Blocca app" / "Fissa schermata" del telefono.
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def adb(*args, check=True):
    r = subprocess.run(["adb", *args], capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    if check and r.returncode:
        sys.exit(f"adb {' '.join(args)}: {out}")
    return out


def main():
    p = argparse.ArgumentParser(description="Prepara un telefono Android per DeskDex.")
    p.add_argument("--landscape", action="store_true", help="blocca la rotazione in orizzontale")
    p.add_argument("--no-lock", action="store_true", help="disattiva il blocco schermo (solo senza PIN)")
    p.add_argument("--debloat", metavar="FILE", help="file con i pacchetti da rimuovere per l'utente")
    p.add_argument("--restore", nargs="+", metavar="PACCHETTO", help="rimette app rimosse con --debloat")
    p.add_argument("--skip-install", action="store_true", help="non installare DeskDex.apk")
    a = p.parse_args()

    if not shutil.which("adb"):
        sys.exit("adb non trovato: installa le Android platform-tools e aggiungile al PATH.")
    devices = [l for l in adb("devices").splitlines()[1:] if l.strip().endswith("device")]
    if len(devices) != 1:
        sys.exit("Collega un solo telefono con il debug USB attivo e autorizza questo computer.")

    if a.restore:
        for pkg in a.restore:
            print(f"{pkg:45} {adb('shell', 'cmd', 'package', 'install-existing', '--user', '0', pkg, check=False)}")
        return

    if not a.skip_install:
        apk = ROOT / "DeskDex.apk"
        if not apk.exists():
            sys.exit("Manca DeskDex.apk: esegui prima  python tools/build_apk.py")
        print("Installo DeskDex:", adb("install", "-r", str(apk)))

    if a.debloat:
        for line in Path(a.debloat).read_text(encoding="utf-8").splitlines():
            pkg = line.split("#")[0].strip()
            if pkg:
                print(f"{pkg:45} {adb('shell', 'pm', 'uninstall', '--user', '0', pkg, check=False)}")

    # Schermo sempre acceso in carica (AC + USB + wireless = 7); fuori carica si spegne dopo 30 minuti.
    adb("shell", "settings", "put", "global", "stay_on_while_plugged_in", "7")
    adb("shell", "settings", "put", "system", "screen_off_timeout", "1800000")
    adb("shell", "settings", "put", "system", "screen_brightness_mode", "1")
    # Animazioni di sistema più rapide.
    for k in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
        adb("shell", "settings", "put", "global", k, "0.5")

    if a.landscape:
        adb("shell", "settings", "put", "system", "accelerometer_rotation", "0")
        adb("shell", "settings", "put", "system", "user_rotation", "1")
        adb("shell", "cmd", "window", "fixed-to-user-rotation", "enabled", check=False)
    if a.no_lock:
        print("Blocco schermo:", adb("shell", "locksettings", "set-disabled", "true", check=False) or "disattivato")

    adb("shell", "am", "start", "-n", "app.deskdex/.MainActivity", check=False)
    print("Fatto. DeskDex è aperta sul telefono.")


if __name__ == "__main__":
    main()
