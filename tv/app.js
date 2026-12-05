/* My-Brand-TV. Everything is driven by arrow keys + Enter + Esc, the same keys a TV remote sends, so this exact
   page runs in a computer browser, in a smart TV's browser, and inside the Android TV app.

   Two ways to run:
   - server mode: served by server.py. Prefs live on the computer, the phone remote works.
   - android mode: inside the My-Brand-TV APK (window.MBTV bridge). Prefs live on the TV, real installed apps launch. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var stage = $("stage");
  var BRIDGE = window.MBTV || null;           // Android TV app bridge, if any
  var ANDROID = !!BRIDGE;
  var I18N = window.MBTV_I18N, t = I18N.t;     // languages: tv/i18n.js, the list in tv/lang/languages.js
  I18N.from(["lang/"]);                         // tv/lang/<code>.js, loaded when that language is picked
  function rtl() { return I18N.rtl(); }
  // buttons that only mean something inside the Android TV app (they open the TV's own screens)
  if (!ANDROID) Array.prototype.forEach.call(document.querySelectorAll(".androidOnly"), function (el) { el.parentNode.removeChild(el); });
  // HDMI and other inputs: one press on the home screen lists them by name, OK switches straight to it
  var HDMI_ICON = '<svg viewBox="0 0 24 24"><path d="M3 8.5h18v5.2l-2.4 2.8H5.4L3 13.7z"/><path d="M7 11.5h10"/></svg>';
  function renderInputs() {
    var list = [];
    try { list = JSON.parse(BRIDGE.inputs ? BRIDGE.inputs() : "[]"); } catch (e) {}
    // HDMI first, in number order (HDMI 1, HDMI 2, ...), then the rest
    list.sort(function (a, b) {
      return (b.hdmi - a.hdmi) || String(a.label).localeCompare(String(b.label), undefined, { numeric: true });
    });
    var html = list.map(function (inp, i) {
      bind("in-" + i, function () {
        if (BRIDGE.openInput(inp.id)) return;
        toast(t("This TV couldn't switch to {name}. Use the input button on your TV remote.", { name: inp.label }));
      });
      return '<button class="lrow action focusable" data-key="in-' + i + '">' + HDMI_ICON + esc(inp.label) + '</button>';
    }).join("");
    $("inputRows").innerHTML = html;
    $("inputsMsg").textContent = list.length ? "" : "This TV doesn't share its inputs with apps. Use the input button on your TV remote.";
    keepFocusAfterRender();
  }
  function openWifi() {
    if (!BRIDGE.openWifi) return openTvSettings();      // an older app without the Wi-Fi bridge
    if (!BRIDGE.openWifi()) toast("This TV's Wi-Fi settings couldn't be opened. Use the settings button on your TV remote.");
  }
  function openTvSettings() {
    if (!BRIDGE.openSettings()) toast("This TV's settings couldn't be opened. Use the settings button on your TV remote.");
  }

  // ---------------------------------------------------------------- catalog

  // mono = single-colour mark drawn as a mask so it can be white or brand-coloured; otherwise a wordmark image.
  // pkg = the Android TV package, so the same tile launches the real app inside the APK.
  var APPS = {
    netflix: { name: "Netflix", logo: "netflix", mono: true, color: "#E50914", url: "https://www.netflix.com", pkg: "com.netflix.ninja",
               bg: "linear-gradient(150deg,#242424,#050505)", fg: "#E50914", tag: "Movies, shows and games" },
    youtube: { name: "YouTube", logo: "youtube", mono: true, color: "#FF0000", url: "https://www.youtube.com/tv", pkg: "com.google.android.youtube.tv",
               bg: "linear-gradient(150deg,#FF2A2A,#D90000)", fg: "#FFFFFF", tag: "Videos from everyone" },
    primevideo: { name: "Prime Video", logo: "primevideo", wide: true, url: "https://www.primevideo.com", pkg: "com.amazon.amazonvideo.livingroom",
                  bg: "linear-gradient(150deg,#1FA8FF,#0A6FD6)", img: "white", tag: "Originals, movies and live sports" },
    disneyplus: { name: "Disney+", logo: "disneyplus", wide: true, url: "https://www.disneyplus.com", pkg: "com.disney.disneyplus",
                  bg: "linear-gradient(150deg,#1C3F9E,#071447)", img: "white", tag: "Disney, Pixar, Marvel and Star Wars" },
    appletv: { name: "Apple TV", logo: "appletv", mono: true, wide: true, color: "#FFFFFF", url: "https://tv.apple.com", pkg: "com.apple.atve.androidtv.appletv",
               bg: "linear-gradient(150deg,#3A3A3E,#0B0B0C)", fg: "#FFFFFF", tag: "Apple Originals" },
    hbomax: { name: "HBO Max", logo: "hbomax", mono: true, wide: true, color: "#FFFFFF", url: "https://www.hbomax.com", pkg: "com.wbd.stream",
              bg: "linear-gradient(150deg,#3D4BF5,#1A1499)", fg: "#FFFFFF", tag: "HBO, movies and more" },
    hulu: { name: "Hulu", logo: "hulu", wide: true, small: true, url: "https://www.hulu.com", pkg: "com.hulu.livingroomplus",
            bg: "linear-gradient(150deg,#3DF59A,#14C96F)", img: "black", dark: true, tag: "TV, movies and live TV" },
    spotify: { name: "Spotify", logo: "spotify", mono: true, color: "#1ED760", url: "https://open.spotify.com", pkg: "com.spotify.tv.android",
               bg: "linear-gradient(150deg,#262626,#0B0B0B)", fg: "#1ED760", tag: "Music and podcasts" },
    paramountplus: { name: "Paramount+", logo: "paramountplus", mono: true, color: "#0064FF", url: "https://www.paramountplus.com", pkg: "com.cbs.ott",
                     bg: "linear-gradient(150deg,#1A7BFF,#0040B8)", fg: "#FFFFFF", tag: "A mountain of entertainment" },
    peacock: { name: "Peacock", logo: "peacock", wide: true, url: "https://www.peacocktv.com", pkg: "com.peacocktv.peacockandroid",
               bg: "linear-gradient(150deg,#FFFFFF,#E9E9EC)", img: "none", dark: true, tag: "Shows, movies and sports" },
    youtubetv: { name: "YouTube TV", logo: "youtubetv", mono: true, wide: true, color: "#FF0000", url: "https://tv.youtube.com", pkg: "com.google.android.youtube.tvunplugged",
                 bg: "linear-gradient(150deg,#FFFFFF,#ECECEC)", fg: "#FF0000", dark: true, tag: "Live TV from 100+ channels" },
    twitch: { name: "Twitch", logo: "twitch", mono: true, color: "#9146FF", url: "https://www.twitch.tv", pkg: "tv.twitch.android.app",
              bg: "linear-gradient(150deg,#A970FF,#772CE8)", fg: "#FFFFFF", tag: "Live streams" },
    plex: { name: "Plex", logo: "plex", mono: true, color: "#EBAF00", url: "https://app.plex.tv", pkg: "com.plexapp.android",
            bg: "linear-gradient(150deg,#2B2B2B,#111111)", fg: "#EBAF00", tag: "Your own media, anywhere" },
    jellyfin: { name: "Jellyfin", logo: "jellyfin", mono: true, color: "#AA5CC3", url: "https://jellyfin.org", pkg: "org.jellyfin.androidtv",
                bg: "linear-gradient(150deg,#AA5CC3,#00A4DC)", fg: "#FFFFFF", tag: "Your free media server" },
    crunchyroll: { name: "Crunchyroll", logo: "crunchyroll", mono: true, color: "#FF5E00", url: "https://www.crunchyroll.com", pkg: "com.crunchyroll.crunchyroid",
                   bg: "linear-gradient(150deg,#FF7A26,#E84E00)", fg: "#FFFFFF", tag: "Anime" },
    tubi: { name: "Tubi", logo: "tubi", mono: true, wide: true, color: "#7408FF", url: "https://tubitv.com", pkg: "com.tubitv",
            bg: "linear-gradient(150deg,#8A2BFF,#5200CC)", fg: "#FFFFFF", tag: "Free movies and TV" },
    youtubemusic: { name: "YouTube Music", logo: "youtubemusic", mono: true, color: "#FF0000", url: "https://music.youtube.com", pkg: "com.google.android.youtube.tvmusic",
                    bg: "linear-gradient(150deg,#262626,#050505)", fg: "#FF0000", tag: "Music videos and mixes" },
    applemusic: { name: "Apple Music", logo: "applemusic", mono: true, color: "#FA243C", url: "https://music.apple.com", pkg: "com.apple.android.music",
                  bg: "linear-gradient(150deg,#FF6B81,#F0243C)", fg: "#FFFFFF", tag: "100 million songs" },
    stremio: { name: "Stremio", logo: "stremio", mono: true, color: "#8A5AAB", url: "https://web.stremio.com", pkg: "com.stremio.one",
               bg: "linear-gradient(150deg,#9C6BC0,#5B2D88)", fg: "#FFFFFF", tag: "All your add-ons in one place" },
    vimeo: { name: "Vimeo", logo: "vimeo", mono: true, color: "#1AB7EA", url: "https://vimeo.com", pkg: "com.vimeo.android.videoapp",
             bg: "linear-gradient(150deg,#36C6F4,#0E96C8)", fg: "#FFFFFF", tag: "Films from independent creators" },
    studio: { name: "Wallpaper Studio", logo: null, internal: true, color: "#FFFFFF",
              bg: "linear-gradient(150deg,#8b7bff,#ff7eb6)", fg: "#FFFFFF", tag: "Make a free wallpaper on this TV" }
  };
  var PKG_TO_ID = {};
  Object.keys(APPS).forEach(function (id) { if (APPS[id].pkg) PKG_TO_ID[APPS[id].pkg] = id; });
  var SPARK = '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 4.6 4.6 1.9-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/></svg>';
  var GRID_ICON = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>';

  var PRESETS = window.MBTV_PRESETS, DESIGNS = window.MBTV_DESIGNS, BUILTIN = window.MBTV_BUILTIN;
  var LOOK = [
    ["layout", "Layout", [["grid", "Grid"], ["icons", "App icons"], ["spotlight", "Spotlight"], ["mosaic", "Mosaic"], ["sidebar", "Sidebar"], ["dock", "Dock"], ["minimal", "Minimal"]]],
    ["tiles", "Tiles", [["glass", "Glass"], ["brand", "Brand colors"], ["frost", "Frosted"], ["dark", "Dark glass"], ["clear", "Clear"]]],
    ["labels", "Labels", [["both", "Logo and name"], ["logo", "Logo only"], ["name", "Name only"]]],
    ["logo", "Logo color", [["white", "White"], ["brand", "Brand colors"]]],
    ["font", "Font", [["modern", "Modern"], ["elegant", "Elegant"], ["rounded", "Rounded"], ["grotesk", "Grotesk"]]],
    ["clock", "Clock", [["show", "Show"], ["hide", "Hide"]]]
  ];
  var SETTINGS = [
    ["lang", "Language", I18N.LANGS],           // each language by its own name, never translated
    ["units", "Temperature", [["c", "Celsius (°C)"], ["f", "Fahrenheit (°F)"]]],
    ["hours", "Clock", [["auto", "Automatic"], ["12", "12-hour"], ["24", "24-hour"]]],
    ["weather", "Weather on home", [["show", "Show"], ["hide", "Hide"]]],
    ["saver", "Screensaver", [["clock", "Clock and weather"], ["photos", "Wallpaper slideshow"], ["off", "Off"]]],
    ["saverMin", "Screensaver after", [[1, "1 minute"], [3, "3 minutes"], [5, "5 minutes"], [10, "10 minutes"], [15, "15 minutes"], [30, "30 minutes"]]],
    ["burnin", "Burn-in protection", [["on", "On (OLED safe)"], ["off", "Off"]]],
    ["dim", "Dim at night", [["auto", "After sunset"], ["off", "Off"]]],
    ["effects", "Effects", [["auto", "Automatic"], ["fast", "Fast (no blur)"], ["glass", "Glass blur"]]]
  ];
  var DEFAULTS = {
    bg: { type: "preset", id: "misty-coast" }, layout: "grid", tiles: "glass", labels: "both", logo: "white", font: "modern", clock: "show",
    apps: ["netflix", "youtube", "primevideo", "disneyplus", "appletv", "hbomax", "hulu", "spotify", "plex"],
    wallpapers: [], photos: [], city: null, units: "c", hours: "auto", weather: "show", saver: "clock", saverMin: 5, burnin: "on", dim: "auto", effects: "auto", lang: "en"
  };
  var MAX_WALLPAPERS = 80, MAX_PHOTOS = 40, ID_RE = /^[A-Za-z0-9_.:-]{1,120}$/;

  // ---------------------------------------------------------------- state

  var P = null;                 // prefs
  var REMOTE_URL = "";
  var installed = null;         // android: [{pkg, label, banner}] of launchable apps
  var WX = null;                // latest forecast
  var stack = ["home"];
  var focusEl = null, focusOwner = null;
  var lastFocusByScreen = {};
  var lookOpen = false, lookFocus = null;
  var recipe = Studio.surprise(); // what's on the studio easel
  var editingId = null;
  var viewing = null;
  var confirmAction = null;
  var idleAt = Date.now();
  var actions = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function bind(key, fn) { actions[key] = fn; }
  bind("nav-back", function () { back(); });
  bind("nav-home", function () { goHome(); });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid() { return "w" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  // ---------------------------------------------------------------- storage: server or on-device

  var Store = ANDROID ? {
    load: function () {
      var p = clone(DEFAULTS);
      try { var s = JSON.parse(localStorage.getItem("mbtv.prefs") || "{}"); for (var k in s) if (k in p) p[k] = s[k]; } catch (e) {}
      return Promise.resolve({ prefs: p, remote_url: BRIDGE.remoteUrl ? BRIDGE.remoteUrl() : "" });
    },
    save: function (changes) {
      try { localStorage.setItem("mbtv.prefs", JSON.stringify(P)); } catch (e) {}
      publish();
      return Promise.resolve();
    },
    wallpaper: function (body) {
      wallpaperOp(P, body);
      return Store.save().then(function () { return { prefs: P }; });
    }
  } : {
    load: function () { return api("/api/state"); },
    save: function (changes) { return api("/api/prefs", changes); },
    wallpaper: function (body) { return api("/api/wallpaper", body); }
  };
  // Add or delete one Studio wallpaper in prefs p (android mode; server.py does the same on the computer)
  function wallpaperOp(p, body) {
    if (body.action === "add" && validWallpaper(body.item)) {
      p.wallpapers = p.wallpapers.filter(function (w) { return w.id !== body.item.id; });
      p.wallpapers.unshift(body.item);
      p.wallpapers = p.wallpapers.slice(0, MAX_WALLPAPERS);
      if (body.use) p.bg = { type: "gen", id: body.item.id };
      return true;
    }
    if (body.action === "delete" && typeof body.id === "string") {
      p.wallpapers = p.wallpapers.filter(function (w) { return w.id !== body.id; });
      if (p.bg.type === "gen" && p.bg.id === body.id) p.bg = clone(DEFAULTS.bg);
      return true;
    }
    return false;
  }
  function validWallpaper(w) {
    return !!w && typeof w.id === "string" && ID_RE.test(w.id) && !!w.r && typeof w.r === "object" && JSON.stringify(w).length < 600;
  }
  function api(path, body) {
    var opt = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(path, opt).then(function (r) { return r.json(); });
  }

  // ---------------------------------------------------------------- stage scale + clock

  // Scale the 1920x1080 stage to the screen. TV web views can report their size late (0 at first, or before
  // the app's own zoom settles), so measure the layout viewport and measure again once things have loaded.
  function fit() {
    var de = document.documentElement;
    var w = de.clientWidth || window.innerWidth, h = de.clientHeight || window.innerHeight;
    if (!w || !h) return;
    stage.style.transform = "scale(" + Math.min(w / 1920, h / 1080) + ")";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("load", fit);
  setTimeout(fit, 300); setTimeout(fit, 1500);
  fit();

  // the time without AM/PM (or its Hebrew and Arabic words): the big clock shows only the numbers
  function timeText(d) {
    var o = { hour: "numeric", minute: "2-digit" };
    if (P && P.hours !== "auto") o.hour12 = P.hours === "12";
    var f = new Intl.DateTimeFormat(I18N.locale(), o);
    if (!f.formatToParts) return d.toLocaleTimeString(I18N.locale(), o).replace(/\s?[AP]M$/i, "");
    return f.formatToParts(d).filter(function (x) { return x.type !== "dayPeriod"; }).map(function (x) { return x.value; }).join("").trim();
  }
  function tick() {
    var d = new Date(), t = timeText(d), ds = d.toLocaleDateString(I18N.locale(), { weekday: "long", month: "long", day: "numeric" });
    $("time").textContent = t; $("saverClock").textContent = t;
    $("date").textContent = ds; $("saverDate").textContent = ds;
    var idleMs = (P ? P.saverMin : 5) * 60000;
    if (P && P.saver !== "off" && current() === "home" && !lookOpen && !saving() && Date.now() - idleAt > idleMs) showSaver();
    if (saving()) saverTick();
  }
  setInterval(tick, 1000);

  // Burn-in protection: everything on the home screen shifts a few pixels every 90 seconds.
  var shiftN = 0;
  setInterval(function () {
    if (!P || P.burnin !== "on") { $("homeInner").style.marginLeft = $("homeInner").style.marginTop = ""; return; }
    shiftN++;
    var dx = [0, 6, 3, -5, -6, 2][shiftN % 6], dy = [0, -4, 5, 3, -3, -5][shiftN % 6];
    $("homeInner").style.marginLeft = dx + "px"; $("homeInner").style.marginTop = dy + "px";
  }, 90000);

  // ---------------------------------------------------------------- toasts

  var toastTimer = null;
  function toast(text) {
    var t = $("toast");
    t.textContent = text; t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }

  // ---------------------------------------------------------------- appearance + background

  function applyPrefs() {
    if (!P) return;
    var keep = stage.className.split(/\s+/).filter(function (c) {
      return c && !/^(font|tiles|labels|logo|layout|clock)-/.test(c) && c !== "fx-fast";
    });
    // Automatic = fast in the TV app, whose graphics chip can't redraw blur quickly; glass in a computer browser
    if (P.effects === "fast" || (P.effects !== "glass" && ANDROID)) keep.push("fx-fast");
    keep.push("font-" + P.font, "tiles-" + P.tiles, "labels-" + P.labels, "logo-" + P.logo, "layout-" + P.layout, "clock-" + P.clock);
    stage.className = keep.join(" ");
    if (I18N.valid(P.lang) && P.lang !== I18N.lang()) {
      // the language's file loads first (a few ms from the app); then what was built in the old language is rebuilt
      I18N.setLang(P.lang, stage).then(function () {
        tick();
        renderWeatherChip();
        if (current() !== "home") renderScreen(current());
        if (lookOpen) renderLook();
      });
    }
    setBackground();
    renderWeatherChip();
    applyDim();
  }
  function wallpaperById(id) {
    var all = BUILTIN.concat(P ? P.wallpapers : []);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function bgSrc(bg, w, h) {
    if (bg && bg.type === "gen") {
      var wp = wallpaperById(bg.id);
      if (wp) return Studio.url(wp.r, w || 1920, h || 1080);
    }
    return window.MBTV_photoPath(photoKnown(bg) ? bg : null, false);
  }
  // a photo sent from the phone counts only while it's still in the list (it may have been deleted)
  function photoKnown(bg) {
    if (!bg || bg.type !== "photo") return !!bg && bg.type === "preset";
    return (P && P.photos || []).some(function (p) { return p.id === bg.id; });
  }
  function bgThumb(bg) { return bg.type === "gen" ? bgSrc(bg, 320, 180) : window.MBTV_photoPath(photoKnown(bg) ? bg : null, true); }
  function studioName(r) {
    if (I18N.lang() === "en") return Studio.name(r);
    r = Studio.normalize(r);
    return t(labelOf(Studio.STYLES, r.style)) + " " + t(labelOf(Studio.PALETTES, r.palette));
  }
  function wallName(w) {
    if (!w) return "";
    if (w.id.indexOf("b-") === 0) return t(w.name);
    return w.r && w.name === Studio.name(w.r) ? studioName(w.r) : w.name;
  }
  function bgOptions() {
    var list = (P.photos || []).map(function (p) { return { key: "photo:" + p.id, name: p.name, bg: { type: "photo", id: p.id } }; });
    PRESETS.forEach(function (p) { list.push({ key: "preset:" + p[0], name: t(p[1]), bg: { type: "preset", id: p[0] } }); });
    BUILTIN.concat(P.wallpapers).forEach(function (w) { list.push({ key: "gen:" + w.id, name: wallName(w), bg: { type: "gen", id: w.id } }); });
    return list;
  }
  function bgKey(bg) { return bg ? bg.type + ":" + bg.id : ""; }
  var bgFront = "bgA", bgShown = "";
  function setBackground() {
    if (!P) return;
    var key = bgKey(P.bg);
    if (key === bgShown) return;
    bgShown = key;
    // paint after the current frame so pressing a key never waits on a wallpaper
    setTimeout(function () {
      var src = bgSrc(P.bg), next = bgFront === "bgA" ? "bgB" : "bgA", img = $(next);
      img.onload = function () {
        if (bgShown !== key) return;
        img.classList.add("on"); $(bgFront).classList.remove("on"); bgFront = next;
      };
      img.src = src;
    }, 30);
  }
  function savePrefs(changes) {
    for (var k in changes) P[k] = changes[k];
    applyPrefs();
    renderHome();
    if (lookOpen) renderLook();
    Store.save(changes);
  }
  function applyDim() {
    var on = P && P.dim === "auto" && Weather.isNight(WX) && !saving();
    $("dimmer").classList.toggle("on", !!on);
  }

  // ---------------------------------------------------------------- focus engine

  function layer() {
    if (!$("confirm").classList.contains("hidden")) return $("confirm");
    if (lookOpen) return $("look");
    return $(current());
  }
  function focusables() {
    var all = Array.prototype.slice.call(layer().querySelectorAll(".focusable")), out = [];
    if (layer() === $(current()) && current() !== "home") all = all.concat(Array.prototype.slice.call($("nav").children));
    for (var i = 0; i < all.length; i++) if (all[i].offsetParent !== null) out.push(all[i]);
    return out;
  }
  function typing() { return focusEl && (focusEl.tagName === "INPUT" || focusEl.tagName === "TEXTAREA"); }
  function setFocus(el) {
    if (!el) return;
    if (focusEl) focusEl.classList.remove("focused");
    focusEl = el;
    focusOwner = layer() === $(current()) ? current() : null;
    el.classList.add("focused");
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") el.focus({ preventScroll: true });
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    var row = railOf(el);
    if (row) scrollRail(row, el);
    scrollIntoPanel(el);
    if (P && P.layout === "sidebar" && el.hasAttribute("data-app") && el.closest("#tiles")) showPreview(el.getAttribute("data-app"));
    var tip = el.getAttribute("data-tip");
    $("tip").textContent = tip || "";
    $("tip").classList.toggle("on", !!tip);
    if (lookOpen && layer() === $("look")) lookFocus = el.getAttribute("data-key");
    else if (layer() === $(current()) && !el.closest("#nav")) lastFocusByScreen[current()] = el.getAttribute("data-key") || el.id;
  }
  function scrollIntoPanel(el) {      // long panels (settings, gallery, apps) scroll with the focus
    var box = el.closest(".panel");
    if (!box || box.scrollHeight <= box.clientHeight + 2) return;
    var r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), s = stage.getBoundingClientRect().width / 1920;
    if (r.bottom > b.bottom - 40 * s) box.scrollTop += (r.bottom - b.bottom) / s + 60;
    if (r.top < b.top + 40 * s) box.scrollTop -= (b.top - r.top) / s + 60;
  }
  function railOf(el) {
    var p = el.parentNode;
    if (!p || !p.classList) return null;
    if (p.classList.contains("rail")) return p;
    if (p.classList.contains("grid") && P && /^(dock|minimal|spotlight)$/.test(P.layout)) return p;
    return null;
  }
  function scrollRail(rail, el) {
    var view = rail.parentNode.clientWidth - (P && P.layout === "dock" && rail.classList.contains("grid") ? 80 : 0);
    var x = Number(rail.getAttribute("data-x") || 0);
    var left = el.offsetLeft + x, right = left + el.offsetWidth;
    if (right > view - 20) x -= right - (view - 20);
    if (left < 20) x += 20 - left;
    x = rtl() ? Math.max(0, x) : Math.min(0, x);       // a right-to-left rail starts at the right edge
    rail.setAttribute("data-x", x);
    rail.style.transform = "translateX(" + x + "px)";
  }
  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function move(dir) {
    var list = focusables();
    if (!list.length) return;
    if (!focusEl || list.indexOf(focusEl) < 0) return setFocus(list[0]);
    var fwd = (dir === "right") !== rtl();          // toward the next item in reading order
    // the Language row changes the reading direction itself, so a flip there would bounce between he/ar and their neighbours
    if (focusEl.classList.contains("fixed-dir")) fwd = dir === "right";
    if ((dir === "left" || dir === "right") && focusEl.hasAttribute("data-cycle")) {
      return cycle(focusEl.getAttribute("data-cycle"), fwd ? 1 : -1);
    }
    if (focusEl.closest("#nav") && (dir === "left" || dir === "right")) {
      var nb = fwd ? focusEl.nextElementSibling : focusEl.previousElementSibling;
      if (nb) setFocus(nb);
      return;
    }
    var rail = railOf(focusEl);
    if (P && P.layout === "sidebar" && focusEl.closest("#tiles") && (dir === "up" || dir === "down")) {
      var rows = Array.prototype.slice.call($("tiles").querySelectorAll(".tile"));
      var k = rows.indexOf(focusEl) + (dir === "down" ? 1 : -1);
      if (rows[k]) { setFocus(rows[k]); scrollList(rows[k]); return; }
      if (dir === "down") return;
    }
    if (rail && (dir === "left" || dir === "right")) {
      var sibs = Array.prototype.filter.call(rail.children, function (c) { return c.classList.contains("focusable"); });
      var i = sibs.indexOf(focusEl) + (fwd ? 1 : -1);
      if (sibs[i]) setFocus(sibs[i]);
      return;
    }
    var a = focusEl.getBoundingClientRect(), ac = center(a), best = null, bestScore = Infinity;
    list.forEach(function (el) {
      if (el === focusEl) return;
      var b = el.getBoundingClientRect(), bc = center(b), main, cross;
      if (dir === "down") { if (b.top < a.bottom - 4) return; main = b.top - a.bottom; cross = Math.abs(bc.x - ac.x); }
      if (dir === "up") { if (b.bottom > a.top + 4) return; main = a.top - b.bottom; cross = Math.abs(bc.x - ac.x); }
      if (dir === "right") { if (b.left < a.right - 4) return; main = b.left - a.right; cross = Math.abs(bc.y - ac.y); }
      if (dir === "left") { if (b.right > a.left + 4) return; main = a.left - b.right; cross = Math.abs(bc.y - ac.y); }
      var score = main + cross * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) setFocus(best);
  }
  function restoreFocus(screen) {
    var key = lastFocusByScreen[screen], list = focusables(), el = null;
    if (key) el = layer().querySelector('[data-key="' + key + '"]') || $(key);
    if (!el || list.indexOf(el) < 0) el = list[0];
    setFocus(el);
  }
  function keepFocusAfterRender() {
    if (layer() !== $(current()) || focusOwner !== current()) return;
    var key = focusEl && (focusEl.getAttribute("data-key") || focusEl.id);
    var el = key ? ($(current()).querySelector('[data-key="' + key + '"]') || $(key)) : null;
    if (el && el.offsetParent !== null) setFocus(el);
    else if (!focusEl || !document.body.contains(focusEl)) restoreFocus(current());
  }

  // left/right on a row that has data-cycle changes its value
  var cyclers = {};
  function cycle(key, step) { if (cyclers[key]) cyclers[key](step); }
  function cycleRow(key, label, valueHtml, onStep, extraClass) {
    cyclers[key] = onStep;
    return '<button class="lrow focusable' + (extraClass ? " " + extraClass : "") + '" data-key="' + key + '" data-cycle="' + key + '"><span class="lname">' + label +
      '</span><span class="lval"><span class="arrow">&#8249;</span>' + valueHtml + '<span class="arrow">&#8250;</span></span></button>';
  }
  function stepIn(list, cur, step) {
    var vals = list.map(function (o) { return o[0]; }), j = vals.indexOf(cur);
    return vals[(j + step + vals.length) % vals.length];
  }
  function labelOf(list, v) { var o = list.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : list[0][1]; }

  // ---------------------------------------------------------------- screens

  function current() { return stack[stack.length - 1]; }
  function show(name) {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) screens[i].classList.toggle("active", screens[i].id === name);
    stage.classList.toggle("inside", name !== "home");
    $("nav").classList.remove("gone");
  }
  function open(name, setup) {
    closeLook(true);
    if (current() !== name) stack.push(name);
    show(name);
    if (setup) setup();
    renderScreen(name);
    restoreFocus(name);
  }
  function back() {
    if (!$("confirm").classList.contains("hidden")) return closeConfirm();
    if (lookOpen) return closeLook();
    if (current() === "settings" && !$("cityBox").classList.contains("hidden")) { $("cityBox").classList.add("hidden"); return restoreFocus("settings"); }
    if (stack.length > 1) stack.pop();
    show(current());
    renderScreen(current());
    restoreFocus(current());
  }
  function goHome() {
    stack = ["home"];
    closeLook(true);
    $("confirm").classList.add("hidden");
    show("home");
    renderScreen("home");
    restoreFocus("home");
  }
  function renderScreen(name) {
    if (name === "home") renderHome();
    if (name === "apps") renderApps();
    if (name === "designs") renderDesigns();
    if (name === "studio") renderStudio();
    if (name === "gallery") renderGallery();
    if (name === "weather") renderWeather();
    if (name === "settings") renderSettings();
    if (name === "phone") drawQRs();
    if (name === "inputs") renderInputs();
  }

  // ---------------------------------------------------------------- home

  // the TV's own launchable apps, by package (android only)
  function hasPkg(pkg) { return !!installed && installed.some(function (x) { return x.pkg === pkg; }); }
  function appFor(id) {
    if (APPS[id]) {
      // on a TV, a known app shows only while it's installed and turned on (e.g. not turned off by the cleaner)
      if (ANDROID && installed && APPS[id].pkg && !hasPkg(APPS[id].pkg)) return null;
      return APPS[id];
    }
    if (id.indexOf("pkg:") === 0 && installed) {
      var pkg = id.slice(4), a = installed.filter(function (x) { return x.pkg === pkg; })[0];
      if (a) return { name: a.label, banner: a.banner, pkg: pkg, generic: true, bg: "linear-gradient(150deg,#2b2d35,#121318)", fg: "#fff", tag: "On your TV" };
    }
    return null;
  }
  function logoHtml(app) {
    if (app.internal) return '<span class="sparkLogo">' + SPARK + '</span>';
    if (app.generic) return app.banner ? '<img class="banner" src="' + app.banner + '" alt="">' : '<span class="initial">' + esc(app.name.charAt(0)) + '</span>';
    var src = "logos/" + app.logo + ".svg";
    if (app.mono) {
      return '<span class="mask ' + (app.wide ? "wd" : "sq") + '" style="-webkit-mask-image:url(' + src + ');mask-image:url(' + src +
        ');--brand:' + app.color + '"></span>';
    }
    return '<img class="' + (app.wide ? "wide" : "") + (app.small ? " sm" : "") + '" src="' + src + '" alt="">';
  }
  var IMG_TINT = { white: "brightness(0) invert(1)", black: "brightness(0)", none: "none" };
  function tileVars(app) {
    return "--tbg:" + app.bg + ";--tfg:" + (app.fg || "#fff") + ";--timg:" + IMG_TINT[app.img || "white"] + ";--tname:" + (app.dark ? "#111" : "#fff");
  }
  function tileHtml(id, key, extra) {
    var app = appFor(id);
    if (!app) return "";
    return '<div class="tile focusable' + (app.generic ? " generic" : "") + '" data-key="' + key + '" data-app="' + esc(id) + '" style="' + tileVars(app) + '">' + (extra || "") +
      '<div class="logo">' + logoHtml(app) + '</div><div class="name">' + esc(app.name) + '</div></div>';
  }
  function launch(id) {
    var app = appFor(id);
    if (!app) return;
    if (app.internal) return open("studio");
    if (ANDROID) {
      var ok = app.pkg && BRIDGE.launch(app.pkg);
      if (!ok) toast(t("{name} isn't installed on this TV. Get it from the Play Store.", { name: app.name }));
      return;
    }
    if (app.url) window.open(app.url, "_blank");
  }
  function renderHome() {
    if (!P) return;
    bind("q-studio", function () { open("studio"); });
    bind("q-look", openLook);
    bind("q-weather", function () { open("weather"); });
    bind("q-settings", function () { open("settings"); });
    bind("q-tvset", openTvSettings);
    bind("q-inputs", function () { open("inputs"); });
    bind("q-wifi", openWifi);
    var ids = P.apps.filter(function (id) { return appFor(id); });
    var cols = ids.length <= 9 ? 3 : ids.length <= 12 ? 4 : 5;
    var h = new Date().getHours();
    $("heroEyebrow").textContent = h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    $("heroTitle").textContent = h < 12 ? "Ready when you are." : "What are we watching tonight?";
    $("tiles").innerHTML = '<div class="grid c' + cols + '">' + ids.map(function (id) {
      bind("app-" + id, function () { launch(id); });
      return tileHtml(id, "app-" + id);
    }).join("") + "</div>";
    if (P.layout === "mosaic") {
      var tiles = $("tiles").querySelectorAll(".tile"), spare = 18 - 4 - (tiles.length - 1);
      for (var i = 1; i < tiles.length && spare > 0; i++, spare--) tiles[i].classList.add("w2");
    }
    keepFocusAfterRender();
    if (P.layout === "sidebar") showPreview((focusEl && focusEl.getAttribute("data-app")) || ids[0]);
  }
  function showPreview(id) {
    var app = appFor(id);
    if (!app) return;
    var pv = $("preview");
    pv.setAttribute("style", tileVars(app));
    pv.innerHTML = '<div class="pvLogo">' + logoHtml(app) + '</div><div class="pvText"><div class="pvName">' + esc(app.name) +
      '</div><div class="pvTag">' + esc(app.tag || "") + '</div><div class="pvHint">Press OK to open</div></div>';
  }
  function scrollList(el) {
    var box = $("tiles"), top = el.offsetTop, bottom = top + el.offsetHeight;
    if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 6;
    if (top < box.scrollTop) box.scrollTop = top - 6;
  }

  // ---------------------------------------------------------------- appearance sheet

  function openLook() {
    lookOpen = true;
    $("look").classList.remove("hidden");
    stage.classList.add("looking");
    renderLook();
    var el = lookFocus && $("look").querySelector('[data-key="' + lookFocus + '"]');
    setFocus(el || $("look").querySelector(".focusable"));
  }
  function closeLook(silent) {
    if (!lookOpen) return;
    lookOpen = false;
    $("look").classList.add("hidden");
    stage.classList.remove("looking");
    if (!silent) restoreFocus(current());
  }
  function currentDesign() {
    return DESIGNS.filter(function (d) {
      return Object.keys(d.p).every(function (k) { return JSON.stringify(d.p[k]) === JSON.stringify(P[k]); });
    })[0] || null;
  }
  function renderLook() {
    var opts = bgOptions(), cur = bgKey(P.bg), bi = 0;
    opts.forEach(function (o, i) { if (o.key === cur) bi = i; });
    var bgo = opts[bi] || opts[0], d = currentDesign();
    var html = cycleRow("look-design", "Design", d ? esc(t(d.name)) : "Custom", function (step) {
      var c = currentDesign(), at = c ? DESIGNS.indexOf(c) : -1;
      savePrefs(clone(DESIGNS[(at + step + DESIGNS.length) % DESIGNS.length].p));
    });
    html += cycleRow("look-bg", "Background", '<span class="thumb" style="background-image:url(\'' + bgThumb(bgo.bg) + '\')"></span>' + esc(bgo.name), function (step) {
      var o = bgOptions(), c = bgKey(P.bg), i = 0;
      o.forEach(function (x, n) { if (x.key === c) i = n; });
      savePrefs({ bg: o[(i + step + o.length) % o.length].bg });
    });
    LOOK.forEach(function (row) {
      html += cycleRow("look-" + row[0], row[1], labelOf(row[2], P[row[0]]), function (step) {
        var ch = {}; ch[row[0]] = stepIn(row[2], P[row[0]], step); savePrefs(ch);
      });
    });
    html += '<button class="lrow action focusable" data-key="look-designs">' + GRID_ICON + 'See all designs</button>';
    html += '<button class="lrow action focusable" data-key="look-make">' + SPARK + 'Make a wallpaper</button>';
    html += '<button class="lrow action focusable" data-key="look-apps">' + GRID_ICON + 'Choose apps</button>';
    $("lookRows").innerHTML = html;
    bind("look-make", function () { open("studio"); });
    bind("look-designs", function () { open("designs"); });
    bind("look-apps", function () { open("apps"); });
    if (lookFocus) {
      var el = $("look").querySelector('[data-key="' + lookFocus + '"]');
      if (el && layer() === $("look")) { if (focusEl) focusEl.classList.remove("focused"); focusEl = el; el.classList.add("focused"); }
    }
  }

  // ---------------------------------------------------------------- designs gallery

  function renderDesigns() {
    var cur = currentDesign();
    $("designGrid").innerHTML = DESIGNS.map(function (d) {
      bind("design-" + d.id, function () { savePrefs(clone(d.p)); goHome(); toast(t("{name} is on", { name: t(d.name) })); });
      return '<div class="dcard focusable" data-key="design-' + d.id + '"><div class="dthumb" style="background-image:url(\'designs/' +
        d.id + '.jpg\'),url(\'' + bgThumb(d.p.bg) + '\')">' + (cur && cur.id === d.id ? '<div class="badge">On now</div>' : '') + '</div><div class="dname">' + d.name +
        '</div><div class="ddesc">' + d.desc + '</div></div>';
    }).join("");
  }

  // ---------------------------------------------------------------- choose apps

  // factory helpers some TVs give an "open" entry, though nobody opens them on purpose
  var HIDDEN_PKGS = { "org.chromium.webview_shell": 1, "com.mstar.netflixobserver": 1, "com.android.tv.settings": 1 };
  function pickable() {
    var ids = Object.keys(APPS);
    if (ANDROID && installed) {
      var have = {};
      installed.forEach(function (a) { have[a.pkg] = 1; });
      ids = ids.filter(function (id) { return APPS[id].internal || have[APPS[id].pkg]; });
      installed.forEach(function (a) { if (!PKG_TO_ID[a.pkg] && a.pkg !== "com.mybrandtv.launcher" && !HIDDEN_PKGS[a.pkg]) ids.push("pkg:" + a.pkg); });
    }
    return ids;
  }
  function renderApps() {
    $("appsLede").textContent = ANDROID ? "These are the apps on this TV. Select one to add it or take it off." :
      "Select an app to add it or take it off. They show up in the order you pick them.";
    $("appGrid").innerHTML = pickable().map(function (id) {
      var on = P.apps.indexOf(id) >= 0;
      bind("pick-" + id, function () {
        var list = P.apps.slice(), at = list.indexOf(id);
        if (at >= 0) { if (list.length > 1) list.splice(at, 1); }
        else if (list.length < 18) list.push(id);
        else return toast("That's the most the home screen holds. Take one off first.");
        savePrefs({ apps: list });
        renderApps();
        setFocus($("appGrid").querySelector('[data-key="pick-' + id + '"]'));
      });
      return tileHtml(id, "pick-" + id, on ? '<span class="check">&#10003;</span>' : "").replace('class="tile', 'class="tile' + (on ? "" : " off"));
    }).join("");
  }

  // ---------------------------------------------------------------- wallpaper studio

  var paintTimer = null;
  function paintEasel() {
    clearTimeout(paintTimer);
    $("studioName").textContent = editingId && wallpaperById(editingId) ? wallName(wallpaperById(editingId)) : studioName(recipe);
    paintTimer = setTimeout(function () { Studio.render($("studioCanvas"), recipe, 960, 540); }, 16);
  }
  function setRecipe(changes, keepEditing) {
    for (var k in changes) recipe[k] = changes[k];
    recipe = Studio.normalize(recipe);
    if (!keepEditing) editingId = null;
    renderStudioRows();
    paintEasel();
  }
  function swatch(id) {
    var p = Studio.PALETTES.filter(function (x) { return x[0] === id; })[0];
    return '<span class="swatch">' + p[2].map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</span>";
  }
  function renderStudioRows() {
    var html = cycleRow("st-style", "Style", esc(Studio.STYLES.filter(function (s) { return s[0] === recipe.style; })[0][1]), function (step) {
      setRecipe({ style: stepIn(Studio.STYLES, recipe.style, step) });
    });
    html += cycleRow("st-palette", "Colors", swatch(recipe.palette) + esc(labelOf(Studio.PALETTES, recipe.palette)), function (step) {
      setRecipe({ palette: stepIn(Studio.PALETTES, recipe.palette, step) });
    });
    html += cycleRow("st-light", "Light", labelOf(Studio.LIGHT, recipe.light), function (step) { setRecipe({ light: stepIn(Studio.LIGHT, recipe.light, step) }); });
    html += cycleRow("st-detail", "Detail", labelOf(Studio.DETAIL, recipe.detail), function (step) { setRecipe({ detail: stepIn(Studio.DETAIL, recipe.detail, step) }); });
    html += cycleRow("st-grain", "Film grain", labelOf(Studio.GRAIN, recipe.grain), function (step) { setRecipe({ grain: stepIn(Studio.GRAIN, recipe.grain, step) }); });
    html += cycleRow("st-seed", "Variation", "#" + (recipe.seed % 10000), function (step) {
      setRecipe({ seed: (recipe.seed + step * 7919) >>> 0 || 1 });
    });
    $("studioRows").innerHTML = html + '<div class="studioHelp">Left and right change a row. Every change paints right away.</div>';
    keepFocusAfterRender();
  }
  function renderStudio() {
    renderStudioRows();
    paintEasel();
    renderWalls();
  }
  function wallCard(w, key) {
    var on = P.bg.type === "gen" && P.bg.id === w.id;
    bind(key, function () { viewWallpaper(w.id); });
    return '<div class="card focusable" data-key="' + key + '"><div class="thumb" style="background-image:url(\'' + Studio.url(w.r, 384, 216) + '\')">' +
      (on ? '<div class="badge">Your background</div>' : '') + '</div><div class="ctitle">' + esc(wallName(w)) + '</div><div class="csub">' +
      (w.id.indexOf("b-") === 0 ? "Built in" : "Made by you") + '</div></div>';
  }
  function renderWalls() {
    var mine = P.wallpapers.slice(0, 10).map(function (w) { return wallCard(w, "wall-" + w.id); });
    var built = BUILTIN.map(function (w) { return wallCard(w, "wall-" + w.id); });
    if (P.wallpapers.length > 10) {
      bind("see-all", function () { open("gallery"); });
      mine.push('<div class="card focusable seeAll" data-key="see-all"><div class="thumb">' + esc(t("See all {n}", { n: P.wallpapers.length })) + '</div></div>');
    }
    $("wallsTitle").textContent = P.wallpapers.length ? "Your wallpapers, then built-in ones" : "Built-in wallpapers (yours will show up first)";
    var rail = $("walls");
    rail.innerHTML = mine.concat(built).join("");
    rail.style.transform = ""; rail.removeAttribute("data-x");
    keepFocusAfterRender();
  }
  function saveWallpaper(use) {
    var existing = editingId && P.wallpapers.filter(function (w) { return w.id === editingId; })[0];
    var item = { id: existing ? existing.id : uid(), name: Studio.name(recipe), r: clone(recipe) };
    if (existing && Studio.key(existing.r) === Studio.key(recipe)) item = existing;
    Store.wallpaper({ action: "add", item: item, use: !!use }).then(function (r) {
      if (r && r.prefs) { P = r.prefs; applyPrefs(); }
      editingId = item.id;
      renderWalls();
      toast(use ? "Your new background is on" : "Saved to your wallpapers");
    });
  }
  function viewWallpaper(id) {
    var w = wallpaperById(id);
    if (!w) return;
    viewing = w;
    open("viewer", function () {
      $("viewerImg").src = Studio.url(w.r, 1920, 1080);
      $("viewerTitle").textContent = wallName(w);
      var on = P.bg.type === "gen" && P.bg.id === w.id;
      $("vUse").textContent = on ? "This is your background" : "Use as background";
      $("vDelete").classList.toggle("hidden", w.id.indexOf("b-") === 0);
      lastFocusByScreen.viewer = "vUse";
    });
  }
  function renderGallery() {
    $("libGrid").innerHTML = P.wallpapers.map(function (w) { return wallCard(w, "gal-" + w.id); }).join("") ||
      '<div class="emptyNote">Nothing yet. Make one in Wallpaper Studio.</div>';
    keepFocusAfterRender();
  }

  // ---------------------------------------------------------------- weather

  function tempText(v) { return v == null ? "" : Math.round(v) + "°"; }
  // "Clear" is also a tile style, so the sky's "Clear" has its own key
  function wxText(s) { var k = s === "Clear" ? "Clear sky" : s, r = t(k); return r === k ? s : r; }
  function loadWeather(force) {
    if (!P || !P.city) { WX = null; renderWeatherChip(); return Promise.resolve(); }
    return Weather.forecast(P.city, P.units, force).then(function (d) {
      WX = d;
      renderWeatherChip();
      applyDim();
      if (current() === "weather") renderWeather();
    });
  }
  setInterval(function () { loadWeather(); }, 10 * 60000);
  function renderWeatherChip() {
    var on = P && P.weather === "show" && WX && WX.current;
    $("wxNow").classList.toggle("hidden", !on);
    var html = "";
    if (on) {
      var c = WX.current, dsc = Weather.describe(c.weather_code, c.is_day);
      html = Weather.icon(dsc.icon) + '<b>' + tempText(c.temperature_2m) + '</b><span>' + esc(wxText(dsc.text)) + (P.city ? " &middot; " + esc(P.city.name) : "") + "</span>";
    }
    $("wxNow").innerHTML = html;
    $("saverWx").innerHTML = html;
  }
  function renderWeather() {
    if (!P.city) {
      $("wxCity").textContent = "Weather"; $("wxHeadline").textContent = "Where are you?";
      bind("wx-set", function () { open("settings", function () { openCity(); }); });
      $("wxBody").innerHTML = '<p class="lede">Pick your city once and the home screen shows the weather. It is free and needs no account.</p>' +
        '<div class="btnRow"><button class="btn primary focusable" data-key="wx-set">Choose my city</button></div>';
      return;
    }
    $("wxCity").textContent = P.city.name + (P.city.country ? ", " + P.city.country : "");
    if (!WX || !WX.current) {
      $("wxHeadline").textContent = "Getting the forecast…";
      $("wxBody").innerHTML = '<p class="lede">If this stays here, the TV may be offline.</p>';
      bind("wx-retry", function () { loadWeather(true); });
      $("wxBody").innerHTML += '<div class="btnRow"><button class="btn neutral focusable" data-key="wx-retry">Try again</button></div>';
      return;
    }
    var c = WX.current, dsc = Weather.describe(c.weather_code, c.is_day), dly = WX.daily, hr = WX.hourly;
    $("wxHeadline").textContent = t("{temp} and {desc}", { temp: tempText(c.temperature_2m), desc: I18N.lang() === "en" ? dsc.text.toLowerCase() : wxText(dsc.text) });
    var now = '<div class="wxHero">' + Weather.icon(dsc.icon) + '<div><div class="wxBig">' + tempText(c.temperature_2m) + '</div><div class="wxSub">' +
      esc([t("Feels like {t}", { t: tempText(c.apparent_temperature) }), t("Humidity {h}%", { h: Math.round(c.relative_humidity_2m) }),
           t("Wind {w}", { w: Math.round(c.wind_speed_10m) + " " + t(P.units === "f" ? "mph" : "km/h") })].join(" · ")) + '</div><div class="wxSub">' +
      esc(t("Sunrise {t}", { t: clockOf(dly.sunrise[0]) }) + " · " + t("Sunset {t}", { t: clockOf(dly.sunset[0]) })) + '</div></div></div>';
    var hours = "";
    for (var i = 0; i < Math.min(12, hr.time.length); i++) {
      var hd = Weather.describe(hr.weather_code[i], hr.is_day[i]);
      hours += '<div class="wxHour"><div>' + (i === 0 ? "Now" : clockOf(hr.time[i], true)) + '</div>' + Weather.icon(hd.icon) + '<b>' + tempText(hr.temperature_2m[i]) +
        '</b><span>' + (hr.precipitation_probability[i] || 0) + '%</span></div>';
    }
    var days = "";
    for (var j = 0; j < dly.time.length; j++) {
      var dd = Weather.describe(dly.weather_code[j], 1), dt = new Date(dly.time[j] + "T12:00");
      days += '<div class="wxDay focusable" data-key="wxd-' + j + '"><div class="wxDn">' + (j === 0 ? "Today" : dt.toLocaleDateString(I18N.locale(), { weekday: "short" })) + '</div>' +
        Weather.icon(dd.icon) + '<div class="wxDt">' + esc(wxText(dd.text)) + '</div><div class="wxHl"><b>' + tempText(dly.temperature_2m_max[j]) + '</b> ' + tempText(dly.temperature_2m_min[j]) + '</div></div>';
      bind("wxd-" + j, function () {});
    }
    $("wxBody").innerHTML = now + '<div class="sectionTitle">Next hours</div><div class="wxHours">' + hours + '</div><div class="sectionTitle">This week</div><div class="wxDays">' + days + '</div>';
    keepFocusAfterRender();
  }
  function clockOf(iso, short) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var o = { hour: "numeric", minute: short ? undefined : "2-digit" };
    if (P.hours !== "auto") o.hour12 = P.hours === "12";
    return d.toLocaleTimeString(I18N.locale(), o);
  }

  // ---------------------------------------------------------------- settings

  function renderSettings() {
    var html = '<button class="lrow focusable" data-key="set-city"><span class="lname">Weather city</span><span class="lval">' +
      (P.city ? esc(P.city.name) + (P.city.country ? ", " + esc(P.city.country) : "") : "<span>Not set</span>") + ' &rsaquo;</span></button>';
    bind("set-city", openCity);
    SETTINGS.forEach(function (row) {
      html += cycleRow("set-" + row[0], row[1], labelOf(row[2], P[row[0]]), function (step) {
        var ch = {}; ch[row[0]] = stepIn(row[2], P[row[0]], step); savePrefs(ch); renderSettings();
        if (row[0] === "units") loadWeather(true);
        if (row[0] === "hours") tick();
      }, row[0] === "lang" ? "fixed-dir" : "");
    });
    if (remoteUrl()) {     // on a computer: its server; in the TV app: the TV's own remote server
      html += '<button class="lrow action focusable" data-key="set-phone"><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/></svg>Connect your phone</button>';
      bind("set-phone", function () { open("phone"); });
    }
    if (ANDROID) {
      html += '<button class="lrow action focusable" data-key="set-tv"><svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/></svg>TV settings (Wi-Fi, picture, sound)</button>';
      html += '<button class="lrow action focusable" data-key="set-inputs"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h4M7 14h2"/></svg>Inputs (HDMI)</button>';
      bind("set-tv", openTvSettings);
      bind("set-inputs", function () { open("inputs"); });
    }
    html += '<button class="lrow action focusable" data-key="set-saver">' + SPARK + 'Show the screensaver now</button>';
    bind("set-saver", function () { goHome(); showSaver(); });
    $("settingsRows").innerHTML = html;
    keepFocusAfterRender();
  }
  function openCity() {
    $("cityBox").classList.remove("hidden");
    $("cityResults").innerHTML = "";
    $("cityInput").value = "";
    setFocus($("cityInput"));
  }
  function findCity() {
    var q = $("cityInput").value.trim();
    if (q.length < 2) { $("settingsMsg").textContent = "Type at least two letters."; return; }
    $("settingsMsg").textContent = "Looking…";
    Weather.search(q).then(function (list) {
      $("settingsMsg").textContent = list.length ? "Pick yours:" : "No city found with that name.";
      $("cityResults").innerHTML = list.map(function (c, i) {
        bind("city-" + i, function () {
          savePrefs({ city: { name: c.name, country: c.country, lat: c.lat, lon: c.lon } });
          $("cityBox").classList.add("hidden");
          $("settingsMsg").textContent = "";
          renderSettings(); restoreFocus("settings");
          loadWeather(true);
          toast(t("Weather for {name} is on", { name: c.name }));
        });
        return '<button class="chip focusable" data-key="city-' + i + '">' + esc(c.name) + (c.region ? ", " + esc(c.region) : "") + (c.country ? " (" + esc(c.country) + ")" : "") + "</button>";
      }).join("");
      var first = $("cityResults").querySelector(".focusable");
      if (first) setFocus(first);
    }).catch(function () { $("settingsMsg").textContent = "Couldn't reach the weather service. Is the TV online?"; });
  }

  // ---------------------------------------------------------------- confirm

  function askConfirm(text, yes) {
    $("confirmText").textContent = text;
    confirmAction = yes;
    $("confirm").classList.remove("hidden");
    setFocus($("confirmNo"));
  }
  function closeConfirm() {
    $("confirm").classList.add("hidden");
    confirmAction = null;
    restoreFocus(current());
  }

  // ---------------------------------------------------------------- screensaver

  function saving() { return stage.classList.contains("saving"); }
  var saverN = 0, slideAt = 0;
  function saverPics() {
    var pics = BUILTIN.concat(P.wallpapers).map(function (w) { return { type: "gen", id: w.id }; });
    PRESETS.forEach(function (p) { pics.push({ type: "preset", id: p[0] }); });
    (P.photos || []).forEach(function (p) { pics.push({ type: "photo", id: p.id }); });
    return pics;
  }
  function showSaver() {
    stage.classList.add("saving");
    stage.classList.toggle("saverPhotos", P.saver === "photos");
    $("saver").classList.remove("hidden");
    $("dimmer").classList.remove("on");
    saverN = 0; slideAt = 0;
    saverTick(true);
  }
  function saverTick(first) {
    saverN++;
    if (first || saverN % 60 === 0) {             // drift the card every minute so nothing burns in
      var card = $("saverCard");
      card.style.left = (8 + Math.random() * 52) + "%";
      card.style.top = (10 + Math.random() * 55) + "%";
    }
    if (P.saver === "photos" && (first || Date.now() - slideAt > 20000)) {
      slideAt = Date.now();
      var pics = saverPics(), pick = pics[Math.floor(Math.random() * pics.length)], img = $("saverImg");
      img.classList.remove("on");
      setTimeout(function () { img.onload = function () { img.classList.add("on"); }; img.src = bgSrc(pick); }, 700);
    }
  }
  function hideSaver() {
    if (!saving()) return false;
    stage.classList.remove("saving", "saverPhotos");
    $("saver").classList.add("hidden");
    applyDim();
    return true;
  }

  // ---------------------------------------------------------------- select (Enter)

  function select() {
    if (!focusEl) return;
    var key = focusEl.getAttribute("data-key");
    if (focusEl.hasAttribute("data-cycle")) return cycle(focusEl.getAttribute("data-cycle"), 1);
    if (key && actions[key]) return actions[key]();
    switch (focusEl.id) {
      case "stShuffle": return setRecipe({ seed: (Math.random() * 4294967295) >>> 0 || 1 });
      case "stSurprise": recipe = Studio.surprise(); return setRecipe({});
      case "stSave": return saveWallpaper(false);
      case "stUse": return saveWallpaper(true);
      case "cityInput": return findCity();
      case "confirmNo": return closeConfirm();
      case "confirmYes":
        var fn = confirmAction;
        $("confirm").classList.add("hidden");
        confirmAction = null;
        return fn && fn();
      case "vUse":
        if (!viewing) return;
        savePrefs({ bg: { type: "gen", id: viewing.id } });
        $("vUse").textContent = "This is your background";
        return toast("Your new background is on");
      case "vEdit":
        if (!viewing) return;
        recipe = Studio.normalize(clone(viewing.r));
        editingId = viewing.id.indexOf("b-") === 0 ? null : viewing.id;
        stack.pop();
        if (current() !== "studio") stack.push("studio");
        show("studio"); renderStudio(); lastFocusByScreen.studio = "st-style"; return restoreFocus("studio");
      case "vDelete":
        if (!viewing) return;
        var gone = viewing;
        return askConfirm(t("Delete “{name}”?", { name: wallName(gone) }), function () {
          Store.wallpaper({ action: "delete", id: gone.id }).then(function (r) {
            if (r && r.prefs) { P = r.prefs; applyPrefs(); }
            if (editingId === gone.id) editingId = null;
            back();
          });
        });
    }
  }

  // ---------------------------------------------------------------- input

  function command(cmd) {
    idleAt = Date.now();
    if (hideSaver()) return;
    if (cmd === "up" || cmd === "down" || cmd === "left" || cmd === "right") return move(cmd);
    if (cmd === "ok") return select();
    if (cmd === "back") return back();
    if (cmd === "home") return goHome();
    // the phone remote can jump straight to a screen
    if (cmd === "open:look") { goHome(); return openLook(); }
    if (/^open:(studio|settings|designs|weather|apps|inputs)$/.test(cmd)) { goHome(); return open(cmd.slice(5)); }
    if (cmd === "saver") { goHome(); return showSaver(); }
    if (cmd.indexOf("view:") === 0) return viewWallpaper(cmd.slice(5));
    if (cmd.indexOf("launch:") === 0) return launch(cmd.slice(7));
  }
  window.mbtvCommand = command;      // the Android app sends Back/Home here
  window.mbtvResume = function () {  // back on the home screen after an app: apps may have been added or removed
    idleAt = Date.now();
    if (!ANDROID || !P) return;
    try { installed = JSON.parse(BRIDGE.apps() || "[]"); } catch (e) {}
    takeLang();
    renderScreen(current());
    publish();          // apps may have changed: the phone shows the same ones
  };
  document.addEventListener("keydown", function (e) {
    var t = e.target, inText = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"), k = e.key;
    if (inText) {
      var atStart = t.selectionStart === 0 && t.selectionEnd === 0, atEnd = t.selectionStart === t.value.length;
      if (k === "ArrowLeft" && !atStart) return;
      if (k === "ArrowRight" && !atEnd) return;
      if (k === "Backspace") return;
      if (!/^(Arrow(Up|Down|Left|Right)|Enter|Escape)$/.test(k)) { idleAt = Date.now(); return; }
    }
    var map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "ok", Escape: "back",
                Backspace: "back", XF86Back: "back", GoBack: "back", BrowserBack: "back" };
    if (!inText && (k === "s" || k === "S") && current() === "home" && !lookOpen) { e.preventDefault(); return showSaver(); }
    if (map[k]) { e.preventDefault(); command(map[k]); }
    else if (e.keyCode === 10009 || e.keyCode === 461) { e.preventDefault(); command("back"); }   // Samsung Return / LG Back key
    else idleAt = Date.now();
  });
  stage.addEventListener("click", function (e) {
    idleAt = Date.now();
    if (hideSaver()) return;
    var el = e.target.closest(".focusable");
    if (!el || focusables().indexOf(el) < 0) return;
    setFocus(el);
    if (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA") select();
  });
  // mouse wheel / air-mouse remotes: the wheel cycles a row, hovering moves focus
  stage.addEventListener("wheel", function (e) {
    if (focusEl && focusEl.hasAttribute("data-cycle")) { e.preventDefault(); cycle(focusEl.getAttribute("data-cycle"), e.deltaY > 0 ? 1 : -1); }
  }, { passive: false });
  stage.addEventListener("mousemove", function (e) {
    idleAt = Date.now();
    var el = e.target.closest && e.target.closest(".focusable");
    if (el && el !== focusEl && focusables().indexOf(el) >= 0 && !typing()) setFocus(el);
  });

  // ---------------------------------------------------------------- QR codes

  // the TV's address can change (Wi-Fi reconnects), so the TV app asks every time
  function remoteUrl() {
    if (ANDROID && BRIDGE.remoteUrl) REMOTE_URL = BRIDGE.remoteUrl() || "";
    return REMOTE_URL;
  }
  function drawQRs() {
    if (!remoteUrl() || typeof qrcode !== "function") return;
    $("remoteUrl").textContent = REMOTE_URL.replace("http://", "");
    var canv = document.querySelectorAll("canvas.qr");
    for (var i = 0; i < canv.length; i++) {
      var c = canv[i];
      if (c.getAttribute("data-url") === REMOTE_URL) continue;
      var q = qrcode(0, "M");
      q.addData(REMOTE_URL);
      q.make();
      var n = q.getModuleCount(), cell = Math.floor(Number(c.getAttribute("data-size")) / n);
      c.width = c.height = cell * n;
      c.style.width = c.style.height = cell * n + "px";
      var g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#111";
      for (var r = 0; r < n; r++) for (var col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect(col * cell, r * cell, cell, cell);
      c.setAttribute("data-url", REMOTE_URL);
    }
  }

  // ---------------------------------------------------------------- phone remote inside the TV app (android mode)
  // The app's remote server hands phone requests to this page, which checks and stores them like server.py does
  // on the computer, then answers through BRIDGE.reply. BRIDGE.publish keeps the phone's view current.

  function homeApps() {
    return (P.apps || []).filter(function (id) { return appFor(id); }).map(function (id) { return { id: id, name: appFor(id).name }; });
  }
  // the installer can open the app in a language (adb: am start ... --es lang he); it becomes the setting
  function takeLang() {
    var l = ANDROID && BRIDGE.takeLang ? BRIDGE.takeLang() : "";
    if (l && I18N.valid(l) && P && P.lang !== l) savePrefs({ lang: l });
  }
  function publish() {
    if (ANDROID && P && BRIDGE.publish) BRIDGE.publish(JSON.stringify({ prefs: P, tv_apps: homeApps() }));
  }
  var CHOICES = {};
  LOOK.concat(SETTINGS).forEach(function (row) { CHOICES[row[0]] = row[2].map(function (o) { return o[0]; }); });
  function validPref(k, v, p) {
    if (CHOICES[k]) return CHOICES[k].indexOf(v) >= 0;
    if (k === "bg") {
      if (!v || typeof v.id !== "string" || !ID_RE.test(v.id)) return false;
      if (v.type === "photo") return (p.photos || []).some(function (x) { return x.id === v.id; });
      if (v.type === "preset") return PRESETS.some(function (x) { return x[0] === v.id; });
      return v.type === "gen";
    }
    if (k === "apps") return Array.isArray(v) && v.length <= 30 && v.every(function (a) { return typeof a === "string" && ID_RE.test(a); });
    if (k === "city") return v === null || (!!v && typeof v.lat === "number" && typeof v.lon === "number" && typeof v.name === "string" && v.name.length < 120);
    return false;   // wallpapers and photos only change through their own requests
  }
  function nameOk(s) { return String(s || "").replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, 60) || "My photo"; }
  window.mbtvApi = function (id, kind, bodyText) {
    var body = {}, next = clone(P), res;
    try { body = JSON.parse(bodyText) || {}; } catch (e) {}
    if (kind === "prefs") {
      for (var k in body) if (k in DEFAULTS && validPref(k, body[k], next)) next[k] = body[k];
      res = { ok: true };
    } else if (kind === "wallpaper") {
      res = { ok: wallpaperOp(next, body) };
    } else if (kind === "photo-add") {
      if ((next.photos || []).length >= MAX_PHOTOS || typeof body.id !== "string" || !/^[0-9a-f]{16}$/.test(body.id)) res = { ok: false, error: "Couldn't add the photo." };
      else {
        next.photos = [{ id: body.id, name: nameOk(body.name) }].concat(next.photos || []);
        if (body.use) next.bg = { type: "photo", id: body.id };
        res = { ok: true };
      }
    } else if (kind === "photo-delete") {
      var had = (next.photos || []).some(function (x) { return x.id === body.id; });
      next.photos = (next.photos || []).filter(function (x) { return x.id !== body.id; });
      if (next.bg.type === "photo" && next.bg.id === body.id) next.bg = clone(DEFAULTS.bg);
      res = had ? { ok: true } : { ok: false, error: "That photo is already gone." };
    } else res = { ok: false, error: "Bad request." };
    if (res.ok) { adopt({ prefs: next }); Store.save(); }
    res.prefs = P;
    BRIDGE.reply(id, JSON.stringify(res));
  };

  // ---------------------------------------------------------------- live updates (server mode)

  function adopt(st) {
    var before = JSON.stringify(P);
    if (!stage.classList.contains("shot")) P = st.prefs;
    REMOTE_URL = st.remote_url || REMOTE_URL;
    if (JSON.stringify(P) === before) return;
    var cityChanged = !before || JSON.stringify(JSON.parse(before).city) !== JSON.stringify(P.city) || JSON.parse(before).units !== P.units;
    applyPrefs(); renderHome();
    if (lookOpen) renderLook();
    var name = current();
    if (name === "studio") renderWalls();
    if (name === "settings" || name === "gallery") renderScreen(name);
    if (cityChanged) loadWeather(true);
  }
  var ev = -1, rn = -1;
  function listen() {
    fetch("/api/wait?e=" + ev + "&r=" + rn).then(function (r) { return r.json(); }).then(function (w) {
      var changed = w.event !== ev;
      if (rn !== -1 && w.remote.n !== rn && w.remote.cmd) command(w.remote.cmd);
      ev = w.event; rn = w.remote.n;
      return changed ? Store.load().then(adopt) : null;
    }).catch(function () {
      return new Promise(function (res) { setTimeout(res, 2500); });
    }).then(listen);
  }

  // ---------------------------------------------------------------- start

  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) { q[k] = decodeURIComponent(v); });
  if (ANDROID) {
    stage.classList.add("android");
    try { installed = JSON.parse(BRIDGE.apps() || "[]"); } catch (e) { installed = []; }
  }
  Store.load().then(function (st) {
    P = st.prefs; REMOTE_URL = st.remote_url || "";
    if (ANDROID && !localStorage.getItem("mbtv.prefs") && installed.length) {
      // first start on a TV: put the streaming apps it really has on the home screen
      var have = installed.map(function (a) { return PKG_TO_ID[a.pkg]; }).filter(Boolean);
      if (have.length) P.apps = have.slice(0, 9);
    }
    if (q.design) {
      var d = DESIGNS.filter(function (x) { return x.id === q.design; })[0];
      if (d) for (var k in d.p) P[k] = d.p[k];
    }
    if (q.shot) stage.classList.add("shot");
    lastFocusByScreen.home = "app-" + P.apps[0];
    lastFocusByScreen.studio = "st-style";
    I18N.observe(stage);
    applyPrefs();
    renderHome();
    tick();
    restoreFocus("home");
    takeLang();
    publish();
    loadWeather();
    if (q.open === "look") openLook();
    else if (q.open) open(q.open);
    if (!ANDROID && !q.shot) listen();
  });
})();
