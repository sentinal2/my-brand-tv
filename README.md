# My-Brand-TV

**A calm, ad-free home screen for any TV, plus a one-click cleaner for slow Android TVs.**

My-Brand-TV combines the best ideas from four projects into one app:

| From | What My-Brand-TV keeps |
|---|---|
| Nova TV | The 1920×1080 glass home screen, designs, the Appearance builder and the phone remote |
| [tv-detox](https://github.com/Ansub/tv-detox) | Safe debloating over ADB: turn apps off, never uninstall, and keep an undo list |
| [free-my-tv](https://github.com/simbasjungles/free-my-tv) | Free weather, a screensaver, burn-in protection and dimming after sunset |
| [cleanyourtv](https://github.com/Gathin23/cleanyourtv) | A backup before every change, one-click restore, a never-disable safety list, and a native launcher APK |

The paid Higgsfield AI Studio is gone. In its place is **Wallpaper Studio**, a free wallpaper maker that runs entirely on the TV.

---

## What you get

- **Home screen.** Your apps on glass tiles over one of 20 photos (12 of them nature scenes), one of your own photos, or a wallpaper you made. There are 8 designs and 7 layouts (Grid, App icons, Spotlight, Mosaic, Sidebar, Dock and Minimal), plus tile, label, logo, font and clock options. Every change shows live.
- **Wallpaper Studio** (free and offline). It has 10 styles (Silk, Aurora, Peaks, Waves, Dunes, Nebula, Bokeh, Prism, Retro and Orbs) and 16 color palettes, with light, detail and film-grain controls and endless variations. Each wallpaper is stored as a small recipe, so saving one takes a few bytes and nothing is uploaded.
- **Weather.** The current conditions sit under the clock, and a full screen shows the next 12 hours and the next 6 days. Data comes from [Open-Meteo](https://open-meteo.com): free, with no key and no account.
- **Screensaver.** Choose a clock with the weather, or a wallpaper slideshow with a slow zoom. The card drifts every minute so nothing burns into an OLED screen.
- **Burn-in protection.** The home screen shifts a few pixels every 90 seconds.
- **Dim at night.** The screen darkens after sunset at your city.
- **Effects.** *Automatic* draws solid tints instead of live glass blur in the Android TV app, so every menu answers a key press in one frame (on a Mi TV: 20 to 50 ms instead of 100 to 350 ms). A computer browser keeps the glass. Pick *Glass blur* or *Fast* in Settings to choose yourself.
- **Languages.** English, Hebrew (עברית) and Arabic (العربية), in Settings → Language. Hebrew and Arabic turn the whole screen right to left: the clock, tiles, menus and arrow keys are mirrored. The phone remote is still in English.
- **Phone remote.** Scan a QR code on the TV. Your phone gets a d-pad, shortcuts and app launching, can switch designs and backgrounds, and has a full wallpaper studio that sends straight to the TV.
- **Your photos.** On the phone, open *Look* and tap **Add photos**. The phone shrinks each picture to TV size before sending it, which also removes location and camera data. You can keep up to 40 photos, and the screensaver slideshow uses them too. This works both with your computer and with the Android TV app.
- **TV Cleaner** (on your computer). It connects to an Android TV or Google TV over Wi-Fi and sorts every app into five groups: `safe`, `review`, `keep`, `yours` and `never`. It turns off the ones you pick, speeds up animations, sets the sleep timer, installs the My-Brand-TV launcher, and undoes any change with one click.
- **Android TV app.** The same home screen as a real launcher. It lists and opens the apps installed on the TV and handles the TV remote's Home and Back buttons. It also has:
  - a **phone remote** built in. The TV serves it itself, so the computer can stay off: Settings → Connect your phone.
  - quick buttons for **HDMI inputs** (one press lists HDMI 1, 2, 3…, OK switches), **Wi-Fi** (opens the TV's Wi-Fi settings) and the **TV's own settings**.
  - **start at power-on**: it opens when the TV finishes starting up.

## Quick start

You need Python 3, with no extra packages.

```powershell
py server.py
```

On a Mac or Linux, run `python3 server.py`. You can also double-click `run-windows.bat` or `run-mac.command`.

| Open | For |
|---|---|
| `http://localhost:4940` | The TV screen. Press F11 for full screen. |
| `http://<this-computer's-IP>:4940` | The same screen in a smart TV's browser app |
| Settings → **Connect your phone** | The phone remote (scan the QR code) |
| `http://localhost:4940/cleaner/` | **TV Cleaner**. It only opens on this computer. |

Use the arrow keys, Enter and Esc, exactly like a remote. Press `S` on the home screen to start the screensaver.

## Putting it on your TV

1. **Any TV, with an HDMI cable.** Plug the computer into the TV, open `http://localhost:4940` and press F11.
2. **A smart TV with a browser.** Open the TV's browser and go to `http://<computer-IP>:4940`. The computer must stay on, on the same Wi-Fi.
3. **Android TV or Google TV, as a real app.** Build the APK and install it from TV Cleaner (step 3, *Speed & home*):

   ```powershell
   py android/build_apk.py
   ```

   This needs a JDK 17+ and the Android SDK (platform + build-tools). The APK lands in `android/build/MyBrandTV.apk`. Inside the app, the home screen shows the apps really installed on the TV, and your settings are stored on the TV itself.

## TV Cleaner, safely

1. On the TV, go to *Settings → System → About* and press **Build** 7 times. Then turn on **USB debugging** in *Developer options*.
2. Open `http://localhost:4940/cleaner/`, type the TV's IP and press **Connect**. Press **Allow** on the TV.
3. Review the list. Only `safe` apps are pre-selected. `never` apps are locked.
4. Press **Turn off selected**. A backup is written before anything changes.
   The buttons at the top of the page switch it to English, Hebrew or Arabic. In **Speed & home**, **My-Brand-TV language** (under *Sleep when idle*) sets the language the TV app opens in when you install or apply.
   In **Speed & home**, the **Home button → Only My-Brand-TV** setting turns off Android TV's own home screen, so the Home button and power-on open My-Brand-TV. It's only offered for the classic Android TV home screen, never Google TV's. If the TV doesn't switch, the old home screen is put back at once.
5. When you're done, turn USB/Network debugging **off** again on the TV.

The safety rules are enforced by the server, not only by the page:

- Apps are turned off (`pm disable-user --user 0`) and are never uninstalled.
- A backup of the old state is saved to `backups/` **before** each change. The Undo tab restores it.
- These are never turned off, even if asked:
  - anything the TV needs to start
  - persistent apps
  - keyboards
  - apps that saved a Wi-Fi network (turning them off erases it)
  - Google TV's own home screen
- Every verdict is checked again on the TV right before the change. If the app list can't be read completely, nothing changes.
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
tv/                  the TV screen (index.html, app.js, app.css, studio.js, weather.js, designs.js, i18n.js, strings.js)
remote/              the phone remote
cleaner/             the TV Cleaner page (PC only)
android/             the Android TV launcher (WebView + bridge) and build_apk.py (no Gradle)
tests/               cleaner tests against a fake TV, photo upload tests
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
