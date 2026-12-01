"""Compila DeskDex.apk senza Gradle: bastano l'SDK Android e un JDK (quelli di Android Studio vanno bene).

Uso: python tools/build_apk.py

Funziona su Windows, macOS e Linux. Cerca l'SDK in ANDROID_HOME / ANDROID_SDK_ROOT o nella cartella
predefinita di Android Studio, e il JDK in JAVA_HOME, nel JDK incluso in Android Studio o nel PATH.
Prima vanno scaricati gli sprite con tools/fetch_sprites.py: l'APK li incorpora, quindi non va
distribuita. La prima volta crea una chiave di firma locale (deskdex-debug.keystore, esclusa da git).
"""
import base64
import os
import platform
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "build"
APK = ROOT / "DeskDex.apk"
KEYSTORE = ROOT / "deskdex-debug.keystore"
MIN_SDK, TARGET_SDK = 24, 34          # Android 7.0 o successivo
WIN = platform.system() == "Windows"
MAC = platform.system() == "Darwin"


def fail(msg):
    sys.exit("Errore: " + msg)


def version_key(p):
    return [int(x) if x.isdigit() else 0 for x in p.name.replace("android-", "").replace("-", ".").split(".")]


def find_sdk():
    home = Path.home()
    cands = [os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT")]
    if WIN:
        cands.append(Path(os.environ.get("LOCALAPPDATA", "")) / "Android" / "Sdk")
    elif MAC:
        cands.append(home / "Library" / "Android" / "sdk")
    else:
        cands.append(home / "Android" / "Sdk")
    for c in cands:
        if c and (Path(c) / "build-tools").is_dir() and (Path(c) / "platforms").is_dir():
            return Path(c)
    fail("SDK Android non trovato: installa Android Studio (o i command line tools) "
         "oppure imposta ANDROID_HOME.")


def find_jdk_bin():
    exe = "javac.exe" if WIN else "javac"
    cands = [os.environ.get("JAVA_HOME")]
    if WIN:
        cands.append(r"C:\Program Files\Android\Android Studio\jbr")
    elif MAC:
        cands.append("/Applications/Android Studio.app/Contents/jbr/Contents/Home")
    else:
        cands += ["/opt/android-studio/jbr", str(Path.home() / "android-studio" / "jbr")]
    for c in cands:
        if c and (Path(c) / "bin" / exe).exists():
            return Path(c) / "bin"
    on_path = shutil.which("javac")
    if on_path:
        return Path(on_path).resolve().parent
    fail("JDK non trovato: installa Android Studio o un JDK 17+, oppure imposta JAVA_HOME.")


def latest(folder):
    dirs = [d for d in folder.iterdir() if d.is_dir()]
    if not dirs:
        fail(f"cartella vuota: {folder}")
    return max(dirs, key=version_key)


def tool(bt, name):
    for ext in ((".exe", ".bat") if WIN else ("",)):
        p = bt / (name + ext)
        if p.exists():
            return str(p)
    fail(f"{name} non trovato in {bt}")


def run(*cmd, env=None):
    r = subprocess.run([str(c) for c in cmd], env=env)
    if r.returncode:
        fail(f"{Path(str(cmd[0])).name} non riuscito (codice {r.returncode})")


def main():
    if not (ROOT / "web" / "sprites" / "names.js").exists():
        fail("mancano gli sprite: esegui prima  python tools/fetch_sprites.py")
    sdk, jdk = find_sdk(), find_jdk_bin()
    bt, plat = latest(sdk / "build-tools"), latest(sdk / "platforms")
    jar = plat / "android.jar"
    env = dict(os.environ, JAVA_HOME=str(jdk.parent))
    env["PATH"] = str(jdk) + os.pathsep + env.get("PATH", "")
    print(f"SDK: {sdk}\nbuild-tools: {bt.name}, piattaforma: {plat.name}\nJDK: {jdk.parent}")

    shutil.rmtree(OUT, ignore_errors=True)
    (OUT / "classes").mkdir(parents=True)
    (OUT / "dex").mkdir()

    java = sorted((ROOT / "android" / "src").rglob("*.java"))
    run(jdk / ("javac.exe" if WIN else "javac"), "-source", "11", "-target", "11", "-nowarn", "-Xlint:-options",
        "-cp", jar, "-d", OUT / "classes", *java, env=env)
    classes = sorted((OUT / "classes").rglob("*.class"))
    run(tool(bt, "d8"), "--release", "--min-api", MIN_SDK, "--lib", jar, "--output", OUT / "dex", *classes, env=env)

    run(tool(bt, "aapt2"), "link", "-o", OUT / "unsigned.apk", "--manifest", ROOT / "android" / "AndroidManifest.xml",
        "-I", jar, "--min-sdk-version", MIN_SDK, "--target-sdk-version", TARGET_SDK)

    # Aggiunge classes.dex e la pagina come asset. Il font va dentro il CSS: il WebView non lo carica da file://.
    web = ROOT / "web"
    font = base64.b64encode((web / "fonts" / "PressStart2P-Regular.ttf").read_bytes()).decode()
    css = (web / "style.css").read_text(encoding="utf-8")
    css = css.replace('url("fonts/PressStart2P-Regular.ttf")', f"url(data:font/ttf;base64,{font})")
    with zipfile.ZipFile(OUT / "unsigned.apk", "a", zipfile.ZIP_DEFLATED) as z:
        z.write(OUT / "dex" / "classes.dex", "classes.dex")
        for f in sorted(web.rglob("*")):
            if f.is_file():
                rel = f.relative_to(web).as_posix()
                if rel == "style.css":
                    z.writestr("assets/style.css", css)
                else:
                    z.write(f, "assets/" + rel)

    run(tool(bt, "zipalign"), "-f", "-p", "4", OUT / "unsigned.apk", OUT / "aligned.apk")
    if not KEYSTORE.exists():
        run(jdk / ("keytool.exe" if WIN else "keytool"), "-genkeypair", "-keystore", KEYSTORE, "-storepass", "android",
            "-keypass", "android", "-alias", "deskdex", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
            "-dname", "CN=DeskDex", env=env)
    run(tool(bt, "apksigner"), "sign", "--ks", KEYSTORE, "--ks-pass", "pass:android", "--key-pass", "pass:android",
        "--out", APK, OUT / "aligned.apk", env=env)
    print(f"APK pronta: {APK} ({APK.stat().st_size / 1e6:.1f} MB)")
    print("Installa con:  adb install -r DeskDex.apk")


if __name__ == "__main__":
    main()
