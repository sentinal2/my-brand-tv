"""Making My-Brand-TV the only home screen: backed up first, never on Google TV, put back if the TV won't switch."""
import json, os, shutil, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import cleaner  # noqa: E402

TVL = "com.google.android.tvlauncher"


class FakeHomeTV:
    def __init__(self, stock=TVL, switches=True, ours=True):
        self.stock, self.switches, self.ours = stock, switches, ours
        self.disabled, self.log = set(), []

    def home(self):
        if self.stock in self.disabled and self.switches and self.ours:
            return cleaner.LAUNCHER_ACTIVITY
        return self.stock + "/.MainActivity"

    def shell(self, serial, cmd, timeout=0):
        self.log.append(cmd)
        if cmd.startswith("cmd package resolve-activity"):
            return 0, "priority=0\n" + self.home()
        if cmd.startswith("pm query-activities"):
            return 0, "  %s/.MainActivity\n" % self.stock + ("  %s\n" % cleaner.LAUNCHER_ACTIVITY if self.ours else "")
        if cmd.startswith("pm list packages -e"):
            return 0, ("package:" + cleaner.LAUNCHER) if self.ours else ""
        if cmd.startswith("pm disable-user --user 0 "):
            self.disabled.add(cmd.split()[-1])
            return 0, "Package %s new state: disabled-user" % cmd.split()[-1]
        if cmd.startswith("pm enable"):
            self.disabled.discard(cmd.split()[-1])
            return 0, "Package %s new state: enabled" % cmd.split()[-1]
        return 0, ""


class MakeHomeTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.saved = (cleaner.BACKUPS, cleaner.shell, cleaner.info)
        cleaner.BACKUPS = self.dir

    def tearDown(self):
        cleaner.BACKUPS, cleaner.shell, cleaner.info = self.saved
        shutil.rmtree(self.dir, ignore_errors=True)

    def use(self, tv):
        cleaner.shell = tv.shell
        cleaner.info = lambda serial: {"model": "Test TV", "home": tv.home(), "memory": None}
        return tv

    def backup(self, r):
        with open(os.path.join(self.dir, r["backup"] + ".json"), encoding="utf-8") as f:
            return json.load(f)

    def test_switches_and_backs_up(self):
        tv = self.use(FakeHomeTV())
        r = cleaner.make_home("tv:5555")
        self.assertTrue(r["ok"], r)
        self.assertIn(TVL, tv.disabled)
        b = self.backup(r)
        self.assertEqual(b["kind"], "launcher")
        self.assertEqual(b["home_before"], TVL + "/.MainActivity")       # Undo sets this home back
        self.assertEqual(b["packages"], [{"pkg": TVL, "was_enabled": True, "changed": True}])

    def test_puts_stock_home_back_when_tv_does_not_switch(self):
        tv = self.use(FakeHomeTV(switches=False))
        r = cleaner.make_home("tv:5555")
        self.assertFalse(r["ok"])
        self.assertNotIn(TVL, tv.disabled)                                 # never left without a home
        self.assertFalse(self.backup(r)["packages"][0]["changed"])

    def test_never_on_google_tv_or_unknown_homes(self):
        for stock in ("com.google.android.apps.tv.launcherx", "com.vendor.home"):
            tv = self.use(FakeHomeTV(stock=stock))
            r = cleaner.make_home("tv:5555")
            self.assertFalse(r["ok"])
            self.assertFalse(tv.disabled)
            self.assertFalse(os.listdir(self.dir))                         # nothing changed, nothing to back up

    def test_needs_my_brand_tv_installed(self):
        tv = self.use(FakeHomeTV(ours=False))
        self.assertFalse(cleaner.make_home("tv:5555")["ok"])
        self.assertFalse(tv.disabled)


if __name__ == "__main__":
    unittest.main()
