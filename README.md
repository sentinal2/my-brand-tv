<h1 align="center"><img src="docs/icon.svg" alt="" width="44" height="44" align="absmiddle">&nbsp;My-Brand-TV</h1>

<p align="center"><b>A calm, ad-free home screen for any TV, plus a one-click cleaner for slow Android TVs.</b></p>

<p align="center">
  <a href="https://github.com/sentinal2/my-brand-tv/releases/latest"><img alt="release v1.8" src="https://img.shields.io/badge/release-v1.8-blue?logo=github&logoColor=white"></a>
  <a href="#development"><img alt="tests 18 passing" src="https://img.shields.io/badge/tests-18%20passing-brightgreen"></a>
  <a href="LICENSE"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-yellow"></a>
  <a href="#set-it-up-on-your-tv-step-by-step"><img alt="Android TV and Google TV" src="https://img.shields.io/badge/works%20on-Android%20TV%20%C2%B7%20Google%20TV-3DDC84?logo=android&logoColor=white"></a>
  <a href="#what-you-need-on-the-computer"><img alt="Python 3" src="https://img.shields.io/badge/python-3-3776AB?logo=python&logoColor=white"></a>
  <a href="#what-you-get"><img alt="11 languages" src="https://img.shields.io/badge/languages-11-8A2BE2"></a>
  <a href="#privacy"><img alt="free, no ads, no account" src="https://img.shields.io/badge/free-no%20ads%20%C2%B7%20no%20account-FF69B4"></a>
</p>

<p align="center"><img src="docs/demo.gif" alt="My-Brand-TV in 30 seconds: the home screen, changing the look live, Wallpaper Studio, weather, 11 languages and the cleaner" width="800"></p>

My-Brand-TV replaces the cluttered, ad-filled home screen of an Android TV or Google TV with your own: just your apps, a photo or wallpaper you like, the time and the weather. It also comes with a **cleaner** that runs on your computer and makes a slow TV fast again by turning off the apps you don't use. Nothing is uninstalled, and everything can be undone.

It's free, has no ads and no accounts, and works in **11 languages**: English, Hebrew, Arabic, Spanish, French, German, Portuguese, Italian, Russian, Turkish and Simplified Chinese.

**[Download the latest release](https://github.com/sentinal2/my-brand-tv/releases/latest)**: the Android TV app (`MyBrandTV-x.y.apk`) and the source code.

| | |
|---|---|
| ![Appearance: change designs, backgrounds, tiles and fonts live](docs/screenshots/tv-appearance.jpg) | ![Wallpaper Studio: make your own wallpaper on the TV](docs/screenshots/tv-studio.jpg) |
| **Appearance.** Change the design, background, layout, tiles, labels, font and clock. The home screen behind it changes as you go. | **Wallpaper Studio.** Make your own wallpaper on the TV: 10 styles, 16 color palettes, endless variations. Free and offline. |
| ![The cleaner page on a computer](docs/screenshots/cleaner-2-clean-up.jpg) | ![Hebrew, right to left](docs/screenshots/tv-home-hebrew.jpg) |
| **The cleaner.** Every app on the TV, sorted into groups. Only apps that are safe to turn off are pre-selected. | **Hebrew and Arabic.** The whole screen turns right to left, including the arrow keys on the remote. |

My-Brand-TV combines the best ideas from four projects into one app:

| From | What My-Brand-TV keeps |
|---|---|
| Nova TV | The 1920×1080 glass home screen, designs, the Appearance builder and the phone remote |
| [tv-detox](https://github.com/Ansub/tv-detox) | Safe debloating over ADB: turn apps off, never uninstall, and keep an undo list |
| [free-my-tv](https://github.com/simbasjungles/free-my-tv) | Free weather, a screensaver, burn-in protection and dimming after sunset |
| [cleanyourtv](https://github.com/Gathin23/cleanyourtv) | A backup before every change, one-click restore, a never-disable safety list, and a native launcher APK |

The paid Higgsfield AI Studio is gone. In its place is **Wallpaper Studio**, a free wallpaper maker that runs entirely on the TV.

---

## Contents

- [What you get](#what-you-get)
- [Set it up on your TV, step by step](#set-it-up-on-your-tv-step-by-step)
- [Other ways to use it](#other-ways-to-use-it)
- [Screenshots](#screenshots)
- [The cleaner's safety rules](#the-cleaners-safety-rules)
- [Privacy](#privacy)

## What you get

- **Home screen.** Your apps on glass tiles over one of 20 photos (12 of them nature scenes), one of your own photos, or a wallpaper you made. There are 8 designs and 7 layouts (Grid, App icons, Spotlight, Mosaic, Sidebar, Dock and Minimal), plus tile, label, logo, font and clock options. Every change shows live.
- **Quick buttons** at the top right: Wallpaper Studio, Appearance, Weather, HDMI inputs, Wi-Fi, the TV's own settings and My-Brand-TV settings.
- **Wallpaper Studio** (free and offline). It has 10 styles (Silk, Aurora, Peaks, Waves, Dunes, Nebula, Bokeh, Prism, Retro and Orbs) and 16 color palettes, with light, detail and film-grain controls and endless variations. Each wallpaper is stored as a small recipe, so saving one takes a few bytes and nothing is uploaded.
- **Weather.** The current conditions sit under the clock, and a full screen shows the next 12 hours and the next 6 days. Data comes from [Open-Meteo](https://open-meteo.com): free, with no key and no account.
- **Screensaver.** Choose a clock with the weather, or a wallpaper slideshow with a slow zoom. The card drifts every minute so nothing burns into an OLED screen.
- **Burn-in protection.** The home screen shifts a few pixels every 90 seconds.
- **Dim at night.** The screen darkens after sunset at your city.
- **Effects.** *Automatic* draws solid tints instead of live glass blur in the Android TV app, so every menu answers a key press in one frame (on a Mi TV: 20 to 50 ms instead of 100 to 350 ms). A computer browser keeps the glass. Pick *Glass blur* or *Fast* in Settings to choose yourself.
- **Languages.** English, Hebrew, Arabic, Spanish, French, German, Portuguese, Italian, Russian, Turkish and Simplified Chinese, in Settings → Language. Each language is its own small file in `tv/lang/`, loaded only when it's picked, so more languages don't slow the TV down. Hebrew and Arabic were checked by a native speaker; the other translations haven't been yet, and corrections are welcome. Hebrew and Arabic turn the whole screen right to left: the clock, tiles, menus and arrow keys are mirrored. The phone remote follows the language picked on the TV, and switches by itself when you change it there.
- **Phone remote.** Scan a QR code on the TV. Your phone gets a d-pad, shortcuts and app launching, can switch designs and backgrounds, and has a full wallpaper studio that sends straight to the TV.
- **Your photos.** On the phone, open *Look* and tap **Add photos**. The phone shrinks each picture to TV size before sending it, which also removes location and camera data. You can keep up to 40 photos, and the screensaver slideshow uses them too. This works both with your computer and with the Android TV app.
- **The cleaner** (on your computer, in the same 11 languages; it starts in your browser's language, and the globe menu at the top changes it). It connects to an Android TV or Google TV over Wi-Fi and sorts every app into five groups: `safe`, `review`, `keep`, `yours` and `never`. It turns off the ones you pick, speeds up animations, sets the sleep timer, installs the My-Brand-TV app, and undoes any change with one click.
- **Android TV app.** The same home screen as a real launcher. It lists and opens the apps installed on the TV and handles the TV remote's Home and Back buttons. It also has:
  - a **phone remote** built in. The TV serves it itself, so the computer can stay off: Settings → Connect your phone.
  - quick buttons for **HDMI inputs** (one press lists HDMI 1, 2, 3…, OK switches), **Wi-Fi** (opens the TV's Wi-Fi settings) and the **TV's own settings**.
  - **start at power-on**: it opens when the TV finishes starting up.

## Set it up on your TV, step by step

This puts My-Brand-TV on an **Android TV or Google TV** (Xiaomi Mi TV, Sony, TCL, Philips, Nvidia Shield, Chromecast with Google TV and others). You do it once, from a Windows, Mac or Linux computer that is **on the same Wi-Fi as the TV**. It takes about 10 minutes. After that the computer can stay off.

### What you need on the computer

1. **Python 3.** On Windows, get it from [python.org](https://www.python.org/downloads/) and tick *Add Python to PATH* while installing. Macs and Linux usually have it already.
2. **adb** (Android's free *platform-tools*). The cleaner uses it to talk to the TV.
   - Windows: `winget install Google.PlatformTools` in a terminal, or unzip [platform-tools](https://developer.android.com/tools/releases/platform-tools) to `%LOCALAPPDATA%\Android\Sdk\platform-tools`.
   - Mac: `brew install android-platform-tools`.
   - Linux: `sudo apt install adb` (or your distribution's package).
3. **My-Brand-TV** from the [latest release](https://github.com/sentinal2/my-brand-tv/releases/latest):
   - download **Source code (zip)** and unzip it anywhere;
   - download **MyBrandTV-x.y.apk**, rename it to `MyBrandTV.apk` and put it in the unzipped folder under `android/build/` (create the `build` folder).

### Step 1: Start the cleaner

Double-click `run-windows.bat` (Windows) or `run-mac.command` (Mac), or run `python3 server.py` in the folder. Keep that window open. Then open **`http://localhost:4940/cleaner/`** in your browser.

The cleaner only opens on the computer it runs on. Other devices on your network can't reach it.

Pick **English**, **עברית** or **العربية** at the top of the page.

### Step 2: Turn on developer mode on the TV

The page shows these steps too:

1. On the TV: **Settings → System** (or *Device Preferences*) **→ About**, then press OK on **Build** 7 times. The TV says you're now a developer.
2. Go back to **Developer options** and turn on **USB debugging** (and **Network debugging** if you see it).
3. Find the TV's IP address under **Settings → Network** (it looks like `192.168.1.50`).

### Step 3: Connect

Type the TV's IP address and press **Connect**. The TV asks *"Allow USB debugging?"*: tick **Always allow** and press **Allow**. The TV then shows under *Your TVs*. Press **Use this TV**.

![Step 1 of the cleaner: connect to the TV](docs/screenshots/cleaner-1-connect.jpg)

*Newer Google TV or Chromecast?* Open **Newer Google TV / Chromecast? Use "Wireless debugging" pairing** on the page and follow it.

### Step 4: Clean up (optional)

The cleaner reads every app on the TV and sorts it:

| Group | Meaning |
|---|---|
| **Safe to turn off** | Ads, sponsored rows, store demos and tracking. Pre-selected. |
| **Check these** | Not sure what they do. If in doubt, leave them on. |
| **Features** | Things you might use, such as casting or voice search. |
| **Your apps** | Apps you installed. |
| **The TV needs these** | Locked. The TV needs them to start or work. |

Tick what you want off and press **Turn off selected**. The cleaner asks first and saves a backup before changing anything.

![Step 2 of the cleaner: every app on the TV, sorted](docs/screenshots/cleaner-2-clean-up.jpg)

### Step 5: Install My-Brand-TV and speed up the TV

Open **3 Speed & home**.

- **Snappier menus:** *Fast* makes the TV's animations twice as fast; *Off* turns them off.
- **Sleep when idle:** turns the TV off after 5 minutes, 15 minutes or 1 hour of no use.
- **My-Brand-TV language:** any of the 11 languages. It follows the cleaner's language until you pick one here. The app opens in this language when you install it.
- **Home button:** *Only My-Brand-TV* makes My-Brand-TV the TV's only home screen, so the Home button and power-on open it. Only offered on classic Android TV, never on Google TV. Install My-Brand-TV first.

Press **Install on the TV** on the right, then **Apply** on the left.

![Step 3 of the cleaner: speed and home screen](docs/screenshots/cleaner-3-speed-and-home.jpg)

### Step 6: Turn debugging off

When you're done, go back to **Developer options** on the TV and turn **USB debugging** and **Network debugging** off. Left on, other devices on your network can ask to control the TV. Turn it back on only to undo something or to update My-Brand-TV.

### Undo anything

Every change saved a backup first. Open **4 Undo**, pick a backup and press **Restore** to turn those apps back on and put the settings back. The TV must be connected (turn debugging on again).

![Step 4 of the cleaner: backups you can restore](docs/screenshots/cleaner-4-undo.jpg)

### Update My-Brand-TV

Download the new APK from the [releases page](https://github.com/sentinal2/my-brand-tv/releases), put it in `android/build/MyBrandTV.apk` as before, connect, and press **Install on the TV** again. Your settings stay.

## Other ways to use it

You can also run the home screen from your computer, without installing anything on the TV:

```powershell
py server.py
```

On a Mac or Linux, run `python3 server.py`.

| Open | For |
|---|---|
| `http://localhost:4940` | The TV screen. Press F11 for full screen. |
| `http://<this-computer's-IP>:4940` | The same screen in a smart TV's browser app |
| Settings → **Connect your phone** | The phone remote (scan the QR code) |
| `http://localhost:4940/cleaner/` | **The cleaner**. It only opens on this computer. |

Use the arrow keys, Enter and Esc, exactly like a remote. Press `S` on the home screen to start the screensaver.

1. **Any TV, with an HDMI cable.** Plug the computer into the TV, open `http://localhost:4940` and press F11.
2. **A smart TV with a browser.** Open the TV's browser and go to `http://<computer-IP>:4940`. The computer must stay on, on the same Wi-Fi.
3. **Android TV or Google TV, as a real app.** Use the APK from the release (see the steps above), or build it yourself:

   ```powershell
   py android/build_apk.py
   ```

   This needs a JDK 17+ and the Android SDK (platform + build-tools). The APK lands in `android/build/MyBrandTV.apk`. Inside the app, the home screen shows the apps really installed on the TV, and your settings are stored on the TV itself.

## Screenshots

### On the TV

| | |
|---|---|
| ![Pick a design](docs/screenshots/tv-designs.jpg) | ![Choose your apps](docs/screenshots/tv-choose-apps.jpg) |
| **Designs.** Eight starting points. You can change any part of each one. | **Choose your apps.** Every app on the TV. Pick the ones for the home screen. |
| ![Weather](docs/screenshots/tv-weather.jpg) | ![Weather in Arabic](docs/screenshots/tv-weather-arabic.jpg) |
| **Weather.** The next 12 hours and the next 6 days, free from Open-Meteo. | **The same screen in Arabic**, right to left. |
| ![Settings](docs/screenshots/tv-settings.jpg) | ![Settings in Hebrew](docs/screenshots/tv-settings-hebrew.jpg) |
| **Settings.** Language, weather city, clock, screensaver, burn-in protection, dim at night and effects. | **Settings in Hebrew.** |
| ![Switch to HDMI](docs/screenshots/tv-hdmi.jpg) | ![Screensaver](docs/screenshots/tv-screensaver.jpg) |
| **HDMI inputs.** One press from the home screen, OK switches. | **Screensaver.** A clock with the weather that drifts so nothing burns in. |

### On your phone

| | | |
|---|---|---|
| ![Phone remote](docs/screenshots/phone-remote.jpg) | ![Change the look from the phone](docs/screenshots/phone-look.jpg) | ![Wallpaper Studio on the phone](docs/screenshots/phone-studio.jpg) |
| **Remote.** A d-pad, shortcuts and your apps. | **Look.** Designs, backgrounds and your own photos. | **Studio.** Make a wallpaper and send it to the TV. |

The phone remote speaks the language picked on the TV:

| | | | |
|---|---|---|---|
| ![Phone remote in Hebrew](docs/screenshots/phone-remote-hebrew.jpg) | ![Look in Hebrew](docs/screenshots/phone-look-hebrew.jpg) | ![Phone remote in Arabic](docs/screenshots/phone-remote-arabic.jpg) | ![Studio in Arabic](docs/screenshots/phone-studio-arabic.jpg) |
| **Remote**, Hebrew | **Look**, Hebrew | **Remote**, Arabic | **Studio**, Arabic |

### The cleaner in other languages

| | |
|---|---|
| ![The cleaner in Hebrew](docs/screenshots/cleaner-hebrew.jpg) | ![The cleaner in Arabic](docs/screenshots/cleaner-arabic.jpg) |
| ![The cleaner in Chinese](docs/screenshots/cleaner-chinese.jpg) | ![Settings in Chinese](docs/screenshots/tv-settings-chinese.jpg) |
| **The cleaner in Chinese.** | **My-Brand-TV settings in Chinese.** |

## The cleaner's safety rules

These are enforced by the server, not only by the page:

- Apps are turned off (`pm disable-user --user 0`) and are never uninstalled.
- A backup of the old state is saved to `backups/` **before** each change. The Undo tab restores it.
- These are never turned off, even if asked:
  - anything the TV needs to start
  - persistent apps
  - keyboards
  - apps that saved a Wi-Fi network (turning them off erases it)
  - Google TV's own home screen
- Every verdict is checked again on the TV right before the change. If the app list can't be read completely, nothing changes.
- *Only My-Brand-TV* is only offered for the classic Android TV home screen. If the TV doesn't switch, the old home screen is put back at once.
- The cleaner endpoints only answer requests from this computer, and only from its own page.

> [!WARNING]
> Debloating system apps carries some risk on some TVs. Everything is reversible from the Undo tab, but you use it at your own risk.

## Privacy

- Nothing is uploaded. Wallpapers are drawn on your device.
- The only outside requests are the weather (Open-Meteo, sending your city's coordinates) and the optional web fonts.
- Settings live in `data/prefs.json` on your computer, or on the TV in the Android app. Photos you send from your phone are stored in `data/photos/` on your computer and nowhere else.

## Project layout

```
server.py            stdlib HTTP server: prefs, live updates for the TV + phone, cleaner API
cleaner.py           ADB logic: scan, verdicts, disable with backup, restore, tweaks, launcher install
tv/                  the TV screen (index.html, app.js, app.css, studio.js, weather.js, designs.js, i18n.js) and tv/lang/ (one file per language, languages.js lists them)
remote/              the phone remote (its texts are in tv/lang/)
cleaner/             the cleaner page (PC only)
android/             the Android TV launcher (WebView + bridge) and build_apk.py (no Gradle)
tests/               cleaner tests against a fake TV, photo upload tests
docs/screenshots/    the pictures in this README
```

## Development

```powershell
py -m unittest discover -s tests
```

## Credits

- Ideas and the never-disable package list come from **tv-detox** (MIT, © Ansub Khan), **free-my-tv** (MIT) and **cleanyourtv** (MIT, © Gathin). No code was copied verbatim, and the package lists are factual compatibility data.
- [Inter](https://rsms.me/inter/) font, under the SIL Open Font License (`tv/fonts/OFL.txt`).
- Streaming service logos are trademarks of their owners. They are used only to label the apps on your own TV.
- Weather from [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- Nature photos from [Unsplash](https://unsplash.com), free to use under the [Unsplash License](https://unsplash.com/license). Thank you to the photographers:

  | Photo | Photographer |
  |---|---|
  | Alpine lake | [@vradenburg](https://unsplash.com/@vradenburg) |
  | Golden larches | [@fedechanw](https://unsplash.com/@fedechanw) |
  | Lavender fields | [@ettocl](https://unsplash.com/@ettocl) |
  | Northern lights | [@vingtcent](https://unsplash.com/@vingtcent) |
  | Ocean sunset | [@sgabriel](https://unsplash.com/@sgabriel) |
  | Rice terraces | [@danny_pham93](https://unsplash.com/@danny_pham93) |
  | River canyon | [@ongerek](https://unsplash.com/@ongerek) |
  | Snowy summit | [@sepoys](https://unsplash.com/@sepoys) |
  | Starry peaks | [@vorosbenisop](https://unsplash.com/@vorosbenisop) |
  | Tropical lagoon | [@d1280](https://unsplash.com/@d1280) |
  | Waterfall pool | [@jeffreyp](https://unsplash.com/@jeffreyp) |
  | Wildflower meadow | [@danielpintilei](https://unsplash.com/@danielpintilei) |
