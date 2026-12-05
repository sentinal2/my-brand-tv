"""My-Brand-TV: a calm, ad-free home screen for any TV, a phone remote, a free offline wallpaper studio,
and a TV Cleaner that debloats Android TVs over ADB with one-click undo.

Run:  python server.py   (Windows: py server.py)
  TV screen:    http://localhost:4940          (or http://<this-computer's-IP>:4940 in the TV's browser)
  Phone remote: scan the QR code under Settings > Connect your phone
  TV Cleaner:   http://localhost:4940/cleaner/  (only from this computer)

Plain Python 3, no packages to install. Nothing here talks to any paid service.
"""
import base64, json, os, re, secrets, socket, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import mimetypes

import cleaner

PORT = int(os.environ.get("PORT", "4940"))
ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
PREFS = os.path.join(DATA, "prefs.json")
MAX_BODY = 512 * 1024
MAX_WALLPAPERS = 80
PHOTOS = os.path.join(DATA, "photos")   # photos sent from the phone, re-encoded there (no GPS or camera data)
MAX_PHOTOS = 40
MAX_PHOTO_BYTES = 4 * 1024 * 1024
MAX_THUMB_BYTES = 300 * 1024
MAX_PHOTO_BODY = 6 * 1024 * 1024       # base64 of one photo and its thumbnail
PHOTO_ID_RE = re.compile(r"^[0-9a-f]{16}$")

LOCK = threading.RLock()
COND = threading.Condition(LOCK)   # wakes the TV's long-poll the moment something changes
EVENTS = {"n": 0}
REMOTE = {"cmd": None, "n": 0}

mimetypes.add_type("font/ttf", ".ttf")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("text/javascript", ".js")

# How the home screen looks and behaves. Every key here can be changed from the TV or the phone.
DEFAULT_PREFS = {
    "bg": {"type": "preset", "id": "misty-coast"},
    "layout": "grid", "tiles": "glass", "labels": "both", "logo": "white", "font": "modern", "clock": "show",
    "apps": ["netflix", "youtube", "primevideo", "disneyplus", "appletv", "hbomax", "hulu", "spotify", "plex"],
    "wallpapers": [],                 # [{id, name, r: recipe}] made in Wallpaper Studio
    "photos": [],                     # [{id, name}] sent from the phone; only /api/photo changes this
    "city": None,                     # {name, country, lat, lon} for the weather
    "units": "c", "hours": "auto", "weather": "show",
    "saver": "clock", "saverMin": 5, "burnin": "on", "dim": "auto", "effects": "auto", "lang": "en",
}
CHOICES = {
    "layout": ("grid", "icons", "spotlight", "mosaic", "sidebar", "dock", "minimal"),
    "tiles": ("glass", "brand", "frost", "dark", "clear"), "labels": ("both", "logo", "name"),
    "logo": ("white", "brand"), "font": ("modern", "elegant", "rounded", "grotesk"), "clock": ("show", "hide"),
    "units": ("c", "f"), "hours": ("auto", "12", "24"), "weather": ("show", "hide"),
    "saver": ("clock", "photos", "off"), "burnin": ("on", "off"), "dim": ("auto", "off"), "effects": ("auto", "fast", "glass"), "lang": ("en", "he", "ar"),
}
ID_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,120}$")


# ---------------------------------------------------------------- prefs


def prefs():
    p = json.loads(json.dumps(DEFAULT_PREFS))
    try:
        with open(PREFS, encoding="utf-8") as f:
            p.update(json.load(f))
    except Exception:
        pass
    return p


def valid(k, v):
    """Only well-formed values are stored, so a bad request can't break the TV."""
    if k in CHOICES:
        return v in CHOICES[k]
    if k == "saverMin":
        return isinstance(v, int) and 1 <= v <= 60
    if k == "bg":
        if not (isinstance(v, dict) and isinstance(v.get("id"), str) and ID_RE.match(v["id"])):
            return False
        if v.get("type") == "photo":
            return any(ph["id"] == v["id"] for ph in prefs()["photos"])
        return v.get("type") in ("preset", "gen")
    if k == "apps":
        return isinstance(v, list) and len(v) <= 30 and all(isinstance(a, str) and ID_RE.match(a) for a in v)
    if k == "city":
        return v is None or (isinstance(v, dict) and isinstance(v.get("lat"), (int, float)) and isinstance(v.get("lon"), (int, float))
                             and isinstance(v.get("name"), str) and len(v["name"]) < 120)
    if k == "wallpapers":
        return isinstance(v, list) and len(v) <= MAX_WALLPAPERS and all(valid_wallpaper(w) for w in v)
    return False


def valid_wallpaper(w):
    return (isinstance(w, dict) and isinstance(w.get("id"), str) and ID_RE.match(w["id"]) and isinstance(w.get("r"), dict)
            and len(json.dumps(w)) < 600)


def save_prefs(changes, internal=None):
    """Store well-formed changes. `internal` holds keys only this server sets (the photo list)."""
    with LOCK:
        p = prefs()
        for k, v in (changes or {}).items():
            if k in DEFAULT_PREFS and k != "photos" and valid(k, v):
                p[k] = v
        p.update(internal or {})
        os.makedirs(DATA, exist_ok=True)
        tmp = PREFS + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(p, f, indent=2)
        os.replace(tmp, PREFS)
    bump()
    return p


def wallpaper_op(d):
    """Add or remove one wallpaper atomically, so the TV and the phone can't overwrite each other."""
    with LOCK:
        p = prefs()
        walls = p["wallpapers"]
        if d.get("action") == "add" and valid_wallpaper(d.get("item")):
            walls = [w for w in walls if w["id"] != d["item"]["id"]]
            walls.insert(0, d["item"])
            change = {"wallpapers": walls[:MAX_WALLPAPERS]}
            if d.get("use"):
                change["bg"] = {"type": "gen", "id": d["item"]["id"]}
            return save_prefs(change)
        if d.get("action") == "delete" and isinstance(d.get("id"), str):
            change = {"wallpapers": [w for w in walls if w["id"] != d["id"]]}
            if p["bg"] == {"type": "gen", "id": d["id"]}:
                change["bg"] = DEFAULT_PREFS["bg"]
            return save_prefs(change)
    return None


def _jpeg(b64, limit):
    """Decode one base64 JPEG from the phone. Anything else is refused."""
    if not isinstance(b64, str) or len(b64) > limit * 4 // 3 + 8:
        return None
    try:
        raw = base64.b64decode(b64, validate=True)
    except Exception:
        return None
    return raw if 0 < len(raw) <= limit and raw[:3] == b"\xff\xd8\xff" else None


def photo_file(pid, thumb=False):
    return os.path.join(PHOTOS, pid + ("-t" if thumb else "") + ".jpg")


def photo_op(d):
    """Add or delete one photo sent from the phone. Returns (prefs, error)."""
    with LOCK:
        p = prefs()
        photos = p["photos"]
        if d.get("action") == "add":
            if len(photos) >= MAX_PHOTOS:
                return None, "You have %d photos already. Delete one on the phone first." % MAX_PHOTOS
            full, thumb = _jpeg(d.get("full"), MAX_PHOTO_BYTES), _jpeg(d.get("thumb"), MAX_THUMB_BYTES)
            if not full or not thumb:
                return None, "That picture couldn't be read. Try another one."
            name = re.sub(r"[\x00-\x1f\x7f]", "", str(d.get("name") or "")).strip()[:60] or "My photo"
            pid = secrets.token_hex(8)
            os.makedirs(PHOTOS, exist_ok=True)
            for path, data in ((photo_file(pid), full), (photo_file(pid, True), thumb)):
                with open(path + ".tmp", "wb") as f:
                    f.write(data)
                os.replace(path + ".tmp", path)
            photos = [{"id": pid, "name": name}] + photos
            changes = {"bg": {"type": "photo", "id": pid}} if d.get("use") else {}
            # the list is written first so the new photo is valid as a background in the same save
            save_prefs({}, {"photos": photos})
            return save_prefs(changes), None
        if d.get("action") == "delete" and isinstance(d.get("id"), str) and PHOTO_ID_RE.match(d["id"]):
            pid = d["id"]
            if not any(ph["id"] == pid for ph in photos):
                return None, "That photo is already gone."
            internal = {"photos": [ph for ph in photos if ph["id"] != pid]}
            if p["bg"] == {"type": "photo", "id": pid}:
                internal["bg"] = DEFAULT_PREFS["bg"]
            out = save_prefs({}, internal)
            for path in (photo_file(pid), photo_file(pid, True)):
                try:
                    os.remove(path)
                except FileNotFoundError:
                    pass
            return out, None
    return None, "Bad request."


def bump():
    with COND:
        EVENTS["n"] += 1
        COND.notify_all()


def wait_for_change(ev, rn, timeout=20):
    with COND:
        COND.wait_for(lambda: EVENTS["n"] != ev or REMOTE["n"] != rn, timeout=timeout)
        return {"event": EVENTS["n"], "remote": dict(REMOTE)}


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))     # no packet is sent; this just picks the LAN interface
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


def state():
    with LOCK:
        ev, remote = EVENTS["n"], dict(REMOTE)
    return {"prefs": prefs(), "event": ev, "remote": remote, "remote_url": "http://%s:%d/remote/" % (lan_ip(), PORT)}


# ---------------------------------------------------------------- HTTP


class Handler(BaseHTTPRequestHandler):
    server_version = "MyBrandTV/1.0"

    def log_message(self, *a):
        pass

    def local(self):
        return self.client_address[0] in ("127.0.0.1", "::1", "::ffff:127.0.0.1")

    def send_json(self, obj, code=200):
        raw = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def read_json(self, limit=MAX_BODY):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if n < 0 or n > limit:
            return None
        try:
            d = json.loads(self.rfile.read(n) or b"{}")
            return d if isinstance(d, dict) else {}
        except Exception:
            return {}

    def redirect(self, to):
        self.send_response(302)
        self.send_header("Location", to)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def send_file(self, path):
        if not os.path.isfile(path):
            return self.send_error(404)
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        size = os.path.getsize(path)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-cache" if path.endswith((".html", ".js", ".css")) else "max-age=86400")
        self.end_headers()
        try:
            with open(path, "rb") as f:
                while True:
                    chunk = f.read(1 << 16)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def static(self, rel):
        if rel.endswith("/"):
            rel += "index.html"
        full = os.path.normpath(os.path.join(ROOT, rel))
        allowed = [os.path.join(ROOT, d) + os.sep for d in ("tv", "remote", "vendor", "cleaner")]
        if not any(full.startswith(a) for a in allowed):
            return self.send_error(404)
        self.send_file(full)

    # The cleaner changes a real TV: only this computer may use it, and only from our own page
    # (the custom header forces browsers to refuse cross-site requests).
    def cleaner_allowed(self):
        if not self.local():
            self.send_json({"ok": False, "error": "The TV Cleaner only works on the computer running My-Brand-TV."}, 403)
            return False
        if self.command == "POST" and self.headers.get("X-MBTV") != "1":
            self.send_json({"ok": False, "error": "Bad request."}, 403)
            return False
        return True

    def do_GET(self):
        u = urlparse(self.path)
        p, q = u.path, {k: v[0] for k, v in parse_qs(u.query).items()}
        if p in ("/", "/index.html", "/tv"):
            return self.redirect("/tv/" + (("?" + u.query) if u.query else ""))
        if p == "/remote":
            return self.redirect("/remote/")
        if p == "/cleaner":
            return self.redirect("/cleaner/")
        if p == "/api/state":
            return self.send_json(state())
        if p == "/api/wait":
            try:
                return self.send_json(wait_for_change(int(q.get("e", -1)), int(q.get("r", -1))))
            except ValueError:
                return self.send_json({"error": "bad"}, 400)
        if p.startswith("/cleaner"):
            if not self.local():
                return self.send_error(403, "The TV Cleaner only opens on the computer running My-Brand-TV.")
        if p.startswith("/api/cleaner/"):
            if not self.cleaner_allowed():
                return
            try:
                if p == "/api/cleaner/status":
                    return self.send_json(cleaner.status())
                if p == "/api/cleaner/info":
                    return self.send_json(cleaner.info(q.get("serial")))
                if p == "/api/cleaner/scan":
                    return self.send_json(cleaner.scan(q.get("serial")))
                if p == "/api/cleaner/job":
                    return self.send_json(cleaner.job(q.get("id")))
                if p == "/api/cleaner/backups":
                    return self.send_json({"backups": cleaner.list_backups()})
            except ValueError as e:
                return self.send_json({"ok": False, "error": str(e)})
            return self.send_error(404)
        m = re.match(r"^/photos/([0-9a-f]{16})(-t)?\.jpg$", p)
        if m:
            return self.send_file(photo_file(m.group(1), bool(m.group(2))))
        if p.startswith(("/tv/", "/remote/", "/vendor/", "/cleaner/")):
            return self.static(p.lstrip("/"))
        self.send_error(404)

    def do_POST(self):
        p = urlparse(self.path).path
        d = self.read_json(MAX_PHOTO_BODY if p == "/api/photo" else MAX_BODY)
        if d is None:
            return self.send_json({"ok": False, "error": "Too big."}, 413)
        if p == "/api/remote":
            cmd = str(d.get("cmd") or "")[:80]
            with COND:
                REMOTE["cmd"] = cmd
                REMOTE["n"] += 1
                COND.notify_all()
            return self.send_json({"ok": True})
        if p == "/api/prefs":
            return self.send_json({"ok": True, "prefs": save_prefs(d)})
        if p == "/api/photo":
            r, err = photo_op(d)
            return self.send_json({"ok": r is not None, "error": err, "prefs": r or prefs()})
        if p == "/api/wallpaper":
            r = wallpaper_op(d)
            return self.send_json({"ok": r is not None, "prefs": r or prefs()})
        if p.startswith("/api/cleaner/"):
            if not self.cleaner_allowed():
                return
            try:
                if p == "/api/cleaner/connect":
                    return self.send_json(cleaner.connect(d.get("host")))
                if p == "/api/cleaner/pair":
                    return self.send_json(cleaner.pair(d.get("host"), d.get("code")))
                if p == "/api/cleaner/disconnect":
                    return self.send_json(cleaner.disconnect(d.get("serial")))
                if p == "/api/cleaner/disable":
                    return self.send_json(cleaner.start_disable(d.get("serial"), d.get("packages")))
                if p == "/api/cleaner/restore":
                    return self.send_json(cleaner.start_restore(d.get("backup"), d.get("serial")))
                if p == "/api/cleaner/tweak":
                    return self.send_json(cleaner.tweak(d.get("serial"), d.get("animations"), d.get("sleep")))
                if p == "/api/cleaner/launcher":
                    return self.send_json(cleaner.install_launcher(d.get("serial"), d.get("lang") or None))
                if p == "/api/cleaner/tvlang":
                    return self.send_json(cleaner.set_tv_language(d.get("serial"), d.get("lang")))
                if p == "/api/cleaner/makehome":
                    return self.send_json(cleaner.make_home(d.get("serial")))
            except ValueError as e:
                return self.send_json({"ok": False, "error": str(e)})
            return self.send_error(404)
        self.send_error(404)


def main():
    os.chdir(ROOT)
    os.makedirs(DATA, exist_ok=True)
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    srv.daemon_threads = True
    ip = lan_ip()
    print("My-Brand-TV is running. Keep this window open.")
    print("  TV screen:   http://localhost:%d   (on the TV's browser: http://%s:%d)" % (PORT, ip, PORT))
    print("  Phone:       http://%s:%d/remote/" % (ip, PORT))
    print("  TV Cleaner:  http://localhost:%d/cleaner/" % PORT)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
