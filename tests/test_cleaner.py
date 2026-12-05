"""Tests for the TV Cleaner against a fake TV (no adb or real TV needed).

Run:  python -m unittest discover -s tests
"""
import json, os, shutil, sys, tempfile, time, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import cleaner  # noqa: E402


class FakeTV:
    """Answers the adb shell commands cleaner.py sends, like a small Google TV would."""

    def __init__(self):
        self.enabled = {
            "android": True, "com.google.android.gms": True, "com.google.android.apps.tv.launcherx": True,
            "com.google.android.tvrecommendations": True, "com.tcl.esticker": True, "com.vendor.mystery": True,
            "com.netflix.ninja": True, "com.google.android.katniss": True, "com.vendor.persistentthing": True,
            "com.vendor.wifisaver": True, "com.google.android.leanback.ime": True, "com.example.adservice.sdk": True,
        }
        self.settings = {"global window_animation_scale": "1.0"}
        self.calls = []

    def shell(self, serial, command, timeout=40):
        self.calls.append(command)
        if command == "pm list packages":
            return 0, "\n".join("package:" + p for p in self.enabled)
        if command == "pm list packages -d":
            return 0, "\n".join("package:" + p for p, on in self.enabled.items() if not on)
        if command == "pm list packages -3":
            return 0, "package:com.netflix.ninja"
        if command.startswith("dumpsys package"):
            out = []
            for p in self.enabled:
                flags = "SYSTEM HAS_CODE" + (" PERSISTENT" if p == "com.vendor.persistentthing" else "")
                out.append("  Package [%s] (abc):\n    pkgFlags=[ %s ]" % (p, flags))
            return 0, "\n".join(out)
        if command == "dumpsys wifi":
            return 0, "Wi-Fi is enabled\n  cname=com.vendor.wifisaver\n"
        if command.startswith("settings get secure enabled_input_methods"):
            return 0, "com.google.android.leanback.ime/.LeanbackImeService"
        if command.startswith("cmd package resolve-activity"):
            return 0, "priority=0\ncom.google.android.apps.tv.launcherx/.home.HomeActivity"
        if command.startswith("pm path com.google.android.apps.tv.launcherx"):
            return 0, "package:/system/priv-app/launcherx.apk"
        if command.startswith("pm disable-user --user 0 "):
            p = command.split()[-1]
            self.enabled[p] = False
            return 0, "Package %s new state: disabled-user" % p
        if command.startswith("pm enable"):
            p = command.split()[-1]
            self.enabled[p] = True
            return 0, "Package %s new state: enabled" % p
        if command == "getprop":
            return 0, "[ro.product.manufacturer]: [TCL]\n[ro.product.model]: [Test TV]\n[ro.build.version.release]: [12]\n[ro.build.version.sdk]: [31]"
        if command == "cat /proc/meminfo":
            return 0, "MemTotal:  2000000 kB\nMemAvailable:  600000 kB"
        if command.startswith("settings get "):
            return 0, self.settings.get(command[len("settings get "):], "null")
        if command.startswith("settings put "):
            _, _, ns, k, v = command.split()
            self.settings["%s %s" % (ns, k)] = v
            return 0, ""
        if command.startswith("settings delete "):
            _, _, ns, k = command.split()
            self.settings.pop("%s %s" % (ns, k), None)
            return 0, ""
        return 0, ""


class CleanerTest(unittest.TestCase):
    def setUp(self):
        self.tv = FakeTV()
        self.orig_shell, self.orig_backups = cleaner.shell, cleaner.BACKUPS
        cleaner.shell = self.tv.shell
        cleaner.BACKUPS = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(cleaner.BACKUPS, ignore_errors=True)
        cleaner.shell, cleaner.BACKUPS = self.orig_shell, self.orig_backups

    def wait(self, job_id):
        for _ in range(200):
            j = cleaner.job(job_id)
            if j["finished"]:
                return j
            time.sleep(.02)
        self.fail("job did not finish")

    def test_verdicts(self):
        r = cleaner.scan("tv:5555")
        self.assertTrue(r["ok"])
        v = {p["pkg"]: p["verdict"] for p in r["packages"]}
        self.assertEqual(v["com.google.android.gms"], "never")
        self.assertEqual(v["com.google.android.apps.tv.launcherx"], "never")        # Google TV's own home
        self.assertEqual(v["com.vendor.persistentthing"], "never")                  # persistent: won't stick
        self.assertEqual(v["com.vendor.wifisaver"], "never")                        # would erase saved Wi-Fi
        self.assertEqual(v["com.google.android.leanback.ime"], "never")             # keyboard
        self.assertEqual(v["com.google.android.tvrecommendations"], "safe")
        self.assertEqual(v["com.tcl.esticker"], "safe")
        self.assertEqual(v["com.example.adservice.sdk"], "safe")                    # pattern: ads
        self.assertEqual(v["com.google.android.katniss"], "keep")
        self.assertEqual(v["com.netflix.ninja"], "yours")
        self.assertEqual(v["com.vendor.mystery"], "review")

    def test_home_screen_is_locked_on_android_tv(self):
        # Mi Box style: classic Android TV home, no Google TV
        verdict = lambda pkg, home: cleaner.classify(pkg, True, True, False, False, set(), set(), home, False)[0]
        tvl = "com.google.android.tvlauncher"
        self.assertEqual(verdict(tvl, tvl + "/.MainActivity"), "never")              # the home in use
        self.assertEqual(verdict(tvl, None), "never")                                 # home unknown: fail closed
        self.assertEqual(verdict(tvl, "android/com.android.internal.app.ResolverActivity"), "never")
        self.assertEqual(verdict(tvl, cleaner.LAUNCHER_ACTIVITY), "keep")             # My-Brand-TV is home: optional
        self.assertEqual(verdict("com.vendor.otherhome", "com.vendor.otherhome/.Home"), "never")

    def test_wifi_owners_across_android_versions(self):
        real = cleaner.shell
        try:
            for out, want in (("Wi-Fi is enabled\n cname=com.vendor.setup", {"com.vendor.setup"}),
                              ("Verbose logging is off\nWifiConfigManager - Log Begin ----\n cuid=1000 cname=android.uid.system:1000 luid=1000",
                               {"android.uid.system"}),
                              ("Can't find service: wifi", None)):
                cleaner.shell = lambda serial, cmd, t=0, out=out: (0, out)
                self.assertEqual(cleaner.wifi_owners("tv:5555"), want)
            cleaner.shell = lambda serial, cmd, t=0: (0, "Wi-Fi is enabled\n*** SERVICE 'wifi' DUMP TIMEOUT")
            self.assertIsNone(cleaner.wifi_owners("tv:5555"))                       # cut short: unknown
        finally:
            cleaner.shell = real

    def test_disable_refuses_never_and_backs_up_first(self):
        r = cleaner.start_disable("tv:5555", ["com.google.android.tvrecommendations", "com.google.android.gms", "com.vendor.wifisaver"])
        j = self.wait(r["job"])
        self.assertIsNone(j["error"])
        self.assertFalse(self.tv.enabled["com.google.android.tvrecommendations"])
        self.assertTrue(self.tv.enabled["com.google.android.gms"])                  # refused by the server
        self.assertTrue(self.tv.enabled["com.vendor.wifisaver"])
        self.assertFalse(any("uninstall" in c for c in self.tv.calls))             # never uninstalls
        backups = cleaner.list_backups()
        self.assertEqual(backups[0]["packages"], ["com.google.android.tvrecommendations"])

        # undo puts it back
        r = cleaner.start_restore(backups[0]["id"], "tv:5555")
        self.wait(r["job"])
        self.assertTrue(self.tv.enabled["com.google.android.tvrecommendations"])
        self.assertTrue(cleaner.list_backups()[0]["restored"])

    def test_bad_input_is_rejected(self):
        self.assertFalse(cleaner.start_disable("tv:5555", ["rm -rf /"])["ok"])
        self.assertFalse(cleaner.start_disable("tv:5555", ["com.ok.pkg; reboot"])["ok"])
        with self.assertRaises(ValueError):
            cleaner.start_disable("tv;reboot", ["com.ok.pkg"])
        self.assertFalse(cleaner.connect("1.2.3.4; reboot")["ok"])
        self.assertFalse(cleaner.pair("1.2.3.4:5555", "12ab56")["ok"])

    def test_tweak_saves_old_values_and_restores(self):
        r = cleaner.tweak("tv:5555", "0.5", 15)
        self.assertTrue(r["ok"])
        self.assertEqual(self.tv.settings["global window_animation_scale"], "0.5")
        self.assertEqual(self.tv.settings["secure sleep_timeout"], str(15 * 60000))
        j = self.wait(cleaner.start_restore(r["backup"], "tv:5555")["job"])
        self.assertIsNone(j["error"])
        self.assertEqual(self.tv.settings["global window_animation_scale"], "1.0")
        self.assertNotIn("secure sleep_timeout", self.tv.settings)                  # was unset before

    def test_lost_connection_changes_nothing(self):
        self.tv.shell = lambda *a, **k: (1, "error: device offline")
        cleaner.shell = self.tv.shell
        self.assertFalse(cleaner.scan("tv:5555")["ok"])


if __name__ == "__main__":
    unittest.main()
