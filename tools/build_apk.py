"""Build DeskDex.apk without Gradle: the Android SDK and a JDK are enough (Android Studio's are fine).

Usage: python tools/build_apk.py

Works on Windows, macOS and Linux. It looks for the SDK in ANDROID_HOME / ANDROID_SDK_ROOT or in Android
Studio's default folder, and for the JDK in JAVA_HOME, in the JDK bundled with Android Studio or on the PATH.
Download the sprites first with tools/fetch_sprites.py: the APK bundles them, so it must not be
distributed. The first run creates a local signing key (deskdex-debug.keystore, ignored by git): keep it.
An APK signed with a different key cannot update the installed app, and uninstalling it erases its data.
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
MIN_SDK, TARGET_SDK = 24, 34          # Android 7.0 or later
WIN = platform.system() == "Windows"
MAC = platform.system() == "Darwin"


def fail(msg):
    sys.exit("Error: " + msg)


def version_key(p):
    """Sort key for build-tools / platform folders: final releases before previews (35.0.0 > 35.0.0-rc1)."""
    name = p.name.replace("android-", "")
    base, _, pre = name.partition("-")
    return [int(x) if x.isdigit() else 0 for x in base.split(".")], not pre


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
    fail("Android SDK not found: install Android Studio (or the command line tools) "
         "or set ANDROID_HOME.")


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
    fail("JDK not found: install Android Studio or a JDK 17+, or set JAVA_HOME.")


def latest(folder):
    dirs = [d for d in folder.iterdir() if d.is_dir()]
    if not dirs:
        fail(f"empty folder: {folder}")
    return max(dirs, key=version_key)


def tool(bt, name):
    for ext in ((".exe", ".bat") if WIN else ("",)):
        p = bt / (name + ext)
        if p.exists():
            return str(p)
    fail(f"{name} not found in {bt}")


def run(*cmd, env=None):
    r = subprocess.run([str(c) for c in cmd], env=env)
    if r.returncode:
        fail(f"{Path(str(cmd[0])).name} failed (exit code {r.returncode})")


def main():
    if not (ROOT / "web" / "sprites" / "names.js").exists():
        fail("sprites are missing: run  python tools/fetch_sprites.py  first")
    sdk, jdk = find_sdk(), find_jdk_bin()
    bt, plat = latest(sdk / "build-tools"), latest(sdk / "platforms")
    jar = plat / "android.jar"
    env = dict(os.environ, JAVA_HOME=str(jdk.parent))
    env["PATH"] = str(jdk) + os.pathsep + env.get("PATH", "")
    print(f"SDK: {sdk}\nbuild-tools: {bt.name}, platform: {plat.name}\nJDK: {jdk.parent}")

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

    # Add classes.dex and the page as assets. The font goes inside the CSS: the WebView will not load it from file://.
    web = ROOT / "web"
    css = (web / "style.css").read_text(encoding="utf-8")
    for name in ("PressStart2P-Regular.ttf", "Nunito.ttf"):
        font_url = f'url("fonts/{name}")'
        if font_url not in css:
            fail(f"style.css no longer contains {font_url}: update build_apk.py")
        font = base64.b64encode((web / "fonts" / name).read_bytes()).decode()
        css = css.replace(font_url, f"url(data:font/ttf;base64,{font})")
    # Only what the page uses: the font is already inside the CSS, and stray files in web/ stay out.
    files = [web / "index.html", web / "fonts" / "OFL.txt", web / "fonts" / "OFL-Nunito.txt", *sorted(web.glob("*.js")),
             *sorted(p for p in (web / "sprites").rglob("*") if p.is_file())]
    with zipfile.ZipFile(OUT / "unsigned.apk", "a", zipfile.ZIP_DEFLATED) as z:
        z.write(OUT / "dex" / "classes.dex", "classes.dex")
        z.writestr("assets/style.css", css)
        for f in files:
            z.write(f, "assets/" + f.relative_to(web).as_posix())

    run(tool(bt, "zipalign"), "-f", "-p", "4", OUT / "unsigned.apk", OUT / "aligned.apk")
    if not KEYSTORE.exists():
        run(jdk / ("keytool.exe" if WIN else "keytool"), "-genkeypair", "-keystore", KEYSTORE, "-storepass", "android",
            "-keypass", "android", "-alias", "deskdex", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
            "-dname", "CN=DeskDex", env=env)
    run(tool(bt, "apksigner"), "sign", "--ks", KEYSTORE, "--ks-pass", "pass:android", "--key-pass", "pass:android",
        "--out", APK, OUT / "aligned.apk", env=env)
    print(f"APK ready: {APK} ({APK.stat().st_size / 1e6:.1f} MB)")
    print("Install it with:  adb install -r DeskDex.apk")


if __name__ == "__main__":
    main()
