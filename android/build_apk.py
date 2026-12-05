"""Builds android/build/MyBrandTV.apk: the My-Brand-TV home screen for Android TV / Google TV.

Needs: a JDK (17 or newer) and the Android SDK with one platform and build-tools installed.
Usage:  python android/build_apk.py
No Gradle. The web UI in tv/ and vendor/ is copied into the app, so the TV and the PC always match.

A signing key (android/key.jks) is made on the first build. Keep it: updates must use the same key.
"""
import glob, os, shutil, subprocess, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "build")
WIN = os.name == "nt"


def find_sdk():
    for env in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        if os.environ.get(env) and os.path.isdir(os.environ[env]):
            return os.environ[env]
    for d in (os.path.expandvars(r"%LOCALAPPDATA%\Android\Sdk"), os.path.expanduser("~/Library/Android/sdk"),
              os.path.expanduser("~/Android/Sdk"), "/opt/homebrew/share/android-commandlinetools"):
        if os.path.isdir(d):
            return d
    sys.exit("Android SDK not found. Install Android Studio or the command-line tools, or set ANDROID_HOME.")


def newest(pattern):
    found = sorted(glob.glob(pattern), key=lambda p: [int(x) if x.isdigit() else 0 for x in os.path.basename(p).replace("android-", "").replace("-", ".").split(".")])
    return found[-1] if found else None


def tool(bt, name):
    for ext in ((".exe", ".bat") if WIN else ("",)):
        p = os.path.join(bt, name + ext)
        if os.path.isfile(p):
            return p
    sys.exit("Missing %s in %s" % (name, bt))


def run(cmd):
    print("  $", " ".join(os.path.basename(c) if i == 0 else c for i, c in enumerate(cmd))[:160])
    subprocess.run(cmd, check=True, shell=False)


def main():
    sdk = find_sdk()
    bt = newest(os.path.join(sdk, "build-tools", "*"))
    plat = newest(os.path.join(sdk, "platforms", "android-*"))
    if not bt or not plat:
        sys.exit("Install a platform and build-tools with the SDK manager.")
    jar = os.path.join(plat, "android.jar")
    javac = shutil.which("javac") or sys.exit("javac not found. Install a JDK 17 or newer.")
    keytool = shutil.which("keytool")
    print("SDK:", sdk, "| build-tools:", os.path.basename(bt), "| platform:", os.path.basename(plat))

    shutil.rmtree(OUT, ignore_errors=True)
    for d in ("classes", "dex", "assets/www"):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)

    # 1. the web UI goes inside the app
    for part in ("tv", "vendor", "remote"):
        shutil.copytree(os.path.join(ROOT, part), os.path.join(OUT, "assets", "www", part),
                        ignore=shutil.ignore_patterns("designs-src", "*.md"))

    # 2. resources + manifest
    run([tool(bt, "aapt2"), "compile", "--dir", os.path.join(HERE, "res"), "-o", os.path.join(OUT, "res.zip")])
    run([tool(bt, "aapt2"), "link", "-o", os.path.join(OUT, "base.apk"), "-I", jar, "--manifest", os.path.join(HERE, "AndroidManifest.xml"),
         "--min-sdk-version", "21", "--target-sdk-version", "34", "-A", os.path.join(OUT, "assets"), os.path.join(OUT, "res.zip")])

    # 3. java -> dex
    srcs = glob.glob(os.path.join(HERE, "src", "**", "*.java"), recursive=True)
    run([javac, "-nowarn", "-Xlint:-options", "-encoding", "UTF-8", "-source", "8", "-target", "8", "-bootclasspath", jar,
         "-d", os.path.join(OUT, "classes")] + srcs)
    classes = glob.glob(os.path.join(OUT, "classes", "**", "*.class"), recursive=True)
    run([tool(bt, "d8"), "--min-api", "21", "--release", "--lib", jar, "--output", os.path.join(OUT, "dex")] + classes)

    unsigned = os.path.join(OUT, "unsigned.apk")
    # rewrite the zip cleanly (resources.arsc must stay uncompressed) and add the code
    with zipfile.ZipFile(os.path.join(OUT, "base.apk")) as src, zipfile.ZipFile(unsigned, "w") as dst:
        for info in src.infolist():
            data = src.read(info.filename)
            ct = zipfile.ZIP_STORED if info.filename == "resources.arsc" or info.filename.endswith((".png", ".jpg")) else zipfile.ZIP_DEFLATED
            zi = zipfile.ZipInfo(info.filename, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = ct
            dst.writestr(zi, data)
        zi = zipfile.ZipInfo("classes.dex", date_time=(2026, 1, 1, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_DEFLATED
        dst.writestr(zi, open(os.path.join(OUT, "dex", "classes.dex"), "rb").read())
    aligned = os.path.join(OUT, "aligned.apk")
    run([tool(bt, "zipalign"), "-f", "-p", "4", unsigned, aligned])

    # 4. sign
    ks = os.environ.get("KEYSTORE") or os.path.join(HERE, "key.jks")
    pw = os.environ.get("KEYSTORE_PASS", "mybrandtv")
    if not os.path.isfile(ks):
        if not keytool:
            sys.exit("keytool not found (it comes with the JDK).")
        run([keytool, "-genkeypair", "-keystore", ks, "-storepass", pw, "-keypass", pw, "-alias", "mybrandtv",
             "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=My-Brand-TV"])
    apk = os.path.join(OUT, "MyBrandTV.apk")
    run([tool(bt, "apksigner"), "sign", "--ks", ks, "--ks-pass", "pass:" + pw, "--out", apk, aligned])
    for f in ("base.apk", "unsigned.apk", "aligned.apk", "res.zip"):
        os.remove(os.path.join(OUT, f))
    print("\nBuilt %s (%.1f MB)" % (apk, os.path.getsize(apk) / 1e6))
    print("Install it from the TV Cleaner page (Speed & home), or:  adb install -r android/build/MyBrandTV.apk")


if __name__ == "__main__":
    main()
