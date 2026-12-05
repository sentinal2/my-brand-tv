"""TV Cleaner: makes an Android TV / Google TV fast and ad-free over ADB, and can put it all back.

Rules this file keeps, learned from tv-detox, free-my-tv and cleanyourtv:
  * Apps are turned off for user 0 (`pm disable-user`), never uninstalled, so everything can be undone.
  * A backup of what is about to change is written to disk BEFORE anything changes.
  * Apps the TV needs to start, persistent apps, keyboards, Google TV's own home screen and apps that saved
    Wi-Fi networks are never turned off, even if asked. The server re-checks this; the browser can't skip it.
  * If the app list can't be read completely, nothing is changed.
"""
import glob, json, os, re, shutil, subprocess, threading, time, uuid

ROOT = os.path.dirname(os.path.abspath(__file__))
BACKUPS = os.path.join(ROOT, "backups")
APK = os.path.join(ROOT, "android", "build", "MyBrandTV.apk")
LAUNCHER = "com.mybrandtv.launcher"
LAUNCHER_ACTIVITY = LAUNCHER + "/.MainActivity"

PKG_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$")
HOST_RE = re.compile(r"^([A-Za-z0-9.-]{1,253})(:(\d{1,5}))?$")
SERIAL_RE = re.compile(r"^[A-Za-z0-9._:\-\[\]]{1,120}$")

# ---------------------------------------------------------------- what is what

# The TV needs these to start, or to keep working once it has. Never turned off.
NEVER = set("""
android com.google.android.gms com.google.android.gsf com.android.vending com.android.tv.settings com.android.settings
com.android.systemui com.android.providers.settings com.android.settings.intelligence com.android.shell
com.android.packageinstaller com.google.android.packageinstaller com.google.android.permissioncontroller
com.android.permissioncontroller com.android.bluetooth com.android.externalstorage com.android.providers.media
com.android.providers.media.module com.android.providers.downloads com.android.keychain com.android.inputdevices
com.android.location.fused com.android.se com.android.providers.tv com.android.providers.contacts
com.android.providers.calendar com.android.networkstack.inprocess com.android.networkstack.permissionconfig
com.android.certinstaller com.android.companiondevicemanager com.android.dynsystem com.android.statementservice
com.android.vpndialogs com.android.wallpaperbackup com.android.backupconfirm com.android.sharedstoragebackup
com.android.localtransport com.android.proxyhandler com.android.pacprocessor com.android.captiveportallogin
com.dolby.android.audio.service com.google.android.inputmethod.latin com.android.inputmethod.latin
com.google.android.leanback.ime com.tcl.inputmethod.international com.android.providers.userdictionary
com.google.android.tungsten.setupwraith com.google.android.onetimeinitializer com.google.android.partnersetup
com.android.provision com.android.tv.provision com.android.managedprovisioning com.google.android.apps.tv.launcherx
com.google.android.ext.services com.google.android.ext.shared com.android.ext.services com.google.android.modulemetadata
com.android.phone com.android.server.telecom com.android.tv.frameworkpackagestubs com.google.android.tv.frameworkpackagestubs
com.tcl.suspension com.tcl.tvinput com.tcl.tv com.tcl.providers.config com.tcl.useragreement com.tcl.settings
com.tcl.tcl_bt_rcu_service org.droidtv.homeintentresolver org.droidtv.GlobalKey org.droidtv.playtv org.droidtv.hdmiservice
org.droidtv.channels org.droidtv.tvsystemui org.droidtv.tvpowermanagerservice org.droidtv.tv.tptvservice org.droidtv.lkb
org.droidtv.xtv org.droidtv.settings org.droidtv.menudataapp org.droidtv.eum org.droidtv.aurora
com.mediatek.wwtv.tvcenter com.mediatek.tvinput com.mediatek.tv.service com.mediatek.wwtv.setupwizard
com.mediatek.tis com.mediatek.tv.agent com.cltv.mal com.sony.dtv.tvinput.hdmi com.sony.dtv.tvx com.sony.dtv.sonysystemservice
com.android.tv.inputs com.android.tv com.droidlogic.tvinput com.droidlogic.tvsource
""".split())
NEVER_RE = re.compile(r"^(com\.google\.android\.overlay\..*|com\.android\.providers\.(?!calendar$|contacts$|userdictionary$|blockednumber$).*"
                      r"|.*\.tvinput.*|.*\.hdmi.*|.*inputmethod.*|.*\.ime)$")

# They carry a feature (casting, voice, search, Live TV). Off only if you don't use it.
KEEP = {
    "com.google.android.apps.mediashell": "Chromecast / casting from your phone",
    "com.google.android.katniss": "Voice search with the remote's mic",
    "com.google.android.tv.assistant": "Google Assistant",
    "com.google.android.marvin.talkback": "TalkBack screen reader (accessibility)",
    "com.google.android.tv.remote.service": "Using your phone as a remote (Google TV app)",
    "com.google.android.tts": "Text-to-speech voice",
    "com.google.android.webview": "Shows web pages inside apps",
    "com.android.webview": "Shows web pages inside apps",
    "com.google.android.syncadapters.contacts": "Google account sync",
    "com.google.android.syncadapters.calendar": "Google account sync",
    "com.android.dreams.basic": "Basic screensaver",
    "com.google.android.apps.tv.dreamx": "Ambient screensaver",
    "com.google.android.backdrop": "Ambient screensaver photos",
    "com.android.tv.dvr": "Recording Live TV",
    "com.google.android.tv": "Live Channels app",
    "com.google.android.tvlauncher": "The TV's home screen (Android TV)",
    "com.google.android.leanbacklauncher": "The TV's home screen (older Android TV)",
    "com.google.android.youtube.tv": "YouTube",
    "com.google.android.play.games": "Play Games (if you game on the TV)",
    LAUNCHER: "My-Brand-TV home screen",
}

# Commonly preinstalled junk: ads, sponsored rows, tracking, unused vendor apps.
SAFE = {
    "com.google.android.tvrecommendations": "Sponsored recommendation rows",
    "com.google.android.videos": "Google TV / Play Movies store",
    "com.google.android.youtube.tvmusic": "YouTube Music (if you don't use it)",
    "com.google.android.feedback": "Sends feedback reports to Google",
    "com.android.printspooler": "Printing (a TV doesn't print)",
    "com.android.htmlviewer": "Basic HTML viewer",
    "com.android.soundpicker": "Ringtone picker",
    "com.google.android.tv.bugreportsender": "Sends bug reports",
    "com.google.android.apps.tv.overlay.sync": "Promoted content sync",
    "android.autoinstalls.config.google.gtvpai": "Auto-installs partner apps",
    "com.tcl.waterfall.overseas": "TCL ad-filled channel",
    "com.tcl.esticker": "TCL in-store demo sticker",
    "com.tcl.partnercustomizer": "TCL partner promotions",
    "com.tcl.messagebox": "TCL promotional messages",
    "com.tcl.smartalexa": "TCL Alexa skill",
    "com.tcl.copydatatotv": "TCL data copier",
    "com.tcl.usercenter": "TCL account center",
    "com.tcl.dashboard": "TCL dashboard",
    "com.tcl.ttvs": "TCL video service",
    "com.tcl.factory.view": "TCL factory demo",
    "com.tcl.logkit": "TCL logging / telemetry",
    "com.tcl.keyhelp": "TCL key help popups",
    "fusion.android.tv.demo": "Store demo mode",
    "com.mediatek.MtkDemo": "Store demo mode",
    "com.amazon.amazonvideo.livingroom.preinstall": "Prime Video preload stub",
    "com.netflix.partner.activation": "Netflix partner activation",
    "com.hisense.storemode": "Hisense store demo",
    "com.hisense.tvadsdk": "Hisense ad SDK",
    "com.philips.ka.oneka.app": "Philips promo app",
    "com.sony.dtv.promos": "Sony promotions",
    "com.sony.dtv.recommendationservice": "Sony sponsored rows",
    "com.sony.dtv.demoapp": "Sony store demo",
    "com.xiaomi.mitv.advertise": "Xiaomi ads",
    "com.mitv.tvhome.atv.ads": "Xiaomi ads",
    "com.miui.systemAdSolution": "Xiaomi ads",
    "com.nvidia.tegrazone3": "NVIDIA Games promo",
    "com.nvidia.feedback": "NVIDIA feedback reports",
}
SAFE_RE = re.compile(r"(\.ads?(\.|$)|adservice|advert|telemetry|analytics|\.demo(\.|$)|storemode|store\.demo|promo(tion)?s?(\.|$)|recommendation)", re.I)

LOCK = threading.Lock()          # one change at a time
JOBS = {}

# ---------------------------------------------------------------- adb plumbing


def adb_path():
    found = shutil.which("adb")
    if found:
        return found
    cands = [os.path.expandvars(r"%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"),
             os.path.expanduser("~/Library/Android/sdk/platform-tools/adb"),
             os.path.expanduser("~/Android/Sdk/platform-tools/adb"), "/opt/homebrew/bin/adb", "/usr/local/bin/adb"]
    for c in cands:
        if os.path.isfile(c):
            return c
    return None


def run(args, serial=None, timeout=40):
    adb = adb_path()
    if not adb:
        return 127, "adb is not installed."
    cmd = [adb] + (["-s", serial] if serial else []) + list(args)
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL,
                           encoding="utf-8", errors="replace")
        return p.returncode, (p.stdout + ("\n" + p.stderr if p.stderr.strip() else "")).replace("\r", "").strip()
    except subprocess.TimeoutExpired:
        return 124, "The TV took too long to answer."
    except Exception as e:  # noqa: BLE001 - shown to the user as text
        return 1, str(e)[:200]


def shell(serial, command, timeout=40):
    return run(["shell", command], serial, timeout)


def check_serial(serial):
    if not serial or not SERIAL_RE.match(serial):
        raise ValueError("Pick a TV first.")
    return serial


# ---------------------------------------------------------------- read-only


def status():
    adb = adb_path()
    if not adb:
        return {"adb": False, "devices": [], "hint": "Install Android platform-tools (adb), then reload this page."}
    _, ver = run(["version"], timeout=10)
    _, out = run(["devices", "-l"], timeout=15)
    devices = []
    for line in out.splitlines()[1:]:
        parts = line.split()
        if len(parts) < 2 or parts[0].startswith("*"):
            continue
        d = {"serial": parts[0], "state": parts[1]}
        for p in parts[2:]:
            if ":" in p:
                k, v = p.split(":", 1)
                d[k] = v.replace("_", " ")
        devices.append(d)
    return {"adb": True, "version": ver.splitlines()[0] if ver else "", "devices": devices,
            "apk": os.path.isfile(APK)}


def connect(host):
    m = HOST_RE.match((host or "").strip())
    if not m:
        return {"ok": False, "error": "That doesn't look like an IP address, like 192.168.1.50."}
    target = m.group(1) + ":" + (m.group(3) or "5555")
    code, out = run(["connect", target], timeout=20)
    ok = code == 0 and ("connected" in out.lower()) and "cannot" not in out.lower() and "failed" not in out.lower()
    msg = out
    if not ok and "refused" in out.lower():
        msg = "The TV refused. Turn on USB/Network debugging in Developer options, or use pairing (Wireless debugging)."
    if ok:
        msg = "Connected. If the TV asks 'Allow USB debugging?', tick 'Always allow' and press Allow."
    return {"ok": ok, "message": msg, "serial": target}


def pair(hostport, code):
    m = HOST_RE.match((hostport or "").strip())
    if not m or not m.group(3):
        return {"ok": False, "error": "Type the IP and port shown under the pairing code, like 192.168.1.50:37123."}
    if not re.match(r"^\d{6}$", (code or "").strip()):
        return {"ok": False, "error": "The pairing code is 6 digits."}
    rc, out = run(["pair", hostport.strip(), code.strip()], timeout=30)
    return {"ok": rc == 0 and "success" in out.lower(), "message": out}


def disconnect(serial):
    rc, out = run(["disconnect", check_serial(serial)], timeout=10)
    return {"ok": rc == 0, "message": out}


def getprops(serial):
    rc, out = shell(serial, "getprop", 30)
    props = {}
    for line in out.splitlines():
        m = re.match(r"^\[(.+?)\]: \[(.*)\]$", line)
        if m:
            props[m.group(1)] = m.group(2)
    return props


def meminfo(serial):
    _, out = shell(serial, "cat /proc/meminfo", 15)
    vals = {}
    for line in out.splitlines():
        m = re.match(r"^(\w+):\s+(\d+) kB", line)
        if m:
            vals[m.group(1)] = int(m.group(2))
    if "MemTotal" not in vals:
        return None
    return {"total_mb": vals["MemTotal"] // 1024, "free_mb": vals.get("MemAvailable", vals.get("MemFree", 0)) // 1024}


def current_home(serial):
    _, out = shell(serial, "cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME", 15)
    lines = [l for l in out.splitlines() if "/" in l and PKG_RE.match(l.split("/")[0])]
    return lines[-1].strip() if lines else None


def info(serial):
    check_serial(serial)
    p = getprops(serial)
    if not p:
        return {"ok": False, "error": "Can't read the TV. Is it on, and did you allow debugging on the TV?"}
    rc, gtv = shell(serial, "pm path com.google.android.apps.tv.launcherx", 15)
    return {"ok": True, "brand": p.get("ro.product.manufacturer") or p.get("ro.product.brand") or "",
            "model": p.get("ro.product.model", ""), "android": p.get("ro.build.version.release", ""),
            "sdk": int(p.get("ro.build.version.sdk", "0") or 0), "google_tv": "package:" in gtv,
            "memory": meminfo(serial), "home": current_home(serial),
            "animations": {k: shell(serial, "settings get global " + k, 10)[1].strip() for k in
                           ("window_animation_scale", "transition_animation_scale", "animator_duration_scale")}}


def _lines(serial, command, allow_empty=False):
    rc, out = shell(serial, command, 60)
    if rc != 0 or ("package:" not in out and not (allow_empty and not out.strip())):
        raise RuntimeError("lost")
    return set(l.split(":", 1)[1].strip() for l in out.splitlines() if l.startswith("package:"))


def wifi_owners(serial):
    """Android forgets the Wi-Fi networks an app saved when that app is turned off. Unknown means unknown."""
    rc, out = shell(serial, "dumpsys wifi", 60)
    # Recognise the report by its content: the heading changed across Android versions ("Wi-Fi is", "Wifi is").
    if rc != 0 or "DUMP TIMEOUT" in out or not re.search(r"Wi-?Fi is|WifiConfigManager|cname=", out, re.I):
        return None
    # cname is the app that created each saved network ("android.uid.system:1000" means Android itself)
    return set(re.findall(r"cname=([A-Za-z0-9_.]+)", out))


STOCK_LAUNCHERS = ("com.google.android.tvlauncher", "com.google.android.leanbacklauncher",
                   "com.google.android.apps.tv.launcherx")


def classify(pkg, enabled, system, persistent, user_app, wifi, ime, home, google_tv):
    if pkg in NEVER or NEVER_RE.match(pkg):
        return "never", "The TV needs this to start or work properly."
    if persistent:
        return "never", "Android keeps this running; turning it off won't stick."
    if pkg in ime:
        return "never", "Your keyboard."
    if wifi is not None and pkg in wifi:
        return "never", "It saved a Wi-Fi network. Turning it off would erase that network."
    home_pkg = home.split("/")[0] if home else None
    if pkg == home_pkg:
        if google_tv:
            return "never", "Google TV's own home screen. Turning it off can make the TV restart in a loop."
        return "never", "The home screen the TV uses right now. Without it, Home leads nowhere."
    if pkg in STOCK_LAUNCHERS and home_pkg != LAUNCHER:
        # home unknown or a chooser: keep every stock home screen until My-Brand-TV is confirmed as home
        return "never", "The TV's own home screen. You can turn it off only after My-Brand-TV is your home screen."
    if pkg == LAUNCHER:
        return "keep", KEEP[LAUNCHER]
    if user_app:
        return "yours", "An app you installed."
    if pkg in KEEP:
        return "keep", KEEP[pkg]
    if pkg in SAFE:
        return "safe", SAFE[pkg] or "Commonly preinstalled, safe to turn off."
    if SAFE_RE.search(pkg):
        return "safe", "Looks like ads, demo or tracking."
    return "review", "Not sure what this does. If in doubt, leave it on."


def scan(serial):
    check_serial(serial)
    try:
        allp = _lines(serial, "pm list packages")
        disabled = _lines(serial, "pm list packages -d", allow_empty=True)
    except RuntimeError:
        return {"ok": False, "error": "Lost the connection while reading the app list. Nothing was changed. Try again."}
    rc, third = shell(serial, "pm list packages -3", 60)
    user = set(l.split(":", 1)[1].strip() for l in third.splitlines() if l.startswith("package:"))
    rc, dump = shell(serial, "dumpsys package packages", 120)
    persistent, system = set(), set()
    cur = None
    for line in dump.splitlines():
        m = re.match(r"^\s*Package \[([^\]]+)\]", line)
        if m:
            cur = m.group(1)
            continue
        if cur and "pkgFlags=[" in line:
            flags = line.split("pkgFlags=[", 1)[1]
            if "PERSISTENT" in flags:
                persistent.add(cur)
            if "SYSTEM" in flags:
                system.add(cur)
            cur = None
    wifi = wifi_owners(serial)
    _, ime_raw = shell(serial, "settings get secure enabled_input_methods", 10)
    ime = set(x.split("/")[0] for x in re.split(r"[:;]", ime_raw) if "/" in x)
    home = current_home(serial)
    _, gtv = shell(serial, "pm path com.google.android.apps.tv.launcherx", 15)
    google_tv = "package:" in gtv
    pkgs = []
    for p in sorted(allp):
        enabled = p not in disabled
        verdict, note = classify(p, enabled, p in system, p in persistent, p in user, wifi, ime, home, google_tv)
        pkgs.append({"pkg": p, "enabled": enabled, "verdict": verdict, "note": note, "system": p in system or p not in user})
    order = {"safe": 0, "review": 1, "keep": 2, "yours": 3, "never": 4}
    pkgs.sort(key=lambda x: (order[x["verdict"]], x["pkg"]))
    return {"ok": True, "packages": pkgs, "wifi_checked": wifi is not None, "home": home, "google_tv": google_tv}


# ---------------------------------------------------------------- backups


def _slug(s):
    return re.sub(r"[^A-Za-z0-9]+", "-", s or "tv").strip("-")[:60] or "tv"


def list_backups():
    out = []
    for f in sorted(glob.glob(os.path.join(BACKUPS, "*.json")), reverse=True):
        try:
            with open(f, encoding="utf-8") as fh:
                b = json.load(fh)
            out.append({"id": os.path.basename(f)[:-5], "created": b.get("created"), "device": b.get("device", {}),
                        "packages": [x["pkg"] for x in b.get("packages", []) if x.get("changed")],
                        "settings": b.get("settings", {}), "restored": b.get("restored"), "home_before": b.get("home_before")})
        except Exception:
            continue
    return out


def _write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    os.replace(tmp, path)


def _new_backup(serial, kind):
    os.makedirs(BACKUPS, exist_ok=True)
    inf = info(serial)
    b = {"kind": kind, "created": time.time(), "serial": serial,
         "device": {"brand": inf.get("brand"), "model": inf.get("model"), "android": inf.get("android")},
         "home_before": inf.get("home"), "memory_before": inf.get("memory"), "packages": [], "settings": {}}
    path = os.path.join(BACKUPS, "%s-%s-%s.json" % (time.strftime("%Y%m%d-%H%M%S"), _slug(inf.get("model")), uuid.uuid4().hex[:4]))
    _write(path, b)
    return path, b


# ---------------------------------------------------------------- jobs (long changes report progress)


def _job(kind, total):
    j = {"id": uuid.uuid4().hex[:8], "kind": kind, "total": total, "done": 0, "log": [], "finished": False, "error": None, "result": None}
    JOBS.clear()
    JOBS[j["id"]] = j
    return j


def job(jid):
    j = JOBS.get(jid)
    return dict(j, log=j["log"][-200:]) if j else {"error": "No such job", "finished": True}


def _spawn(fn, *args):
    t = threading.Thread(target=fn, args=args, daemon=True)
    t.start()


def start_disable(serial, pkgs):
    check_serial(serial)
    pkgs = [p for p in dict.fromkeys(pkgs or []) if isinstance(p, str)]
    bad = [p for p in pkgs if not PKG_RE.match(p)]
    if bad or not pkgs:
        return {"ok": False, "error": "Nothing to turn off." if not pkgs else "Bad package name: " + bad[0]}
    if not LOCK.acquire(blocking=False):
        return {"ok": False, "error": "Another change is still running."}
    j = _job("disable", len(pkgs))
    _spawn(_disable, j, serial, pkgs)
    return {"ok": True, "job": j["id"]}


def _disable(j, serial, pkgs):
    try:
        # Re-check every verdict on the TV itself, right now. Fail closed.
        j["log"].append("Checking the app list again on the TV…")
        sc = scan(serial)
        if not sc.get("ok"):
            raise RuntimeError(sc.get("error"))
        verdict = {x["pkg"]: x for x in sc["packages"]}
        path, b = _new_backup(serial, "disable")
        j["log"].append("Backup saved: " + os.path.basename(path))
        for p in pkgs:
            x = verdict.get(p)
            if not x:
                j["log"].append("skip  %s (not on this TV)" % p)
            elif x["verdict"] == "never":
                j["log"].append("keep  %s (%s)" % (p, x["note"]))
            elif not x["enabled"]:
                j["log"].append("skip  %s (already off)" % p)
            else:
                b["packages"].append({"pkg": p, "was_enabled": True, "changed": False})
                _write(path, b)                                   # written before the change
                rc, out = shell(serial, "pm disable-user --user 0 " + p, 30)
                ok = rc == 0 and ("disabled" in out.lower())
                b["packages"][-1]["changed"] = ok
                _write(path, b)
                j["log"].append(("off   %s" if ok else "FAIL  %s: " + out[:120]) % p)
            j["done"] += 1
        b["memory_after"] = meminfo(serial)
        _write(path, b)
        j["result"] = {"backup": os.path.basename(path)[:-5], "changed": sum(1 for x in b["packages"] if x["changed"]),
                       "memory_before": b.get("memory_before"), "memory_after": b.get("memory_after")}
    except Exception as e:  # noqa: BLE001
        j["error"] = str(e)[:200] or "Something went wrong."
    finally:
        j["finished"] = True
        LOCK.release()


def start_restore(backup_id, serial=None):
    path = os.path.join(BACKUPS, os.path.basename(backup_id or "") + ".json")
    if not os.path.isfile(path):
        return {"ok": False, "error": "That backup is gone."}
    with open(path, encoding="utf-8") as f:
        b = json.load(f)
    serial = serial or b.get("serial")
    check_serial(serial)
    if not LOCK.acquire(blocking=False):
        return {"ok": False, "error": "Another change is still running."}
    todo = [x["pkg"] for x in b.get("packages", []) if x.get("changed")]
    j = _job("restore", len(todo) + len(b.get("settings", {})) + 1)
    _spawn(_restore, j, serial, path, b, todo)
    return {"ok": True, "job": j["id"]}


def _restore(j, serial, path, b, todo):
    try:
        for p in todo:
            if not PKG_RE.match(p):
                continue
            rc, out = shell(serial, "pm enable --user 0 " + p, 30)
            if rc != 0 or "enabled" not in out.lower():
                rc, out = shell(serial, "pm enable " + p, 30)
            j["log"].append(("on    %s" if rc == 0 else "FAIL  %s: " + out[:120]) % p)
            j["done"] += 1
        for k, v in b.get("settings", {}).items():
            if not re.match(r"^(global|system|secure) [a-z_]+$", k):
                continue
            ns, name = k.split()
            cmd = "settings delete %s %s" % (ns, name) if v in (None, "", "null") else "settings put %s %s %s" % (ns, name, v)
            rc, out = shell(serial, cmd, 15)
            j["log"].append("set   %s -> %s" % (k, v))
            j["done"] += 1
        hb = b.get("home_before")
        if b.get("kind") == "launcher" and hb and PKG_RE.match(hb.split("/")[0]):
            rc, out = shell(serial, "cmd package set-home-activity " + hb, 15)
            j["log"].append("home  back to " + hb + ("" if rc == 0 else " (press Home and pick it if asked)"))
        j["done"] = j["total"]
        b["restored"] = time.time()
        _write(path, b)
        j["result"] = {"restored": len(todo)}
    except Exception as e:  # noqa: BLE001
        j["error"] = str(e)[:200]
    finally:
        j["finished"] = True
        LOCK.release()


# ---------------------------------------------------------------- speed tweaks + launcher

TWEAKS = {
    "animations": [("global", "window_animation_scale"), ("global", "transition_animation_scale"), ("global", "animator_duration_scale")],
}


def tweak(serial, anim=None, sleep_min=None):
    check_serial(serial)
    if anim not in (None, "0", "0.5", "1"):
        return {"ok": False, "error": "Animation speed must be off, fast or normal."}
    if sleep_min is not None and (not str(sleep_min).isdigit() or not 1 <= int(sleep_min) <= 240):
        return {"ok": False, "error": "Sleep must be 1 to 240 minutes."}
    if not LOCK.acquire(blocking=False):
        return {"ok": False, "error": "Another change is still running."}
    try:
        path, b = _new_backup(serial, "tweak")
        changes = []
        if anim is not None:
            for ns, k in TWEAKS["animations"]:
                b["settings"]["%s %s" % (ns, k)] = shell(serial, "settings get %s %s" % (ns, k), 10)[1].strip()
                changes.append(("%s %s" % (ns, k), anim))
        if sleep_min is not None:
            b["settings"]["secure sleep_timeout"] = shell(serial, "settings get secure sleep_timeout", 10)[1].strip()
            changes.append(("secure sleep_timeout", str(int(sleep_min) * 60000)))
        _write(path, b)                                           # old values saved first
        done = []
        for key, val in changes:
            ns, k = key.split()
            rc, out = shell(serial, "settings put %s %s %s" % (ns, k, val), 10)
            done.append({"setting": key, "value": val, "ok": rc == 0})
        return {"ok": all(d["ok"] for d in done), "changes": done, "backup": os.path.basename(path)[:-5]}
    finally:
        LOCK.release()


def _languages():
    """The language codes My-Brand-TV speaks, from tv/lang/languages.js, the one list the pages read too."""
    with open(os.path.join(ROOT, "tv", "lang", "languages.js"), encoding="utf-8") as f:
        text = f.read()
    start = text.index("window.MBTV_LANGS = ") + len("window.MBTV_LANGS = ")
    return tuple(l["code"] for l in json.loads(text[start:text.rindex(";")]))


TV_LANGS = _languages()


def _open_in_language(serial, lang):
    """Opens My-Brand-TV with the language the installer picked; the app keeps it as its own setting."""
    rc, out = shell(serial, "am start -n %s --es lang %s" % (LAUNCHER_ACTIVITY, lang), 15)
    return rc == 0 and "Error" not in out


def set_tv_language(serial, lang):
    check_serial(serial)
    if lang not in TV_LANGS:
        return {"ok": False, "error": "My-Brand-TV doesn't have that language."}
    _, enabled = shell(serial, "pm list packages -e " + LAUNCHER, 15)
    if ("package:" + LAUNCHER) not in enabled.split():
        return {"ok": False, "error": "Install My-Brand-TV on the TV first (the button above)."}
    if not _open_in_language(serial, lang):
        return {"ok": False, "error": "The TV didn't open My-Brand-TV. Try again."}
    return {"ok": True, "lang": lang}


def install_launcher(serial, lang=None):
    check_serial(serial)
    if lang is not None and lang not in TV_LANGS:
        return {"ok": False, "error": "My-Brand-TV doesn't have that language."}
    if not os.path.isfile(APK):
        return {"ok": False, "error": "Build the Android app first: python android/build_apk.py"}
    if not LOCK.acquire(blocking=False):
        return {"ok": False, "error": "Another change is still running."}
    try:
        path, b = _new_backup(serial, "launcher")
        rc, out = run(["install", "-r", APK], serial, timeout=180)
        if rc != 0 or "Success" not in out:
            return {"ok": False, "error": "Install failed: " + out[-200:] + " (If the TV shows Play Protect, allow it on the TV.)"}
        rc2, out2 = shell(serial, "cmd package set-home-activity " + LAUNCHER_ACTIVITY, 15)
        home = current_home(serial)
        made_home = bool(home and home.startswith(LAUNCHER))
        msg = "Installed and set as the home screen." if made_home else \
            "Installed. Press Home on the remote and choose My-Brand-TV, then 'Always'. (Some TVs only allow their own home screen; it still opens from the apps list.)"
        lang_ok = _open_in_language(serial, lang) if lang else None
        return {"ok": True, "message": msg, "home": home, "backup": os.path.basename(path)[:-5], "lang": lang, "lang_ok": lang_ok}
    finally:
        LOCK.release()


# Stock home screens that can be turned off once My-Brand-TV is ready to replace them. Never Google TV's
# (launcherx): turning that off can make the TV restart in a loop. Other makers' home screens are unknown here.
REPLACEABLE_HOMES = ("com.google.android.tvlauncher", "com.google.android.leanbacklauncher")


def make_home(serial):
    """Make My-Brand-TV the only home screen by turning off the TV's stock one, when Android ignores
    set-home-activity because the stock home has a higher priority. Backed up first; checked after;
    put back by itself if the TV still doesn't use My-Brand-TV. Undo restores the old home."""
    check_serial(serial)
    if not LOCK.acquire(blocking=False):
        return {"ok": False, "error": "Another change is still running."}
    try:
        home = current_home(serial)
        if home and home.startswith(LAUNCHER + "/"):
            return {"ok": True, "message": "My-Brand-TV is already the home screen.", "home": home}
        _, homes = shell(serial, "pm query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME", 15)
        _, enabled = shell(serial, "pm list packages -e " + LAUNCHER, 15)
        if LAUNCHER_ACTIVITY not in homes or ("package:" + LAUNCHER) not in enabled.split():
            return {"ok": False, "error": "Install My-Brand-TV on the TV first (the button above)."}
        stock = home.split("/")[0] if home else None
        if stock not in REPLACEABLE_HOMES:
            return {"ok": False, "error": "This TV's home screen (%s) can't be replaced safely from here. "
                                          "My-Brand-TV still opens from the apps list and at power-on." % (stock or "unknown")}
        path, b = _new_backup(serial, "launcher")
        b["packages"].append({"pkg": stock, "was_enabled": True, "changed": False})
        _write(path, b)                                           # written before the change
        rc, out = shell(serial, "pm disable-user --user 0 " + stock, 30)
        b["packages"][-1]["changed"] = rc == 0 and "disabled" in out.lower()
        _write(path, b)
        if not b["packages"][-1]["changed"]:
            return {"ok": False, "error": "The TV refused: " + out[:160], "backup": os.path.basename(path)[:-5]}
        shell(serial, "cmd package set-home-activity " + LAUNCHER_ACTIVITY, 15)
        now = current_home(serial)
        if not (now and now.startswith(LAUNCHER + "/")):
            # the TV didn't switch: put its own home screen straight back rather than leave it without one
            rc2, out2 = shell(serial, "pm enable --user 0 " + stock, 30)
            if rc2 != 0 or "enabled" not in out2.lower():
                shell(serial, "pm enable " + stock, 30)
            b["packages"][-1]["changed"] = False
            b["note"] = "rolled back: home stayed %s" % now
            _write(path, b)
            return {"ok": False, "error": "The TV didn't switch, so its own home screen was put straight back.",
                    "backup": os.path.basename(path)[:-5]}
        shell(serial, "input keyevent KEYCODE_HOME", 10)
        return {"ok": True, "home": now, "backup": os.path.basename(path)[:-5],
                "message": "Done. Home and power-on now open My-Brand-TV. Undo brings the TV's own home screen back."}
    finally:
        LOCK.release()
