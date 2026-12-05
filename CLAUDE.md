# My-Brand-TV: notes for Claude Code

My-Brand-TV is a home screen for TVs, a phone remote, a free offline Wallpaper Studio, and a TV Cleaner for Android TV.
The person is often not technical. Explain each step in plain words, do the technical parts yourself, and only ask them to do what has to happen on their TV, phone, or a sign-in page.

## Run it

- `py server.py` (Windows) or `python3 server.py`. It prints the TV URL, the phone URL and the cleaner URL.
- Tests: `py -m unittest discover -s tests`.
- Android app: `py android/build_apk.py`. This needs a JDK 17+ and the Android SDK, and builds `android/build/MyBrandTV.apk`.

## Rules

- **Cleaner safety.** Only turn apps off, never uninstall them. A backup is written first, and the server re-checks verdicts on the TV.
  - Never weaken the `NEVER` list or the checks in `cleaner.py`.
  - Never turn off Google TV's own home screen (`com.google.android.apps.tv.launcherx`).
  - Ask the person before every change on their TV.
  - Remind them to turn debugging off afterwards.
- Cleaner endpoints stay localhost-only and require the `X-MBTV` header.
- Wallpaper Studio stays offline. Recipes must render identically everywhere, so the same seed gives the same picture. Don't add paid or keyed services.
- `tv/` runs in three places: the PC browser, TV browsers, and the Android WebView.
  - Keep paths relative.
  - Keep keys working with arrows, Enter and Esc only.
  - Don't use modern-only JS syntax: older TV browsers are ES5.
- Never commit `data/`, `backups/`, `android/build/` or `android/key.jks`.
