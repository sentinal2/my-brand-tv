"""Every language in tv/lang/languages.js has complete, well-formed files for the TV, the phone remote and the cleaner.

Run:  python -m unittest discover -s tests
"""
import json, os, re, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import cleaner  # noqa: E402

FOLDERS = {"TV and phone remote": os.path.join(ROOT, "tv", "lang"), "cleaner": os.path.join(ROOT, "cleaner", "lang")}
REFERENCE = "he"  # checked by a Hebrew speaker; the other files must carry the same keys, placeholders and tags.
PLACEHOLDER = re.compile(r"\{[a-z0-9]+\}")
TAG = re.compile(r"</?[a-z]+(?:\s[^>]*)?>")


def load(folder, code):
    """The dictionary a language file gives window.MBTV_I18N.add(code, {...})."""
    with open(os.path.join(folder, code + ".js"), encoding="utf-8") as f:
        text = f.read()
    head = 'window.MBTV_I18N.add("%s", ' % code
    start = text.index(head) + len(head)
    return json.loads(text[start:text.rindex(");")])


class LanguageFiles(unittest.TestCase):
    def test_english_is_first_and_codes_are_unique(self):
        self.assertEqual(cleaner.TV_LANGS[0], "en")
        self.assertEqual(len(set(cleaner.TV_LANGS)), len(cleaner.TV_LANGS))

    def test_no_file_for_a_language_outside_the_list(self):
        for name, folder in FOLDERS.items():
            for f in os.listdir(folder):
                if f.endswith(".js") and f != "languages.js":
                    self.assertIn(f[:-3], cleaner.TV_LANGS, "%s: %s is not in languages.js" % (name, f))

    def test_every_language_is_complete_and_well_formed(self):
        for name, folder in FOLDERS.items():
            ref = load(folder, REFERENCE)
            for code in cleaner.TV_LANGS:
                if code in ("en", REFERENCE):
                    continue
                with self.subTest(part=name, lang=code):
                    d = load(folder, code)
                    self.assertEqual(set(d) - set(ref), set(), "keys no other language has")
                    self.assertEqual(set(ref) - set(d), set(), "missing keys")
                    for k, v in d.items():
                        self.assertTrue(v.strip(), "empty text for %r" % k)
                        self.assertEqual(sorted(PLACEHOLDER.findall(v)), sorted(PLACEHOLDER.findall(ref[k])), "placeholders in %r" % k)
                        self.assertEqual(sorted(TAG.findall(v)), sorted(TAG.findall(ref[k])), "HTML tags in %r" % k)


if __name__ == "__main__":
    unittest.main()
