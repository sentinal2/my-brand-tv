"""Photos sent from the phone: only real JPEGs are stored, limits hold, and deleting cleans up."""
import base64, os, shutil, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server  # noqa: E402

JPEG = base64.b64encode(b"\xff\xd8\xff\xe0" + b"x" * 100).decode()


class PhotoTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.saved = (server.DATA, server.PREFS, server.PHOTOS)
        server.DATA = self.dir
        server.PREFS = os.path.join(self.dir, "prefs.json")
        server.PHOTOS = os.path.join(self.dir, "photos")

    def tearDown(self):
        server.DATA, server.PREFS, server.PHOTOS = self.saved
        shutil.rmtree(self.dir, ignore_errors=True)

    def add(self, **kw):
        d = {"action": "add", "name": "Beach", "full": JPEG, "thumb": JPEG}
        d.update(kw)
        return server.photo_op(d)

    def test_add_use_and_delete(self):
        p, err = self.add(use=True)
        self.assertIsNone(err)
        pid = p["photos"][0]["id"]
        self.assertEqual(p["bg"], {"type": "photo", "id": pid})
        self.assertTrue(os.path.isfile(server.photo_file(pid)) and os.path.isfile(server.photo_file(pid, True)))
        p, err = server.photo_op({"action": "delete", "id": pid})
        self.assertIsNone(err)
        self.assertEqual(p["photos"], [])
        self.assertEqual(p["bg"], server.DEFAULT_PREFS["bg"])     # background falls back to a built-in photo
        self.assertFalse(os.path.exists(server.photo_file(pid)))

    def test_refuses_non_jpeg_and_oversize(self):
        png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"x" * 50).decode()
        self.assertIsNone(self.add(full=png)[0])
        self.assertIsNone(self.add(full="not base64!!")[0])
        big = base64.b64encode(b"\xff\xd8\xff" + b"x" * server.MAX_THUMB_BYTES).decode()
        self.assertIsNone(self.add(thumb=big)[0])
        self.assertFalse(os.path.isdir(server.PHOTOS) and os.listdir(server.PHOTOS))

    def test_limit_and_name_cleanup(self):
        p, _ = self.add(name="a\x00b\n" + "z" * 100)
        self.assertEqual(p["photos"][0]["name"], "ab" + "z" * 58)
        server.save_prefs({}, {"photos": [{"id": "%016x" % i, "name": "x"} for i in range(server.MAX_PHOTOS)]})
        p, err = self.add()
        self.assertIsNone(p)
        self.assertIn("Delete one", err)

    def test_prefs_cannot_forge_photos(self):
        p = server.save_prefs({"photos": [{"id": "../../evil", "name": "x"}], "bg": {"type": "photo", "id": "0123456789abcdef"}})
        self.assertEqual(p["photos"], [])
        self.assertEqual(p["bg"], server.DEFAULT_PREFS["bg"])
        self.assertIsNone(server.photo_op({"action": "delete", "id": "../prefs"})[0])


if __name__ == "__main__":
    unittest.main()
